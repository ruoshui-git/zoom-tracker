export type NewAppSurface = 'meeting' | 'client';

export type NewAppWorkspaceId =
  | 'meeting-operations'
  | 'config-management'
  | 'alias-batch-review'
  | 'archive-history'
  | 'archive-analytics'
  | 'export-center';

export interface NewAppViewRegistration {
  id: NewAppWorkspaceId;
  title: string;
  route: string;
  surface: NewAppSurface;
  summary: string;
  requiredFunctions: string[];
  requiredState: string[];
}

export interface ConfigImportPreviewRequest {
  kind: 'roster' | 'aliases' | 'profiles';
  filename?: string;
  rawText: string;
}

export interface ConfigImportPreviewResult {
  acceptedRows: number;
  rejectedRows: number;
  warnings: string[];
}

export interface ConfigImportCommitRequest {
  kind: 'roster' | 'aliases' | 'profiles';
  filename?: string;
  rawText: string;
}

export interface ConfigImportCommitResult {
  kind: 'roster' | 'aliases' | 'profiles';
  importedCount: number;
}

export interface AliasBatchActionRequest {
  aliasIds: number[];
  action: 'delete' | 'retarget' | 'append-note';
  personId?: string;
  noteText?: string;
}

export interface AliasBatchActionResult {
  affectedCount: number;
  warnings: string[];
}

export interface SessionAnalyticsRequest {
  sessionId: number;
}

export interface SessionAnalyticsResult {
  sessionId: number;
  lateCount: number;
  missingCount: number;
  guestCount: number;
  unmatchedCount: number;
  returnAfterAbsenceCount: number;
  leftEarlyCount: number;
}

export interface ArchiveAnalyticsRequest {
  sessionIds: number[];
}

export interface ArchiveAnalyticsSessionSummary extends SessionAnalyticsResult {
  sessionRecordId: number;
  sessionKey: string;
  meetingLabel: string;
  startedAt: string;
  endedAt?: string;
  mode: 'generic' | 'roster';
  totalRows: number;
  snapshotCount: number;
  decisionCount: number;
  rawEventCount: number;
  needsExport: boolean;
}

export interface ArchiveAnalyticsParticipantSummary {
  participantKey: string;
  displayName: string;
  personId?: string;
  canonicalName?: string;
  subgroup?: string;
  attendanceTier?: string;
  zoomNames: string[];
  sessionCount: number;
  presentCount: number;
  missingCount: number;
  lateCount: number;
  leftEarlyCount: number;
  returnedAfterAbsenceCount: number;
  unmatchedCount: number;
  guestCount: number;
  sharedNameCount: number;
  totalPresenceMinutes: number;
  totalAbsenceCount: number;
}

export interface ArchiveAnalyticsResult {
  sessionIds: number[];
  sessionCount: number;
  participantCount: number;
  totals: {
    totalRows: number;
    lateCount: number;
    missingCount: number;
    guestCount: number;
    unmatchedCount: number;
    returnAfterAbsenceCount: number;
    leftEarlyCount: number;
    snapshotCount: number;
    decisionCount: number;
    rawEventCount: number;
    needsExportCount: number;
  };
  modeBreakdown: {
    generic: number;
    roster: number;
  };
  summaries: ArchiveAnalyticsSessionSummary[];
  participantSummaries: ArchiveAnalyticsParticipantSummary[];
}

export interface ExportPackageRequest {
  sessionId: number;
  includeJson: boolean;
  includeSummaryCsv: boolean;
  includeSnapshotCsv: boolean;
}

export interface ConfigBundleExportRequest {
  includeRoster: boolean;
  includeAliases: boolean;
  includeProfiles: boolean;
}

export interface ConfigBundleExportResult {
  filenames: string[];
}

export interface ExportPackageResult {
  sessionId: number;
  filenames: string[];
}

export interface NewAppFrontendArchitecture {
  views: NewAppViewRegistration[];
  previewConfigImport(request: ConfigImportPreviewRequest): Promise<ConfigImportPreviewResult>;
  commitConfigImport(request: ConfigImportCommitRequest): Promise<ConfigImportCommitResult>;
  applyAliasBatchAction(request: AliasBatchActionRequest): Promise<AliasBatchActionResult>;
  computeSessionAnalytics(request: SessionAnalyticsRequest): Promise<SessionAnalyticsResult>;
  computeArchiveAnalytics(request: ArchiveAnalyticsRequest): Promise<ArchiveAnalyticsResult>;
  exportCurrentConfigBundle(request: ConfigBundleExportRequest): Promise<ConfigBundleExportResult>;
  prepareExportPackage(request: ExportPackageRequest): Promise<ExportPackageResult>;
}

export const NEW_APP_VIEW_REGISTRY: NewAppViewRegistration[] = [
  {
    id: 'meeting-operations',
    title: '会议操作工作台',
    route: '/tracker/workspaces/operations',
    surface: 'meeting',
    summary: '新的会议工作台骨架，预留给下一轮会议命令区、提醒区和快捷操作区。',
    requiredFunctions: [
      'initializeMeetingWorkspace',
      'syncMeetingWorkspaceState',
      'submitMeetingOperatorAction',
    ],
    requiredState: ['meetingContext', 'activeSession', 'operatorAlerts', 'workspaceStatus'],
  },
  {
    id: 'config-management',
    title: '配置工作台',
    route: '/client/workspaces/config',
    surface: 'client',
    summary: '新的配置工作台骨架，预留给导入预览、差异确认和配置发布流程。',
    requiredFunctions: [
      'previewConfigImport',
      'commitConfigImport',
      'exportCurrentConfigBundle',
    ],
    requiredState: ['rosterPeople', 'aliasMappings', 'meetingProfiles', 'dirtyState'],
  },
  {
    id: 'alias-batch-review',
    title: '别名批处理工作台',
    route: '/client/workspaces/aliases',
    surface: 'client',
    summary: '新的别名批量处理骨架，预留给批量改绑、合并、标注和导入审查。',
    requiredFunctions: [
      'loadAliasBatchCandidates',
      'applyAliasBatchAction',
      'exportAliasReviewResult',
    ],
    requiredState: ['aliasSelection', 'aliasFilters', 'aliasUsageHistory', 'batchActionDraft'],
  },
  {
    id: 'archive-history',
    title: '档案历史工作台',
    route: '/client/workspaces/archive',
    surface: 'client',
    summary: '新的档案历史骨架，预留给高级筛选、批量导出和档案导航。',
    requiredFunctions: [
      'loadArchiveHistory',
      'filterArchiveHistory',
      'openArchiveRecord',
    ],
    requiredState: ['archiveList', 'archiveFilters', 'selectedArchiveIds'],
  },
  {
    id: 'archive-analytics',
    title: '档案分析工作台',
    route: '/client/workspaces/analytics',
    surface: 'client',
    summary: '新的档案分析骨架，预留给统计指标、趋势图和会次对比。',
    requiredFunctions: [
      'computeSessionAnalytics',
      'computeArchiveAnalytics',
      'exportAnalyticsReport',
    ],
    requiredState: ['analyticsFilters', 'analyticsSummary', 'comparisonSelection'],
  },
  {
    id: 'export-center',
    title: '导出中心',
    route: '/client/workspaces/export',
    surface: 'client',
    summary: '新的导出中心骨架，预留给统一导出打包、导出历史和失败重试。',
    requiredFunctions: [
      'prepareExportPackage',
      'queueExportArtifact',
      'retryFailedExport',
    ],
    requiredState: ['pendingExports', 'completedExports', 'failedExports'],
  },
];
