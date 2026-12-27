import { zoomSdkWrapper as zoomSdk } from '../lib/zoom-sdk-wrapper';
import { createAppDebugLogger } from './debug-log';
import {
  markExportArtifactFailed,
  markExportArtifactOpened,
  markExportArtifactOpening,
  markExportArtifactReady,
  queueExportArtifact,
} from './export-queue';

const DEFAULT_DOWNLOAD_WORKER_BASE_URL = 'https://api.attendflow.org/download';
const DOWNLOAD_WORKER_BASE_URL =
  import.meta.env.VITE_ZOOM_DOWNLOAD_WORKER_BASE_URL ??
  DEFAULT_DOWNLOAD_WORKER_BASE_URL;

const log = createAppDebugLogger('file-transfer');

function buildWorkerUrl(path: string) {
  return new URL(path, `${DOWNLOAD_WORKER_BASE_URL}/`).toString();
}

async function uploadTextContent(args: {
  filename: string;
  content: string;
  mimeType: string;
}) {
  const response = await fetch(buildWorkerUrl('/upload'), {
    method: 'POST',
    referrerPolicy: 'no-referrer',
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      content: args.content,
      filename: args.filename,
      type: args.mimeType,
    }),
  });

  const payload = (await response.json().catch(() => null)) as {
    url?: string;
    error?: string;
  } | null;

  if (!response.ok || !payload?.url) {
    throw new Error(payload?.error || `上传失败（${response.status}）`);
  }

  return payload.url;
}

export async function openDownloadUrl(url: string) {
  try {
    await zoomSdk.openUrl({ url });
    return;
  } catch {
    log.debug('Unable to open export URL via Zoom SDK, falling back to browser open.');
  }

  if (typeof window !== 'undefined' && typeof window.open === 'function') {
    window.open(url, '_blank', 'noopener,noreferrer');
    return;
  }

  throw new Error('当前环境无法打开下载链接。');
}

function waitFor(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export async function readTextFile(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const encodings = ['utf-8', 'gb18030'] as const;

  for (const encoding of encodings) {
    try {
      return new TextDecoder(encoding).decode(buffer);
    } catch {
      log.debug(`Unable to decode file using ${encoding}`);
    }
  }

  return new TextDecoder().decode(buffer);
}

export async function downloadTextFile(
  filename: string,
  content: string,
  mimeType = 'text/plain;charset=utf-8'
) {
  const item = queueExportArtifact({ filename, content, mimeType });

  try {
    const downloadUrl = await uploadTextContent({
      filename,
      content,
      mimeType,
    });
    markExportArtifactReady(item.id, downloadUrl);
    markExportArtifactOpening(item.id);
    await openDownloadUrl(downloadUrl);
    markExportArtifactOpened(item.id);
    return {
      id: item.id,
      filename,
      downloadUrl,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    markExportArtifactFailed(item.id, message);
    throw error;
  } finally {
    await waitFor(150);
  }
}
