import { liveQuery } from 'dexie';
import { get, writable } from 'svelte/store';

import {
  DEFAULT_CLIENT_SCALE,
  getClientScaleFromDexie,
} from '../lib/client-scale-store';
import type { ClientScale } from '../lib/models';

export type { ClientScale } from '../lib/models';

export const CLIENT_SCALE_ORDER: ClientScale[] = [
  'compact',
  'medium',
  'large',
  'xlarge',
  'xxlarge',
];

export const CLIENT_SCALE_ZOOM: Record<ClientScale, number> = {
  compact: 1,
  medium: 1.2,
  large: 1.45,
  xlarge: 1.7,
  xxlarge: 1.95,
};

const clientScaleStore = writable<ClientScale>(DEFAULT_CLIENT_SCALE);

export const clientScale = {
  subscribe: clientScaleStore.subscribe,
};

if (typeof window !== 'undefined') {
  liveQuery(async () => getClientScaleFromDexie()).subscribe({
    next(value) {
      if (get(clientScaleStore) !== value) {
        clientScaleStore.set(value);
      }
    },
    error(error) {
      console.error(
        '[client-scale] Failed to read Settings panel scale from Dexie',
        error
      );
    },
  });
}
