import type { Table } from 'dexie';
import { translate as t } from './i18n-core';
import type { MeetingProfile, RosterGroup, RosterPerson } from './models';
import { GROUP_UNGROUPED } from './name-utils';
import { matchesSimpleWildcardPattern } from './profile-patterns';

const control = /[\p{Cc}\p{Cs}\u2028\u2029]/u;
const codeSeparators = /[*,，、;；]/u;
const clearTokens = new Set([GROUP_UNGROUPED.toLowerCase(), '未分组', 'ungrouped']);

export function groupIdentity(value: string | undefined | null): string {
  const code = value?.trim() ?? '';
  return code === GROUP_UNGROUPED ? '' : code;
}

export function isGroupClearToken(value: string): boolean {
  return clearTokens.has(value.trim().toLowerCase());
}

export function groupCodeError(
  value: string,
  groups: RosterGroup[],
  except?: string
): string | undefined {
  const code = value.trim();
  if (!code || [...code].length > 32) {
    return t('分组代码须为 1 至 32 个字符。', 'Group code must be 1 to 32 characters.');
  }
  if (control.test(value) || codeSeparators.test(code)) {
    return t('分组代码不能包含星号、列表分隔符、换行或控制字符。', 'Group code cannot contain asterisks, list separators, line breaks, or control characters.');
  }
  if (isGroupClearToken(code)) {
    return t('此分组代码是保留值。', 'This group code is reserved.');
  }
  if (groups.some((group) =>
    group.code !== except && group.code.toLowerCase() === code.toLowerCase()
  )) {
    return t('分组代码已存在（不区分大小写）。', 'A group with this code already exists (ignoring case).');
  }
}

export function groupNameError(value: string): string | undefined {
  if ([...value.trim()].length > 80 || control.test(value)) {
    return t('分组名称最多 80 个字符，不能包含换行或控制字符。', 'Group name must be at most 80 characters and cannot contain line breaks or control characters.');
  }
}

export function rosterGroupError(value: string, groups: RosterGroup[]): string | undefined {
  const code = groupIdentity(value);
  return !code || groups.some((group) => group.code === code)
    ? undefined
    : groupCodeError(value, groups);
}

export function isExactGroup(pattern: string, code: string): boolean {
  return !pattern.includes('*') && groupIdentity(pattern) === code;
}

export function profileGroupPatternError(
  pattern: string,
  groups: RosterGroup[],
  existing: string[] = []
): string | undefined {
  if (existing.includes(pattern)) return;
  if (!pattern.includes('*')) {
    return groupIdentity(pattern)
      ? rosterGroupError(pattern, groups)
      : groupCodeError(pattern, groups);
  }
  if (control.test(pattern) || /[,\n]/.test(pattern)) {
    return t('通配符规则不能包含逗号、换行或控制字符。', 'A wildcard pattern cannot contain commas, line breaks, or control characters.');
  }
}

export function groupName(code: string | undefined | null, groups: RosterGroup[]): string {
  const identity = groupIdentity(code);
  return identity ? groups.find((group) => group.code === identity)?.name ?? '' : '';
}

export function compareGroupCodes(left: string, right: string): number {
  return left.localeCompare(right, 'zh-CN', { numeric: true });
}

export function groupMatchesSearch(
  code: string | undefined | null,
  query: string,
  groups: RosterGroup[]
): boolean {
  const needle = query.trim().toLowerCase();
  const identity = groupIdentity(code);
  return identity.toLowerCase().includes(needle) ||
    groupName(identity, groups).toLowerCase().includes(needle) ||
    (!identity && ('ungrouped'.includes(needle) || '未分组'.includes(needle)));
}

export function missingRosterGroups(
  groups: RosterGroup[],
  roster: RosterPerson[],
  profiles: MeetingProfile[]
): RosterGroup[] {
  const known = new Set(groups.map((group) => group.code));
  const missing: RosterGroup[] = [];
  function add(value: string) {
    const code = groupIdentity(value);
    if (code && !known.has(code)) {
      missing.push({ code, name: '' });
      known.add(code);
    }
  }
  roster.forEach((person) => add(person.group));
  for (const profile of profiles) {
    for (const pattern of [...(profile.includedSubgroups ?? []), ...(profile.groupSortOrder ?? [])]) {
      if (typeof pattern === 'string' && !pattern.includes('*')) add(pattern);
    }
  }
  return missing;
}

export async function ensureRosterGroups(tables: {
  rosterGroups: Table<RosterGroup>;
  rosterPeople: Table<RosterPerson>;
  meetingProfiles: Table<MeetingProfile>;
}): Promise<number> {
  const [groups, people, profiles] = await Promise.all([
    tables.rosterGroups.toArray(),
    tables.rosterPeople.toArray(),
    tables.meetingProfiles.toArray(),
  ]);
  const missing = missingRosterGroups(groups, people, profiles);
  if (missing.length) await tables.rosterGroups.bulkAdd(missing);
  return missing.length;
}

export function normalizeBackupGroups(value: unknown): RosterGroup[] {
  if (value === undefined) return [];
  const invalid = () => new Error(t('备份中的分组列表无效或有重复代码。', 'Backup group list is invalid or contains duplicate codes.'));
  if (!Array.isArray(value)) throw invalid();
  const codes = new Set<string>();
  return value.map((entry) => {
    if (!entry || typeof entry.code !== 'string' || typeof entry.name !== 'string') {
      throw invalid();
    }
    const code = groupIdentity(entry.code);
    if (!code || codes.has(code)) throw invalid();
    codes.add(code);
    return { code, name: entry.name };
  });
}

export function groupChangeImpact(code: string, roster: RosterPerson[], profiles: MeetingProfile[], to?: string) {
  const members = roster.filter((person) => groupIdentity(person.group) === code);
  const included = profiles.filter((profile) =>
    (profile.includedSubgroups ?? []).some((pattern) => isExactGroup(pattern, code))
  );
  const sortOrder = profiles.filter((profile) =>
    profile.groupSortOrder?.some((pattern) => isExactGroup(pattern, code))
  );
  const blocked = included.filter((profile) =>
    profile.includedSubgroups.every((pattern) => isExactGroup(pattern, code))
  );
  const lostWildcards = to === undefined ? [] : profiles.flatMap((profile) =>
    [...new Set([...(profile.includedSubgroups ?? []), ...(profile.groupSortOrder ?? [])])]
      .filter((pattern) => pattern.includes('*') &&
        matchesSimpleWildcardPattern(pattern, code) && !matchesSimpleWildcardPattern(pattern, to))
      .map((pattern) => ({ profile, pattern }))
  );
  return { members, included, sortOrder, blocked, lostWildcards };
}

export function wouldWidenProfileMessage(profiles: MeetingProfile[]): string {
  const names = profiles.map((profile) => profile.name).join(', ');
  return t(
    `删除此分组会扩大以下考勤配置的范围：${names}。请先修改这些配置。`,
    `Deleting this group would widen the scope of these attendance profiles: ${names}. Change them first.`
  );
}

export function cascadeProfileGroup(profile: MeetingProfile, code: string, to?: string): MeetingProfile {
  const cascade = (patterns: string[]) => patterns.flatMap((pattern) =>
    isExactGroup(pattern, code) ? (to === undefined ? [] : [to]) : [pattern]
  );
  return {
    ...profile,
    includedSubgroups: cascade(profile.includedSubgroups ?? []),
    groupSortOrder: profile.groupSortOrder && cascade(profile.groupSortOrder),
  };
}
