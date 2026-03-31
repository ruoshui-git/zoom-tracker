import type {
  AliasImportCommitPlan,
  AliasImportPreviewChange,
  AliasMappingPreviewRecord,
  ConfigImportPreviewResult,
} from './repository';
import { parseCsvToObjects } from './csv';
import {
  findAliasCollisionWithRoster,
  findAliasDuplicate,
  validateAliasNames,
} from './config-name-rules';
import type { AliasMapping, RosterPerson } from './models';
import { normalizeName } from './name-utils';
import { translate } from './i18n';

type AliasImportColumn =
  | 'personId'
  | 'canonicalName'
  | 'nickname'
  | 'delete'
  | 'lastUsedAt';

const HEADER_ALIASES: Record<string, AliasImportColumn> = {
  id: 'personId',
  personid: 'personId',
  canonicalname: 'canonicalName',
  'canonicalname/姓名': 'canonicalName',
  姓名: 'canonicalName',
  nickname: 'nickname',
  'nickname/用户名': 'nickname',
  用户名: 'nickname',
  zoomname: 'nickname',
  'zoom名称': 'nickname',
  delete: 'delete',
  'delete/删除': 'delete',
  删除: 'delete',
  lastused: 'lastUsedAt',
  lastusedat: 'lastUsedAt',
  'lastused/最后使用时间': 'lastUsedAt',
  最后使用时间: 'lastUsedAt',
};

export const ALIAS_EXPORT_COLUMNS: Array<{
  key: keyof (AliasMappingPreviewRecord & { delete: string });
  label: string;
}> = [
  { key: 'personId', label: 'id' },
  { key: 'canonicalName', label: 'canonicalName/姓名' },
  { key: 'zoomName', label: 'nickname/用户名' },
  { key: 'delete', label: 'delete/删除' },
  { key: 'lastUsedAt', label: 'lastUsed/最后使用时间' },
];

type ParsedAliasImportRow = Partial<Record<AliasImportColumn, string>>;

function normalizeHeader(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, '');
}

function remapAliasImportRow(row: Record<string, string>): ParsedAliasImportRow {
  const output: ParsedAliasImportRow = {};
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
  if (['1', 'true', 'yes', 'y', '是'].includes(normalized)) {
    return true;
  }
  if (['0', 'false', 'no', 'n', '否'].includes(normalized)) {
    return false;
  }
  return null;
}

function toPreviewRecord(
  alias: AliasMapping | null | undefined,
  rosterById: Map<number, RosterPerson>
): AliasMappingPreviewRecord | null {
  if (!alias) {
    return null;
  }

  return {
    zoomName: alias.zoomName,
    personId: alias.personId,
    canonicalName: rosterById.get(alias.personId)?.canonicalName,
    notes: alias.notes,
    lastUsedAt: alias.lastUsedAt,
  };
}

function createSummary(changes: AliasImportPreviewChange[], warningCount: number) {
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

function hasAliasChanges(before: AliasMapping, after: AliasMapping): boolean {
  return (
    before.zoomName !== after.zoomName ||
    before.personId !== after.personId ||
    before.lastUsedAt !== after.lastUsedAt
  );
}

export function previewAliasImport(args: {
  rawText: string;
  existingAliases: AliasMapping[];
  existingRoster: RosterPerson[];
}): ConfigImportPreviewResult & {
  kind: 'aliases';
  changes: AliasImportPreviewChange[];
  commitPlan?: AliasImportCommitPlan;
} {
  const parsedRows = parseCsvToObjects<Record<string, string>>(args.rawText);
  const warnings: string[] = [];
  const changes: AliasImportPreviewChange[] = [];
  const operations: AliasImportCommitPlan['operations'] = [];
  const rosterById = new Map(args.existingRoster.map((person) => [person.personId, person]));
  const rosterByCanonicalName = new Map(
    args.existingRoster.map((person) => [normalizeName(person.canonicalName), person])
  );
  const workingAliases = new Map(
    args.existingAliases.map((alias) => [normalizeName(alias.zoomName), alias])
  );
  const seenNicknames = new Set<string>();

  // First pass: validate that the final alias set will have unique names
  // Build a map of all aliases after import
  const finalAliasMap = new Map(args.existingAliases.map(a => [normalizeName(a.zoomName), a]));
  for (const [index, rawRow] of parsedRows.entries()) {
    const row = remapAliasImportRow(rawRow);
    const deleteFlag = parseOptionalBoolean(row.delete);
    const nickname = String(row.nickname ?? '').trim();
    
    if (deleteFlag === true && nickname) {
      finalAliasMap.delete(normalizeName(nickname));
    } else if (nickname) {
      finalAliasMap.set(normalizeName(nickname), { zoomName: nickname } as AliasMapping);
    }
  }
  
  const validationErrors = validateAliasNames(
    [...finalAliasMap.values()].map(a => ({ ...a, id: 0, personId: 0, notes: '' })),
    args.existingRoster
  );
  if (validationErrors.length > 0) {
    // Reject entire import if there are duplicate aliases or conflicts
    for (const error of validationErrors) {
      warnings.push(error.message);
    }
    return {
      kind: 'aliases',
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
        notes: ['导入被拒绝：Zoom 名称匹配记录中存在重复或冲突。所有别名必须唯一且不与花名册姓名冲突。'],
      })),
      warnings,
      commitPlan: undefined,
    };
  }

  for (const [index, rawRow] of parsedRows.entries()) {
    const rowIndex = index + 1;
    const row = remapAliasImportRow(rawRow);
    const notes: string[] = [];
    const personId = parseOptionalPositiveInteger(row.personId);
    const deleteFlag = parseOptionalBoolean(row.delete);
    const canonicalName = String(row.canonicalName ?? '').trim();
    const nickname = String(row.nickname ?? '').trim();
    const normalizedNickname = normalizeName(nickname);
    const lastUsedAt = String(row.lastUsedAt ?? '').trim() || undefined;

    if (personId === null) {
      changes.push({
        rowIndex,
        action: 'reject',
        zoomName: nickname || undefined,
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
        personId: personId ?? undefined,
        zoomName: nickname || undefined,
        notes: [
          translate(
            'delete/删除 只接受 true/false 或 yes/no 等布尔值。',
            'delete/删除 only accepts boolean-like values such as true/false and yes/no.'
          ),
        ],
      });
      continue;
    }

    if (!nickname) {
      changes.push({
        rowIndex,
        action: 'reject',
        personId: personId ?? undefined,
        notes: [
          translate('nickname/用户名 为必填。', 'nickname/用户名 is required.'),
        ],
      });
      continue;
    }

    const conflictingCanonicalName = findAliasCollisionWithRoster({
      zoomName: nickname,
      roster: args.existingRoster,
    });
    if (conflictingCanonicalName) {
      changes.push({
        rowIndex,
        action: 'reject',
        personId: personId ?? undefined,
        zoomName: nickname,
        notes: [
          `nickname ${nickname} conflicts with canonical name ${conflictingCanonicalName.canonicalName}.`,
        ],
      });
      continue;
    }

    if (seenNicknames.has(normalizedNickname)) {
      changes.push({
        rowIndex,
        action: 'reject',
        personId: personId ?? undefined,
        zoomName: nickname,
        notes: [`nickname ${nickname} appears multiple times in the same import.`],
      });
      continue;
    }
    seenNicknames.add(normalizedNickname);

    const existing = workingAliases.get(normalizedNickname);
    const duplicateExistingAlias = findAliasDuplicate({
      zoomName: nickname,
      aliases: [...workingAliases.values()],
      ignoreAliasId: existing?.id,
    });
    if (duplicateExistingAlias) {
      changes.push({
        rowIndex,
        action: 'reject',
        personId: personId ?? undefined,
        zoomName: nickname,
        notes: [`nickname ${nickname} is already used by another row.`],
      });
      continue;
    }

    if (deleteFlag) {
      if (!existing) {
        changes.push({
          rowIndex,
          action: 'reject',
          personId: personId ?? undefined,
          zoomName: nickname,
          notes: [`nickname ${nickname} was not found, so it cannot be deleted.`],
        });
        continue;
      }

      changes.push({
        rowIndex,
        action: 'delete',
        personId: existing.personId,
        zoomName: existing.zoomName,
        before: toPreviewRecord(existing, rosterById),
        after: null,
        notes,
      });

      if (existing.id !== undefined) {
        operations.push({
          action: 'delete',
          rowIndex,
          id: existing.id,
        });
      }
      workingAliases.delete(normalizedNickname);
      continue;
    }

    let resolvedPerson: RosterPerson | undefined;
    if (personId !== undefined) {
      resolvedPerson = rosterById.get(personId);
      if (!resolvedPerson) {
        changes.push({
          rowIndex,
          action: 'reject',
          personId,
          zoomName: nickname,
          notes: [`Roster person ID ${personId} was not found.`],
        });
        continue;
      }

      if (
        canonicalName &&
        normalizeName(resolvedPerson.canonicalName) !== normalizeName(canonicalName)
      ) {
        changes.push({
          rowIndex,
          action: 'reject',
          personId,
          zoomName: nickname,
          notes: [
            translate(
              'ID 与 canonicalName/姓名 不匹配。',
              'ID and canonicalName/姓名 do not match.'
            ),
          ],
        });
        continue;
      }
    } else {
      if (!canonicalName) {
        changes.push({
          rowIndex,
          action: 'reject',
          zoomName: nickname,
          notes: [
            translate(
              '新增和更新需要提供 id 或 canonicalName/姓名。',
              'Adds and updates require id or canonicalName/姓名.'
            ),
          ],
        });
        continue;
      }

      resolvedPerson = rosterByCanonicalName.get(normalizeName(canonicalName));
      if (!resolvedPerson) {
        changes.push({
          rowIndex,
          action: 'reject',
          zoomName: nickname,
          notes: [
            translate(
              `花名册中未找到姓名 ${canonicalName}。`,
              `Canonical name ${canonicalName} was not found in the roster.`
            ),
          ],
        });
        continue;
      }
    }

    const nextRecord: AliasMapping = {
      id: existing?.id,
      zoomName: nickname,
      personId: resolvedPerson.personId,
      notes: existing?.notes ?? '',
      lastUsedAt: lastUsedAt ?? existing?.lastUsedAt,
    };

    if (existing) {
      if (!hasAliasChanges(existing, nextRecord)) {
        changes.push({
          rowIndex,
          action: 'reject',
          personId: nextRecord.personId,
          zoomName: nickname,
          before: toPreviewRecord(existing, rosterById),
          after: toPreviewRecord(nextRecord, rosterById),
          notes: [
            translate(
              '此行不产生任何实际变更。',
              'This row does not produce any actual change.'
            ),
          ],
        });
        continue;
      }

      changes.push({
        rowIndex,
        action: 'update',
        personId: nextRecord.personId,
        zoomName: nickname,
        before: toPreviewRecord(existing, rosterById),
        after: toPreviewRecord(nextRecord, rosterById),
        notes,
      });
    } else {
      changes.push({
        rowIndex,
        action: 'add',
        personId: nextRecord.personId,
        zoomName: nickname,
        before: null,
        after: toPreviewRecord(nextRecord, rosterById),
        notes,
      });
    }

    operations.push({
      action: 'put',
      rowIndex,
      id: existing?.id,
      record: nextRecord,
    });
    workingAliases.set(normalizedNickname, nextRecord);
  }

  const commitPlan: AliasImportCommitPlan | undefined =
    operations.length > 0
      ? {
          kind: 'aliases',
          operations,
          importedCount: operations.length,
        }
      : undefined;

  return {
    kind: 'aliases',
    summary: createSummary(changes, warnings.length),
    changes,
    warnings,
    commitPlan,
  };
}
