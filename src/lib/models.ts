export type SessionMode = 'generic' | 'roster';

export type ParticipantLocation = 'meeting' | 'waiting-room';

export type MeetingEventType =
  | 'joinedBefore'
  | 'join'
  | 'leave'
  | 'waitingRoomJoinFromOutside'
  | 'waitingRoomJoinFromMeeting'
  | 'waitingRoomJoinedBefore'
  | 'waitingRoomLeave';

export type MatchStatus =
  | 'not-applicable'
  | 'matched'
  | 'unmatched'
  | 'ambiguous'
  | 'guest'
  | 'split';

export type LiveStatus =
  | 'present'
  | 'missing'
  | 'late'
  | 'leftEarly'
  | 'returnedAfterLongAbsence'
  | 'guest'
  | 'unmatched';

export interface ZoomParticipantRecord {
  participantUUID: string;
  screenName: string;
  screenNamePinyin: string;
  role: string;
  location: ParticipantLocation;
}

export interface SessionEvent {
  id: string;
  timestamp: string;
  type: MeetingEventType;
  participant: ZoomParticipantRecord;
}

export interface SnapshotParticipant extends ZoomParticipantRecord {
  matchedPersonId?: string;
  matchedCanonicalName?: string;
  matchStatus: MatchStatus;
}

export interface ManualSnapshot {
  id: string;
  timestamp: string;
  participants: SnapshotParticipant[];
}

export interface ReconciliationDecision {
  id: string;
  zoomName: string;
  action: 'match' | 'guest' | 'provisional' | 'split';
  personId?: string;
  canonicalName?: string;
  splitPersonIds?: string[];
  splitCanonicalNames?: string[];
  notes?: string;
  createdAt: string;
}

export interface AttendanceRow {
  entityId: string;
  participantUUID?: string;
  participantUUIDs?: string[];
  zoomName: string;
  zoomNames: string[];
  role?: string;
  personId?: string;
  canonicalName?: string;
  canonicalPinyin?: string;
  subgroup?: string;
  attendanceTier?: string;
  currentLocation?: ParticipantLocation;
  matchStatus: MatchStatus;
  isExpected: boolean;
  hasBeenSeen: boolean;
  isCurrentlyPresent: boolean;
  firstJoinAt?: string;
  lastSeenAt?: string;
  currentStatus: LiveStatus;
  wasLate: boolean;
  totalPresenceMinutes: number;
  absenceCount: number;
  sharedName: boolean;
  splitPersonIds?: string[];
  splitCanonicalNames?: string[];
  notes?: string;
}

export interface MeetingProfile {
  id: string;
  name: string;
  description?: string;
  includedSubgroups: string[];
  includedAttendanceTiers: string[];
  lateAfterMinutes: number;
  returnWindowMinutes: number;
  meetingIds: string[];
  topicKeywords: string[];
  active: boolean;
}

export interface RosterPerson {
  personId: string;
  canonicalName: string;
  canonicalPinyin: string;
  subgroup: string;
  attendanceTier: string;
  active: boolean;
  provisional?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AliasMapping {
  id?: number;
  zoomName: string;
  personId: string;
  source: 'import' | 'manual' | 'provisional' | 'session-reconciliation';
  notes: string;
  createdAt: string;
  lastUsedAt?: string;
}

export interface SessionRecord {
  id?: number;
  sessionId: string;
  startedAt: string;
  endedAt?: string;
  isActive: boolean;
  needsExport: boolean;
  mode: SessionMode;
  meetingUUID?: string;
  meetingId?: string;
  meetingTopic?: string;
  privilegeAcquiredAt: string;
  guessedProfileId?: string;
  selectedProfileId?: string;
  rawEvents: SessionEvent[];
  latestRoster: ZoomParticipantRecord[];
  manualSnapshots: ManualSnapshot[];
  reconciliationDecisions: ReconciliationDecision[];
  derivedRows: AttendanceRow[];
  exportedAt?: string;
}

export interface SessionExportBundle {
  version: 1;
  exportedAt: string;
  session: SessionRecord;
}

export interface ConfigDirtyState {
  roster: boolean;
  aliases: boolean;
  profiles: boolean;
}

export const DEFAULT_RETURN_WINDOW_MINUTES = 8;
export const DEFAULT_LATE_AFTER_MINUTES = 10;

export const DEFAULT_PROFILE: MeetingProfile = {
  id: 'default-all',
  name: '全部人员',
  description: '未选择专用会议配置时的默认设置',
  includedSubgroups: [],
  includedAttendanceTiers: [],
  lateAfterMinutes: DEFAULT_LATE_AFTER_MINUTES,
  returnWindowMinutes: DEFAULT_RETURN_WINDOW_MINUTES,
  meetingIds: [],
  topicKeywords: [],
  active: true,
};

export const DIRTY_STATE_DEFAULT: ConfigDirtyState = {
  roster: false,
  aliases: false,
  profiles: false,
};
