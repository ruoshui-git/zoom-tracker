import { db } from '../database/db';
import type { MeetingScale } from './models';

export const DEFAULT_MEETING_SCALE: MeetingScale = 'compact';
export const META_MEETING_SCALE_KEY = 'meetingScale';

export function isMeetingScale(value: unknown): value is MeetingScale {
  return (
    value === 'compact' ||
    value === 'medium' ||
    value === 'large' ||
    value === 'xlarge' ||
    value === 'xxlarge'
  );
}

export function normalizeMeetingScale(value: unknown): MeetingScale {
  return isMeetingScale(value) ? value : DEFAULT_MEETING_SCALE;
}

export async function getMeetingScaleFromDexie(): Promise<MeetingScale> {
  const row = await db.appMeta.get(META_MEETING_SCALE_KEY);
  return normalizeMeetingScale(row?.value);
}
