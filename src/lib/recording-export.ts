import type { RecordedSession } from './zoom-sdk-wrapper';
import { downloadTextFile } from './file-transfer';

export async function downloadRecordedSession(recording: RecordedSession) {
  return downloadTextFile(
    `${recording.sessionId}.json`,
    JSON.stringify(recording, null, 2),
    'application/json;charset=utf-8'
  );
}
