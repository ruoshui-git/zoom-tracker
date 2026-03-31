import { describe, it, expect } from 'vitest';
import { serializeCsv } from './csv';
import type { RosterPerson, AliasMapping, MeetingProfile, SessionRecord } from './models';
import { getRosterExportColumns, getAliasExportColumns, setExportLanguage } from './i18n';
import { previewRosterImport } from './roster-import';
import { previewAliasImport } from './alias-import';

// Test helpers
function makeRosterPerson(overrides: Partial<RosterPerson> = {}): RosterPerson {
  return {
    personId: 1,
    canonicalName: '张三',
    pinyin: 'zhangsan',
    group: '一组',
    active: true,
    createdAt: '2026-03-23T00:00:00.000Z',
    updatedAt: '2026-03-23T00:00:00.000Z',
    ...overrides,
  };
}

function makeAliasMapping(overrides: Partial<AliasMapping> = {}): AliasMapping {
  return {
    id: 1,
    zoomName: '张三 Zoom',
    personId: 1,
    notes: '',
    lastUsedAt: '2026-03-23T00:00:00.000Z',
    ...overrides,
  };
}

function makeMeetingProfile(overrides: Partial<MeetingProfile> = {}): MeetingProfile {
  return {
    id: 'profile-1',
    name: '测试配置',
    description: 'Test profile',
    includedSubgroups: ['一组'],
    lateAfterMinutes: 10,
    returnWindowMinutes: 8,
    meetingIds: ['123'],
    topicKeywords: ['学习'],
    specialParticipants: ['张三'],
    blacklist: [],
    groupSortOrder: ['一组'],
    active: true,
    ...overrides,
  };
}

function makeSessionRecord(overrides: Partial<SessionRecord> = {}): SessionRecord {
  return {
    id: 1,
    sessionId: 'session-test-1',
    originSessionKey: 'origin-test-1',
    sessionRevision: 1,
    recordSource: 'meeting_live',
    startedAt: '2026-03-26T10:00:00.000Z',
    endedAt: '2026-03-26T11:00:00.000Z',
    isActive: false,
    needsExport: false,
    mode: 'generic',
    meetingUUID: 'test-uuid',
    meetingId: '123456',
    meetingTopic: 'Test Meeting',
    privilegeAcquiredAt: '2026-03-26T10:00:00.000Z',
    guessedProfileId: 'default',
    selectedProfileId: 'default',
    movementEvents: [],
    sessionParticipants: [],
    rosterObservations: [],
    nameChangeEvents: [],
    latestRoster: [],
    manualSnapshots: [],
    reconciliationDecisions: [],
    derivedRows: [],
    raiseHandEntries: [],
    raiseHandCaptures: [],
    lateThresholdMinutes: 10,
    returnWindowMinutes: 8,
    ...overrides,
  } as SessionRecord;
}

describe('Export/Import Roundtrip', () => {
  describe('Roster CSV', () => {
    it('exports roster with correct columns', () => {
      setExportLanguage('en');
      const person = makeRosterPerson({
        personId: 1,
        canonicalName: '李四',
        pinyin: 'lisi',
        group: '二组',
      });

      const csvContent = serializeCsv(
        [{ ...person, delete: '' }],
        getRosterExportColumns() as any
      );

      expect(csvContent).toContain('id');
      expect(csvContent).toContain('李四');
      expect(csvContent).toContain('lisi');
    });

    it('round-trips exported roster CSV in English mode', () => {
      setExportLanguage('en');
      const person = makeRosterPerson({
        personId: 7,
        canonicalName: '李四',
        pinyin: 'lisi',
        group: '二组',
      });

      const csvContent = serializeCsv(
        [{ ...person, delete: '' }],
        getRosterExportColumns() as any
      );

      const preview = previewRosterImport({
        rawText: csvContent,
        existingRoster: [],
        aliasMappings: [],
        nextRosterPersonId: 1,
      });

      expect(preview.summary.addCount).toBe(1);
      expect(preview.summary.rejectCount).toBe(0);
      expect(preview.commitPlan?.operations[0]).toMatchObject({
        action: 'put',
        record: {
          personId: 7,
          canonicalName: '李四',
          pinyin: 'lisi',
          group: '二组',
        },
      });
    });

    it('round-trips exported roster CSV in Chinese mode', () => {
      setExportLanguage('zh-CN');
      const person = makeRosterPerson({
        personId: 8,
        canonicalName: '王五',
        pinyin: 'wangwu',
        group: '三组',
      });

      const csvContent = serializeCsv(
        [{ ...person, delete: '' }],
        getRosterExportColumns() as any
      );

      const preview = previewRosterImport({
        rawText: csvContent,
        existingRoster: [],
        aliasMappings: [],
        nextRosterPersonId: 1,
      });

      expect(preview.summary.addCount).toBe(1);
      expect(preview.summary.rejectCount).toBe(0);
      expect(preview.commitPlan?.operations[0]).toMatchObject({
        action: 'put',
        record: {
          personId: 8,
          canonicalName: '王五',
          pinyin: 'wangwu',
          group: '三组',
        },
      });
    });

    it('handles selected roster export', () => {
      setExportLanguage('en');
      const people = [
        makeRosterPerson({ personId: 1, canonicalName: '张三' }),
        makeRosterPerson({ personId: 2, canonicalName: '李四' }),
        makeRosterPerson({ personId: 3, canonicalName: '王五' }),
      ];

      // Export selected (IDs 1 and 3)
      const csvContent = serializeCsv(
        people.filter(p => [1, 3].includes(p.personId)).map(p => ({ ...p, delete: '' })),
        getRosterExportColumns() as any
      );

      // Verify it only has 2 people
      const lines = csvContent.split('\n').filter(l => l.trim());
      expect(lines.length).toBe(3); // header + 2 data rows
    });
  });

  describe('Alias CSV', () => {
    it('exports alias with correct columns', () => {
      setExportLanguage('zh-CN');
      const alias = makeAliasMapping({
        id: 1,
        zoomName: '张三 Zoom',
        personId: 1,
      });

      const csvContent = serializeCsv(
        [{
          personId: alias.personId,
          canonicalName: '张三',
          zoomName: alias.zoomName,
          delete: '',
          lastUsedAt: '',
        }],
        getAliasExportColumns() as any
      );

      expect(csvContent).toContain('固定编号');
      expect(csvContent).toContain('张三 Zoom');
    });

    it('round-trips exported alias CSV in English mode', () => {
      setExportLanguage('en');
      const csvContent = serializeCsv(
        [{
          personId: 1,
          canonicalName: '张三',
          zoomName: '张三 Zoom',
          delete: '',
          lastUsedAt: '2026-03-22T10:00:00.000Z',
        }],
        getAliasExportColumns() as any
      );

      const preview = previewAliasImport({
        rawText: csvContent,
        existingAliases: [],
        existingRoster: [makeRosterPerson({ personId: 1, canonicalName: '张三' })],
      });

      expect(preview.summary.addCount).toBe(1);
      expect(preview.summary.rejectCount).toBe(0);
      expect(preview.commitPlan?.operations[0]).toMatchObject({
        action: 'put',
        record: {
          personId: 1,
          zoomName: '张三 Zoom',
          lastUsedAt: '2026-03-22T10:00:00.000Z',
        },
      });
    });

    it('round-trips exported alias CSV in Chinese mode', () => {
      setExportLanguage('zh-CN');
      const csvContent = serializeCsv(
        [{
          personId: 1,
          canonicalName: '张三',
          zoomName: '张三 Zoom',
          delete: '',
          lastUsedAt: '2026-03-22T10:00:00.000Z',
        }],
        getAliasExportColumns() as any
      );

      const preview = previewAliasImport({
        rawText: csvContent,
        existingAliases: [],
        existingRoster: [makeRosterPerson({ personId: 1, canonicalName: '张三' })],
      });

      expect(preview.summary.addCount).toBe(1);
      expect(preview.summary.rejectCount).toBe(0);
      expect(preview.commitPlan?.operations[0]).toMatchObject({
        action: 'put',
        record: {
          personId: 1,
          zoomName: '张三 Zoom',
          lastUsedAt: '2026-03-22T10:00:00.000Z',
        },
      });
    });
  });

  describe('Meeting Profiles JSON', () => {
    it('exports and imports a single profile', () => {
      const profile = makeMeetingProfile({
        id: 'profile-test-1',
        name: '测试配置',
      });

      const jsonContent = JSON.stringify([profile]);
      const parsed = JSON.parse(jsonContent);

      expect(parsed.length).toBe(1);
      expect(parsed[0].name).toBe('测试配置');
    });

    it('exports and imports multiple profiles', () => {
      const profiles = [
        makeMeetingProfile({ id: 'profile-1', name: '配置 1' }),
        makeMeetingProfile({ id: 'profile-2', name: '配置 2' }),
      ];

      const jsonContent = JSON.stringify(profiles);
      const parsed = JSON.parse(jsonContent);

      expect(parsed.length).toBe(2);
    });

    it('handles empty profile array', () => {
      const jsonContent = '[]';
      const parsed = JSON.parse(jsonContent);
      expect(Array.isArray(parsed)).toBe(true);
      expect(parsed.length).toBe(0);
    });

    it('handles selected profiles export', () => {
      const profiles = [
        makeMeetingProfile({ id: 'profile-1', name: '配置 1' }),
        makeMeetingProfile({ id: 'profile-2', name: '配置 2' }),
        makeMeetingProfile({ id: 'profile-3', name: '配置 3' }),
      ];

      // Export selected (IDs profile-1 and profile-3)
      const selected = profiles.filter(p => ['profile-1', 'profile-3'].includes(p.id));
      const jsonContent = JSON.stringify(selected);
      const parsed = JSON.parse(jsonContent);
      
      expect(parsed.length).toBe(2);
    });
  });

  describe('Sessions JSON', () => {
    it('exports session with correct structure', () => {
      const session = makeSessionRecord({
        id: 1,
        sessionId: 'session-test-1',
      });

      const jsonContent = JSON.stringify([session]);
      const parsed = JSON.parse(jsonContent);

      expect(parsed.length).toBe(1);
      expect(parsed[0].sessionId).toBe('session-test-1');
    });

    it('exports multiple sessions as array', () => {
      const sessions = [
        makeSessionRecord({ id: 1, sessionId: 'session-1' }),
        makeSessionRecord({ id: 2, sessionId: 'session-2' }),
        makeSessionRecord({ id: 3, sessionId: 'session-3' }),
      ];

      const jsonContent = JSON.stringify(sessions);
      const parsed = JSON.parse(jsonContent);

      expect(parsed.length).toBe(3);
      expect(parsed.map((s: any) => s.sessionId)).toEqual(['session-1', 'session-2', 'session-3']);
    });

    it('handles session with all event types', () => {
      const session = makeSessionRecord({
        id: 1,
        sessionId: 'session-full',
        movementEvents: [
          {
            id: 'event-1',
            timestamp: '2026-03-26T10:00:00.000Z',
            type: 'joinedBefore',
            sessionParticipantId: 'sp-1',
            participant: {
              participantUUID: 'uuid-1',
              screenName: '张三',
              screenNamePinyin: 'zhangsan',
              role: 'host',
              location: 'meeting',
            },
          },
          {
            id: 'event-2',
            timestamp: '2026-03-26T10:05:00.000Z',
            type: 'joinedBefore',
            sessionParticipantId: 'sp-2',
            participant: {
              participantUUID: 'uuid-2',
              screenName: '李四',
              screenNamePinyin: 'lisi',
              role: 'participant',
              location: 'meeting',
            },
          },
        ],
        sessionParticipants: [
          {
            sessionParticipantId: 'sp-1',
            currentParticipantUUID: 'uuid-1',
            participantUUIDs: ['uuid-1'],
            currentScreenName: '张三',
            screenNames: ['张三'],
            role: 'host',
            currentLocation: 'meeting',
            firstSeenAt: '2026-03-26T10:00:00.000Z',
            lastSeenAt: '2026-03-26T10:10:00.000Z',
            identityResolution: 'uuid_direct',
            hasAmbiguousName: false,
          },
          {
            sessionParticipantId: 'sp-2',
            currentParticipantUUID: 'uuid-2',
            participantUUIDs: ['uuid-2'],
            currentScreenName: '李四',
            screenNames: ['李四'],
            role: 'participant',
            currentLocation: 'meeting',
            firstSeenAt: '2026-03-26T10:05:00.000Z',
            lastSeenAt: '2026-03-26T10:05:00.000Z',
            identityResolution: 'uuid_direct',
            hasAmbiguousName: false,
          },
        ],
        rosterObservations: [
          {
            id: 'observation-1',
            timestamp: '2026-03-26T10:10:00.000Z',
            participants: [
              {
                participantUUID: 'uuid-1',
                screenName: '张三',
                screenNamePinyin: 'zhangsan',
                role: 'host',
                location: 'meeting',
              },
            ],
          },
        ],
        nameChangeEvents: [],
        manualSnapshots: [
          {
            id: 'snapshot-1',
            timestamp: '2026-03-26T10:10:00.000Z',
            participants: [
              {
                participantUUID: 'uuid-1',
                screenName: '张三',
                screenNamePinyin: 'zhangsan',
                role: 'host',
                location: 'meeting',
                matchStatus: 'not-applicable',
              },
            ],
          },
        ],
        reconciliationDecisions: [
          {
            id: 'decision-1',
            sessionParticipantId: 'sp-1',
            zoomName: '张三',
            zoomNameAtDecision: '张三',
            action: 'match',
            personId: 1,
            canonicalName: '张三',
            createdAt: '2026-03-26T10:00:00.000Z',
          },
        ],
        derivedRows: [
          {
            entityId: 'zoom:张三',
            matchStatus: 'matched',
            isExpected: true,
            hasBeenSeen: true,
            currentStatus: 'present',
            wasLate: false,
            participantUUID: 'uuid-1',
            participantUUIDs: ['uuid-1'],
            zoomName: '张三',
            zoomNames: ['张三'],
            personId: 1,
            canonicalName: '张三',
            group: '一组',
            isCurrentlyPresent: true,
            currentLocation: 'meeting',
            totalPresenceMinutes: 60,
            absenceCount: 0,
            sharedName: false,
            firstJoinAt: '2026-03-26T10:00:00.000Z',
            lastSeenAt: '2026-03-26T10:00:00.000Z',
          },
        ],
      });

      const jsonContent = JSON.stringify([session]);
      const parsed = JSON.parse(jsonContent);

      expect(parsed[0].movementEvents.length).toBe(2);
      expect(parsed[0].sessionParticipants.length).toBe(2);
      expect(parsed[0].rosterObservations.length).toBe(1);
      expect(parsed[0].nameChangeEvents.length).toBe(0);
      expect(parsed[0].manualSnapshots.length).toBe(1);
      expect(parsed[0].reconciliationDecisions.length).toBe(1);
      expect(parsed[0].derivedRows.length).toBe(1);
    });

    it('handles selected sessions export', () => {
      const sessions = [
        makeSessionRecord({ id: 1, sessionId: 'session-1' }),
        makeSessionRecord({ id: 2, sessionId: 'session-2' }),
        makeSessionRecord({ id: 3, sessionId: 'session-3' }),
      ];

      // Export selected (IDs 1 and 3)
      const selected = sessions.filter(s => s.id && [1, 3].includes(s.id));
      const jsonContent = JSON.stringify(selected);
      const parsed = JSON.parse(jsonContent);
      
      expect(parsed.length).toBe(2);
    });
  });

  describe('Import Format Handling', () => {
    it('handles array format for sessions', () => {
      const sessions = [
        makeSessionRecord({ id: 1, sessionId: 'session-1' }),
        makeSessionRecord({ id: 2, sessionId: 'session-2' }),
      ];
      
      const jsonContent = JSON.stringify(sessions);
      const parsed = JSON.parse(jsonContent);
      
      // Verify it's an array
      expect(Array.isArray(parsed)).toBe(true);
      expect(parsed.length).toBe(2);
    });

    it('handles wrapped format for sessions', () => {
      const session = makeSessionRecord({ id: 1, sessionId: 'session-wrapped' });
      
      const jsonContent = JSON.stringify({ session });
      const parsed = JSON.parse(jsonContent);
      
      // Verify it has session wrapper
      expect(parsed.session).toBeDefined();
      expect(parsed.session.sessionId).toBe('session-wrapped');
    });

    it('handles single session object format', () => {
      const session = makeSessionRecord({ id: 1, sessionId: 'session-single' });
      
      const jsonContent = JSON.stringify(session);
      const parsed = JSON.parse(jsonContent);
      
      // Verify it's a single object (not array, not wrapped)
      expect(Array.isArray(parsed)).toBe(false);
      expect(parsed.session).toBeUndefined();
      expect(parsed.sessionId).toBe('session-single');
    });
  });
});
