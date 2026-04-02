/**
 * Status summary configuration for attendance summary bars.
 *
 * TERMINOLOGY NOTE:
 * - "returned" in UI and summary bars is shorthand for `returnedAfterLongAbsence` (the LiveStatus enum value).
 *   A participant is "returned" only if their absence gap exceeds the return window threshold,
 *   filtering out brief internet disconnects.
 * - "seen" means participant was observed at least once during the session.
 * - "full_present" is tracked as a row tag (not a summary key) meaning on time, stayed, no issue tags.
 * - "absent" is the display label for the internal `missing` LiveStatus (roster mode only).
 */

export type SummaryStatKey = 'seen' | 'late' | 'returned' | 'leftEarly' | 'absent' | 'ignored' | 'total';

export interface SummaryStatConfig {
  key: SummaryStatKey;
  /** Full Chinese label */
  zh: string;
  /** Full English label */
  en: string;
  /** Compact Chinese abbreviation (for Meeting client) */
  zhCompact: string;
  /** Compact English abbreviation (for Meeting client) */
  enCompact: string;
  /** CSS custom property name for the color */
  colorVar: string;
  /** Whether this stat only appears in roster mode */
  rosterOnly: boolean;
}

/**
 * Ordered list of summary stats. Order = display order in summary bar.
 */
export const summaryStatConfigs: SummaryStatConfig[] = [
  {
    key: 'seen',
    zh: '到过',
    en: 'Seen',
    zhCompact: '到',
    enCompact: 'Se',
    colorVar: '--haven-status-seen',
    rosterOnly: false,
  },
  {
    key: 'late',
    zh: '迟到',
    en: 'Late',
    zhCompact: '迟',
    enCompact: 'Lt',
    colorVar: '--haven-status-late',
    rosterOnly: false,
  },
  {
    key: 'returned',
    zh: '返回',
    en: 'Returned',
    zhCompact: '返',
    enCompact: 'R',
    colorVar: '--haven-status-returned',
    rosterOnly: false,
  },
  {
    key: 'leftEarly',
    zh: '早退',
    en: 'Left Early',
    zhCompact: '退',
    enCompact: 'LE',
    colorVar: '--haven-status-left-early',
    rosterOnly: false,
  },
  {
    key: 'absent',
    zh: '缺席',
    en: 'Absent',
    zhCompact: '缺',
    enCompact: 'A',
    colorVar: '--haven-status-absent',
    rosterOnly: true,
  },
  {
    key: 'ignored',
    zh: '不计入',
    en: 'Ignored',
    zhCompact: '忽',
    enCompact: 'Ig',
    colorVar: '--haven-status-ignored',
    rosterOnly: true,
  },
  {
    key: 'total',
    zh: '总计',
    en: 'Total',
    zhCompact: '总',
    enCompact: 'T',
    colorVar: '--haven-text',
    rosterOnly: false,
  },
];

/**
 * Compute attendance summary from AttendanceRow[].
 *
 * "seen"    = people observed at least once during the session.
 * "absent"  = internal `missing` status (roster-expected, never seen).
 * "returned" = shorthand for returnedAfterLongAbsence.
 * "ignored" = unmatched + guest (excluded from total).
 * "total"   = all counted rows (generic: seen rows, roster: matched+split rows including absent).
 */
export interface SummaryStats {
  seen: number;
  late: number;
  returned: number;
  leftEarly: number;
  absent: number;
  ignored: number;
  total: number;
}
