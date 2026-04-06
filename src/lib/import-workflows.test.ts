import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { db } from '../database/db';
import { setUiLanguage } from './i18n-core';
import type {
  AliasMapping,
  MeetingProfile,
  RosterPerson,
  SessionRecord,
} from './models';
import {
  commitAppDataRestore,
  commitConfigImportText,
  commitSessionImport,
  type AppDataBackup,
  previewAppDataRestore,
  previewConfigImportText,
  previewSessionBundles,
} from './repository';

function makeRosterPerson(overrides: Partial<RosterPerson> = {}): RosterPerson {
  return {
    personId: 1,
    canonicalName: '张三',
    pinyin: 'zhangsan',
    group: '一组',
    active: true,
    createdAt: '2026-03-31T00:00:00.000Z',
    updatedAt: '2026-03-31T00:00:00.000Z',
    ...overrides,
  };
}

function makeAliasMapping(overrides: Partial<AliasMapping> = {}): AliasMapping {
  return {
    id: 1,
    zoomName: '张三 Zoom',
    personId: 1,
    notes: '',
    lastUsedAt: '2026-03-31T00:00:00.000Z',
    ...overrides,
  };
}

function makeMeetingProfile(
  overrides: Partial<MeetingProfile> = {}
): MeetingProfile {
  return {
    id: 'profile-1',
    name: '测试配置',
    description: 'Test profile',
    includedSubgroups: ['一组'],
    lateAfterMinutes: 10,
    returnWindowMinutes: 8,
    meetingIds: ['123456'],
    topicKeywords: ['学习'],
    specialParticipants: ['张三'],
    blacklist: ['不参与'],
    groupSortOrder: ['一组'],
    active: true,
    ...overrides,
  };
}

function makeSessionRecord(
  overrides: Partial<SessionRecord> = {}
): SessionRecord {
  return {
    id: 1,
    sessionId: 'session-test-1',
    originSessionKey: 'origin-test-1',
    sessionRevision: 1,
    recordSource: 'meeting_live',
    startedAt: '2026-03-31T10:00:00.000Z',
    endedAt: '2026-03-31T11:00:00.000Z',
    isActive: false,
    needsExport: false,
    mode: 'generic',
    meetingUUID: 'meeting-uuid-1',
    meetingId: '123456789',
    meetingTopic: 'Test Meeting',
    privilegeAcquiredAt: '2026-03-31T10:00:00.000Z',
    guessedProfileId: 'default-all',
    selectedProfileId: 'default-all',
    movementEvents: [
      {
        id: 'move-1',
        timestamp: '2026-03-31T10:00:00.000Z',
        type: 'joinedBefore',
        sessionParticipantId: 'participant-1',
        participant: {
          participantUUID: 'uuid-1',
          screenName: '张三',
          screenNamePinyin: 'zhangsan',
          role: 'participant',
          location: 'meeting',
        },
      },
    ],
    sessionParticipants: [
      {
        sessionParticipantId: 'participant-1',
        currentParticipantUUID: 'uuid-1',
        participantUUIDs: ['uuid-1'],
        currentScreenName: '张三',
        screenNames: ['张三'],
        role: 'participant',
        currentLocation: 'meeting',
        firstSeenAt: '2026-03-31T10:00:00.000Z',
        identityResolution: 'new_identity',
        hasAmbiguousName: false,
      },
    ],
    rosterObservations: [],
    nameChangeEvents: [],
    latestRoster: [],
    manualSnapshots: [
      {
        id: 'snapshot-1',
        timestamp: '2026-03-31T10:05:00.000Z',
        participants: [
          {
            participantUUID: 'uuid-1',
            screenName: '张三',
            screenNamePinyin: 'zhangsan',
            role: 'participant',
            location: 'meeting',
            matchStatus: 'unmatched',
          },
        ],
      },
    ],
    reconciliationDecisions: [],
    derivedRows: [],
    raiseHandEntries: [],
    raiseHandCaptures: [],
    selectedIncludedSubgroups: [],
    selectedGroupSortOrder: [],
    lateThresholdMinutes: 10,
    returnWindowMinutes: 8,
    ...overrides,
  } as SessionRecord;
}

async function clearDb() {
  await Promise.all([
    db.sessions.clear(),
    db.sessionPolicies.clear(),
    db.rosterPeople.clear(),
    db.aliasMappings.clear(),
    db.meetingProfiles.clear(),
    db.aliasMutationOutbox.clear(),
    db.aliasMutationReviewItems.clear(),
    db.processedAliasMutations.clear(),
    db.sessionSyncAcks.clear(),
    db.appMeta.clear(),
  ]);
}

describe('Import workflow repository flows', () => {
  beforeEach(async () => {
    setUiLanguage('en');
    await clearDb();
  });

  afterEach(async () => {
    setUiLanguage('en');
    vi.restoreAllMocks();
    await clearDb();
  });

  afterAll(() => {
    db.close();
  });

  it('updates an existing session import by originSessionKey and preserves imported authority', async () => {
    const existing = makeSessionRecord({
      id: 101,
      originSessionKey: 'origin-shared',
      meetingTopic: 'Old Topic',
      sessionRevision: 1,
      recordSource: 'main_import',
    });
    await db.sessions.add(existing);

    const imported = makeSessionRecord({
      originSessionKey: 'origin-shared',
      sessionId: 'session-updated',
      meetingTopic: 'Updated Topic',
      sessionRevision: 4,
      recordSource: 'meeting_live',
      manualSnapshots: [
        {
          id: 'snapshot-updated',
          timestamp: '2026-03-31T10:15:00.000Z',
          participants: [],
        },
      ],
    });

    const preview = await previewSessionBundles({
      rawText: JSON.stringify(imported),
    });

    expect(preview.summary.updateCount).toBe(1);
    expect(preview.commitPlan?.sessions).toHaveLength(1);

    await commitSessionImport(preview.commitPlan!);

    const stored = await db.sessions
      .where('originSessionKey')
      .equals('origin-shared')
      .first();
    const policy = await db.sessionPolicies.get('origin-shared');

    expect(stored?.id).toBe(101);
    expect(stored?.sessionId).toBe('session-updated');
    expect(stored?.meetingTopic).toBe('Updated Topic');
    expect(stored?.manualSnapshots).toHaveLength(1);
    expect(policy?.effectiveDisposition).toBe('imported_authoritative');
    expect(policy?.lastAcceptedRevision).toBe(4);
  });

  it('rejects duplicate originSessionKey values within the same session import batch', async () => {
    const preview = await previewSessionBundles({
      rawText: JSON.stringify([
        makeSessionRecord({
          id: undefined,
          sessionId: 'session-1',
          originSessionKey: 'origin-duplicate',
        }),
        makeSessionRecord({
          id: undefined,
          sessionId: 'session-2',
          originSessionKey: 'origin-duplicate',
        }),
      ]),
    });

    expect(preview.summary.addCount).toBe(1);
    expect(preview.summary.rejectCount).toBe(1);
    expect(preview.summary.applicableCount).toBe(1);
    expect(preview.changes.at(-1)?.action).toBe('reject');
  });

  it('accepts session export bundle version 3', async () => {
    const bundle = {
      version: 3,
      exportedAt: '2026-03-31T12:00:00.000Z',
      session: makeSessionRecord({
        id: undefined,
        sessionId: 'session-v3-bundle',
        originSessionKey: 'origin-v3-bundle',
      }),
    };

    const preview = await previewSessionBundles({
      rawText: JSON.stringify(bundle),
    });

    expect(preview.summary.addCount).toBe(1);
    expect(preview.summary.rejectCount).toBe(0);
    expect(preview.commitPlan?.sessions).toHaveLength(1);
  });

  it('rejects session export bundle version 2', async () => {
    const bundle = {
      version: 2,
      exportedAt: '2026-03-31T12:00:00.000Z',
      session: makeSessionRecord({
        id: undefined,
        sessionId: 'session-v2-bundle',
        originSessionKey: 'origin-v2-bundle',
      }),
    };

    const preview = await previewSessionBundles({
      rawText: JSON.stringify(bundle),
    });

    expect(preview.summary.rejectCount).toBe(1);
    expect(preview.summary.applicableCount).toBe(0);
    expect(preview.changes[0]?.action).toBe('reject');
    expect((preview.changes[0]?.notes ?? []).join(' ')).toContain('version 3');
  });

  it('localizes session preview parse errors by UI language', async () => {
    setUiLanguage('zh-CN');
    const zhPreview = await previewSessionBundles({
      rawText: '{invalid-json',
    });

    expect(zhPreview.summary.rejectCount).toBe(1);
    expect(zhPreview.changes[0]?.notes[0]).toBe(
      'JSON 解析失败，请检查内容格式。'
    );

    setUiLanguage('en');
    const enPreview = await previewSessionBundles({
      rawText: '{invalid-json',
    });

    expect(enPreview.summary.rejectCount).toBe(1);
    expect(enPreview.changes[0]?.notes[0]).toBe(
      'Invalid JSON. Please check the format.'
    );
  });

  it('localizes profile preview parse errors by UI language', async () => {
    setUiLanguage('zh-CN');
    await expect(
      previewConfigImportText({
        kind: 'profiles',
        rawText: '{invalid-json',
      })
    ).rejects.toThrow('JSON 解析失败，请检查内容格式。');

    setUiLanguage('en');
    await expect(
      previewConfigImportText({
        kind: 'profiles',
        rawText: '{invalid-json',
      })
    ).rejects.toThrow('Invalid JSON. Please check the format.');
  });

  it('localizes full restore preview parse errors by UI language', async () => {
    setUiLanguage('zh-CN');
    await expect(
      previewAppDataRestore({
        rawText: '{invalid-json',
      })
    ).rejects.toThrow('JSON 解析失败，请检查内容格式。');

    setUiLanguage('en');
    await expect(
      previewAppDataRestore({
        rawText: '{invalid-json',
      })
    ).rejects.toThrow('Invalid JSON. Please check the format.');
  });

  it('upserts imported profiles and leaves omitted profiles untouched', async () => {
    await db.meetingProfiles.bulkAdd([
      makeMeetingProfile({
        id: 'profile-existing',
        name: '旧配置',
        description: 'Old description',
      }),
      makeMeetingProfile({
        id: 'profile-keep',
        name: '保留配置',
        description: 'Keep me',
      }),
    ]);

    const preview = await previewConfigImportText({
      kind: 'profiles',
      rawText: JSON.stringify([
        makeMeetingProfile({
          id: 'profile-existing',
          name: '旧配置',
          description: 'Updated description',
        }),
        makeMeetingProfile({
          id: 'profile-new',
          name: '新配置',
          description: 'Brand new',
        }),
      ]),
    });

    expect(preview.summary.updateCount).toBe(1);
    expect(preview.summary.addCount).toBe(1);
    expect(preview.summary.deleteCount).toBe(0);

    await commitConfigImportText({
      kind: 'profiles',
      commitPlan: preview.commitPlan,
    });

    const storedProfiles = await db.meetingProfiles.orderBy('id').toArray();
    const kept = storedProfiles.find(
      (profile) => profile.id === 'profile-keep'
    );
    const updated = storedProfiles.find(
      (profile) => profile.id === 'profile-existing'
    );
    const added = storedProfiles.find(
      (profile) => profile.id === 'profile-new'
    );

    expect(storedProfiles).toHaveLength(3);
    expect(kept?.description).toBe('Keep me');
    expect(updated?.description).toBe('Updated description');
    expect(added?.name).toBe('新配置');
    expect(added?.specialParticipants).toEqual([]);
    expect(added?.blacklist).toEqual([]);
  });

  it('restores a full backup atomically and rolls back if a write fails', async () => {
    await db.rosterPeople.add(
      makeRosterPerson({ personId: 10, canonicalName: '原始成员' })
    );
    await db.aliasMappings.add(
      makeAliasMapping({ id: 10, zoomName: '原始别名', personId: 10 })
    );

    const backup: AppDataBackup = {
      version: 3,
      backedUpAt: '2026-03-31T12:00:00.000Z',
      sessions: [
        makeSessionRecord({
          id: 1,
          originSessionKey: 'origin-backup',
          sessionId: 'session-backup',
          recordSource: 'main_restore',
        }),
      ],
      sessionPolicies: [
        {
          originSessionKey: 'origin-backup',
          effectiveDisposition: 'imported_authoritative',
          lastAcceptedRevision: 1,
          blockedReason: 'imported_in_main',
          updatedAt: '2026-03-31T12:00:00.000Z',
        },
      ],
      rosterPeople: [
        makeRosterPerson({ personId: 20, canonicalName: '备份成员' }),
      ],
      aliasMappings: [
        makeAliasMapping({ id: 20, zoomName: '备份别名', personId: 20 }),
      ],
      attendanceProfiles: [
        makeMeetingProfile({ id: 'profile-restore', name: '恢复配置' }),
      ],
      aliasMutationReviewItems: [],
      processedAliasMutations: [],
      appMeta: [
        {
          key: 'test-meta',
          value: 'value',
          updatedAt: '2026-03-31T12:00:00.000Z',
        },
      ],
    };

    const preview = await previewAppDataRestore({
      rawText: JSON.stringify(backup),
    });

    expect(preview.commitPlan).toBeDefined();

    const bulkAddSpy = vi
      .spyOn(db.aliasMappings, 'bulkAdd')
      .mockRejectedValueOnce(new Error('Simulated restore failure'));

    await expect(commitAppDataRestore(preview.commitPlan!)).rejects.toThrow(
      'Simulated restore failure'
    );
    expect(bulkAddSpy).toHaveBeenCalledOnce();

    const rosterAfterFailure = await db.rosterPeople
      .orderBy('personId')
      .toArray();
    const aliasesAfterFailure = await db.aliasMappings.orderBy('id').toArray();

    expect(rosterAfterFailure.map((person) => person.canonicalName)).toEqual([
      '原始成员',
    ]);
    expect(aliasesAfterFailure.map((alias) => alias.zoomName)).toEqual([
      '原始别名',
    ]);

    vi.restoreAllMocks();

    const counts = await commitAppDataRestore(preview.commitPlan!);
    const restoredRoster = await db.rosterPeople.orderBy('personId').toArray();
    const restoredAliases = await db.aliasMappings.orderBy('id').toArray();
    const restoredSession = await db.sessions
      .where('originSessionKey')
      .equals('origin-backup')
      .first();

    expect(counts.sessions).toBe(1);
    expect(counts.rosterPeople).toBe(1);
    expect(counts.aliasMappings).toBe(1);
    expect(counts.attendanceProfiles).toBe(1);
    expect(restoredRoster.map((person) => person.canonicalName)).toEqual([
      '备份成员',
    ]);
    expect(restoredAliases.map((alias) => alias.zoomName)).toEqual([
      '备份别名',
    ]);
    expect(restoredSession?.recordSource).toBe('main_restore');
  });
});
