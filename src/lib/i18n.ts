import { get, writable } from 'svelte/store';

export type UiLanguage = 'zh-CN' | 'en';
export type ExportLanguage = 'zh-CN' | 'en';

const UI_STORAGE_KEY = 'zoom-tracker.ui-language';

function readInitialUiLanguage(): UiLanguage {
  if (typeof localStorage === 'undefined') {
    return 'zh-CN';
  }

  const saved = localStorage.getItem(UI_STORAGE_KEY);
  return saved === 'en' ? 'en' : 'zh-CN';
}

export const uiLanguage = writable<UiLanguage>(readInitialUiLanguage());

// Export language will be initialized from Dexie when app loads
export const exportLanguage = writable<ExportLanguage>('zh-CN');

// Initialize export language from Dexie
if (typeof window !== 'undefined') {
  // Initialize from Dexie when available
  import('./repository').then(({ getExportLanguageFromDexie }) => {
    getExportLanguageFromDexie().then((lang) => {
      exportLanguage.set(lang);
    });
  });
  
  // Subscribe to changes and persist to Dexie
  exportLanguage.subscribe((value) => {
    import('./repository').then(({ setExportLanguageInDexie }) => {
      setExportLanguageInDexie(value);
    });
  });
}

if (typeof window !== 'undefined') {
  uiLanguage.subscribe((value) => {
    window.localStorage.setItem(UI_STORAGE_KEY, value);
  });
}

export function setUiLanguage(value: UiLanguage) {
  uiLanguage.set(value);
}

export function setExportLanguage(value: ExportLanguage) {
  exportLanguage.set(value);
}

export function toggleUiLanguage() {
  uiLanguage.update((value) => (value === 'en' ? 'zh-CN' : 'en'));
}

export function pickText<T>(language: UiLanguage, zh: T, en: T) {
  return language === 'en' ? en : zh;
}

export function translate<T>(zh: T, en: T) {
  return pickText(get(uiLanguage), zh, en);
}

/**
 * Get the current export language synchronously
 */
export function getExportLanguage(): ExportLanguage {
  return get(exportLanguage);
}

/**
 * Roster export column labels by language
 */
export function getRosterExportColumns(): Array<{ key: string; label: string }> {
  const lang = getExportLanguage();
  if (lang === 'en') {
    return [
      { key: 'personId', label: 'id' },
      { key: 'canonicalName', label: 'canonicalName' },
      { key: 'pinyin', label: 'pinyin' },
      { key: 'group', label: 'group' },
      { key: 'active', label: 'active' },
      { key: 'delete', label: 'delete' },
    ];
  }
  return [
    { key: 'personId', label: 'id' },
    { key: 'canonicalName', label: '姓名' },
    { key: 'pinyin', label: '拼音' },
    { key: 'group', label: '分组' },
    { key: 'active', label: '启用' },
    { key: 'delete', label: '删除' },
  ];
}

/**
 * Alias export column labels by language
 */
export function getAliasExportColumns(): Array<{ key: string; label: string }> {
  const lang = getExportLanguage();
  if (lang === 'en') {
    return [
      { key: 'personId', label: 'personId' },
      { key: 'canonicalName', label: 'canonicalName' },
      { key: 'zoomName', label: 'zoomName' },
      { key: 'delete', label: 'delete' },
      { key: 'lastUsedAt', label: 'lastUsedAt' },
    ];
  }
  return [
    { key: 'personId', label: '固定编号' },
    { key: 'canonicalName', label: '姓名' },
    { key: 'zoomName', label: '用户名' },
    { key: 'delete', label: '删除' },
    { key: 'lastUsedAt', label: '最后使用时间' },
  ];
}
