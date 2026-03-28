import { describe, expect, it } from 'vitest';

import { prepareExampleConfigSeed } from './example-config-seed';
import type { AliasMapping, MeetingProfile, RosterPerson } from './models';

function makeRosterPerson(
  personId: number,
  canonicalName: string
): RosterPerson {
  return {
    personId,
    canonicalName,
    pinyin: canonicalName.toLowerCase().replace(/\s+/g, ''),
    group: 'Existing',
    active: true,
    createdAt: '2026-03-28T00:00:00.000Z',
    updatedAt: '2026-03-28T00:00:00.000Z',
  };
}

function makeAlias(zoomName: string, personId: number): AliasMapping {
  return {
    id: personId,
    zoomName,
    personId,
    notes: '',
  };
}

function makeProfile(id: string): MeetingProfile {
  return {
    id,
    name: id,
    description: 'Existing',
    includedSubgroups: [],
    lateAfterMinutes: 10,
    returnWindowMinutes: 8,
    meetingIds: [],
    topicKeywords: [],
    specialParticipants: [],
    blacklist: [],
    groupSortOrder: [],
    active: true,
    isDefault: false,
  };
}

describe('prepareExampleConfigSeed', () => {
  it('prepares the English example dataset with fresh numeric personIds', () => {
    const seed = prepareExampleConfigSeed({
      language: 'en',
      existingRoster: [],
      existingAliases: [],
      existingProfiles: [makeProfile('default-all')],
      nextRosterPersonId: 21,
      now: '2026-03-28T09:00:00.000Z',
    });

    expect(seed.rosterPeople).toHaveLength(12);
    expect(seed.aliasMappings).toHaveLength(12);
    expect(seed.meetingProfiles).toHaveLength(4);
    expect(seed.rosterPeople[0]?.personId).toBe(21);
    expect(seed.rosterPeople.at(-1)?.personId).toBe(32);
    expect(seed.nextRosterPersonId).toBe(33);
    expect(seed.aliasMappings[0]?.personId).toBe(21);
  });

  it('prepares the Chinese example dataset with translated content', () => {
    const seed = prepareExampleConfigSeed({
      language: 'zh-CN',
      existingRoster: [],
      existingAliases: [],
      existingProfiles: [makeProfile('default-all')],
      nextRosterPersonId: 1,
      now: '2026-03-28T09:00:00.000Z',
    });

    expect(seed.rosterPeople.some((person) => person.canonicalName === '王晓彤')).toBe(
      true
    );
    expect(
      seed.meetingProfiles.some((profile) => profile.name === '我的个人会议')
    ).toBe(true);
  });

  it('aborts when an example canonical name conflicts with the existing roster', () => {
    expect(() =>
      prepareExampleConfigSeed({
        language: 'en',
        existingRoster: [makeRosterPerson(1, 'Emma Reed')],
        existingAliases: [],
        existingProfiles: [makeProfile('default-all')],
        nextRosterPersonId: 2,
        now: '2026-03-28T09:00:00.000Z',
      })
    ).toThrow('conflicts with existing roster data');
  });

  it('aborts when an example alias conflicts with existing alias data', () => {
    expect(() =>
      prepareExampleConfigSeed({
        language: 'en',
        existingRoster: [makeRosterPerson(1, 'Existing Person')],
        existingAliases: [makeAlias('Emma R. (Laptop)', 1)],
        existingProfiles: [makeProfile('default-all')],
        nextRosterPersonId: 2,
        now: '2026-03-28T09:00:00.000Z',
      })
    ).toThrow('conflicts with existing Zoom name matching');
  });

  it('aborts when an example profile id already exists', () => {
    expect(() =>
      prepareExampleConfigSeed({
        language: 'en',
        existingRoster: [],
        existingAliases: [],
        existingProfiles: [
          makeProfile('default-all'),
          makeProfile('example-staff-meetings'),
        ],
        nextRosterPersonId: 1,
        now: '2026-03-28T09:00:00.000Z',
      })
    ).toThrow('already exists');
  });
});
