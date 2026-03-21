import { writable } from 'svelte/store';

export interface PendingExportFile {
  id: string;
  filename: string;
  mimeType: string;
  createdAt: string;
  content: string;
  url: string;
}

export const pendingExportFiles = writable<PendingExportFile[]>([]);

export function registerPendingExportFile(args: {
  filename: string;
  mimeType: string;
  content: string;
  url: string;
}) {
  const item: PendingExportFile = {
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

export function removePendingExportFile(id: string) {
  pendingExportFiles.update((items) => {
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
