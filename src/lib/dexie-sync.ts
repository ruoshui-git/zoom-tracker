import type {
  AliasMapping,
  MeetingProfile,
  RosterPerson,
  SessionRecord,
} from './models';
import { db } from '../database/db';
import zoomSdk from '@zoom/appssdk';

export interface DexieSyncData {
  version: number;
  timestamp: string;
  sessions: SessionRecord[];
  rosterPeople: RosterPerson[];
  aliasMappings: AliasMapping[];
  meetingProfiles: MeetingProfile[];
  appMeta: Array<{ key: string; value: unknown; updatedAt: string }>;
}

export interface SyncMessage {
  type: 'DEXIE_SYNC' | 'SYNC_REQUEST';
  version: 1;
  source: 'meeting' | 'client';
  timestamp: string;
  data?: DexieSyncData; // Optional for SYNC_REQUEST
}

export interface SyncStatus {
  state: 'idle' | 'sending' | 'sent' | 'received' | 'error';
  lastSyncAt?: string;
  error?: string;
  peerContext?: string;
}

// Chunk reassembly buffer
const chunkBuffers = new Map<string, { chunks: string[]; received: boolean[]; timeoutId: number }>();
const CHUNK_TIMEOUT_MS = 10000; // 10 seconds

/**
 * Serialize all Dexie tables to plain JSON-compatible data
 */
export async function serializeDexieData(): Promise<DexieSyncData> {
  const [sessions, rosterPeople, aliasMappings, meetingProfiles, appMeta] =
    await Promise.all([
      db.sessions.toArray(),
      db.rosterPeople.toArray(),
      db.aliasMappings.toArray(),
      db.meetingProfiles.toArray(),
      db.appMeta.toArray(),
    ]);

  return {
    version: 1,
    timestamp: new Date().toISOString(),
    sessions: JSON.parse(JSON.stringify(sessions)),
    rosterPeople: JSON.parse(JSON.stringify(rosterPeople)),
    aliasMappings: JSON.parse(JSON.stringify(aliasMappings)),
    meetingProfiles: JSON.parse(JSON.stringify(meetingProfiles)),
    appMeta: JSON.parse(JSON.stringify(appMeta)),
  };
}

/**
 * Deserialize sync data into Dexie tables
 * Uses upsert (bulkPut) instead of insert (bulkAdd) to handle existing records
 * Filters out sessions that have been deleted locally
 */
export async function deserializeDexieData(data: DexieSyncData): Promise<void> {
  console.log('[dexie-sync] Deserializing sync data:', {
    sessions: data.sessions.length,
    rosterPeople: data.rosterPeople.length,
    aliasMappings: data.aliasMappings.length,
    meetingProfiles: data.meetingProfiles.length,
    appMeta: data.appMeta.length,
  });

  const errors: string[] = [];

  // Import deleted session IDs from sync (merge with local list)
  try {
    const deletedSessionsMeta = data.appMeta.find(m => m.key === 'deletedSessionIds');
    if (deletedSessionsMeta) {
      const remoteDeletedIds = deletedSessionsMeta.value as string[];
      const { getDeletedSessionIds } = await import('./repository');
      const localDeletedIds = await getDeletedSessionIds();
      
      // Merge and deduplicate
      const mergedIds = [...new Set([...localDeletedIds, ...remoteDeletedIds])];
      
      await db.appMeta.put({
        key: 'deletedSessionIds',
        value: mergedIds,
        updatedAt: new Date().toISOString(),
      });
      console.log('[dexie-sync] Merged deleted session IDs:', mergedIds.length);
    }
  } catch (error) {
    console.error('[dexie-sync] Deleted sessions merge failed:', error);
  }

  // Filter out deleted sessions before importing
  let sessionsToImport = data.sessions;
  try {
    const { filterDeletedSessions } = await import('./repository');
    sessionsToImport = await filterDeletedSessions(data.sessions);
    if (sessionsToImport.length !== data.sessions.length) {
      console.log('[dexie-sync] Filtered out', data.sessions.length - sessionsToImport.length, 'deleted sessions');
    }
  } catch (error) {
    console.error('[dexie-sync] Session filter failed:', error);
    // Continue with unfiltered sessions if filter fails
  }

  // Upsert data using bulkPut (handles both new and existing records)
  try {
    if (sessionsToImport.length > 0) {
      await db.sessions.bulkPut(sessionsToImport);
      console.log('[dexie-sync] Imported', sessionsToImport.length, 'sessions');
    }
  } catch (error) {
    console.error('[dexie-sync] Session import failed:', error);
    errors.push(`Sessions: ${error instanceof Error ? error.message : String(error)}`);
  }

  try {
    if (data.rosterPeople.length > 0) {
      await db.rosterPeople.bulkPut(data.rosterPeople);
      console.log('[dexie-sync] Imported', data.rosterPeople.length, 'roster people');
    }
  } catch (error) {
    console.error('[dexie-sync] Roster import failed:', error);
    errors.push(`Roster: ${error instanceof Error ? error.message : String(error)}`);
  }

  try {
    if (data.aliasMappings.length > 0) {
      await db.aliasMappings.bulkPut(data.aliasMappings);
      console.log('[dexie-sync] Imported', data.aliasMappings.length, 'alias mappings');
    }
  } catch (error) {
    console.error('[dexie-sync] Alias import failed:', error);
    errors.push(`Aliases: ${error instanceof Error ? error.message : String(error)}`);
  }

  try {
    if (data.meetingProfiles.length > 0) {
      await db.meetingProfiles.bulkPut(data.meetingProfiles);
      console.log('[dexie-sync] Imported', data.meetingProfiles.length, 'meeting profiles');
    }
  } catch (error) {
    console.error('[dexie-sync] Profiles import failed:', error);
    errors.push(`Profiles: ${error instanceof Error ? error.message : String(error)}`);
  }

  try {
    if (data.appMeta.length > 0) {
      await db.appMeta.bulkPut(data.appMeta);
      console.log('[dexie-sync] Imported', data.appMeta.length, 'app meta entries');
    }
  } catch (error) {
    console.error('[dexie-sync] App meta import failed:', error);
    errors.push(`AppMeta: ${error instanceof Error ? error.message : String(error)}`);
  }

  if (errors.length > 0) {
    console.warn('[dexie-sync] Sync completed with errors:', errors);
    throw new Error(`Sync errors: ${errors.join('; ')}`);
  }

  console.log('[dexie-sync] Sync completed successfully');
}

/**
 * Send sync message via Zoom PostMessage API
 * Note: Zoom has a ~512KB message size limit, so we chunk large data
 */
export async function sendSyncMessage(
  data: DexieSyncData,
  source: 'meeting' | 'client'
): Promise<void> {
  const MAX_MESSAGE_SIZE = 500 * 1024; // 500KB to be safe
  
  const message: SyncMessage = {
    type: 'DEXIE_SYNC',
    version: 1,
    source,
    timestamp: new Date().toISOString(),
    data,
  };
  
  const messageStr = JSON.stringify(message);
  
  // If message is small enough, send directly
  if (messageStr.length < MAX_MESSAGE_SIZE) {
    await zoomSdk.postMessage({ message: messageStr });
    return;
  }
  
  // Otherwise, chunk the data
  console.log('[dexie-sync] Message too large, chunking...');
  const dataStr = JSON.stringify(data);
  const chunkCount = Math.ceil(dataStr.length / MAX_MESSAGE_SIZE);
  
  for (let i = 0; i < chunkCount; i++) {
    const chunkData = dataStr.slice(i * MAX_MESSAGE_SIZE, (i + 1) * MAX_MESSAGE_SIZE);
    const chunkMessage: SyncMessage & { chunkIndex: number; chunkCount: number } = {
      ...message,
      chunkIndex: i,
      chunkCount,
      data: chunkData as any, // Will be reassembled on receiver
    };
    await zoomSdk.postMessage({ message: JSON.stringify(chunkMessage) });
    // Small delay between chunks to avoid overwhelming the channel
    await new Promise(resolve => setTimeout(resolve, 100));
  }
}

/**
 * Parse and validate incoming sync message, handling chunked data
 */
export function parseSyncMessage(message: string): SyncMessage | null {
  try {
    const parsed = JSON.parse(message) as SyncMessage & { chunkIndex?: number; chunkCount?: number; data: string };
    
    // Handle SYNC_REQUEST messages
    if (parsed.type === 'SYNC_REQUEST' && parsed.source && parsed.timestamp) {
      return parsed;
    }
    
    // Handle chunked DEXIE_SYNC messages
    if (parsed.chunkIndex !== undefined && parsed.chunkCount !== undefined) {
      const messageId = `${parsed.type}-${parsed.timestamp}`;
      let buffer = chunkBuffers.get(messageId);
      
      if (!buffer) {
        buffer = {
          chunks: new Array(parsed.chunkCount),
          received: new Array(parsed.chunkCount).fill(false),
          timeoutId: window.setTimeout(() => {
            chunkBuffers.delete(messageId);
            console.log('[dexie-sync] Chunk timeout, discarding incomplete message');
          }, CHUNK_TIMEOUT_MS) as any,
        };
        chunkBuffers.set(messageId, buffer);
      }
      
      buffer.chunks[parsed.chunkIndex] = parsed.data;
      buffer.received[parsed.chunkIndex] = true;
      
      // Check if all chunks received
      if (buffer.received.every(r => r)) {
        clearTimeout(buffer.timeoutId);
        chunkBuffers.delete(messageId);
        
        // Reassemble full message
        const fullDataStr = buffer.chunks.join('');
        const fullMessage: SyncMessage = {
          ...parsed,
          data: JSON.parse(fullDataStr),
        };
        delete (fullMessage as any).chunkIndex;
        delete (fullMessage as any).chunkCount;
        return fullMessage;
      }
      
      // Still waiting for more chunks
      return null;
    }
    
    // Non-chunked DEXIE_SYNC message
    if (
      parsed.type === 'DEXIE_SYNC' &&
      parsed.version === 1 &&
      parsed.data &&
      parsed.timestamp
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}
