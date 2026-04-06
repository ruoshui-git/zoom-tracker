// Facade: re-exports all i18n-core functions + wires up Dexie persistence as a side effect.
// Components should import from './i18n-core' directly to avoid pulling in the Dexie dependency.
// App.svelte triggers a lazy import of this module at onMount to set up persistence.
export * from './i18n-core';

import { exportLanguage, getExportLanguage } from './i18n-core';
import {
  getExportLanguageFromDexie,
  setExportLanguageInDexie,
} from './export-language-store';

if (typeof window !== 'undefined') {
  getExportLanguageFromDexie().then((lang) => {
    exportLanguage.set(lang);
  });

  exportLanguage.subscribe((value) => {
    void setExportLanguageInDexie(value);
  });
}

/**
 * Roster export column labels by language
 */
export function getRosterExportColumns(): Array<{
  key: string;
  label: string;
}> {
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
      { key: 'zoomName', label: 'nickname' },
      { key: 'delete', label: 'delete' },
      { key: 'lastUsedAt', label: 'lastUsedAt' },
    ];
  }
  return [
    { key: 'personId', label: '固定编号' },
    { key: 'canonicalName', label: '姓名' },
    { key: 'zoomName', label: '昵称' },
    { key: 'delete', label: '删除' },
    { key: 'lastUsedAt', label: '最后使用时间' },
  ];
}
