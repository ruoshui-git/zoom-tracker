import type {
  BackendAliasBatchActionRequest,
  BackendAliasBatchActionResult,
  BackendArchiveAnalyticsRequest,
  BackendArchiveAnalyticsResult,
  BackendConfigImportPreviewRequest,
  BackendConfigImportPreviewResult,
  BackendExportPackageRequest,
  BackendExportPackageResult,
  BackendZoomWebhookRequest,
  BackendZoomWebhookResult,
} from "./contracts";
import { NEW_APP_BACKEND_JOB_REGISTRY } from "./contracts";
import { throwNotImplementedFunction } from "./not-implemented";

export { NEW_APP_BACKEND_JOB_REGISTRY };

export async function previewConfigImport(
  _request: BackendConfigImportPreviewRequest,
): Promise<BackendConfigImportPreviewResult> {
  return throwNotImplementedFunction("functions.previewConfigImport");
}

export async function applyAliasBatchAction(
  _request: BackendAliasBatchActionRequest,
): Promise<BackendAliasBatchActionResult> {
  return throwNotImplementedFunction("functions.applyAliasBatchAction");
}

export async function computeArchiveAnalytics(
  _request: BackendArchiveAnalyticsRequest,
): Promise<BackendArchiveAnalyticsResult> {
  return throwNotImplementedFunction("functions.computeArchiveAnalytics");
}

export async function prepareSessionExportPackage(
  _request: BackendExportPackageRequest,
): Promise<BackendExportPackageResult> {
  return throwNotImplementedFunction("functions.prepareSessionExportPackage");
}

export async function ingestZoomWebhook(
  _request: BackendZoomWebhookRequest,
): Promise<BackendZoomWebhookResult> {
  return throwNotImplementedFunction("functions.ingestZoomWebhook");
}
