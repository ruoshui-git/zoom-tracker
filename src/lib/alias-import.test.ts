import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { setUiLanguage } from './i18n-core';
import type { AliasMapping, RosterPerson } from './models';
import { previewAliasImport } from './alias-import';

function makePerson(overrides: Partial<RosterPerson> = {}): RosterPerson {
  return {
    personId: 1,
    canonicalName: '张三',
    pinyin: 'zhangsan',
    group: '',
    active: true,
    createdAt: '2026-03-23T00:00:00.000Z',
    updatedAt: '2026-03-23T00:00:00.000Z',
    ...overrides,
  };
}

function makeAlias(overrides: Partial<AliasMapping> = {}): AliasMapping {
  return {
    id: 1,
    zoomName: 'zs',
    personId: 1,
    notes: '',
    lastUsedAt: '2026-03-23T00:00:00.000Z',
    ...overrides,
  };
}

describe('previewAliasImport', () => {
  beforeEach(() => {
    setUiLanguage('en');
  });

  afterEach(() => {
    setUiLanguage('en');
  });

  it('adds a new row by nickname', () => {
    const preview = previewAliasImport({
      rawText: 'personId,nickname\n1,new-name',
      existingAliases: [],
      existingRoster: [makePerson()],
    });

    expect(preview.summary.addCount).toBe(1);
    expect(preview.commitPlan?.operations[0]).toMatchObject({
      action: 'put',
      record: {
        zoomName: 'new-name',
        personId: 1,
      },
    });
  });

  it.each([
    ['tab', '\t'],
    ['semicolon', ';'],
    ['fullwidth comma', '，'],
  ])('imports %s-delimited name matching rows with quoted nicknames', (_label, delimiter) => {
    const nickname = `First${delimiter}Last`;
    const preview = previewAliasImport({
      rawText: `personId${delimiter}nickname\n1${delimiter}"${nickname}"`,
      existingAliases: [],
      existingRoster: [makePerson()],
    });

    expect(preview.commitPlan?.operations).toMatchObject([
      { action: 'put', record: { personId: 1, zoomName: nickname } },
    ]);
  });

  it('updates an existing row by nickname', () => {
    const preview = previewAliasImport({
      rawText: 'personId,nickname\n2,zs',
      existingAliases: [makeAlias({ personId: 1 })],
      existingRoster: [
        makePerson({ personId: 1 }),
        makePerson({ personId: 2, canonicalName: '李四' }),
      ],
    });

    expect(preview.summary.updateCount).toBe(1);
    expect(preview.changes[0]).toMatchObject({
      action: 'update',
      personId: 2,
      zoomName: 'zs',
    });
  });

  it('deletes by nickname', () => {
    const preview = previewAliasImport({
      rawText: 'nickname,delete\nzs,true',
      existingAliases: [makeAlias()],
      existingRoster: [makePerson()],
    });

    expect(preview.summary.deleteCount).toBe(1);
    expect(preview.commitPlan?.operations[0]).toMatchObject({
      action: 'delete',
      id: 1,
    });
  });

  it('rejects duplicate nicknames inside the same import', () => {
    const preview = previewAliasImport({
      rawText: 'personId,nickname\n1,dup\n1,dup',
      existingAliases: [],
      existingRoster: [makePerson()],
    });

    expect(preview.summary.addCount).toBe(1);
    expect(preview.summary.rejectCount).toBe(1);
  });

  it('resolves canonical names directly when they are unique', () => {
    const preview = previewAliasImport({
      rawText: 'canonicalName,nickname\n张三,dup',
      existingAliases: [],
      existingRoster: [makePerson({ personId: 1 })],
    });

    expect(preview.summary.addCount).toBe(1);
    expect(preview.commitPlan?.operations[0]).toMatchObject({
      action: 'put',
      record: {
        personId: 1,
        zoomName: 'dup',
      },
    });
  });

  it('rejects mismatched id and canonical name', () => {
    const preview = previewAliasImport({
      rawText: 'personId,canonicalName,nickname\n1,李四,dup',
      existingAliases: [],
      existingRoster: [makePerson({ personId: 1, canonicalName: '张三' })],
    });

    expect(preview.summary.rejectCount).toBe(1);
    expect(preview.changes[0].notes[0]).toMatch(/do not match|不匹配/);
  });

  it('rejects nicknames that collide with canonical names', () => {
    const preview = previewAliasImport({
      rawText: 'personId,nickname\n1,张三',
      existingAliases: [],
      existingRoster: [makePerson({ personId: 1, canonicalName: '张三' })],
    });

    expect(preview.summary.rejectCount).toBe(1);
    expect(preview.changes[0].notes[0]).toMatch(
      /conflicts with canonical|冲突/
    );
  });

  it('accepts lastUsed for round-trip safety', () => {
    const preview = previewAliasImport({
      rawText:
        'personId,nickname,lastUsedAt\n1,new-name,2026-03-22T10:00:00.000Z',
      existingAliases: [],
      existingRoster: [makePerson()],
    });

    expect(preview.summary.addCount).toBe(1);
    expect(preview.commitPlan?.operations[0]).toMatchObject({
      action: 'put',
      record: {
        zoomName: 'new-name',
        lastUsedAt: '2026-03-22T10:00:00.000Z',
      },
    });
  });

  it('accepts mixed bilingual headers documented in import instructions', () => {
    const preview = previewAliasImport({
      rawText:
        'id,canonicalName/姓名,nickname/昵称,delete/删除,lastUsed/最后使用时间\n1,张三,new-name,false,2026-03-22T10:00:00.000Z',
      existingAliases: [makeAlias({ zoomName: 'zs', personId: 1 })],
      existingRoster: [makePerson({ personId: 1, canonicalName: '张三' })],
    });

    expect(preview.summary.addCount).toBe(1);
    expect(preview.commitPlan?.operations[0]).toMatchObject({
      action: 'put',
      record: {
        personId: 1,
        zoomName: 'new-name',
      },
    });
  });

  it('rejects legacy nickname/用户名 header', () => {
    const preview = previewAliasImport({
      rawText: 'personId,nickname/用户名\n1,legacy-name',
      existingAliases: [],
      existingRoster: [makePerson({ personId: 1 })],
    });

    expect(preview.summary.rejectCount).toBe(1);
    expect(preview.changes[0].notes[0]).toContain('nickname/昵称');
  });

  it('rejects legacy zoomName and zoom名称 headers', () => {
    const previewWithZoomName = previewAliasImport({
      rawText: 'personId,zoomName\n1,legacy-name',
      existingAliases: [],
      existingRoster: [makePerson({ personId: 1 })],
    });
    const previewWithZhZoomName = previewAliasImport({
      rawText: 'personId,zoom名称\n1,legacy-name',
      existingAliases: [],
      existingRoster: [makePerson({ personId: 1 })],
    });

    expect(previewWithZoomName.summary.rejectCount).toBe(1);
    expect(previewWithZoomName.changes[0].notes[0]).toContain('nickname/昵称');
    expect(previewWithZhZoomName.summary.rejectCount).toBe(1);
    expect(previewWithZhZoomName.changes[0].notes[0]).toContain(
      'nickname/昵称'
    );
  });

  it('switches validation notes with UI language', () => {
    setUiLanguage('zh-CN');
    const preview = previewAliasImport({
      rawText: 'personId,nickname\n1,',
      existingAliases: [],
      existingRoster: [makePerson({ personId: 1 })],
    });

    expect(preview.summary.rejectCount).toBe(1);
    expect(preview.changes[0].notes[0]).toBe('nickname/昵称 必填。');
  });
});
