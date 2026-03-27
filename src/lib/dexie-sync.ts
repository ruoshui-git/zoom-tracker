import type {
  AliasMapping,
  MeetingProfile,
  RosterPerson,
  SessionRecord,
} from './models';
import { db } from '../database/db';
import zoomSdk from '@zoom/appssdk';
import { filterDeletedAliasMappings } from './repository';

export interface DexieSyncData {
  version: number;
  timestamp: string;
  sessions?: SessionRecord[];
  rosterPeople?: RosterPerson[];
  aliasMappings?: AliasMapping[];
  meetingProfiles?: MeetingProfile[];
  appMeta?: Array<{ key: string; value: unknown; updatedAt: string }>;
  syncDirection?: 'config-to-meeting' | 'sessions-to-client' | 'full';
  deletedAliasIds?: number[];
}

export interface SyncMessage {
  type: 'DEXIE_SYNC' | 'SYNC_REQUEST' | 'SYNC_ACK' | 'SESSION_CLEANUP';
  version: 1;
  source: 'meeting' | 'client';
  timestamp: string;
  data?: DexieSyncData; // Optional for SYNC_REQUEST
  sessionIds?: string[]; // For cleanup acknowledgments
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

  // Filter out deleted sessions, roster people, aliases, and profiles
  const {
    filterDeletedSessions,
    filterDeletedRosterPeople,
    filterDeletedAliasMappings,
    filterDeletedMeetingProfiles,
    sanitizeMeetingProfilesForFeatureGate,
  } = await import('./repository');
  const filteredSessions = await filterDeletedSessions(sessions);
  const filteredRoster = await filterDeletedRosterPeople(rosterPeople);
  const filteredAliases = await filterDeletedAliasMappings(aliasMappings);
  const filteredProfiles = sanitizeMeetingProfilesForFeatureGate(
    await filterDeletedMeetingProfiles(meetingProfiles)
  );

  return {
    version: 1,
    timestamp: new Date().toISOString(),
    sessions: JSON.parse(JSON.stringify(filteredSessions)),
    rosterPeople: JSON.parse(JSON.stringify(filteredRoster)),
    aliasMappings: JSON.parse(JSON.stringify(filteredAliases)),
    meetingProfiles: JSON.parse(JSON.stringify(filteredProfiles)),
    appMeta: JSON.parse(JSON.stringify(appMeta)),
    syncDirection: 'full',
  };
}

/**
 * Serialize only config data (roster, aliases, profiles) - for MainClient → Meeting
 */
export async function serializeConfigData(): Promise<DexieSyncData> {
  const [rosterPeople, aliasMappings, meetingProfiles, appMeta] =
    await Promise.all([
      db.rosterPeople.toArray(),
      db.aliasMappings.toArray(),
      db.meetingProfiles.toArray(),
      db.appMeta.toArray(),
    ]);

  // Filter out deleted roster people, aliases, and profiles before syncing
  const {
    filterDeletedRosterPeople,
    filterDeletedAliasMappings,
    filterDeletedMeetingProfiles,
    sanitizeMeetingProfilesForFeatureGate,
    getDeletedAliasIds,
  } = await import('./repository');
  const filteredRoster = await filterDeletedRosterPeople(rosterPeople);
  const filteredAliases = await filterDeletedAliasMappings(aliasMappings);
  const filteredProfiles = sanitizeMeetingProfilesForFeatureGate(
    await filterDeletedMeetingProfiles(meetingProfiles)
  );

  // Include deleted alias IDs for bidirectional sync
  const deletedAliasIds = await getDeletedAliasIds();

  return {
    version: 1,
    timestamp: new Date().toISOString(),
    rosterPeople: JSON.parse(JSON.stringify(filteredRoster)),
    aliasMappings: JSON.parse(JSON.stringify(filteredAliases)),
    meetingProfiles: JSON.parse(JSON.stringify(filteredProfiles)),
    appMeta: JSON.parse(JSON.stringify(appMeta)),
    deletedAliasIds,
    syncDirection: 'config-to-meeting',
  };
}

/**
 * Serialize only session data - for Meeting → MainClient
 * Excludes already synced past sessions to save bandwidth
 * Also includes alias mappings created/modified in Meeting and deletion tracking
 */
export async function serializeSessionData(): Promise<DexieSyncData> {
  const sessions = await db.sessions.toArray();

  // Filter to only include active sessions and recently completed ones
  // that haven't been synced yet (marked with needsExport or recently ended)
  const now = Date.now();
  const recentWindowMs = 5 * 60 * 1000; // 5 minutes

  const sessionsToSync = sessions.filter((session) => {
    // Always include active sessions
    if (session.isActive) {
      return true;
    }

    // Include recently ended sessions that need export
    if (session.needsExport && session.endedAt) {
      const endedTime = new Date(session.endedAt).getTime();
      return (now - endedTime) < recentWindowMs;
    }

    // Include sessions marked for export
    return session.needsExport;
  });

  // Also include alias mappings (for sync back to Main Client)
  const allAliases = await db.aliasMappings.toArray();
  const filteredAliases = await filterDeletedAliasMappings(allAliases);

  // Include deleted alias IDs for bidirectional sync
  const { getDeletedAliasIds } = await import('./repository');
  const deletedAliasIds = await getDeletedAliasIds();

  return {
    version: 1,
    timestamp: new Date().toISOString(),
    sessions: JSON.parse(JSON.stringify(sessionsToSync)),
    aliasMappings: JSON.parse(JSON.stringify(filteredAliases)),
    deletedAliasIds,
    syncDirection: 'sessions-to-client',
  };
}

/**
 * Deserialize sync data into Dexie tables
 * Uses upsert (bulkPut) instead of insert (bulkAdd) to handle existing records
 * Filters out sessions that have been deleted locally
 * Handles directional sync (config-only or sessions-only)
 */
export async function deserializeDexieData(data: DexieSyncData): Promise<void> {
  const errors: string[] = [];
  const syncDirection = data.syncDirection || 'full';
  
  console.log('[dexie-sync] Deserializing data, direction:', syncDirection);

  // Handle config data (from MainClient to Meeting)
  if (syncDirection === 'config-to-meeting' || syncDirection === 'full') {
    // Import deleted session IDs first
    let mergedSessionIds: string[] = [];
    try {
      const { getDeletedSessionIds } = await import('./repository');
      const localDeletedIds = await getDeletedSessionIds();

      const deletedSessionsMeta = data.appMeta?.find(m => m.key === 'deletedSessionIds');
      if (deletedSessionsMeta) {
        const remoteDeletedIds = deletedSessionsMeta.value as string[];
        mergedSessionIds = [...new Set([...localDeletedIds, ...remoteDeletedIds])];

        await db.appMeta.put({
          key: 'deletedSessionIds',
          value: mergedSessionIds,
          updatedAt: new Date().toISOString(),
        });
      } else {
        mergedSessionIds = localDeletedIds;
      }
    } catch (error) {
      console.error('[dexie-sync] Deleted session IDs merge failed:', error);
      mergedSessionIds = [];
    }

    // Import deleted roster person IDs
    let mergedRosterIds: number[] = [];
    let newDeletedRosterIds: number[] = [];
    let deletedRosterMetaUpdated = false;
    try {
      const { getDeletedRosterPersonIds } = await import('./repository');
      const localDeletedRosterIds = await getDeletedRosterPersonIds();

      const deletedRosterMeta = data.appMeta?.find(m => m.key === 'deletedRosterPersonIds');
      if (deletedRosterMeta) {
        const remoteDeletedRosterIds = deletedRosterMeta.value as number[];
        mergedRosterIds = [...new Set([...localDeletedRosterIds, ...remoteDeletedRosterIds])];

        // Find which deleted IDs are new (not yet tracked locally)
        newDeletedRosterIds = remoteDeletedRosterIds.filter(id => !localDeletedRosterIds.includes(id));
        deletedRosterMetaUpdated = newDeletedRosterIds.length > 0;
      } else {
        mergedRosterIds = localDeletedRosterIds;
      }
    } catch (error) {
      console.error('[dexie-sync] Deleted roster person IDs merge failed:', error);
      mergedRosterIds = [];
    }

    // Import deleted alias mapping IDs
    // Merge from both appMeta and direct field (for bidirectional sync)
    let mergedAliasIds: number[] = [];
    let newDeletedAliasIds: number[] = [];
    try {
      const { getDeletedAliasIds } = await import('./repository');
      const localDeletedAliasIds = await getDeletedAliasIds();

      // Collect remote deleted IDs from both sources
      const remoteDeletedAliasIds: number[] = [];
      
      // From appMeta (config-to-meeting direction)
      const deletedAliasesMeta = data.appMeta?.find(m => m.key === 'deletedAliasIds');
      if (deletedAliasesMeta) {
        remoteDeletedAliasIds.push(...(deletedAliasesMeta.value as number[]));
      }
      
      // From direct field (sessions-to-client direction)
      if (data.deletedAliasIds && data.deletedAliasIds.length > 0) {
        remoteDeletedAliasIds.push(...data.deletedAliasIds);
      }

      // Merge with local deletions
      mergedAliasIds = [...new Set([...localDeletedAliasIds, ...remoteDeletedAliasIds])];

      // Find which deleted IDs are new (not yet tracked locally)
      newDeletedAliasIds = remoteDeletedAliasIds.filter(id => !localDeletedAliasIds.includes(id));

      if (remoteDeletedAliasIds.length > 0) {
        await db.appMeta.put({
          key: 'deletedAliasIds',
          value: mergedAliasIds,
          updatedAt: new Date().toISOString(),
        });
      }
    } catch (error) {
      console.error('[dexie-sync] Deleted alias IDs merge failed:', error);
      mergedAliasIds = [];
    }

    // Import deleted meeting profile IDs
    let mergedProfileIds: string[] = [];
    let newDeletedProfileIds: string[] = [];
    try {
      const { getDeletedProfileIds } = await import('./repository');
      const localDeletedProfileIds = await getDeletedProfileIds();

      const deletedProfilesMeta = data.appMeta?.find(m => m.key === 'deletedProfileIds');
      if (deletedProfilesMeta) {
        const remoteDeletedProfileIds = deletedProfilesMeta.value as string[];
        mergedProfileIds = [...new Set([...localDeletedProfileIds, ...remoteDeletedProfileIds])];

        // Find which deleted IDs are new (not yet tracked locally)
        newDeletedProfileIds = remoteDeletedProfileIds.filter(id => !localDeletedProfileIds.includes(id));

        await db.appMeta.put({
          key: 'deletedProfileIds',
          value: mergedProfileIds,
          updatedAt: new Date().toISOString(),
        });
      } else {
        mergedProfileIds = localDeletedProfileIds;
      }
    } catch (error) {
      console.error('[dexie-sync] Deleted profile IDs merge failed:', error);
      mergedProfileIds = [];
    }

    // Filter out deleted sessions before importing
    let sessionsToImport = data.sessions || [];
    if (sessionsToImport.length > 0) {
      try {
        const { filterDeletedSessions } = await import('./repository');
        sessionsToImport = await filterDeletedSessions(sessionsToImport);
      } catch (error) {
        console.error('[dexie-sync] Session filter failed:', error);
      }
    }

    // Filter out deleted roster people before importing
    let rosterToImport = data.rosterPeople || [];
    if (rosterToImport.length > 0) {
      try {
        const { filterDeletedRosterPeople } = await import('./repository');
        rosterToImport = await filterDeletedRosterPeople(rosterToImport);
      } catch (error) {
        console.error('[dexie-sync] Roster filter failed:', error);
      }
    }

    // Actively delete roster people that were deleted in Main Client
    // Wrap in transaction to ensure liveQuery observes all changes together
    if (newDeletedRosterIds.length > 0) {
      try {
        await db.transaction('rw', db.rosterPeople, db.aliasMappings, db.appMeta, async () => {
          // Update appMeta first (this triggers liveQuery)
          await db.appMeta.put({
            key: 'deletedRosterPersonIds',
            value: mergedRosterIds,
            updatedAt: new Date().toISOString(),
          });

          // Delete the roster people
          await db.rosterPeople.bulkDelete(newDeletedRosterIds);

          // Also delete associated aliases
          const aliasesToDelete = await db.aliasMappings
            .filter(alias => newDeletedRosterIds.includes(alias.personId))
            .toArray();

          if (aliasesToDelete.length > 0) {
            await db.aliasMappings.bulkDelete(aliasesToDelete.map(a => a.id).filter(id => id !== undefined));
          }
        });

        // Recompute derived rows for active session after roster changes
        const { recomputeActiveSessionDerivedRows } = await import('./repository');
        await recomputeActiveSessionDerivedRows();
      } catch (error) {
        console.error('[dexie-sync] Active roster deletion failed:', error);
        errors.push(`Roster deletion: ${error instanceof Error ? error.message : String(error)}`);
      }
    } else if (deletedRosterMetaUpdated) {
      // If no new deletions but meta was updated, still update appMeta
      try {
        await db.appMeta.put({
          key: 'deletedRosterPersonIds',
          value: mergedRosterIds,
          updatedAt: new Date().toISOString(),
        });
      } catch (error) {
        console.error('[dexie-sync] Roster deletion meta update failed:', error);
      }
    }

    // Actively delete alias mappings that were deleted in Main Client
    if (newDeletedAliasIds.length > 0) {
      try {
        await db.aliasMappings.bulkDelete(newDeletedAliasIds);
      } catch (error) {
        console.error('[dexie-sync] Active alias deletion failed:', error);
        errors.push(`Alias deletion: ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    // Actively delete meeting profiles that were deleted in Main Client
    if (newDeletedProfileIds.length > 0) {
      try {
        await db.meetingProfiles.bulkDelete(newDeletedProfileIds);
      } catch (error) {
        console.error('[dexie-sync] Active profile deletion failed:', error);
        errors.push(`Profile deletion: ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    // Import sessions if present
    if (sessionsToImport.length > 0) {
      try {
        await db.sessions.bulkPut(sessionsToImport);
        console.log('[dexie-sync] Imported', sessionsToImport.length, 'sessions');
      } catch (error) {
        console.error('[dexie-sync] Session import failed:', error);
        errors.push(`Sessions: ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    // Import roster if present (after filtering deletions)
    if (rosterToImport && rosterToImport.length > 0) {
      try {
        await db.rosterPeople.bulkPut(rosterToImport);
        console.log('[dexie-sync] Imported', rosterToImport.length, 'roster people');
      } catch (error) {
        console.error('[dexie-sync] Roster import failed:', error);
        errors.push(`Roster: ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    // Filter out deleted aliases before importing
    let aliasesToImport = data.aliasMappings || [];
    if (aliasesToImport.length > 0) {
      try {
        const { filterDeletedAliasMappings } = await import('./repository');
        aliasesToImport = await filterDeletedAliasMappings(aliasesToImport);
      } catch (error) {
        console.error('[dexie-sync] Alias filter failed:', error);
      }
    }

    // Import aliases if present (after filtering deletions)
    if (aliasesToImport && aliasesToImport.length > 0) {
      try {
        await db.aliasMappings.bulkPut(aliasesToImport);
        console.log('[dexie-sync] Imported', aliasesToImport.length, 'aliases');
      } catch (error) {
        console.error('[dexie-sync] Alias import failed:', error);
        errors.push(`Aliases: ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    // Filter out deleted profiles before importing
    let profilesToImport = data.meetingProfiles || [];
    if (profilesToImport.length > 0) {
      try {
        const {
          filterDeletedMeetingProfiles,
          sanitizeMeetingProfilesForFeatureGate,
        } = await import('./repository');
        profilesToImport = sanitizeMeetingProfilesForFeatureGate(
          await filterDeletedMeetingProfiles(profilesToImport)
        );
      } catch (error) {
        console.error('[dexie-sync] Profile sanitize failed:', error);
      }
    }

    // Import profiles if present (after filtering deletions)
    if (profilesToImport && profilesToImport.length > 0) {
      try {
        await db.meetingProfiles.bulkPut(profilesToImport);
        console.log('[dexie-sync] Imported', profilesToImport.length, 'profiles');
      } catch (error) {
        console.error('[dexie-sync] Profiles import failed:', error);
        errors.push(`Profiles: ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    // Import app meta if present (excluding deletedSessionIds which was already merged)
    if (data.appMeta && data.appMeta.length > 0) {
      try {
        const appMetaToImport = data.appMeta.filter(m => m.key !== 'deletedSessionIds');
        if (appMetaToImport.length > 0) {
          await db.appMeta.bulkPut(appMetaToImport);
          console.log('[dexie-sync] Imported', appMetaToImport.length, 'app meta entries');
        }
      } catch (error) {
        console.error('[dexie-sync] App meta import failed:', error);
        errors.push(`AppMeta: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
  }

  // Handle sessions-only data (from Meeting to MainClient)
  if (syncDirection === 'sessions-to-client' || syncDirection === 'full') {
    if (data.sessions && data.sessions.length > 0) {
      // Filter out deleted sessions
      let sessionsToImport = data.sessions;
      try {
        const { filterDeletedSessions } = await import('./repository');
        sessionsToImport = await filterDeletedSessions(data.sessions);
      } catch (error) {
        console.error('[dexie-sync] Session filter failed:', error);
      }

      try {
        await db.sessions.bulkPut(sessionsToImport);
        console.log('[dexie-sync] Imported', sessionsToImport.length, 'sessions from Meeting');
      } catch (error) {
        console.error('[dexie-sync] Session import failed:', error);
        errors.push(`Sessions: ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    // Also import alias mappings from Meeting (for reconciliation changes)
    // Merge deletion lists from both sides (Meeting + Client)
    let mergedAliasDeletionIds: number[] = [];
    if (data.deletedAliasIds && data.deletedAliasIds.length > 0) {
      try {
        const { getDeletedAliasIds } = await import('./repository');
        const localDeletedAliasIds = await getDeletedAliasIds();
        mergedAliasDeletionIds = [...new Set([...localDeletedAliasIds, ...data.deletedAliasIds])];
        
        // Save merged deletion list
        await db.appMeta.put({
          key: 'deletedAliasIds',
          value: mergedAliasDeletionIds,
          updatedAt: new Date().toISOString(),
        });
      } catch (error) {
        console.error('[dexie-sync] Alias deletion merge failed:', error);
      }
    }

    if (data.aliasMappings && data.aliasMappings.length > 0) {
      let aliasesToImport = data.aliasMappings;
      try {
        const { filterDeletedAliasMappings } = await import('./repository');
        aliasesToImport = await filterDeletedAliasMappings(aliasesToImport);
      } catch (error) {
        console.error('[dexie-sync] Alias filter failed:', error);
      }

      try {
        await db.aliasMappings.bulkPut(aliasesToImport);
        console.log('[dexie-sync] Imported', aliasesToImport.length, 'aliases from Meeting');
      } catch (error) {
        console.error('[dexie-sync] Alias import failed:', error);
        errors.push(`Aliases: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
  }

  if (errors.length > 0) {
    console.warn('[dexie-sync] Sync completed with errors:', errors);
    throw new Error(`Sync errors: ${errors.join('; ')}`);
  }
  
  console.log('[dexie-sync] Deserialization complete');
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
 * Send session cleanup request from Client to Meeting
 * Tells Meeting which sessions can be deleted (successfully synced past sessions)
 */
export async function sendSessionCleanup(
  sessionIds: string[],
  source: 'client'
): Promise<void> {
  const message: SyncMessage = {
    type: 'SESSION_CLEANUP',
    version: 1,
    source,
    timestamp: new Date().toISOString(),
    sessionIds,
  };

  await zoomSdk.postMessage({ message: JSON.stringify(message) });
  console.log('[dexie-sync] Sent cleanup request for', sessionIds.length, 'sessions');
}

/**
 * Send cleanup acknowledgment from Meeting to Client
 */
export async function sendCleanupAck(
  sessionIds: string[],
  source: 'meeting'
): Promise<void> {
  const message: SyncMessage = {
    type: 'SYNC_ACK',
    version: 1,
    source,
    timestamp: new Date().toISOString(),
    sessionIds,
  };

  await zoomSdk.postMessage({ message: JSON.stringify(message) });
  console.log('[dexie-sync] Sent cleanup ack for', sessionIds.length, 'sessions');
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
