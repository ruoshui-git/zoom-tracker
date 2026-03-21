import { registerPendingExportFile } from './export-queue';

export async function readTextFile(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const encodings = ['utf-8', 'gb18030'] as const;

  for (const encoding of encodings) {
    try {
      return new TextDecoder(encoding).decode(buffer);
    } catch (error) {
      console.warn(`Unable to decode ${file.name} using ${encoding}`, error);
    }
  }

  return new TextDecoder().decode(buffer);
}

export function downloadTextFile(
  filename: string,
  content: string,
  mimeType = 'text/plain;charset=utf-8'
) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  registerPendingExportFile({ filename, content, mimeType, url });
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}
