import { get, writable } from 'svelte/store';
import type { NewAppWorkspaceId } from './new-app/contracts';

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

const workspaceTitles: Record<NewAppWorkspaceId, { zh: string; en: string }> = {
  'meeting-operations': {
    zh: '会议操作',
    en: 'Meeting Operations',
  },
  'config-management': {
    zh: '配置工作台',
    en: 'Config Workspace',
  },
  'meeting-profiles': {
    zh: '会议配置管理',
    en: 'Meeting Profiles',
  },
  'alias-batch-review': {
    zh: 'Zoom 名称与实名匹配',
    en: 'Zoom Name Matching',
  },
  'archive-analytics': {
    zh: '档案分析工作台',
    en: 'Archive Analytics Workspace',
  },
};

const workspaceSummaries: Record<NewAppWorkspaceId, { zh: string; en: string }> = {
  'meeting-operations': {
    zh: '新的会议工作台骨架，预留给下一轮会议命令区、提醒区和快捷操作区。',
    en: 'A meeting workspace shell reserved for the next round of operator commands, alerts, and quick actions.',
  },
  'config-management': {
    zh: '新的配置工作台骨架，预留给导入预览、差异确认和配置发布流程。',
    en: 'A config workspace shell for import preview, diff review, and config publishing flows.',
  },
  'meeting-profiles': {
    zh: '会议配置管理，用于定义哪些分组和出席层级需要考勤。',
    en: 'Manage meeting profiles to define which groups and attendance levels need tracking.',
  },
  'alias-batch-review': {
    zh: '管理 Zoom 用户名与实名之间的匹配关系，支持导入预览、筛选查看和批量清理。',
    en: 'Manage Zoom Name Matching with import review, filtering, and cleanup tools.',
  },
  'archive-analytics': {
    zh: '新的档案分析骨架，预留给统计指标、趋势图和会次对比。',
    en: 'An archive analytics workspace shell for metrics, trend views, and session comparisons.',
  },
};

export function getWorkspaceTitle(
  workspaceId: NewAppWorkspaceId,
  language: UiLanguage = get(uiLanguage)
) {
  const labels = workspaceTitles[workspaceId];
  return pickText(language, labels.zh, labels.en);
}

export function getWorkspaceSummary(
  workspaceId: NewAppWorkspaceId,
  language: UiLanguage = get(uiLanguage)
) {
  const labels = workspaceSummaries[workspaceId];
  return pickText(language, labels.zh, labels.en);
}
