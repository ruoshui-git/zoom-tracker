import type { RecordedSession } from './zoom-sdk-wrapper';
import { downloadTextFile } from './file-transfer';
import { randomSuffix } from './random-id';

const SAVED_RECORDINGS_STORAGE_KEY = 'zoom-tracker.saved-recordings';

export interface SavedRecordingEntry {
  id: string;
  sessionId: string;
  savedAt: string;
  eventCount: number;
  timelineCount: number;
  context?: string;
  recording: RecordedSession;
}

function canUseLocalStorage() {
  return (
    typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'
  );
}

function readSavedRecordings(): SavedRecordingEntry[] {
  if (!canUseLocalStorage()) {
    return [];
  }

  try {
    const raw = window.localStorage.getItem(SAVED_RECORDINGS_STORAGE_KEY);
    if (!raw) {
      return [];
    }

    const parsed = JSON.parse(raw) as SavedRecordingEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error(
      '[recording-export] Failed to read saved recordings from localStorage',
      error
    );
    return [];
  }
}

function writeSavedRecordings(entries: SavedRecordingEntry[]) {
  if (!canUseLocalStorage()) {
    return;
  }

  window.localStorage.setItem(
    SAVED_RECORDINGS_STORAGE_KEY,
    JSON.stringify(entries)
  );
}

export async function downloadRecordedSession(recording: RecordedSession) {
  return downloadTextFile(
    `${recording.sessionId}.json`,
    JSON.stringify(recording, null, 2),
    'application/json;charset=utf-8'
  );
}

export function persistRecordedSession(recording: RecordedSession) {
  const entry: SavedRecordingEntry = {
    id: `saved-recording-${Date.now()}-${randomSuffix(6)}`,
    sessionId: recording.sessionId,
    savedAt: new Date().toISOString(),
    eventCount: recording.events.length,
    timelineCount: recording.timeline?.length ?? 0,
    context:
      typeof recording.metadata?.context === 'string'
        ? recording.metadata.context
        : undefined,
    recording,
  };

  const entries = readSavedRecordings();
  writeSavedRecordings([entry, ...entries]);
  return entry;
}

export function listSavedRecordedSessions() {
  return readSavedRecordings().map((entry) => ({
    id: entry.id,
    sessionId: entry.sessionId,
    savedAt: entry.savedAt,
    eventCount: entry.eventCount,
    timelineCount: entry.timelineCount,
    context: entry.context,
  }));
}

export function getSavedRecordedSession(id: string) {
  return readSavedRecordings().find((entry) => entry.id === id) ?? null;
}

export async function downloadSavedRecordedSession(id: string) {
  const entry = getSavedRecordedSession(id);
  if (!entry) {
    throw new Error(`Saved recording not found: ${id}`);
  }

  await downloadRecordedSession(entry.recording);
  return entry;
}

export function removeSavedRecordedSession(id: string) {
  const entries = readSavedRecordings();
  const nextEntries = entries.filter((entry) => entry.id !== id);
  writeSavedRecordings(nextEntries);
}

export function clearSavedRecordedSessions() {
  writeSavedRecordings([]);
}
