import Dexie, { type Table } from 'dexie';

import type {
  AliasMapping,
  AliasMutationOutboxItem,
  AliasMutationReviewItem,
  MeetingProfile,
  ProcessedAliasMutation,
  RosterPerson,
  SessionPolicy,
  SessionRecord,
  SessionSyncAck,
} from '../lib/models';

if (process.env.NODE_ENV !== 'production') {
  Dexie.debug = true;
}

export class MySubClassedDexie extends Dexie {
  sessions!: Table<SessionRecord>;
  rosterPeople!: Table<RosterPerson>;
  aliasMappings!: Table<AliasMapping>;
  meetingProfiles!: Table<MeetingProfile>;
  sessionPolicies!: Table<SessionPolicy>;
  aliasMutationOutbox!: Table<AliasMutationOutboxItem>;
  aliasMutationReviewItems!: Table<AliasMutationReviewItem>;
  processedAliasMutations!: Table<ProcessedAliasMutation>;
  sessionSyncAcks!: Table<SessionSyncAck>;
  appMeta!: Table<{ key: string; value: unknown; updatedAt: string }>;

  constructor() {
    // The session schema was reset for the session-participant rewrite, so a
    // fresh database name keeps old local archives from being misread.
    const isCompanionMeeting =
      import.meta.env.VITE_ZOOM_BACKEND === 'companion' &&
      new URLSearchParams(location.search).get('surface') === 'meeting';
    super(isCompanionMeeting ? 'trackerDatabaseV5-companion-meeting' : 'trackerDatabaseV5');
    this.version(1).stores({
      sessions:
        '++id, originSessionKey, sessionId, sessionRevision, recordSource, isActive, needsExport, startedAt, endedAt, meetingUUID, meetingId, selectedProfileId',
      rosterPeople: '&personId, canonicalName, pinyin, group, active',
      aliasMappings:
        '++id, zoomName, personId, [zoomName+personId], lastUsedAt',
      meetingProfiles: '&id, name, active',
      sessionPolicies:
        '&originSessionKey, effectiveDisposition, lastAcceptedRevision',
      aliasMutationOutbox: '&mutationId, status, createdAt, baseConfigVersion',
      aliasMutationReviewItems:
        '&mutationId, status, submittedAt, rejectionCode',
      processedAliasMutations: '&mutationId, processedAt',
      sessionSyncAcks:
        '&originSessionKey, ackedRevision, cleanupEligibleRevision',
      appMeta: '&key',
    });
  }
}

export const db = new MySubClassedDexie();
