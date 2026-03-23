import type { MeetingEventType } from './models';

/**
 * Human-readable labels for meeting event types.
 * Used in LiveSessionDashboard and SessionRecordDisplay.
 */
export const eventTypeLabels: Record<MeetingEventType, { zh: string; en: string }> = {
  joinedBefore: { zh: '启动时已加入', en: 'Already In Meeting At Startup' },
  join: { zh: '进入会议', en: 'Joined Meeting' },
  leave: { zh: '离开会议', en: 'Left Meeting' },
  waitingRoomJoinFromOutside: { zh: '进入等候室', en: 'Entered Waiting Room' },
  waitingRoomJoinFromMeeting: { zh: '被移到等候室', en: 'Moved To Waiting Room' },
  waitingRoomJoinedBefore: { zh: '启动时已在等候室', en: 'Already In Waiting Room At Startup' },
  waitingRoomLeave: { zh: '离开等候室', en: 'Left Waiting Room' },
};
