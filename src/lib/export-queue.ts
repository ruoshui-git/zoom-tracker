import { writable } from 'svelte/store';

export interface ExportArtifactRecord {
  id: string;
  filename: string;
  mimeType: string;
  createdAt: string;
  content: string;
  url: string;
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

export const pendingExportFiles = writable<ExportArtifactRecord[]>([]);
export const completedExportFiles = writable<ExportArtifactRecord[]>([]);
export const failedExportAttempts = writable<FailedExportAttempt[]>([]);

export function registerPendingExportFile(args: {
  filename: string;
  mimeType: string;
  content: string;
  url: string;
}) {
  const item: ExportArtifactRecord = {
    id: `export-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    filename: args.filename,
    mimeType: args.mimeType,
    content: args.content,
    url: args.url,
    createdAt: new Date().toISOString(),
  };

  pendingExportFiles.update((items) => [item, ...items]);
  return item;
}

export function markPendingExportFileCompleted(id: string) {
  let completedItem: ExportArtifactRecord | undefined;

  pendingExportFiles.update((items) => {
    completedItem = items.find((item) => item.id === id);
    return items.filter((item) => item.id !== id);
  });

  if (completedItem) {
    completedExportFiles.update((items) => [completedItem!, ...items]);
  }
}

export function removePendingExportFile(id: string) {
  pendingExportFiles.update((items) => {
    const target = items.find((item) => item.id === id);
    if (target) {
      URL.revokeObjectURL(target.url);
    }
    return items.filter((item) => item.id !== id);
  });
}

export function removeCompletedExportFile(id: string) {
  completedExportFiles.update((items) => {
    const target = items.find((item) => item.id === id);
    if (target) {
      URL.revokeObjectURL(target.url);
    }
    return items.filter((item) => item.id !== id);
  });
}

export function clearPendingExportFiles() {
  pendingExportFiles.update((items) => {
    for (const item of items) {
      URL.revokeObjectURL(item.url);
    }
    return [];
  });
}

export function clearCompletedExportFiles() {
  completedExportFiles.update((items) => {
    for (const item of items) {
      URL.revokeObjectURL(item.url);
    }
    return [];
  });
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
  return item;
}

export function removeFailedExportAttempt(id: string) {
  failedExportAttempts.update((items) => items.filter((item) => item.id !== id));
}

export function clearFailedExportAttempts() {
  failedExportAttempts.set([]);
}
