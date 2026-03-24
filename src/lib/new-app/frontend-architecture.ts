import type {
  ArchiveAnalyticsRequest,
  ArchiveAnalyticsResult,
  AliasBatchActionRequest,
  AliasBatchActionResult,
  ConfigBundleExportRequest,
  ConfigBundleExportResult,
  ConfigImportCommitRequest,
  ConfigImportCommitResult,
  ConfigImportPreviewRequest,
  ConfigImportPreviewResult,
  ExportPackageRequest,
  ExportPackageResult,
  NewAppFrontendArchitecture,
  SessionAnalyticsRequest,
  SessionAnalyticsResult,
} from './contracts';
import { NEW_APP_VIEW_REGISTRY } from './contracts';
import {
  applyAliasBatchMutation,
  commitConfigImportText,
  computeArchiveAnalyticsSummary,
  computeSessionAnalyticsSummary,
  exportCurrentConfigBundle,
  prepareSessionExportArtifacts,
  previewConfigImportText,
} from '../repository';

export function createFrontendArchitecture(): NewAppFrontendArchitecture {
  return {
    views: NEW_APP_VIEW_REGISTRY,
    previewConfigImport: async (
      request: ConfigImportPreviewRequest
    ): Promise<ConfigImportPreviewResult> =>
      previewConfigImportText({
        kind: request.kind,
        rawText: request.rawText,
      }),
    commitConfigImport: async (
      request: ConfigImportCommitRequest
    ): Promise<ConfigImportCommitResult> =>
      commitConfigImportText({
        kind: request.kind,
        rawText: request.rawText,
        commitPlan: request.commitPlan,
      }),
    applyAliasBatchAction: async (
      request: AliasBatchActionRequest
    ): Promise<AliasBatchActionResult> => applyAliasBatchMutation(request),
    computeSessionAnalytics: async (
      request: SessionAnalyticsRequest
    ): Promise<SessionAnalyticsResult> => computeSessionAnalyticsSummary(request.sessionId),
    computeArchiveAnalytics: async (
      request: ArchiveAnalyticsRequest
    ): Promise<ArchiveAnalyticsResult> => computeArchiveAnalyticsSummary(request.sessionIds),
    exportCurrentConfigBundle: async (
      request: ConfigBundleExportRequest
    ): Promise<ConfigBundleExportResult> => ({
      filenames: await exportCurrentConfigBundle(request),
    }),
    prepareExportPackage: async (
      request: ExportPackageRequest
    ): Promise<ExportPackageResult> => prepareSessionExportArtifacts(request),
  };
}

export function createUnimplementedFrontendArchitecture(): NewAppFrontendArchitecture {
  return createFrontendArchitecture();
}

export const frontendArchitecture = createFrontendArchitecture();
