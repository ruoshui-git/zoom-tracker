import Dexie, { type Table } from 'dexie';

import type {
  AliasMapping,
  AliasMutationOutboxItem,
  AliasMutationReviewItem,
  MeetingProfile,
  ProcessedAliasMutation,
  RosterGroup,
  RosterPerson,
  SessionPolicy,
  SessionRecord,
  SessionSyncAck,
} from '../lib/models';
import { ensureRosterGroups } from '../lib/roster-groups';

if (process.env.NODE_ENV !== 'production') {
  Dexie.debug = true;
}

export class MySubClassedDexie extends Dexie {
  sessions!: Table<SessionRecord>;
  rosterPeople!: Table<RosterPerson>;
  rosterGroups!: Table<RosterGroup>;
  aliasMappings!: Table<AliasMapping>;
  meetingProfiles!: Table<MeetingProfile>;
  sessionPolicies!: Table<SessionPolicy>;
  aliasMutationOutbox!: Table<AliasMutationOutboxItem>;
  aliasMutationReviewItems!: Table<AliasMutationReviewItem>;
  processedAliasMutations!: Table<ProcessedAliasMutation>;
  sessionSyncAcks!: Table<SessionSyncAck>;
  appMeta!: Table<{ key: string; value: unknown; updatedAt: string }>;
  readonly isCompanionMeeting: boolean;

  constructor(databaseName?: string, isCompanionMeeting =
    import.meta.env.VITE_ZOOM_BACKEND === 'companion' &&
    new URLSearchParams(globalThis.location?.search).get('surface') === 'meeting'
  ) {
    // The session schema was reset for the session-participant rewrite, so a
    // fresh database name keeps old local archives from being misread.
    super(databaseName ?? (isCompanionMeeting ? 'trackerDatabaseV5-companion-meeting' : 'trackerDatabaseV5'));
    this.isCompanionMeeting = isCompanionMeeting;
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
    this.version(2).stores({ rosterGroups: '&code' }).upgrade((tx) =>
      this.ensureGroupsOnOpen({
        rosterGroups: tx.table('rosterGroups'),
        rosterPeople: tx.table('rosterPeople'),
        meetingProfiles: tx.table('meetingProfiles'),
        appMeta: tx.table('appMeta'),
      })
    );
    this.on('ready', () => this.transaction(
      'rw', [this.rosterGroups, this.rosterPeople, this.meetingProfiles, this.appMeta],
      () => this.ensureGroupsOnOpen(this)
    ), true);
  }

  private async ensureGroupsOnOpen(
    tables: Pick<MySubClassedDexie, 'rosterGroups' | 'rosterPeople' | 'meetingProfiles' | 'appMeta'>
  ) {
    if (await ensureRosterGroups(tables) && !this.isCompanionMeeting) {
      const previous = (await tables.appMeta.get('configVersion'))?.value;
      await tables.appMeta.put({
        key: 'configVersion',
        value: (typeof previous === 'number' ? previous : 0) + 1,
        updatedAt: new Date().toISOString(),
      });
    }
  }
}

export const db = new MySubClassedDexie();
