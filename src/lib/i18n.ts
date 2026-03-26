import { get, writable } from 'svelte/store';

export type UiLanguage = 'zh-CN' | 'en';

const STORAGE_KEY = 'zoom-tracker.ui-language';

function readInitialLanguage(): UiLanguage {
  if (typeof localStorage === 'undefined') {
    return 'zh-CN';
  }

  const saved = localStorage.getItem(STORAGE_KEY);
  return saved === 'en' ? 'en' : 'zh-CN';
}

export const uiLanguage = writable<UiLanguage>(readInitialLanguage());

if (typeof window !== 'undefined') {
  uiLanguage.subscribe((value) => {
    window.localStorage.setItem(STORAGE_KEY, value);
  });
}

export function setUiLanguage(value: UiLanguage) {
  uiLanguage.set(value);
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
