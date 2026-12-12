import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { serializeCsv } from './csv';
import { setUiLanguage } from './i18n-core';
import type { AliasMapping, MeetingProfile, RosterPerson } from './models';
import { sanitizeMeetingProfilesForFeatureGate } from './meeting-profile-feature-gate';
import { buildPinyin } from './name-utils';
import { previewRosterImport, ROSTER_EXPORT_COLUMNS } from './roster-import';

function makePerson(overrides: Partial<RosterPerson> = {}): RosterPerson {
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

function makeAlias(overrides: Partial<AliasMapping> = {}): AliasMapping {
  return {
    id: 1,
    zoomName: '张三',
    personId: 1,
    notes: '',
    lastUsedAt: '2026-03-23T00:00:00.000Z',
    ...overrides,
  };
}

function makeProfile(overrides: Partial<MeetingProfile> = {}): MeetingProfile {
  return {
    id: 'profile-1',
    name: '测试配置',
    description: 'desc',
    includedSubgroups: ['一组'],
    lateAfterMinutes: 10,
    returnWindowMinutes: 8,
    meetingIds: ['123'],
    topicKeywords: ['学习'],
    specialParticipants: ['张三'],
    blacklist: ['李四'],
    groupSortOrder: ['一组'],
    active: true,
    ...overrides,
  };
}

describe('previewRosterImport', () => {
  beforeEach(() => {
    setUiLanguage('zh-CN');
  });

  afterEach(() => {
    setUiLanguage('en');
  });

  it('creates a new row with an explicit id', () => {
    const preview = previewRosterImport({
      rawText: 'id,canonicalName\n7,李四',
      existingRoster: [],
      aliasMappings: [],
      nextRosterPersonId: 1,
    });

    expect(preview.summary.addCount).toBe(1);
    expect(preview.commitPlan?.operations).toHaveLength(1);
    expect(preview.commitPlan?.operations[0]).toMatchObject({
      action: 'put',
      personId: 7,
    });
    expect(preview.commitPlan?.nextRosterPersonId).toBe(8);
  });

  it('creates a new row with the next generated integer id', () => {
    const preview = previewRosterImport({
      rawText: 'canonicalName,active\n王五,',
      existingRoster: [],
      aliasMappings: [],
      nextRosterPersonId: 5,
    });

    expect(preview.summary.addCount).toBe(1);
    expect(preview.commitPlan?.operations[0]).toMatchObject({
      action: 'put',
      personId: 5,
    });
    expect(preview.changes[0].after).toMatchObject({
      personId: 5,
      canonicalName: '王五',
      active: true,
    });
    expect(preview.commitPlan?.nextRosterPersonId).toBe(6);
  });

  it('updates by id with patch semantics and keeps blank optional fields unchanged', () => {
    const existing = makePerson({
      personId: 3,
      canonicalName: '旧名',
      pinyin: 'jiuming',
      group: '旧组',
      active: true,
    });

    const preview = previewRosterImport({
      rawText: 'id,active\n3,false',
      existingRoster: [existing],
      aliasMappings: [],
      nextRosterPersonId: 10,
    });

    expect(preview.summary.updateCount).toBe(1);
    expect(preview.changes[0].before).toEqual(existing);
    expect(preview.changes[0].after).toMatchObject({
      personId: 3,
      canonicalName: '旧名',
      pinyin: 'jiuming',
      group: '旧组',
      active: false,
    });
  });

  it('regenerates pinyin when the canonical name changes and pinyin is blank', () => {
    const existing = makePerson({
      personId: 4,
      canonicalName: '老名字',
      pinyin: 'oldname',
    });

    const preview = previewRosterImport({
      rawText: 'id,canonicalName\n4,新名字',
      existingRoster: [existing],
      aliasMappings: [],
      nextRosterPersonId: 10,
    });

    expect(preview.summary.updateCount).toBe(1);
    expect(preview.changes[0].after?.pinyin).toBe(buildPinyin('新名字'));
  });

  it('deletes by id and warns when zoom name matching rows still reference the person', () => {
    const preview = previewRosterImport({
      rawText: 'id,delete\n1,true',
      existingRoster: [makePerson({ personId: 1 })],
      aliasMappings: [
        makeAlias({ personId: 1 }),
        makeAlias({ id: 2, personId: 1 }),
      ],
      nextRosterPersonId: 2,
    });

    expect(preview.summary.deleteCount).toBe(1);
    expect(preview.changes[0]).toMatchObject({
      action: 'delete',
      personId: 1,
      aliasImpactCount: 2,
    });
    expect(preview.warnings[0]).toContain('昵称');
  });

  it('rejects duplicate explicit ids inside the same import', () => {
    const preview = previewRosterImport({
      rawText: 'id,canonicalName\n9,甲\n9,乙',
      existingRoster: [],
      aliasMappings: [],
      nextRosterPersonId: 1,
    });

    expect(preview.summary.addCount).toBe(1);
    expect(preview.summary.rejectCount).toBe(1);
    expect(preview.changes[1]).toMatchObject({
      action: 'reject',
      personId: 9,
    });
  });

  it('rejects non-integer ids', () => {
    const preview = previewRosterImport({
      rawText: 'id,canonicalName\nabc,甲',
      existingRoster: [],
      aliasMappings: [],
      nextRosterPersonId: 1,
    });

    expect(preview.summary.rejectCount).toBe(1);
    expect(preview.changes[0].notes[0]).toContain('正整数');
  });

  it('switches validation notes with UI language', () => {
    setUiLanguage('en');
    const preview = previewRosterImport({
      rawText: 'id,canonicalName\nabc,甲',
      existingRoster: [],
      aliasMappings: [],
      nextRosterPersonId: 1,
    });

    expect(preview.summary.rejectCount).toBe(1);
    expect(preview.changes[0].notes[0]).toBe('ID must be a positive integer.');
  });

  it('accepts bilingual headers', () => {
    const preview = previewRosterImport({
      rawText: '姓名，拼音，分组，启用\n赵六，zhaoliu，二组，否',
      existingRoster: [],
      aliasMappings: [],
      nextRosterPersonId: 1,
    });

    expect(preview.summary.addCount).toBe(1);
    expect(preview.changes[0].after).toMatchObject({
      personId: 1,
      canonicalName: '赵六',
      pinyin: 'zhaoliu',
      group: '二组',
      active: false,
    });
  });

  it.each([
    ['tab', '\t'],
    ['semicolon', ';'],
  ])('imports %s-delimited roster rows with quoted names', (_label, delimiter) => {
    const preview = previewRosterImport({
      rawText: `id${delimiter}canonicalName${delimiter}group\n7${delimiter}"Last, First"${delimiter}A`,
      existingRoster: [],
      aliasMappings: [],
      nextRosterPersonId: 1,
    });

    expect(preview.changes).toMatchObject([
      { action: 'add', after: { personId: 7, canonicalName: 'Last, First', group: 'A' } },
    ]);
  });

  it('imports a roster with only the name column', () => {
    const preview = previewRosterImport({
      rawText: 'canonicalName\n"Last, First"',
      existingRoster: [],
      aliasMappings: [],
      nextRosterPersonId: 1,
    });

    expect(preview.changes).toMatchObject([
      { action: 'add', after: { canonicalName: 'Last, First' } },
    ]);
  });

  it('accepts slash-style bilingual headers used in import review hints', () => {
    const preview = previewRosterImport({
      rawText:
        'id,canonicalName/姓名,pinyin/拼音,group/分组,active/启用,delete/删除\n7,赵六,zhaoliu,二组,true,false',
      existingRoster: [],
      aliasMappings: [],
      nextRosterPersonId: 1,
    });

    expect(preview.summary.addCount).toBe(1);
    expect(preview.changes[0].after).toMatchObject({
      personId: 7,
      canonicalName: '赵六',
      pinyin: 'zhaoliu',
      group: '二组',
      active: true,
    });
  });

  it('parses fullwidth headers and preserves literal quotes in unquoted cells', () => {
    const preview = previewRosterImport({
      rawText: '\r\nid，姓名，分组\r\n1，Li "Lili，A\r\n2，Ma "Mimi"，B',
      existingRoster: [],
      aliasMappings: [],
      nextRosterPersonId: 1,
    });

    expect(preview.changes).toMatchObject([
      { after: { canonicalName: 'Li "Lili', group: 'A' } },
      { after: { canonicalName: 'Ma "Mimi"', group: 'B' } },
    ]);
  });

  it('preserves unquoted fullwidth commas as cell content under a comma header', () => {
    const preview = previewRosterImport({
      rawText: 'id,canonicalName,group\n1,Last，First,a，b',
      existingRoster: [],
      existingGroups: [{ code: 'a，b', name: 'Legacy' }],
      aliasMappings: [],
      nextRosterPersonId: 1,
    });

    expect(preview.changes).toMatchObject([
      { action: 'add', after: { canonicalName: 'Last，First', group: 'a，b' } },
    ]);
  });

  it('normalizes a blank group to the empty string', () => {
    const preview = previewRosterImport({
      rawText: 'canonicalName,group\n李四,\n',
      existingRoster: [],
      aliasMappings: [],
      nextRosterPersonId: 1,
    });

    expect(preview.summary.addCount).toBe(1);
    expect(preview.changes[0].after).toMatchObject({
      personId: 1,
      canonicalName: '李四',
      group: '',
    });
  });

  it('rejects duplicate canonical names in the resulting roster', () => {
    const preview = previewRosterImport({
      rawText: 'id,canonicalName\n2,张三',
      existingRoster: [makePerson({ personId: 1, canonicalName: '张三' })],
      aliasMappings: [],
      nextRosterPersonId: 2,
    });

    expect(preview.summary.rejectCount).toBe(1);
    expect(preview.changes[0].notes[0]).toMatch(/must be unique|必须唯一|重复/);
  });

  it('rejects canonical names that collide with existing aliases', () => {
    const preview = previewRosterImport({
      rawText: 'id,canonicalName\n2,new-zoom-name',
      existingRoster: [makePerson({ personId: 1, canonicalName: '张三' })],
      aliasMappings: [makeAlias({ id: 2, zoomName: 'new-zoom-name' })],
      nextRosterPersonId: 2,
    });

    expect(preview.summary.rejectCount).toBe(1);
    expect(preview.changes[0].notes[0]).toMatch(/conflicts with nickname|冲突/);
  });
});

describe('serializeCsv', () => {
  it('writes header-only roster exports when there are no rows', () => {
    const csv = serializeCsv(
      [],
      ROSTER_EXPORT_COLUMNS as Array<{
        key: keyof (RosterPerson & { delete: string });
        label: string;
      }>
    );

    expect(csv.trim()).toBe('id,canonicalName,pinyin,group,active,delete');
  });
});

describe('sanitizeMeetingProfilesForFeatureGate', () => {
  it('strips future-only profile fields for imported profiles in MVP mode', () => {
    const sanitized = sanitizeMeetingProfilesForFeatureGate([makeProfile()]);

    expect(sanitized[0]).toMatchObject({
      name: '测试配置',
      specialParticipants: [],
      blacklist: [],
      includedSubgroups: ['一组'],
      meetingIds: ['123'],
    });
  });

  it('strips future-only profile fields for exported profiles in MVP mode', () => {
    const sanitized = sanitizeMeetingProfilesForFeatureGate([
      makeProfile({
        specialParticipants: ['王五', '赵六'],
        blacklist: ['访客A'],
      }),
    ]);

    expect(sanitized[0].specialParticipants).toEqual([]);
    expect(sanitized[0].blacklist).toEqual([]);
    expect(sanitized[0].groupSortOrder).toEqual(['一组']);
  });
});
