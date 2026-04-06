import type { AttendanceRow, SessionMode } from './models';
import type { SummaryStatKey, SummaryStats } from './status-summary-config';

export type AttendanceTag =
  | 'seen'
  | 'full_present'
  | 'late'
  | 'left_early'
  | 'returned'
  | 'missing'
  | 'guest'
  | 'unmatched'
  | 'ignored';

export interface AttendanceTagInfo {
  id: AttendanceTag;
  zh: string;
  en: string;
  zhCompact: string;
  enCompact: string;
  colorVar: string;
  rosterOnly: boolean;
}

export const ATTENDANCE_TAGS: AttendanceTagInfo[] = [
  {
    id: 'seen',
    zh: '到过',
    en: 'Seen',
    zhCompact: '到',
    enCompact: 'Se',
    colorVar: '--haven-status-seen',
    rosterOnly: false,
  },
  {
    id: 'full_present',
    zh: '全程到场',
    en: 'Full Present',
    zhCompact: '全',
    enCompact: 'FP',
    colorVar: '--haven-status-full-present',
    rosterOnly: false,
  },
  {
    id: 'late',
    zh: '迟到',
    en: 'Late',
    zhCompact: '迟',
    enCompact: 'Lt',
    colorVar: '--haven-status-late',
    rosterOnly: false,
  },
  {
    id: 'returned',
    zh: '返回',
    en: 'Returned',
    zhCompact: '返',
    enCompact: 'R',
    colorVar: '--haven-status-returned',
    rosterOnly: false,
  },
  {
    id: 'left_early',
    zh: '早退',
    en: 'Left Early',
    zhCompact: '退',
    enCompact: 'LE',
    colorVar: '--haven-status-left-early',
    rosterOnly: false,
  },
  {
    id: 'missing',
    zh: '缺席',
    en: 'Absent',
    zhCompact: '缺',
    enCompact: 'A',
    colorVar: '--haven-status-absent',
    rosterOnly: true,
  },
  {
    id: 'ignored',
    zh: '不计入',
    en: 'Ignored',
    zhCompact: '忽',
    enCompact: 'Ig',
    colorVar: '--haven-status-ignored',
    rosterOnly: true,
  },
  {
    id: 'guest',
    zh: '来宾',
    en: 'Guest',
    zhCompact: '宾',
    enCompact: 'G',
    colorVar: '--haven-status-guest',
    rosterOnly: true,
  },
  {
    id: 'unmatched',
    zh: '未匹配',
    en: 'Unmatched',
    zhCompact: '未',
    enCompact: 'Un',
    colorVar: '--haven-status-unmatched',
    rosterOnly: true,
  },
];

// Priority for rendering status chips in constrained space.
// More problematic statuses appear first so compact views keep the most actionable tags.
const STATUS_TAG_PRIORITY: AttendanceTag[] = [
  'left_early',
  'late',
  'returned',
  'full_present',
  'seen',
  'missing',
  'ignored',
  'guest',
  'unmatched',
];

export function sortAttendanceTagsByPriority(
  tags: AttendanceTag[]
): AttendanceTag[] {
  const unique = [...new Set(tags)];
  return unique.sort((left, right) => {
    const leftIndex = STATUS_TAG_PRIORITY.indexOf(left);
    const rightIndex = STATUS_TAG_PRIORITY.indexOf(right);
    const normalizedLeft =
      leftIndex === -1 ? STATUS_TAG_PRIORITY.length : leftIndex;
    const normalizedRight =
      rightIndex === -1 ? STATUS_TAG_PRIORITY.length : rightIndex;
    return normalizedLeft - normalizedRight;
  });
}

export function isCountedAttendanceRow(
  row: AttendanceRow,
  mode: SessionMode
): boolean {
  if (mode === 'generic') {
    return true;
  }
  return row.matchStatus === 'matched' || row.matchStatus === 'split';
}

export function deriveAttendanceTags(
  row: AttendanceRow,
  mode: SessionMode,
  options?: {
    includeIdentityTags?: boolean;
    includeIgnoredAggregate?: boolean;
  }
): AttendanceTag[] {
  const includeIdentityTags = options?.includeIdentityTags ?? true;
  const includeIgnoredAggregate = options?.includeIgnoredAggregate ?? true;
  const isCounted = isCountedAttendanceRow(row, mode);
  const tags: AttendanceTag[] = [];

  if (isCounted && row.hasBeenSeen) {
    tags.push('seen');
  }

  if (
    isCounted &&
    row.hasBeenSeen &&
    row.isCurrentlyPresent &&
    !row.wasLate &&
    row.currentStatus !== 'returnedAfterLongAbsence'
  ) {
    tags.push('full_present');
  }

  if (isCounted && row.hasBeenSeen && row.wasLate) {
    tags.push('late');
  }

  if (isCounted && row.hasBeenSeen && !row.isCurrentlyPresent) {
    if (row.currentStatus === 'leftEarly') {
      tags.push('left_early');
    }
  }

  if (
    isCounted &&
    row.hasBeenSeen &&
    row.currentStatus === 'returnedAfterLongAbsence' &&
    row.isCurrentlyPresent
  ) {
    tags.push('returned');
  }

  if (mode === 'roster' && isCounted && row.currentStatus === 'missing') {
    tags.push('missing');
  }

  if (
    mode === 'roster' &&
    !isCounted &&
    row.hasBeenSeen &&
    includeIgnoredAggregate
  ) {
    tags.push('ignored');
  }

  if (mode === 'roster' && includeIdentityTags && row.matchStatus === 'guest') {
    tags.push('guest');
  }

  if (
    mode === 'roster' &&
    includeIdentityTags &&
    row.matchStatus === 'unmatched'
  ) {
    tags.push('unmatched');
  }

  return sortAttendanceTagsByPriority(tags);
}

export function computeAttendanceSummary(
  rows: AttendanceRow[],
  mode: SessionMode,
  options?: { isEnded?: boolean }
): SummaryStats {
  const isEnded = options?.isEnded ?? false;
  let seen = 0;
  let fullPresent = 0;
  let late = 0;
  let returned = 0;
  let leftEarly = 0;
  let absent = 0;
  let ignored = 0;
  let total = 0;

  for (const row of rows) {
    const isCounted = isCountedAttendanceRow(row, mode);
    const tags = deriveAttendanceTags(row, mode, {
      includeIdentityTags: false,
      includeIgnoredAggregate: true,
    });

    if (tags.includes('seen')) seen += 1;
    if (tags.includes('full_present')) fullPresent += 1;
    if (tags.includes('late')) late += 1;
    if (tags.includes('returned')) returned += 1;
    if (tags.includes('left_early')) leftEarly += 1;
    if (tags.includes('missing')) absent += 1;
    if (
      mode === 'roster' &&
      !isCounted &&
      (isEnded ? row.hasBeenSeen : row.isCurrentlyPresent)
    ) {
      ignored += 1;
    }

    if (mode === 'generic') {
      if (row.hasBeenSeen) {
        total += 1;
      }
      continue;
    }

    if (isCounted) {
      total += 1;
    }
  }

  return {
    seen,
    fullPresent,
    late,
    returned,
    leftEarly,
    absent,
    ignored,
    total,
  };
}

const PRESET_TAG_MAP: Record<
  Exclude<SummaryStatKey, 'total'>,
  AttendanceTag[]
> = {
  seen: ['seen'],
  fullPresent: ['full_present'],
  late: ['late'],
  returned: ['returned'],
  leftEarly: ['left_early'],
  absent: ['missing'],
  ignored: ['ignored', 'guest', 'unmatched'],
};

export function getPresetTags(preset: SummaryStatKey | null): AttendanceTag[] {
  if (!preset || preset === 'total') {
    return [];
  }
  return PRESET_TAG_MAP[preset];
}
