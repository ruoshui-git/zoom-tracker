import type {
  ArchiveAnalyticsRequest,
  ArchiveAnalyticsResult,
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
import {
  applyAliasBatchMutation,
  computeArchiveAnalyticsSummary,
  computeSessionAnalyticsSummary,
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
    applyAliasBatchAction: async (
      request: AliasBatchActionRequest
    ): Promise<AliasBatchActionResult> => applyAliasBatchMutation(request),
    computeSessionAnalytics: async (
      request: SessionAnalyticsRequest
    ): Promise<SessionAnalyticsResult> => computeSessionAnalyticsSummary(request.sessionId),
    computeArchiveAnalytics: async (
      request: ArchiveAnalyticsRequest
    ): Promise<ArchiveAnalyticsResult> => computeArchiveAnalyticsSummary(request.sessionIds),
    prepareExportPackage: async (
      request: ExportPackageRequest
    ): Promise<ExportPackageResult> => prepareSessionExportArtifacts(request),
  };
}

export function createUnimplementedFrontendArchitecture(): NewAppFrontendArchitecture {
  return createFrontendArchitecture();
}

export const frontendArchitecture = createFrontendArchitecture();
