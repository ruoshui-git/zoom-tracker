import type { AttendanceRow, SessionRecord } from './models';
import {
  ATTENDANCE_TAGS,
  deriveAttendanceTags,
  type AttendanceTag,
} from './attendance-status';

export type AttendanceGrade =
  | 'excellent'
  | 'good'
  | 'moderate'
  | 'poor'
  | 'absent';

export interface AttendanceScoreResult {
  /** 0–100 percentage */
  percentage: number;
  grade: AttendanceGrade;
  /** Haven CSS variable name for the grade color */
  colorVar: string;
  /** Chinese label */
  label: string;
  /** English label */
  labelEn: string;
}

const ATTENDANCE_GRADE_CONFIG: Record<
  AttendanceGrade,
  { minPerc: number; colorVar: string; label: string; labelEn: string }
> = {
  excellent: {
    minPerc: 90,
    colorVar: '--haven-success',
    label: '优秀',
    labelEn: 'Excellent',
  },
  good: {
    minPerc: 75,
    colorVar: '--haven-info',
    label: '良好',
    labelEn: 'Good',
  },
  moderate: {
    minPerc: 50,
    colorVar: '--haven-warning',
    label: '一般',
    labelEn: 'Moderate',
  },
  poor: {
    minPerc: 1,
    colorVar: '--haven-danger',
    label: '较差',
    labelEn: 'Poor',
  },
  absent: {
    minPerc: 0,
    colorVar: '--haven-text-muted',
    label: '缺席',
    labelEn: 'Absent',
  },
};

export function computeAttendanceScore(
  totalPresenceMinutes: number,
  sessionDurationMinutes: number
): AttendanceScoreResult {
  if (
    !Number.isFinite(totalPresenceMinutes) ||
    !Number.isFinite(sessionDurationMinutes)
  ) {
    throw new Error('Invalid numeric input');
  }

  if (sessionDurationMinutes <= 0) {
    return {
      percentage: 0,
      grade: 'absent',
      colorVar: ATTENDANCE_GRADE_CONFIG.absent.colorVar,
      label: ATTENDANCE_GRADE_CONFIG.absent.label,
      labelEn: ATTENDANCE_GRADE_CONFIG.absent.labelEn,
    };
  }

  const clampedPresence = Math.min(
    Math.max(totalPresenceMinutes, 0),
    sessionDurationMinutes
  );
  const rawPct = (clampedPresence / sessionDurationMinutes) * 100;
  const percentage = Math.round(rawPct);

  let grade: AttendanceGrade = 'absent';
  if (percentage >= 90) {
    grade = 'excellent';
  } else if (percentage >= 75) {
    grade = 'good';
  } else if (percentage >= 50) {
    grade = 'moderate';
  } else if (percentage > 0) {
    grade = 'poor';
  } else {
    grade = 'absent';
  }

  const config = ATTENDANCE_GRADE_CONFIG[grade];

  return {
    percentage,
    grade,
    colorVar: config.colorVar,
    label: config.label,
    labelEn: config.labelEn,
  };
}

export type PostSessionTag = Exclude<AttendanceTag, 'ignored'>;

export interface PostSessionTagInfo {
  id: PostSessionTag;
  zh: string;
  en: string;
  colorVar: string;
}

export const POST_SESSION_TAGS: PostSessionTagInfo[] = ATTENDANCE_TAGS.filter(
  (tag) => tag.id !== 'ignored'
).map((tag) => ({
  id: tag.id as PostSessionTag,
  zh: tag.zh,
  en: tag.en,
  colorVar: tag.colorVar,
}));

export function derivePostSessionTags(
  row: AttendanceRow,
  mode: 'generic' | 'roster' = 'roster'
): PostSessionTag[] {
  return deriveAttendanceTags(row, mode, {
    includeIdentityTags: true,
    includeIgnoredAggregate: false,
  }).filter((tag): tag is PostSessionTag => tag !== 'ignored');
}

export function getSessionDurationMinutes(
  session: Pick<SessionRecord, 'startedAt' | 'endedAt'>
): number {
  if (!session?.startedAt) {
    return 0;
  }

  const start = new Date(session.startedAt);
  if (Number.isNaN(start.getTime())) {
    return 0;
  }

  const end = session.endedAt ? new Date(session.endedAt) : new Date();
  if (Number.isNaN(end.getTime())) {
    return 0;
  }

  const duration = (end.getTime() - start.getTime()) / 60000;
  return duration <= 0 ? 0 : duration;
}
