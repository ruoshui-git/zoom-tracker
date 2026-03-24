import Dexie, { type Table } from 'dexie';

import type {
  AliasMapping,
  MeetingProfile,
  RosterPerson,
  SessionRecord,
} from '../lib/models';

if (process.env.NODE_ENV !== 'production') {
  Dexie.debug = true;
}

export class MySubClassedDexie extends Dexie {
  sessions!: Table<SessionRecord>;
  rosterPeople!: Table<RosterPerson>;
  aliasMappings!: Table<AliasMapping>;
  meetingProfiles!: Table<MeetingProfile>;
  appMeta!: Table<{ key: string; value: unknown; updatedAt: string }>;

  constructor() {
    super('trackerDatabaseV3');
    this.version(1).stores({
      sessions:
        '++id, sessionId, isActive, needsExport, startedAt, endedAt, meetingUUID, meetingId, selectedProfileId',
      rosterPeople: '&personId, canonicalName, pinyin, group, attendanceLevel, active',
      aliasMappings: '++id, zoomName, personId, [zoomName+personId], lastUsedAt',
      meetingProfiles: '&id, name, active',
      appMeta: '&key',
    });
  }
}

export const db = new MySubClassedDexie();
