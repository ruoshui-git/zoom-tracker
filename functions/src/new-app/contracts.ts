export type NewAppBackendJobId =
  | "preview-config-import"
  | "apply-alias-batch-action"
  | "compute-archive-analytics"
  | "prepare-session-export-package"
  | "ingest-zoom-webhook";

export interface BackendJobRegistration {
  id: NewAppBackendJobId;
  summary: string;
  requiredEnvironment: string[];
}

export interface BackendConfigImportPreviewRequest {
  kind: "roster" | "aliases" | "profiles";
  filename?: string;
  rawText: string;
}

export interface BackendConfigImportPreviewResult {
  acceptedRows: number;
  rejectedRows: number;
  warnings: string[];
}

export interface BackendAliasBatchActionRequest {
  aliasIds: number[];
  action: "delete" | "retarget" | "append-note";
  personId?: string;
  noteText?: string;
}

export interface BackendAliasBatchActionResult {
  affectedCount: number;
  warnings: string[];
}

export interface BackendArchiveAnalyticsRequest {
  sessionIds: number[];
}

export interface BackendArchiveAnalyticsResult {
  sessionIds: number[];
  summaries: Array<{
    sessionId: number;
    lateCount: number;
    missingCount: number;
    guestCount: number;
    unmatchedCount: number;
  }>;
}

export interface BackendExportPackageRequest {
  sessionId: number;
  includeJson: boolean;
  includeSummaryCsv: boolean;
  includeSnapshotCsv: boolean;
}

export interface BackendExportPackageResult {
  sessionId: number;
  filenames: string[];
}

export interface BackendZoomWebhookRequest {
  eventType: string;
  payload: Record<string, unknown>;
}

export interface BackendZoomWebhookResult {
  accepted: boolean;
  message: string;
}

export const NEW_APP_BACKEND_JOB_REGISTRY: BackendJobRegistration[] = [
  {
    id: "preview-config-import",
    summary: "预览配置导入并返回可测试的接受/拒绝统计。",
    requiredEnvironment: [],
  },
  {
    id: "apply-alias-batch-action",
    summary: "执行别名批处理动作，如批量删除、批量改绑和批量补备注。",
    requiredEnvironment: [],
  },
  {
    id: "compute-archive-analytics",
    summary: "按会话档案计算导出前统计，用于分析工作台和报表测试。",
    requiredEnvironment: [],
  },
  {
    id: "prepare-session-export-package",
    summary: "准备统一会话导出包，供前端导出中心和队列重试使用。",
    requiredEnvironment: [],
  },
  {
    id: "ingest-zoom-webhook",
    summary: "接收 Zoom 生命周期或同步事件，为未来服务端补数预留入口。",
    requiredEnvironment: ["ZM_WEBHOOK_SECRET"],
  },
];
