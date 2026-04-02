import { db } from '../database/db';

import type { ExportLanguage } from './i18n-core';

const META_EXPORT_LANGUAGE_KEY = 'exportLanguage';

export async function getExportLanguageFromDexie(): Promise<ExportLanguage> {
  const row = await db.appMeta.get(META_EXPORT_LANGUAGE_KEY);
  return (row?.value as ExportLanguage | undefined) ?? 'zh-CN';
}

export async function setExportLanguageInDexie(
  language: ExportLanguage
): Promise<void> {
  await db.appMeta.put({
    key: META_EXPORT_LANGUAGE_KEY,
    value: language,
    updatedAt: new Date().toISOString(),
  });
}
