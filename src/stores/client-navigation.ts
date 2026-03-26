import { writable } from 'svelte/store';

export const pendingMeetingRecordDetailId = writable<number | null>(null);

export function openMeetingRecordDetail(sessionId: number) {
  pendingMeetingRecordDetailId.set(sessionId);
}

export function clearPendingMeetingRecordDetail() {
  pendingMeetingRecordDetailId.set(null);
}
