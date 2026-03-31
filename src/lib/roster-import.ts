import type {
  ConfigImportPreviewResult,
  RosterImportCommitPlan,
  RosterImportPreviewChange,
} from './repository';
import { parseCsvToObjects } from './csv';
import {
  findAliasCollisionWithCanonicalName,
  findCanonicalNameConflict,
  validateRosterNames,
} from './config-name-rules';
import type { AliasMapping, RosterPerson } from './models';
import { buildPinyin, GROUP_UNGROUPED, normalizeGroup } from './name-utils';
import { translate } from './i18n';

type RosterImportColumn =
  | 'id'
  | 'canonicalName'
  | 'pinyin'
  | 'group'
  | 'active'
  | 'delete';

const HEADER_ALIASES: Record<string, RosterImportColumn> = {
  id: 'id',
  姓名: 'canonicalName',
  canonicalname: 'canonicalName',
  'canonicalname/姓名': 'canonicalName',
  拼音: 'pinyin',
  pinyin: 'pinyin',
  'pinyin/拼音': 'pinyin',
  分组: 'group',
  group: 'group',
  'group/分组': 'group',
  启用: 'active',
  active: 'active',
  'active/启用': 'active',
  删除: 'delete',
  delete: 'delete',
  'delete/删除': 'delete',
};

export const ROSTER_EXPORT_COLUMNS: Array<{
  key: keyof RosterPerson | 'delete';
  label: string;
}> = [
  { key: 'personId', label: 'id' },
  { key: 'canonicalName', label: 'canonicalName/姓名' },
  { key: 'pinyin', label: 'pinyin/拼音' },
  { key: 'group', label: 'group/分组' },
  { key: 'active', label: 'active/启用' },
  { key: 'delete', label: 'delete/删除' },
];

type ParsedRosterImportRow = Partial<Record<RosterImportColumn, string>>;

function normalizeHeader(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, '');
}

function remapRosterImportRow(row: Record<string, string>): ParsedRosterImportRow {
  const output: ParsedRosterImportRow = {};
  for (const [key, value] of Object.entries(row)) {
    const mappedKey = HEADER_ALIASES[normalizeHeader(key)];
    if (mappedKey) {
      output[mappedKey] = value;
    }
  }
  return output;
}

function parseOptionalPositiveInteger(value: string | undefined): number | undefined | null {
  const normalized = String(value ?? '').trim();
  if (!normalized) {
    return undefined;
  }

  if (!/^\d+$/.test(normalized)) {
    return null;
  }

  const parsed = Number(normalized);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

function parseOptionalBoolean(value: string | undefined): boolean | undefined | null {
  const normalized = String(value ?? '').trim().toLowerCase();
  if (!normalized) {
    return undefined;
  }

  if (['1', 'true', 'yes', 'y', '是', '启用'].includes(normalized)) {
    return true;
  }

  if (['0', 'false', 'no', 'n', '否', '停用'].includes(normalized)) {
    return false;
  }

  return null;
}

function hasRecordChanges(before: RosterPerson, after: RosterPerson): boolean {
  return (
    before.canonicalName !== after.canonicalName ||
    before.pinyin !== after.pinyin ||
    before.group !== after.group ||
    before.active !== after.active
  );
}

function countAliasesByPersonId(aliasMappings: AliasMapping[]): Map<number, number> {
  const counts = new Map<number, number>();
  for (const alias of aliasMappings) {
    counts.set(alias.personId, (counts.get(alias.personId) ?? 0) + 1);
  }
  return counts;
}

function createSummary(changes: RosterImportPreviewChange[], warningCount: number) {
  return {
    totalRows: changes.length,
    addCount: changes.filter((change) => change.action === 'add').length,
    updateCount: changes.filter((change) => change.action === 'update').length,
    deleteCount: changes.filter((change) => change.action === 'delete').length,
    rejectCount: changes.filter((change) => change.action === 'reject').length,
    warningCount,
    applicableCount: changes.filter((change) => change.action !== 'reject').length,
  };
}

export function previewRosterImport(args: {
  rawText: string;
  existingRoster: RosterPerson[];
  aliasMappings: AliasMapping[];
  nextRosterPersonId: number;
}): ConfigImportPreviewResult & {
  kind: 'roster';
  changes: RosterImportPreviewChange[];
  commitPlan?: RosterImportCommitPlan;
} {
  const parsedRows = parseCsvToObjects<Record<string, string>>(args.rawText);
  const now = new Date().toISOString();
  const warnings: string[] = [];
  const changes: RosterImportPreviewChange[] = [];
  const operations: RosterImportCommitPlan['operations'] = [];
  const existingById = new Map(args.existingRoster.map((person) => [person.personId, person]));
  const resultingRoster = new Map(args.existingRoster.map((person) => [person.personId, person]));
  const aliasCountsByPersonId = countAliasesByPersonId(args.aliasMappings);
  let remainingAliases = [...args.aliasMappings];
  const seenExplicitIds = new Set<number>();
  const usedIds = new Set(args.existingRoster.map((person) => person.personId));
  let nextRosterPersonId = args.nextRosterPersonId;

  // First pass: validate that the final roster will have unique names
  // Build a map of all roster entries after import
  const finalRosterMap = new Map(args.existingRoster.map(p => [p.personId, p]));
  for (const [index, rawRow] of parsedRows.entries()) {
    const row = remapRosterImportRow(rawRow);
    const explicitId = parseOptionalPositiveInteger(row.id);
    const deleteFlag = parseOptionalBoolean(row.delete);
    const canonicalName = String(row.canonicalName ?? '').trim();

    if (deleteFlag === true && explicitId != null) {
      finalRosterMap.delete(explicitId);
    } else if (canonicalName) {
      const personId = explicitId ?? (nextRosterPersonId + index);
      finalRosterMap.set(personId, { personId, canonicalName } as RosterPerson);
    }
  }
  
  const validationErrors = validateRosterNames([...finalRosterMap.values()]);
  if (validationErrors.length > 0) {
    // Reject entire import if there are duplicate names
    for (const error of validationErrors) {
      warnings.push(error.message);
    }
    return {
      kind: 'roster',
      summary: {
        totalRows: parsedRows.length,
        addCount: 0,
        updateCount: 0,
        deleteCount: 0,
        rejectCount: parsedRows.length,
        warningCount: validationErrors.length,
        applicableCount: 0,
      },
      changes: parsedRows.map((_, index) => ({
        rowIndex: index + 1,
        action: 'reject' as const,
        notes: ['导入被拒绝：花名册中存在重复的姓名。所有姓名必须唯一。'],
      })),
      warnings,
      commitPlan: undefined,
    };
  }

  for (const [index, rawRow] of parsedRows.entries()) {
    const rowIndex = index + 1;
    const row = remapRosterImportRow(rawRow);
    const notes: string[] = [];
    const explicitId = parseOptionalPositiveInteger(row.id);
    const deleteFlag = parseOptionalBoolean(row.delete);
    const activeValue = parseOptionalBoolean(row.active);
    const canonicalName = String(row.canonicalName ?? '').trim();
    const pinyin = String(row.pinyin ?? '').trim();
    const group = row.group === undefined ? undefined : normalizeGroup(row.group);

    if (explicitId === null) {
      changes.push({
        rowIndex,
        action: 'reject',
        notes: ['ID 必须是正整数。'],
      });
      continue;
    }

    if (deleteFlag === null) {
      changes.push({
        rowIndex,
        action: 'reject',
        personId: explicitId,
        notes: ['delete/删除 只接受 true/false、yes/no、1/0 等布尔值。'],
      });
      continue;
    }

    if (activeValue === null) {
      changes.push({
        rowIndex,
        action: 'reject',
        personId: explicitId,
        notes: ['active/启用 只接受 true/false、yes/no、1/0 等布尔值。'],
      });
      continue;
    }

    if (explicitId !== undefined) {
      if (seenExplicitIds.has(explicitId)) {
        changes.push({
          rowIndex,
          action: 'reject',
          personId: explicitId,
          notes: [`ID ${explicitId} 在同一次导入中重复出现。`],
        });
        continue;
      }
      seenExplicitIds.add(explicitId);
    }

    const existing = explicitId !== undefined ? existingById.get(explicitId) : undefined;

    if (deleteFlag) {
      if (explicitId === undefined) {
        changes.push({
          rowIndex,
          action: 'reject',
          notes: ['删除行必须提供 ID。'],
        });
        continue;
      }

      if (!existing) {
        changes.push({
          rowIndex,
          action: 'reject',
          personId: explicitId,
          notes: [`找不到 ID ${explicitId}，无法删除。`],
        });
        continue;
      }

      const aliasImpactCount = aliasCountsByPersonId.get(explicitId) ?? 0;
      if (aliasImpactCount > 0) {
        warnings.push(
          `第 ${rowIndex} 行将删除 ID ${explicitId}，并同时删除 ${aliasImpactCount} 条关联的 Zoom 名称匹配记录。`
        );
        notes.push(`会级联删除 ${aliasImpactCount} 条关联的 Zoom 名称匹配记录。`);
      }

      changes.push({
        rowIndex,
        action: 'delete',
        personId: explicitId,
        before: existing,
        after: null,
        notes,
        aliasImpactCount,
      });
      operations.push({ action: 'delete', rowIndex, personId: explicitId });
      resultingRoster.delete(explicitId);
      remainingAliases = remainingAliases.filter((alias) => alias.personId !== explicitId);
      usedIds.delete(explicitId);
      continue;
    }

    if (existing) {
      const nextRecord: RosterPerson = {
        ...existing,
        canonicalName: canonicalName || existing.canonicalName,
        pinyin:
          pinyin ||
          (canonicalName && canonicalName !== existing.canonicalName
            ? buildPinyin(canonicalName)
            : existing.pinyin),
        group: group !== undefined ? group : existing.group,
        active: activeValue ?? existing.active,
        updatedAt: now,
      };

      const conflictingPerson = findCanonicalNameConflict({
        canonicalName: nextRecord.canonicalName,
        roster: [...resultingRoster.values()],
        ignorePersonId: existing.personId,
      });

      if (conflictingPerson) {
        changes.push({
          rowIndex,
          action: 'reject',
          personId: existing.personId,
          before: existing,
          after: nextRecord,
          notes: [
            translate(
              'CanonicalName 必须唯一。',
              `CanonicalName ${nextRecord.canonicalName} must be unique.`
            ),
          ],
        });
        continue;
      }

      const conflictingAlias = findAliasCollisionWithCanonicalName({
        canonicalName: nextRecord.canonicalName,
        aliases: remainingAliases,
      });
      if (conflictingAlias) {
        changes.push({
          rowIndex,
          action: 'reject',
          personId: existing.personId,
          before: existing,
          after: nextRecord,
          notes: [
            translate(
              'CanonicalName 与别名冲突。',
              `CanonicalName ${nextRecord.canonicalName} conflicts with alias ${conflictingAlias.zoomName}.`
            ),
          ],
        });
        continue;
      }

      if (!hasRecordChanges(existing, nextRecord)) {
        changes.push({
          rowIndex,
          action: 'reject',
          personId: existing.personId,
          before: existing,
          after: nextRecord,
          notes: ['当前行没有产生任何实际变更。'],
        });
        continue;
      }

      changes.push({
        rowIndex,
        action: 'update',
        personId: existing.personId,
        before: existing,
        after: nextRecord,
        notes,
      });
      operations.push({
        action: 'put',
        rowIndex,
        personId: existing.personId,
        record: nextRecord,
      });
      resultingRoster.set(existing.personId, nextRecord);
      continue;
    }

    if (!canonicalName) {
      changes.push({
        rowIndex,
        action: 'reject',
        personId: explicitId,
        notes: ['新增人员时必须提供 canonicalName/姓名。'],
      });
      continue;
    }

    let personId = explicitId;
    if (personId === undefined) {
      while (usedIds.has(nextRosterPersonId)) {
        nextRosterPersonId += 1;
      }
      personId = nextRosterPersonId;
      nextRosterPersonId += 1;
    } else {
      nextRosterPersonId = Math.max(nextRosterPersonId, personId + 1);
    }

    usedIds.add(personId);
    const nextRecord: RosterPerson = {
      personId,
      canonicalName,
      pinyin: pinyin || buildPinyin(canonicalName),
      group: group ?? GROUP_UNGROUPED,
      active: activeValue ?? true,
      createdAt: now,
      updatedAt: now,
    };

    const conflictingPerson = findCanonicalNameConflict({
      canonicalName: nextRecord.canonicalName,
      roster: [...resultingRoster.values()],
    });
    if (conflictingPerson) {
      changes.push({
        rowIndex,
        action: 'reject',
        personId,
        before: null,
        after: nextRecord,
        notes: [
          translate(
            'CanonicalName 必须唯一。',
            `CanonicalName ${nextRecord.canonicalName} must be unique.`
          ),
        ],
      });
      usedIds.delete(personId);
      continue;
    }

    const conflictingAlias = findAliasCollisionWithCanonicalName({
      canonicalName: nextRecord.canonicalName,
      aliases: remainingAliases,
    });
    if (conflictingAlias) {
      changes.push({
        rowIndex,
        action: 'reject',
        personId,
        before: null,
        after: nextRecord,
        notes: [
          translate(
            'CanonicalName 与别名冲突。',
            `CanonicalName ${nextRecord.canonicalName} conflicts with alias ${conflictingAlias.zoomName}.`
          ),
        ],
      });
      usedIds.delete(personId);
      continue;
    }

    changes.push({
      rowIndex,
      action: 'add',
      personId,
      before: null,
      after: nextRecord,
      notes,
    });
    operations.push({
      action: 'put',
      rowIndex,
      personId,
      record: nextRecord,
    });
    resultingRoster.set(personId, nextRecord);
  }

  const repeatedNames: string[] = [];
  if (repeatedNames.length > 0) {
    warnings.push(
      `导入后的名单中存在重复姓名：${repeatedNames.slice(0, 5).join('、')}${
        repeatedNames.length > 5 ? ' 等' : ''
      }。`
    );
  }

  const commitPlan: RosterImportCommitPlan | undefined =
    operations.length > 0
      ? {
          kind: 'roster',
          operations,
          nextRosterPersonId,
          importedCount: operations.length,
        }
      : undefined;

  return {
    kind: 'roster',
    summary: createSummary(changes, warnings.length),
    changes,
    warnings,
    commitPlan,
  };
}
