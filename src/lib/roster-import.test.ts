import { describe, expect, it } from 'vitest';
import { serializeCsv } from './csv';
import type { AliasMapping, RosterPerson } from './models';
import { buildPinyin } from './name-utils';
import { previewRosterImport, ROSTER_EXPORT_COLUMNS } from './roster-import';

function makePerson(overrides: Partial<RosterPerson> = {}): RosterPerson {
  return {
    personId: 1,
    canonicalName: '张三',
    pinyin: 'zhangsan',
    group: '一组',
    attendanceLevel: 'A',
    active: true,
    provisional: false,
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

describe('previewRosterImport', () => {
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
      rawText: 'canonicalName/姓名,active\n王五,',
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
      attendanceLevel: '旧层级',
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
      attendanceLevel: '旧层级',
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
      aliasMappings: [makeAlias({ personId: 1 }), makeAlias({ id: 2, personId: 1 })],
      nextRosterPersonId: 2,
    });

    expect(preview.summary.deleteCount).toBe(1);
    expect(preview.changes[0]).toMatchObject({
      action: 'delete',
      personId: 1,
      aliasImpactCount: 2,
    });
    expect(preview.warnings[0]).toContain('Zoom');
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

  it('accepts bilingual headers', () => {
    const preview = previewRosterImport({
      rawText: '姓名,拼音,分组,出席层级,启用\n赵六,zhaoliu,二组,B,否',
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
      attendanceLevel: 'B',
      active: false,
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
    expect(preview.changes[0].notes[0]).toContain('must be unique');
  });

  it('rejects canonical names that collide with existing aliases', () => {
    const preview = previewRosterImport({
      rawText: 'id,canonicalName\n2,new-zoom-name',
      existingRoster: [makePerson({ personId: 1, canonicalName: '张三' })],
      aliasMappings: [makeAlias({ id: 2, zoomName: 'new-zoom-name' })],
      nextRosterPersonId: 2,
    });

    expect(preview.summary.rejectCount).toBe(1);
    expect(preview.changes[0].notes[0]).toContain('conflicts with alias');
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

    expect(csv.trim()).toBe(
      'id,canonicalName/姓名,pinyin/拼音,group/分组,attendanceLevel/出席层级,active/启用,delete/删除'
    );
  });
});
