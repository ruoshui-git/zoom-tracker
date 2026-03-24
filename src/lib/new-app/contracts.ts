import type { AliasMapping, RosterPerson } from '../models';

export type NewAppSurface = 'meeting' | 'client';

export type NewAppWorkspaceId =
  | 'meeting-operations'
  | 'config-management'
  | 'meeting-profiles'
  | 'alias-batch-review'
  | 'archive-analytics';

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

export interface AliasMappingPreviewRecord
  extends Pick<AliasMapping, 'zoomName' | 'personId' | 'notes' | 'lastUsedAt'> {
  canonicalName?: string;
}

export interface RosterImportCommitPlan {
  kind: 'roster';
  operations: Array<
    | {
        action: 'put';
        rowIndex: number;
        personId: number;
        record: RosterPerson;
      }
    | {
        action: 'delete';
        rowIndex: number;
        personId: number;
      }
  >;
  nextRosterPersonId: number;
  importedCount: number;
}

export interface AliasImportCommitPlan {
  kind: 'aliases';
  operations: Array<
    | {
        action: 'put';
        rowIndex: number;
        id?: number;
        record: AliasMapping;
      }
    | {
        action: 'delete';
        rowIndex: number;
        id: number;
      }
  >;
  importedCount: number;
}

export interface RosterImportPreviewChange {
  rowIndex: number;
  action: 'add' | 'update' | 'delete' | 'reject';
  personId?: number;
  before?: RosterPerson | null;
  after?: RosterPerson | null;
  notes: string[];
  aliasImpactCount?: number;
}

export interface AliasImportPreviewChange {
  rowIndex: number;
  action: 'add' | 'update' | 'delete' | 'reject';
  personId?: number;
  zoomName?: string;
  before?: AliasMappingPreviewRecord | null;
  after?: AliasMappingPreviewRecord | null;
  notes: string[];
}

export type ConfigImportChange = RosterImportPreviewChange | AliasImportPreviewChange;

export interface ConfigImportPreviewResult {
  kind: 'roster' | 'aliases' | 'profiles';
  summary: {
    totalRows: number;
    addCount: number;
    updateCount: number;
    deleteCount: number;
    rejectCount: number;
    warningCount: number;
    applicableCount: number;
  };
  changes: ConfigImportChange[];
  warnings: string[];
  commitPlan?: RosterImportCommitPlan | AliasImportCommitPlan;
}

export interface ConfigImportCommitRequest {
  kind: 'roster' | 'aliases' | 'profiles';
  filename?: string;
  rawText?: string;
  commitPlan?: ConfigImportPreviewResult['commitPlan'];
}

export interface ConfigImportCommitResult {
  kind: 'roster' | 'aliases' | 'profiles';
  importedCount: number;
}

export interface AliasBatchActionRequest {
  aliasIds: number[];
  action: 'delete' | 'retarget' | 'append-note';
  personId?: number;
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
  personId?: number;
  canonicalName?: string;
  group?: string;
  attendanceLevel?: string;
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
    title: '会议操作',
    route: '/tracker/workspaces/operations',
    surface: 'meeting',
    summary: '会议操作骨架，预留给下一轮会议命令区、提醒区和快捷操作区。',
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
    id: 'meeting-profiles',
    title: '会议配置管理',
    route: '/client/workspaces/profiles',
    surface: 'client',
    summary: '会议配置管理，用于定义哪些分组和出席层级需要考勤。',
    requiredFunctions: [
      'saveMeetingProfileEntry',
      'deleteMeetingProfile',
      'importMeetingProfiles',
    ],
    requiredState: ['meetingProfiles', 'dirtyState'],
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
];
