import { writable } from 'svelte/store';
import { db } from '../database/db';

export const META_FILTER_DEFAULTS_CLOSED_KEY = 'filterDefaultsClosed';

export type FilterDefaultsState = {
  allClosed: boolean;
};

/**
 * Retrieves the filter defaults state from Dexie appMeta.
 * Returns true if all filters should start closed, true (default) if closed.
 */
export async function getFilterDefaultsFromDexie(): Promise<boolean> {
  const row = await db.appMeta.get(META_FILTER_DEFAULTS_CLOSED_KEY);
  return (row?.value as boolean | undefined) ?? true;
}

/**
 * Saves the filter defaults state to Dexie appMeta.
 * @param allClosed - true to have all filters close by default, false for open
 */
export async function setFilterDefaultsInDexie(
  allClosed: boolean
): Promise<void> {
  await db.appMeta.put({
    key: META_FILTER_DEFAULTS_CLOSED_KEY,
    value: allClosed,
    updatedAt: new Date().toISOString(),
  });
}

/**
 * Creates a reactive store for filter defaults state.
 * Initializes from Dexie on first access and syncs writes back to Dexie.
 */
export function createFilterDefaultsStore() {
  const {
    subscribe,
    set: setStore,
    update,
  } = writable<FilterDefaultsState>({
    allClosed: true,
  });

  // Initialize from Dexie on creation
  getFilterDefaultsFromDexie().then((allClosed) => {
    setStore({ allClosed });
  });

  // Auto-sync store writes to Dexie
  subscribe((state) => {
    void setFilterDefaultsInDexie(state.allClosed);
  });

  return {
    subscribe,
    setAllClosed: (allClosed: boolean) => {
      setStore({ allClosed });
    },
    update,
  };
}

// Export a singleton instance
export const filterDefaults = createFilterDefaultsStore();
