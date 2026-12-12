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
import { translate } from './i18n-core';
import type { AliasMapping, RosterGroup, RosterPerson } from './models';
import { buildPinyin } from './name-utils';
import { groupIdentity, isGroupClearToken, missingRosterGroups, rosterGroupError } from './roster-groups';

type RosterImportColumn =
  | 'id'
  | 'canonicalName'
  | 'pinyin'
  | 'group'
  | 'active'
  | 'delete';

const HEADER_ALIASES: Record<string, RosterImportColumn> = {
  id: 'id',
  'canonicalname/姓名': 'canonicalName',
  姓名: 'canonicalName',
  canonicalname: 'canonicalName',
  'pinyin/拼音': 'pinyin',
  拼音: 'pinyin',
  pinyin: 'pinyin',
  'group/分组': 'group',
  分组: 'group',
  group: 'group',
  'active/启用': 'active',
  启用: 'active',
  active: 'active',
  'delete/删除': 'delete',
  删除: 'delete',
  delete: 'delete',
};

export const ROSTER_EXPORT_COLUMNS: Array<{
  key: keyof RosterPerson | 'delete';
  label: string;
}> = [
  { key: 'personId', label: 'id' },
  { key: 'canonicalName', label: 'canonicalName' },
  { key: 'pinyin', label: 'pinyin' },
  { key: 'group', label: 'group' },
  { key: 'active', label: 'active' },
  { key: 'delete', label: 'delete' },
];

type ParsedRosterImportRow = Partial<Record<RosterImportColumn, string>>;

function normalizeHeader(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, '');
}

function remapRosterImportRow(
  row: Record<string, string>
): ParsedRosterImportRow {
  const output: ParsedRosterImportRow = {};
  for (const [key, value] of Object.entries(row)) {
    const mappedKey = HEADER_ALIASES[normalizeHeader(key)];
    if (mappedKey) {
      output[mappedKey] = value;
    }
  }
  return output;
}

function parseOptionalPositiveInteger(
  value: string | undefined
): number | undefined | null {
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

function parseOptionalBoolean(
  value: string | undefined
): boolean | undefined | null {
  const normalized = String(value ?? '')
    .trim()
    .toLowerCase();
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

function countAliasesByPersonId(
  aliasMappings: AliasMapping[]
): Map<number, number> {
  const counts = new Map<number, number>();
  for (const alias of aliasMappings) {
    counts.set(alias.personId, (counts.get(alias.personId) ?? 0) + 1);
  }
  return counts;
}

function createSummary(
  changes: RosterImportPreviewChange[],
  warningCount: number
) {
  return {
    totalRows: changes.length,
    addCount: changes.filter((change) => change.action === 'add').length,
    updateCount: changes.filter((change) => change.action === 'update').length,
    deleteCount: changes.filter((change) => change.action === 'delete').length,
    rejectCount: changes.filter((change) => change.action === 'reject').length,
    warningCount,
    applicableCount: changes.filter((change) => change.action !== 'reject')
      .length,
  };
}

export function previewRosterImport(args: {
  rawText: string;
  existingRoster: RosterPerson[];
  existingGroups?: RosterGroup[];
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
  const existingById = new Map(
    args.existingRoster.map((person) => [person.personId, person])
  );
  const knownGroups = [...(args.existingGroups ?? missingRosterGroups([], args.existingRoster, []))];
  const resultingRoster = new Map(
    args.existingRoster.map((person) => [person.personId, person])
  );
  const aliasCountsByPersonId = countAliasesByPersonId(args.aliasMappings);
  let remainingAliases = [...args.aliasMappings];
  const seenExplicitIds = new Set<number>();
  const usedIds = new Set(args.existingRoster.map((person) => person.personId));
  let nextRosterPersonId = args.nextRosterPersonId;

  for (const [index, rawRow] of parsedRows.entries()) {
    const rowIndex = index + 1;
    const row = remapRosterImportRow(rawRow);
    const notes: string[] = [];
    const explicitId = parseOptionalPositiveInteger(row.id);
    const deleteFlag = parseOptionalBoolean(row.delete);
    const activeValue = parseOptionalBoolean(row.active);
    const canonicalName = String(row.canonicalName ?? '').trim();
    const pinyin = String(row.pinyin ?? '').trim();
    const groupCell = (row.group ?? '').trim();
    const exactGroup = knownGroups.find(({ code }) => code === groupCell);
    const group = !groupCell ? undefined : exactGroup?.code ??
      (isGroupClearToken(groupCell) ? '' : groupIdentity(groupCell));

    if (explicitId === null) {
      changes.push({
        rowIndex,
        action: 'reject',
        notes: [
          translate('ID 必须是正整数。', 'ID must be a positive integer.'),
        ],
      });
      continue;
    }

    if (deleteFlag === null) {
      changes.push({
        rowIndex,
        action: 'reject',
        personId: explicitId,
        notes: [
          translate(
            'delete/删除 只接受 true/false、yes/no、1/0 等布尔值。',
            'delete/删除 only accepts boolean-like values such as true/false and yes/no.'
          ),
        ],
      });
      continue;
    }

    if (activeValue === null) {
      changes.push({
        rowIndex,
        action: 'reject',
        personId: explicitId,
        notes: [
          translate(
            'active/启用 只接受 true/false、yes/no、1/0 等布尔值。',
            'active/启用 only accepts boolean-like values such as true/false and yes/no.'
          ),
        ],
      });
      continue;
    }

    if (explicitId !== undefined) {
      if (seenExplicitIds.has(explicitId)) {
        changes.push({
          rowIndex,
          action: 'reject',
          personId: explicitId,
          notes: [
            translate(
              `ID ${explicitId} 在同一次导入中重复出现。`,
              `ID ${explicitId} appears multiple times in the same import.`
            ),
          ],
        });
        continue;
      }
      seenExplicitIds.add(explicitId);
    }

    const existing =
      explicitId !== undefined ? existingById.get(explicitId) : undefined;

    if (deleteFlag) {
      if (explicitId === undefined) {
        changes.push({
          rowIndex,
          action: 'reject',
          notes: [
            translate(
              '删除行必须提供 ID。',
              'Deletion rows must provide an ID.'
            ),
          ],
        });
        continue;
      }

      if (!existing) {
        changes.push({
          rowIndex,
          action: 'reject',
          personId: explicitId,
          notes: [
            translate(
              `找不到 ID ${explicitId}，无法删除。`,
              `ID ${explicitId} was not found, so it cannot be deleted.`
            ),
          ],
        });
        continue;
      }

      const aliasImpactCount = aliasCountsByPersonId.get(explicitId) ?? 0;
      if (aliasImpactCount > 0) {
        warnings.push(
          translate(
            `第 ${rowIndex} 行将删除 ID ${explicitId}，并同时删除 ${aliasImpactCount} 条关联的昵称匹配。`,
            `Row ${rowIndex} deletes ID ${explicitId} and also removes ${aliasImpactCount} linked name matching rows.`
          )
        );
        notes.push(
          translate(
            `会级联删除 ${aliasImpactCount} 条关联的昵称匹配。`,
            `Will cascade-delete ${aliasImpactCount} linked name matching rows.`
          )
        );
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
      remainingAliases = remainingAliases.filter(
        (alias) => alias.personId !== explicitId
      );
      usedIds.delete(explicitId);
      continue;
    }

    if (group) {
      const error = rosterGroupError(groupCell, knownGroups);
      if (error) {
        changes.push({ rowIndex, action: 'reject', personId: explicitId, notes: [error] });
        continue;
      }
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
        group: group ?? (groupIdentity(existing.group) ? existing.group : ''),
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
              `canonicalName/姓名 ${nextRecord.canonicalName} 必须唯一。`,
              `canonicalName/姓名 ${nextRecord.canonicalName} must be unique.`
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
              `canonicalName/姓名 ${nextRecord.canonicalName} 与昵称 ${conflictingAlias.zoomName} 冲突。`,
              `canonicalName/姓名 ${nextRecord.canonicalName} conflicts with nickname ${conflictingAlias.zoomName}.`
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
          notes: [
            translate(
              '当前行没有产生任何实际变更。',
              'This row does not produce any actual change.'
            ),
          ],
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
      if (group && !knownGroups.some((entry) => entry.code === group)) {
        knownGroups.push({ code: group, name: '' });
      }
      continue;
    }

    if (!canonicalName) {
      changes.push({
        rowIndex,
        action: 'reject',
        personId: explicitId,
        notes: [
          translate(
            '新增人员时必须提供 canonicalName/姓名。',
            'Adds require canonicalName/姓名.'
          ),
        ],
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
      group: group ?? '',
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
            `canonicalName/姓名 ${nextRecord.canonicalName} 必须唯一。`,
            `canonicalName/姓名 ${nextRecord.canonicalName} must be unique.`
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
            `canonicalName/姓名 ${nextRecord.canonicalName} 与昵称 ${conflictingAlias.zoomName} 冲突。`,
            `canonicalName/姓名 ${nextRecord.canonicalName} conflicts with nickname ${conflictingAlias.zoomName}.`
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
    if (group && !knownGroups.some((entry) => entry.code === group)) {
      knownGroups.push({ code: group, name: '' });
    }
  }

  const repeatedNames: string[] = [];
  if (repeatedNames.length > 0) {
    warnings.push(
      translate(
        `导入后的名单中存在重复姓名：${repeatedNames.slice(0, 5).join('、')}${
          repeatedNames.length > 5 ? ' 等' : ''
        }。`,
        `The resulting roster contains duplicate canonical names: ${repeatedNames
          .slice(0, 5)
          .join(', ')}${repeatedNames.length > 5 ? ' and more' : ''}.`
      )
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
