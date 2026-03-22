import type {
  AliasBatchActionRequest,
  AliasBatchActionResult,
  ConfigImportPreviewRequest,
  ConfigImportPreviewResult,
  ExportPackageRequest,
  ExportPackageResult,
  NewAppFrontendArchitecture,
  SessionAnalyticsRequest,
  SessionAnalyticsResult,
} from './contracts';
import { NEW_APP_VIEW_REGISTRY } from './contracts';
import { throwNotImplemented } from '../not-implemented';

function notImplementedAsync<T>(moduleName: string) {
  return async (_request: unknown): Promise<T> => {
    throwNotImplemented(moduleName);
  };
}

export function createUnimplementedFrontendArchitecture(): NewAppFrontendArchitecture {
  return {
    views: NEW_APP_VIEW_REGISTRY,
    previewConfigImport: notImplementedAsync<ConfigImportPreviewResult>(
      'new-app.previewConfigImport'
    ) as (request: ConfigImportPreviewRequest) => Promise<ConfigImportPreviewResult>,
    applyAliasBatchAction: notImplementedAsync<AliasBatchActionResult>(
      'new-app.applyAliasBatchAction'
    ) as (request: AliasBatchActionRequest) => Promise<AliasBatchActionResult>,
    computeSessionAnalytics: notImplementedAsync<SessionAnalyticsResult>(
      'new-app.computeSessionAnalytics'
    ) as (request: SessionAnalyticsRequest) => Promise<SessionAnalyticsResult>,
    prepareExportPackage: notImplementedAsync<ExportPackageResult>(
      'new-app.prepareExportPackage'
    ) as (request: ExportPackageRequest) => Promise<ExportPackageResult>,
  };
}
