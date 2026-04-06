import { derived, writable } from 'svelte/store';

export type ExportArtifactStatus =
  | 'uploading'
  | 'ready'
  | 'opening'
  | 'opened'
  | 'failed';

export interface ExportArtifactRecord {
  id: string;
  filename: string;
  mimeType: string;
  createdAt: string;
  content: string;
  status: ExportArtifactStatus;
  downloadUrl?: string;
  lastOpenedAt?: string;
  errorMessage?: string;
}

export interface FailedExportAttempt {
  id: string;
  kind: 'session-package' | 'config-bundle';
  createdAt: string;
  errorMessage: string;
  sessionId?: number;
  includeJson?: boolean;
  includeSummaryCsv?: boolean;
  includeSnapshotCsv?: boolean;
  includeRoster?: boolean;
  includeAliases?: boolean;
  includeProfiles?: boolean;
}

const exportArtifactsStore = writable<ExportArtifactRecord[]>([]);
export const exportTrayExpanded = writable(false);
export const exportTrayDismissed = writable(false);
export const exportTrayPinnedVisible = writable(false);

export const exportArtifacts = derived(exportArtifactsStore, (items) => items);
export const pendingExportFiles = derived(exportArtifactsStore, (items) =>
  items.filter((item) => item.status !== 'opened')
);
export const completedExportFiles = derived(exportArtifactsStore, (items) =>
  items.filter((item) => item.status === 'opened')
);
export const failedExportAttempts = writable<FailedExportAttempt[]>([]);
export const exportTrayAttentionCount = derived(
  [pendingExportFiles, failedExportAttempts],
  ([pendingItems, failedItems]) => pendingItems.length + failedItems.length
);
export const exportTrayItemCount = derived(
  [pendingExportFiles, completedExportFiles, failedExportAttempts],
  ([pendingItems, completedItems, failedItems]) =>
    pendingItems.length + completedItems.length + failedItems.length
);
export const exportTrayVisible = derived(
  [
    exportTrayItemCount,
    exportTrayAttentionCount,
    exportTrayDismissed,
    exportTrayPinnedVisible,
  ],
  ([itemCount, attentionCount, dismissed, pinnedVisible]) => {
    if (dismissed) {
      return false;
    }
    if (pinnedVisible) {
      return true;
    }
    return itemCount > 0 && attentionCount > 0;
  }
);

export function showExportTray(options: { expanded?: boolean } = {}) {
  exportTrayDismissed.set(false);
  exportTrayPinnedVisible.set(true);
  if (options.expanded !== undefined) {
    exportTrayExpanded.set(options.expanded);
  }
}

export function collapseExportTray() {
  exportTrayExpanded.set(false);
}

export function dismissExportTray() {
  exportTrayExpanded.set(false);
  exportTrayPinnedVisible.set(false);
  exportTrayDismissed.set(true);
}

export function queueExportArtifact(args: {
  filename: string;
  mimeType: string;
  content: string;
}) {
  const item: ExportArtifactRecord = {
    id: `export-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    filename: args.filename,
    mimeType: args.mimeType,
    content: args.content,
    createdAt: new Date().toISOString(),
    status: 'uploading',
  };

  exportArtifactsStore.update((items) => [item, ...items]);
  showExportTray({ expanded: true });
  return item;
}

export function patchExportArtifact(
  id: string,
  patch: Partial<
    Omit<
      ExportArtifactRecord,
      'id' | 'createdAt' | 'filename' | 'mimeType' | 'content'
    >
  >
) {
  exportArtifactsStore.update((items) =>
    items.map((item) => (item.id === id ? { ...item, ...patch } : item))
  );
}

export function markExportArtifactReady(id: string, downloadUrl: string) {
  patchExportArtifact(id, {
    status: 'ready',
    downloadUrl,
    errorMessage: undefined,
  });
}

export function markExportArtifactOpening(id: string) {
  patchExportArtifact(id, {
    status: 'opening',
    errorMessage: undefined,
  });
}

export function markExportArtifactOpened(id: string) {
  patchExportArtifact(id, {
    status: 'opened',
    lastOpenedAt: new Date().toISOString(),
    errorMessage: undefined,
  });
}

export function markExportArtifactFailed(id: string, errorMessage: string) {
  patchExportArtifact(id, {
    status: 'failed',
    errorMessage,
  });
}

export function removeExportArtifact(id: string) {
  exportArtifactsStore.update((items) =>
    items.filter((item) => item.id !== id)
  );
}

export function clearPendingExportFiles() {
  exportArtifactsStore.update((items) =>
    items.filter((item) => item.status === 'opened')
  );
}

export function clearCompletedExportFiles() {
  exportArtifactsStore.update((items) =>
    items.filter((item) => item.status !== 'opened')
  );
}

export function registerFailedExportAttempt(
  args: Omit<FailedExportAttempt, 'id' | 'createdAt'>
) {
  const item: FailedExportAttempt = {
    id: `export-failed-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
    ...args,
  };

  failedExportAttempts.update((items) => [item, ...items]);
  showExportTray({ expanded: true });
  return item;
}

export function removeFailedExportAttempt(id: string) {
  failedExportAttempts.update((items) =>
    items.filter((item) => item.id !== id)
  );
}

export function clearFailedExportAttempts() {
  failedExportAttempts.set([]);
}
