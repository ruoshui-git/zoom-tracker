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
    zh: '会议操作工作台',
    en: 'Meeting Operations Workspace',
  },
  'config-management': {
    zh: '配置工作台',
    en: 'Config Workspace',
  },
  'alias-batch-review': {
    zh: '别名批处理工作台',
    en: 'Alias Batch Workspace',
  },
  'archive-history': {
    zh: '档案历史工作台',
    en: 'Archive History Workspace',
  },
  'archive-analytics': {
    zh: '档案分析工作台',
    en: 'Archive Analytics Workspace',
  },
  'export-center': {
    zh: '导出中心',
    en: 'Export Center',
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
  'alias-batch-review': {
    zh: '新的别名批量处理骨架，预留给批量改绑、合并、标注和导入审查。',
    en: 'An alias batch workspace shell for retargeting, merging, notes, and import review.',
  },
  'archive-history': {
    zh: '新的档案历史骨架，预留给高级筛选、批量导出和档案导航。',
    en: 'An archive history workspace shell for advanced filters, bulk export, and archive navigation.',
  },
  'archive-analytics': {
    zh: '新的档案分析骨架，预留给统计指标、趋势图和会次对比。',
    en: 'An archive analytics workspace shell for metrics, trend views, and session comparisons.',
  },
  'export-center': {
    zh: '新的导出中心骨架，预留给统一导出打包、导出历史和失败重试。',
    en: 'An export center shell for unified export packaging, export history, and retry flows.',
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
