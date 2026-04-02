import { db } from '../database/db';
import type { ClientScale } from './models';

export const DEFAULT_CLIENT_SCALE: ClientScale = 'compact';
export const META_CLIENT_SCALE_KEY = 'clientScale';

export function isClientScale(value: unknown): value is ClientScale {
  return (
    value === 'compact' ||
    value === 'medium' ||
    value === 'large' ||
    value === 'xlarge' ||
    value === 'xxlarge'
  );
}

export function normalizeClientScale(value: unknown): ClientScale {
  return isClientScale(value) ? value : DEFAULT_CLIENT_SCALE;
}

export async function getClientScaleFromDexie(): Promise<ClientScale> {
  const row = await db.appMeta.get(META_CLIENT_SCALE_KEY);
  return normalizeClientScale(row?.value);
}
