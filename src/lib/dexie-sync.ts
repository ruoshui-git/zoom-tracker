import { zoomSdkWrapper as zoomSdk } from '../lib/zoom-sdk-wrapper';

// Transport-only sync envelope helpers.
// Directional ownership rules are enforced by callers/repository:
// - CONFIG_SNAPSHOT: client -> meeting
// - SESSION_UPSERT + ALIAS_MUTATIONS_SUBMIT: meeting -> client
// This module should not apply business policy on payload contents.

import type {
  AliasMutationMessage,
  AliasMutationResultMessage,
  ConfigSnapshotMessage,
  SessionAckMessage,
  SessionCleanupEligibleMessage,
  SessionRecord,
} from './models';

export type SyncMessageType =
  | 'SYNC_HELLO'
  | 'CONFIG_SNAPSHOT'
  | 'ALIAS_MUTATIONS_SUBMIT'
  | 'ALIAS_MUTATIONS_RESULT'
  | 'SESSION_UPSERT'
  | 'SESSION_ACK'
  | 'SESSION_CLEANUP_ELIGIBLE';

export interface SyncEnvelope<T = unknown> {
  type: SyncMessageType;
  version: 1;
  source: 'meeting' | 'client';
  timestamp: string;
  payload: T;
}

export interface SyncStatus {
  state: 'idle' | 'sending' | 'sent' | 'received' | 'error';
  lastSyncAt?: string;
  error?: string;
  peerContext?: string;
}

const CHUNK_TIMEOUT_MS = 10000;
const CHUNK_INTERVAL_MS = 100;
// Zoom drops postMessage payloads of 512KB or more, and the SDK call then times
// out after 10 seconds. The Windows client counts UTF-8 bytes after the SDK has
// JSON-encoded the message again, so measure that and stay well below the limit.
const MAX_ENCODED_BYTES = 400 * 1024;
const textEncoder = new TextEncoder();
const chunkBuffers = new Map<
  string,
  { chunks: string[]; received: boolean[]; timeoutId: number }
>();

function encodedBytes(message: string): number {
  return textEncoder.encode(JSON.stringify({ message })).length;
}

function buildChunkMessage<T>(
  envelope: SyncEnvelope<T>,
  payload: string,
  chunkIndex: number,
  chunkCount: number
): string {
  return JSON.stringify({ ...envelope, chunkIndex, chunkCount, payload });
}

function splitPayload<T>(envelope: SyncEnvelope<T>): string[] {
  const payload = JSON.stringify(envelope.payload);
  const chunks: string[] = [];
  let start = 0;
  let size = MAX_ENCODED_BYTES;

  while (start < payload.length) {
    let chunk = payload.slice(start, start + size);
    // The final count is unknown here; payload.length has at least as many digits.
    let encoded = encodedBytes(
      buildChunkMessage(envelope, chunk, chunks.length, payload.length)
    );
    while (encoded > MAX_ENCODED_BYTES) {
      size = Math.floor(chunk.length * (MAX_ENCODED_BYTES / encoded) * 0.95);
      chunk = payload.slice(start, start + size);
      encoded = encodedBytes(
        buildChunkMessage(envelope, chunk, chunks.length, payload.length)
      );
    }
    chunks.push(chunk);
    start += chunk.length;
  }

  return chunks;
}

async function sendEnvelope<T>(envelope: SyncEnvelope<T>): Promise<void> {
  const messageStr = JSON.stringify(envelope);

  if (encodedBytes(messageStr) <= MAX_ENCODED_BYTES) {
    await zoomSdk.postMessage({ message: messageStr });
    return;
  }

  const chunks = splitPayload(envelope);
  for (const [index, chunk] of chunks.entries()) {
    if (index > 0) {
      await new Promise((resolve) => setTimeout(resolve, CHUNK_INTERVAL_MS));
    }
    await zoomSdk.postMessage({
      message: buildChunkMessage(envelope, chunk, index, chunks.length),
    });
  }
}

export async function sendSyncHello(source: 'meeting' | 'client') {
  await sendEnvelope({
    type: 'SYNC_HELLO',
    version: 1,
    source,
    timestamp: new Date().toISOString(),
    payload: {},
  });
}

export async function sendConfigSnapshot(
  payload: ConfigSnapshotMessage,
  source: 'client'
) {
  await sendEnvelope({
    type: 'CONFIG_SNAPSHOT',
    version: 1,
    source,
    timestamp: new Date().toISOString(),
    payload,
  });
}

export async function sendAliasMutations(
  payload: AliasMutationMessage[],
  source: 'meeting'
) {
  await sendEnvelope({
    type: 'ALIAS_MUTATIONS_SUBMIT',
    version: 1,
    source,
    timestamp: new Date().toISOString(),
    payload,
  });
}

export async function sendAliasMutationResults(
  payload: AliasMutationResultMessage[],
  source: 'client'
) {
  await sendEnvelope({
    type: 'ALIAS_MUTATIONS_RESULT',
    version: 1,
    source,
    timestamp: new Date().toISOString(),
    payload,
  });
}

export async function sendSessionUpserts(
  payload: SessionRecord[],
  source: 'meeting'
) {
  // One record per envelope, newest first, so Main can store and acknowledge
  // each one even if Zoom closes the connection partway through. A live record
  // goes last because Main reads its live status from the latest envelope.
  const ordered = [...payload].sort(
    (left, right) =>
      Number(left.isActive) - Number(right.isActive) ||
      right.startedAt.localeCompare(left.startedAt)
  );
  for (const session of ordered) {
    await sendEnvelope({
      type: 'SESSION_UPSERT',
      version: 1,
      source,
      timestamp: new Date().toISOString(),
      payload: [session],
    });
  }
}

export async function sendSessionAcks(
  payload: SessionAckMessage[],
  source: 'client'
) {
  await sendEnvelope({
    type: 'SESSION_ACK',
    version: 1,
    source,
    timestamp: new Date().toISOString(),
    payload,
  });
}

export async function sendCleanupEligible(
  payload: SessionCleanupEligibleMessage[],
  source: 'client'
) {
  await sendEnvelope({
    type: 'SESSION_CLEANUP_ELIGIBLE',
    version: 1,
    source,
    timestamp: new Date().toISOString(),
    payload,
  });
}

export function parseSyncMessage(message: string): SyncEnvelope | null {
  try {
    const parsed = JSON.parse(message) as SyncEnvelope & {
      chunkIndex?: number;
      chunkCount?: number;
      payload: unknown;
    };

    if (parsed.chunkIndex !== undefined && parsed.chunkCount !== undefined) {
      const bufferKey = `${parsed.type}-${parsed.source}-${parsed.timestamp}`;
      let buffer = chunkBuffers.get(bufferKey);
      if (!buffer) {
        buffer = {
          chunks: new Array(parsed.chunkCount),
          received: new Array(parsed.chunkCount).fill(false),
          timeoutId: 0,
        };
        chunkBuffers.set(bufferKey, buffer);
      }

      // Large records take many chunks, so give up only when they stop coming.
      clearTimeout(buffer.timeoutId);
      buffer.timeoutId = window.setTimeout(() => {
        chunkBuffers.delete(bufferKey);
      }, CHUNK_TIMEOUT_MS) as number;

      buffer.chunks[parsed.chunkIndex] = String(parsed.payload);
      buffer.received[parsed.chunkIndex] = true;

      if (!buffer.received.every(Boolean)) {
        return null;
      }

      clearTimeout(buffer.timeoutId);
      chunkBuffers.delete(bufferKey);

      return {
        ...parsed,
        payload: JSON.parse(buffer.chunks.join('')),
      };
    }

    if (
      parsed.version === 1 &&
      parsed.timestamp &&
      parsed.type &&
      parsed.source
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}
