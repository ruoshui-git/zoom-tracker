import { describe, expect, it } from 'vitest';
import type { AliasMapping, RosterPerson } from './models';
import { previewAliasImport } from './alias-import';

function makePerson(overrides: Partial<RosterPerson> = {}): RosterPerson {
  return {
    personId: 1,
    canonicalName: '张三',
    pinyin: 'zhangsan',
    group: '',
    attendanceLevel: '',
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
    zoomName: 'zs',
    personId: 1,
    notes: '',
    lastUsedAt: '2026-03-23T00:00:00.000Z',
    ...overrides,
  };
}

describe('previewAliasImport', () => {
  it('adds a new row by nickname', () => {
    const preview = previewAliasImport({
      rawText: 'id,nickname\n1,new-name',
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

  it('updates an existing row by nickname', () => {
    const preview = previewAliasImport({
      rawText: 'id,nickname\n2,zs',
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
      rawText: 'id,nickname\n1,dup\n1,dup',
      existingAliases: [],
      existingRoster: [makePerson()],
    });

    expect(preview.summary.addCount).toBe(1);
    expect(preview.summary.rejectCount).toBe(1);
  });

  it('resolves canonical names directly when they are unique', () => {
    const preview = previewAliasImport({
      rawText: 'canonicalName/姓名,nickname\n张三,dup',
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
      rawText: 'id,canonicalName/姓名,nickname\n1,李四,dup',
      existingAliases: [],
      existingRoster: [makePerson({ personId: 1, canonicalName: '张三' })],
    });

    expect(preview.summary.rejectCount).toBe(1);
    expect(preview.changes[0].notes[0]).toContain('do not match');
  });

  it('rejects nicknames that collide with canonical names', () => {
    const preview = previewAliasImport({
      rawText: 'id,nickname\n1,张三',
      existingAliases: [],
      existingRoster: [makePerson({ personId: 1, canonicalName: '张三' })],
    });

    expect(preview.summary.rejectCount).toBe(1);
    expect(preview.changes[0].notes[0]).toContain('conflicts with canonical name');
  });

  it('accepts lastUsed for round-trip safety', () => {
    const preview = previewAliasImport({
      rawText: 'id,nickname,lastUsed/最后使用时间\n1,new-name,2026-03-22T10:00:00.000Z',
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
});
