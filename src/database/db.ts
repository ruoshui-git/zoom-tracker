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
    super('trackerDatabase');
    this.version(3).stores({
      sessions:
        '++id, sessionId, isActive, needsExport, startedAt, endedAt, meetingUUID, meetingId, selectedProfileId',
      rosterPeople: '&personId, canonicalName, canonicalPinyin, subgroup, attendanceTier, active',
      aliasMappings: '++id, zoomName, personId, [zoomName+personId], source',
      meetingProfiles: '&id, name, active',
      appMeta: '&key',
    });
    this.version(4).stores({
      sessions:
        '++id, sessionId, isActive, needsExport, startedAt, endedAt, meetingUUID, meetingId, selectedProfileId',
      rosterPeople: '&personId, canonicalName, canonicalPinyin, subgroup, attendanceTier, active',
      aliasMappings: '++id, zoomName, personId, [zoomName+personId], source',
      meetingProfiles: '&id, name, active',
      appMeta: '&key',
    });
    this.version(5).stores({
      sessions:
        '++id, sessionId, isActive, needsExport, startedAt, endedAt, meetingUUID, meetingId, selectedProfileId',
      rosterPeople: '&personId, canonicalName, canonicalPinyin, subgroup, attendanceTier, active',
      aliasMappings: '++id, zoomName, personId, [zoomName+personId], source',
      meetingProfiles: '&id, name, active',
      appMeta: '&key',
    });
  }
}

// export const Tson = new Typeson().register({
//   TrackerAppData,
//   ZoomUser,
// });

export const db = new MySubClassedDexie();
