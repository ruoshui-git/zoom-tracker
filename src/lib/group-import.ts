import { parseCsvToObjects } from './csv';
import { translate as t } from './i18n-core';
import type { MeetingProfile, RosterGroup, RosterPerson } from './models';
import {
  cascadeProfileGroup,
  groupChangeImpact,
  groupCodeError,
  groupNameError,
  wouldWidenProfileMessage,
} from './roster-groups';

export interface GroupImportChange {
  rowIndex: number;
  action: 'add' | 'update' | 'delete' | 'reject';
  code: string;
  before?: RosterGroup;
  after?: RosterGroup;
  notes: string[];
}

export function previewGroupImport(
  rawText: string,
  groups: RosterGroup[],
  roster: RosterPerson[],
  profiles: MeetingProfile[]
) {
  const rows = parseCsvToObjects<Record<string, string>>(rawText, ',');
  const seen = new Set<string>();
  let nextProfiles = profiles;
  const changes = rows.map((row, index): GroupImportChange => {
    const fields = Object.fromEntries(Object.entries(row).map(([key, value]) => [key.trim().toLowerCase(), value]));
    const inputCode = fields.code ?? fields['分组代码'] ?? '';
    const code = inputCode.trim();
    const inputName = fields.name ?? fields['分组名称'] ?? '';
    const flag = (fields.delete ?? fields['删除'] ?? '').trim().toLowerCase();
    const reject = (message: string): GroupImportChange => ({
      rowIndex: index + 1, action: 'reject', code, notes: [message],
    });
    const exact = groups.find((group) => group.code === code);
    const matches = exact ? [exact] : groups.filter((group) => group.code.toLowerCase() === code.toLowerCase());
    if (matches.length > 1) {
      return reject(t('分组代码匹配多个现有分组。请使用准确的代码。', 'Group code matches multiple existing groups. Use the exact code.'));
    }
    const before = matches[0];
    const key = before ? `existing:${before.code}` : `new:${code.toLowerCase()}`;
    if (seen.has(key)) {
      return reject(t('此分组在导入文件中重复出现。', 'This group is targeted more than once in the import.'));
    }
    seen.add(key);
    const deleting = ['yes', 'true', '1', '是'].includes(flag);
    if (flag && !deleting && !['no', 'false', '0', '否'].includes(flag)) {
      return reject(t('删除标记无效。', 'Unrecognized delete flag.'));
    }
    if (deleting) {
      if (!before) return reject(t('未找到要删除的分组。', 'Group to delete was not found.'));
      const impact = groupChangeImpact(before.code, roster, nextProfiles);
      if (impact.blocked.length) return reject(wouldWidenProfileMessage(impact.blocked));
      nextProfiles = nextProfiles.map((profile) => cascadeProfileGroup(profile, before.code));
      const names = (items: MeetingProfile[]) => items.map((profile) => profile.name).join(', ');
      return {
        rowIndex: index + 1, action: 'delete', code: before.code, before,
        notes: [
          t(`${impact.members.length} 位成员将改为未分组。`, `${impact.members.length} members will become ungrouped.`),
          ...(impact.included.length ? [t(`统计范围：${names(impact.included)}`, `Included groups: ${names(impact.included)}`)] : []),
          ...(impact.sortOrder.length ? [t(`分组排序：${names(impact.sortOrder)}`, `Group sort order: ${names(impact.sortOrder)}`)] : []),
        ],
      };
    }
    const error = (!before && groupCodeError(inputCode, groups)) || groupNameError(inputName);
    if (error) return reject(error);
    const after = { code: before?.code ?? code, name: inputName.trim() || before?.name || '' };
    return { rowIndex: index + 1, action: before ? 'update' : 'add', code: after.code, before, after, notes: [] };
  });
  const count = (action: GroupImportChange['action']) => changes.filter((change) => change.action === action).length;
  return {
    changes,
    summary: {
      totalRows: rows.length,
      addCount: count('add'),
      updateCount: count('update'),
      deleteCount: count('delete'),
      rejectCount: count('reject'),
      warningCount: 0,
      applicableCount: changes.length - count('reject'),
    },
  };
}
