import { writable } from 'svelte/store';

/** Whether the peer webview (Meeting ↔ Main Client) is connected via heartbeat. */
export const effectiveConnection = writable(false);

/** Whether the connected Meeting Client has an active live session. */
export const meetingHasLiveSession = writable(false);

/** Whether this webview is Main Client (true) or Meeting Client (false). */
export const isMainClient = writable(false);

/** Whether the Zoom sidebar app is in the expanded state (≥346px). */
export const isAppExpanded = writable(false);

/** Whether the Zoom sidebar app is popped out as a separate window. */
export const isAppPoppedOut = writable(false);

/** Current sync status for UI display. */
export const syncStatus = writable<{ state: string; errorCode?: string }>({
  state: 'idle',
});

/** Whether a sync operation is currently in progress. */
export const isSyncing = writable(false);

/**
 * Action callbacks registered by App.svelte so child views can trigger them.
 * Set once during App mount; cleared on unmount.
 */
export const appActions = writable<{
  triggerSync?: () => Promise<void>;
  toggleAppExpand?: () => Promise<void>;
  setFilterPreset?: (status: string) => void;
  switchTab?: (tabPath: string) => void;
}>({});
