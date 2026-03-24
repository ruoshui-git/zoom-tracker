import type {
  AliasImportCommitPlan,
  AliasImportPreviewChange,
  AliasMappingPreviewRecord,
  ConfigImportPreviewResult,
} from './new-app/contracts';
import { parseCsvToObjects } from './csv';
import type { AliasMapping, RosterPerson } from './models';
import { normalizeName } from './name-utils';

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
  zoom名称: 'nickname',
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
  const rosterByCanonicalName = new Map<string, RosterPerson[]>();
  const existingByNickname = new Map(
    args.existingAliases.map((alias) => [normalizeName(alias.zoomName), alias])
  );
  const seenNicknames = new Set<string>();

  for (const person of args.existingRoster) {
    const key = normalizeName(person.canonicalName);
    const current = rosterByCanonicalName.get(key) ?? [];
    current.push(person);
    rosterByCanonicalName.set(key, current);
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
        notes: ['ID 必须是正整数。'],
      });
      continue;
    }

    if (deleteFlag === null) {
      changes.push({
        rowIndex,
        action: 'reject',
        personId: personId ?? undefined,
        zoomName: nickname || undefined,
        notes: ['delete/删除 只接受 true/false、yes/no、1/0 等布尔值。'],
      });
      continue;
    }

    if (!nickname) {
      changes.push({
        rowIndex,
        action: 'reject',
        personId: personId ?? undefined,
        notes: ['nickname/用户名 为必填项。'],
      });
      continue;
    }

    if (seenNicknames.has(normalizedNickname)) {
      changes.push({
        rowIndex,
        action: 'reject',
        personId: personId ?? undefined,
        zoomName: nickname,
        notes: [`用户名 ${nickname} 在同一次导入中重复出现。`],
      });
      continue;
    }
    seenNicknames.add(normalizedNickname);

    const existing = existingByNickname.get(normalizedNickname);

    if (deleteFlag) {
      if (!existing) {
        changes.push({
          rowIndex,
          action: 'reject',
          personId: personId ?? undefined,
          zoomName: nickname,
          notes: [`找不到用户名 ${nickname}，无法删除。`],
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
      existingByNickname.delete(normalizedNickname);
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
          notes: [`找不到 ID ${personId} 对应的花名册人员。`],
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
          notes: ['ID 与 canonicalName/姓名 不一致。'],
        });
        continue;
      }
    } else {
      if (!canonicalName) {
        changes.push({
          rowIndex,
          action: 'reject',
          zoomName: nickname,
          notes: ['新增或更新时必须提供 id 或 canonicalName/姓名。'],
        });
        continue;
      }

      const candidates = rosterByCanonicalName.get(normalizeName(canonicalName)) ?? [];
      if (candidates.length === 0) {
        changes.push({
          rowIndex,
          action: 'reject',
          zoomName: nickname,
          notes: [`找不到姓名 ${canonicalName} 对应的花名册人员。`],
        });
        continue;
      }

      if (candidates.length > 1) {
        changes.push({
          rowIndex,
          action: 'reject',
          zoomName: nickname,
          notes: [`姓名 ${canonicalName} 匹配到多位花名册人员，请改用 ID。`],
        });
        continue;
      }

      resolvedPerson = candidates[0];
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
          notes: ['当前行没有产生任何实际变更。'],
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
    existingByNickname.set(normalizedNickname, nextRecord);
  }

  const commitPlan =
    operations.length > 0
      ? {
          kind: 'aliases' as const,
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
