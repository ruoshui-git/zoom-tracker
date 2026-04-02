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
const MAX_MESSAGE_SIZE = 500 * 1024;
const chunkBuffers = new Map<
  string,
  { chunks: string[]; received: boolean[]; timeoutId: number }
>();

async function sendEnvelope<T>(
  envelope: SyncEnvelope<T>
): Promise<void> {
  const messageStr = JSON.stringify(envelope);

  if (messageStr.length < MAX_MESSAGE_SIZE) {
    await zoomSdk.postMessage({ message: messageStr });
    return;
  }

  const payloadStr = JSON.stringify(envelope.payload);
  const chunkCount = Math.ceil(payloadStr.length / MAX_MESSAGE_SIZE);

  for (let index = 0; index < chunkCount; index += 1) {
    const chunkPayload = payloadStr.slice(
      index * MAX_MESSAGE_SIZE,
      (index + 1) * MAX_MESSAGE_SIZE
    );
    await zoomSdk.postMessage({
      message: JSON.stringify({
        ...envelope,
        chunkIndex: index,
        chunkCount,
        payload: chunkPayload,
      }),
    });
    await new Promise((resolve) => setTimeout(resolve, 100));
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
  await sendEnvelope({
    type: 'SESSION_UPSERT',
    version: 1,
    source,
    timestamp: new Date().toISOString(),
    payload,
  });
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
          timeoutId: window.setTimeout(() => {
            chunkBuffers.delete(bufferKey);
          }, CHUNK_TIMEOUT_MS) as number,
        };
        chunkBuffers.set(bufferKey, buffer);
      }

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
