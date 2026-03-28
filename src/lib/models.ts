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
  matchedPersonId?: number;
  matchedCanonicalName?: string;
  matchStatus: MatchStatus;
}

export interface ManualSnapshot {
  id: string;
  timestamp: string;
  participants: SnapshotParticipant[];
}

// Raise hand tracking types (separate from ManualSnapshot)
export interface RaiseHandEntry {
  id: string;
  participantUUID: string;
  screenName: string;
  timestamp: string;  // SDK timestamp (seconds precision)
  action: 'raise' | 'lower';
  sequence: number;  // Monotonic sequence number for stable ordering
  receivedAt: number;  // JavaScript timestamp (ms precision) when event was received
}

export interface RaiseHandCapture {
  id: string;
  timestamp: string;
  participantUUIDs: string[];
  screenNames: string[];
  totalCount: number;
}

export interface ReconciliationDecision {
  id: string;
  zoomName: string;
  action: 'match' | 'guest' | 'provisional' | 'split';
  personId?: number;
  canonicalName?: string;
  splitPersonIds?: number[];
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
  personId?: number;
  canonicalName?: string;
  pinyin?: string;
  group?: string;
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
  splitPersonIds?: number[];
  splitCanonicalNames?: string[];
  notes?: string;
}

export interface MeetingProfile {
  id: string;
  name: string;
  description?: string;
  includedSubgroups: string[];
  lateAfterMinutes: number;
  returnWindowMinutes: number;
  meetingIds: string[];
  topicKeywords: string[];
  specialParticipants: string[];
  blacklist: string[];
  groupSortOrder?: string[];  // Optional ordered list of group names/patterns for sorting
  active: boolean;
  isDefault?: boolean;  // Marks the default profile (cannot be deleted)
}

export interface RosterPerson {
  personId: number;
  canonicalName: string;
  pinyin: string;
  group: string;
  active: boolean;
  provisional?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AliasMapping {
  id?: number;
  zoomName: string;
  personId: number;
  notes: string;
  lastUsedAt?: string;
}

export type SessionRecordSource = 'meeting_live' | 'main_import' | 'main_restore';

export type SessionDisposition =
  | 'accepted'
  | 'suppressed'
  | 'imported_authoritative';

export type AliasMutationStatus =
  | 'pending'
  | 'submitted'
  | 'committed'
  | 'rejected';

export type AliasMutationReviewStatus =
  | 'pending_review'
  | 'approved'
  | 'dismissed';

export interface SessionRecord {
  id?: number;
  sessionId: string;
  originSessionKey: string;
  sessionRevision: number;
  recordSource: SessionRecordSource;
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
  raiseHandEntries: RaiseHandEntry[];
  raiseHandCaptures: RaiseHandCapture[];
  lastSubmittedAt?: string;
  
  // Session-specific attendance settings (copied from profile at bootstrap, can be customized per session)
  lateThresholdMinutes: number;
  returnWindowMinutes: number;
}

export interface SessionExportBundle {
  version: 1;
  exportedAt: string;
  session: SessionRecord;
}

export interface SessionPolicy {
  originSessionKey: string;
  effectiveDisposition: SessionDisposition;
  lastAcceptedRevision: number;
  blockedReason?: string;
  updatedAt: string;
}

export interface SessionSyncAck {
  originSessionKey: string;
  ackedRevision: number;
  cleanupEligibleRevision?: number;
  updatedAt: string;
}

export interface AliasMutationOutboxItem {
  mutationId: string;
  zoomName: string;
  personId: number;
  notes: string;
  baseConfigVersion: number;
  createdAt: string;
  status: AliasMutationStatus;
  submittedAt?: string;
  resolvedAt?: string;
  rejectionCode?: string;
  rejectionMessage?: string;
}

export interface AliasMutationReviewItem {
  mutationId: string;
  sourceClient: 'meeting';
  zoomName: string;
  personId: number;
  notes: string;
  baseConfigVersion: number;
  submittedAt: string;
  status: AliasMutationReviewStatus;
  rejectionCode: string;
  rejectionMessage: string;
  reviewedAt?: string;
}

export interface ProcessedAliasMutation {
  mutationId: string;
  processedAt: string;
}

export interface ConfigSnapshotMessage {
  configVersion: number;
  rosterPeople: RosterPerson[];
  aliasMappings: AliasMapping[];
  meetingProfiles: MeetingProfile[];
}

export interface AliasMutationMessage {
  mutationId: string;
  zoomName: string;
  personId: number;
  notes: string;
  baseConfigVersion: number;
  createdAt: string;
}

export interface AliasMutationResultMessage {
  mutationId: string;
  status: 'committed' | 'rejected';
  configVersionAfterCommit?: number;
  rejectionCode?: string;
  rejectionMessage?: string;
}

export interface SessionUpsertMessage {
  session: SessionRecord;
}

export interface SessionAckMessage {
  originSessionKey: string;
  ackedRevision: number;
}

export interface SessionCleanupEligibleMessage {
  originSessionKey: string;
  ackedRevision: number;
}

export interface ConfigDirtyState {
  roster: boolean;
  aliases: boolean;
  profiles: boolean;
}

export const DEFAULT_RETURN_WINDOW_MINUTES = 8;
export const DEFAULT_LATE_AFTER_MINUTES = 10;

export const FACTORY_DEFAULT_PROFILE: MeetingProfile = {
  id: 'default-all',
  name: 'Default Meeting Profile/默认会议设置',
  description: '系统默认配置',
  includedSubgroups: [],
  lateAfterMinutes: DEFAULT_LATE_AFTER_MINUTES,
  returnWindowMinutes: DEFAULT_RETURN_WINDOW_MINUTES,
  meetingIds: [],
  topicKeywords: [],
  specialParticipants: [],
  blacklist: [],
  groupSortOrder: [],
  active: true,
  isDefault: true,
};

export const DIRTY_STATE_DEFAULT: ConfigDirtyState = {
  roster: false,
  aliases: false,
  profiles: false,
};
