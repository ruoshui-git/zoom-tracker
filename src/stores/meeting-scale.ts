import { liveQuery } from 'dexie';
import { get, writable } from 'svelte/store';

import {
  DEFAULT_MEETING_SCALE,
  getMeetingScaleFromDexie,
} from '../lib/meeting-scale-store';
import type { MeetingScale } from '../lib/models';

export type { MeetingScale } from '../lib/models';

export const SCALE_ORDER: MeetingScale[] = [
  'compact',
  'medium',
  'large',
  'xlarge',
  'xxlarge',
];

export const SCALE_ZOOM: Record<MeetingScale, number> = {
  compact: 1,
  medium: 1.2,
  large: 1.45,
  xlarge: 1.7,
  xxlarge: 1.95,
};

const meetingScaleStore = writable<MeetingScale>(DEFAULT_MEETING_SCALE);

export const meetingScale = {
  subscribe: meetingScaleStore.subscribe,
};

if (typeof window !== 'undefined') {
  liveQuery(async () => getMeetingScaleFromDexie()).subscribe({
    next(value) {
      if (get(meetingScaleStore) !== value) {
        meetingScaleStore.set(value);
      }
    },
    error(error) {
      console.error(
        '[meeting-scale] Failed to read Meeting scale from Dexie',
        error
      );
    },
  });
}
