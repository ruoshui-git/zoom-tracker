<script lang="ts">
  import { DateTime } from 'luxon';
  import {
    getWorkspaceSummary,
    getWorkspaceTitle,
    pickText,
    uiLanguage,
  } from '../../lib/i18n';
  import { openDownloadUrl } from '../../lib/file-transfer';
  import { NEW_APP_VIEW_REGISTRY } from '../../lib/new-app/contracts';
  import {
    clearCompletedExportFiles,
    clearFailedExportAttempts,
    clearPendingExportFiles,
    completedExportFiles,
    failedExportAttempts,
    markExportArtifactFailed,
    markExportArtifactOpened,
    markExportArtifactOpening,
    pendingExportFiles,
    registerFailedExportAttempt,
    removeExportArtifact,
    removeFailedExportAttempt,
  } from '../../lib/export-queue';
  import { frontendArchitecture } from '../../lib/new-app/frontend-architecture';
  import { sessionListQuery } from '../../lib/repository';

  const view = NEW_APP_VIEW_REGISTRY.find((entry) => entry.id === 'export-center');

  if (!view) {
    throw new Error('export-center view registration is missing.');
  }

  const sessionRecords = sessionListQuery;

  let selectedSessionId = $state('');
  let includeJson = $state(true);
  let includeSummaryCsv = $state(true);
  let includeSnapshotCsv = $state(true);
  let isBusy = $state(false);
  let statusMessage = $state('');
  let errorMessage = $state('');
  let generatedFiles = $state<string[]>([]);

  let activeUploads = $derived(($pendingExportFiles ?? []).filter((file) => file.status !== 'failed'));
  let fileFailures = $derived(($pendingExportFiles ?? []).filter((file) => file.status === 'failed'));

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  async function exportSelectedSession() {
    if (!selectedSessionId) {
      errorMessage = t('请先选择要导出的会话。', 'Select a session to export first.');
      statusMessage = '';
      return;
    }

    isBusy = true;
    errorMessage = '';
    statusMessage = '';

    try {
      const result = await frontendArchitecture.prepareExportPackage({
        sessionId: Number(selectedSessionId),
        includeJson,
        includeSummaryCsv,
        includeSnapshotCsv,
      });
      generatedFiles = result.filenames;
      statusMessage = t(
        '导出文件已上传，并尝试打开 Zoom 下载页。若其中某个文件没有弹出，可在下方重新打开。',
        'Export files were uploaded and the Zoom download page was opened. If a file did not pop up, reopen it below.'
      );
    } catch (error) {
      console.error(error);
      generatedFiles = [];
      const message = error instanceof Error ? error.message : String(error);
      registerFailedExportAttempt({
        kind: 'session-package',
        errorMessage: message,
        sessionId: Number(selectedSessionId),
        includeJson,
        includeSummaryCsv,
        includeSnapshotCsv,
      });
      errorMessage = `${t('导出失败：', 'Export failed: ')}${message}`;
    } finally {
      isBusy = false;
    }
  }

  async function retryFailedExport(failedId: string) {
    const failed = ($failedExportAttempts ?? []).find((item) => item.id === failedId);
    if (!failed) {
      return;
    }

    isBusy = true;
    errorMessage = '';
    statusMessage = '';

    try {
      if (failed.kind === 'session-package' && failed.sessionId) {
        const result = await frontendArchitecture.prepareExportPackage({
          sessionId: failed.sessionId,
          includeJson: failed.includeJson ?? true,
          includeSummaryCsv: failed.includeSummaryCsv ?? true,
          includeSnapshotCsv: failed.includeSnapshotCsv ?? true,
        });
        generatedFiles = result.filenames;
      } else if (failed.kind === 'config-bundle') {
        const result = await frontendArchitecture.exportCurrentConfigBundle({
          includeRoster: failed.includeRoster ?? true,
          includeAliases: failed.includeAliases ?? true,
          includeProfiles: failed.includeProfiles ?? true,
        });
        generatedFiles = result.filenames;
      }

      removeFailedExportAttempt(failed.id);
      statusMessage = t('失败导出已重试，新的文件已经重新上传。', 'The failed export was retried and fresh files were uploaded.');
    } catch (error) {
      console.error(error);
      errorMessage = `${t('重试失败：', 'Retry failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
    } finally {
      isBusy = false;
    }
  }

  async function reopenFile(file: {
    id: string;
    filename: string;
    downloadUrl?: string;
  }) {
    if (!file.downloadUrl) {
      markExportArtifactFailed(file.id, t('下载链接不存在，请重新导出。', 'The download link is missing. Please export again.'));
      return;
    }

    try {
      markExportArtifactOpening(file.id);
      await openDownloadUrl(file.downloadUrl);
      markExportArtifactOpened(file.id);
      statusMessage = `${file.filename} ${t('的下载页已重新打开。', 'download page reopened.')}`;
    } catch (error) {
      console.error(error);
      const message = error instanceof Error ? error.message : String(error);
      markExportArtifactFailed(file.id, message);
      errorMessage = `${t('打开下载页失败：', 'Failed to open download page: ')}${message}`;
    }
  }

  function formatDateTime(value: string) {
    return DateTime.fromISO(value).toFormat('yyyy-LL-dd HH:mm:ss');
  }

  function getStatusLabel(status: string) {
    switch (status) {
      case 'uploading':
        return t('上传中', 'Uploading');
      case 'ready':
        return t('待打开', 'Ready');
      case 'opening':
        return t('打开中', 'Opening');
      case 'opened':
        return t('已打开', 'Opened');
      case 'failed':
        return t('失败', 'Failed');
      default:
        return status;
    }
  }
</script>

<section class="workspace-card">
  <div class="workspace-header">
    <div>
      <h2>{getWorkspaceTitle(view.id, $uiLanguage)}</h2>
      <p>{getWorkspaceSummary(view.id, $uiLanguage)}</p>
    </div>
    <span class="route-chip">{view.route}</span>
  </div>

  <div class="summary-grid">
    <article class="summary-card">
      <strong>{t('未完成', 'Pending')}</strong>
      <span>{$pendingExportFiles.length}</span>
    </article>
    <article class="summary-card">
      <strong>{t('已打开', 'Opened')}</strong>
      <span>{$completedExportFiles.length}</span>
    </article>
    <article class="summary-card warn">
      <strong>{t('批量失败', 'Batch Failures')}</strong>
      <span>{$failedExportAttempts.length}</span>
    </article>
  </div>

  <section class="subpanel">
    <div class="subpanel-header">
      <div>
        <h3>{t('生成会话导出包', 'Build Session Export Package')}</h3>
        <p>{t('系统会把每个导出文件上传到 Worker，并直接打开 Zoom 可访问的下载页。', 'Each export file is uploaded to the worker and opened through a Zoom-accessible download page.')}</p>
      </div>
    </div>

    <div class="toolbar">
      <label class="wide-field">
        {t('选择会话', 'Select Session')}
        <select bind:value={selectedSessionId}>
          <option value="">{t('请选择', 'Please choose')}</option>
          {#each $sessionRecords ?? [] as session}
            <option value={String(session.id)}>
              {(session.needsExport ? `${t('待导出', 'Pending Export')} / ` : '') +
                (session.meetingTopic ?? t('未命名会议', 'Untitled Meeting')) +
                ' / ' +
                session.sessionId}
            </option>
          {/each}
        </select>
      </label>

      <label class="checkbox-row">
        <input bind:checked={includeJson} type="checkbox" />
        <span>{t('JSON 档案', 'JSON Archive')}</span>
      </label>
      <label class="checkbox-row">
        <input bind:checked={includeSummaryCsv} type="checkbox" />
        <span>{t('汇总 CSV', 'Summary CSV')}</span>
      </label>
      <label class="checkbox-row">
        <input bind:checked={includeSnapshotCsv} type="checkbox" />
        <span>{t('快照 CSV', 'Snapshot CSV')}</span>
      </label>

      <button type="button" onclick={exportSelectedSession} disabled={isBusy}>{t('生成导出包', 'Build Export Package')}</button>
    </div>
  </section>

  <section class="subpanel">
    <div class="subpanel-header">
      <div>
        <h3>{t('共享导出状态', 'Shared Export State')}</h3>
        <p>{t('下载链接大约 5 分钟后过期；如果已经过期，请重新导出一次。', 'Download links expire after about 5 minutes. If a link has expired, export again.')}</p>
      </div>
      <div class="button-row">
        <button type="button" onclick={clearPendingExportFiles}>{t('清空未完成', 'Clear Pending')}</button>
        <button type="button" onclick={clearCompletedExportFiles}>{t('清空已打开', 'Clear Opened')}</button>
        <button type="button" onclick={clearFailedExportAttempts}>{t('清空失败记录', 'Clear Failures')}</button>
      </div>
    </div>

    {#if statusMessage}
      <p class="status-message">{statusMessage}</p>
    {/if}
    {#if errorMessage}
      <p class="error-message">{errorMessage}</p>
    {/if}

    {#if generatedFiles.length > 0}
      <ul class="file-list">
        {#each generatedFiles as filename}
          <li>{filename}</li>
        {/each}
      </ul>
    {/if}

    {#if activeUploads.length > 0}
      <div class="section-header">
        <h4>{t('当前文件', 'Current Files')}</h4>
        <span>{activeUploads.length} {t('个', 'files')}</span>
      </div>
      <ul class="record-list">
        {#each activeUploads as file}
          <li class="record-item">
            <div>
              <strong>{file.filename}</strong>
              <p>{formatDateTime(file.createdAt)}</p>
              <p class="status-pill">{getStatusLabel(file.status)}</p>
            </div>
            <div class="button-row">
              {#if file.downloadUrl}
                <button
                  type="button"
                  onclick={() => reopenFile(file)}
                  disabled={file.status === 'uploading' || file.status === 'opening'}
                >
                  {file.status === 'opening' ? t('打开中…', 'Opening...') : t('打开下载页', 'Open Download Page')}
                </button>
              {/if}
              <button type="button" onclick={() => removeExportArtifact(file.id)}>{t('移除', 'Remove')}</button>
            </div>
          </li>
        {/each}
      </ul>
    {/if}

    {#if $completedExportFiles.length > 0}
      <div class="section-header">
        <h4>{t('已打开下载页', 'Opened Downloads')}</h4>
        <span>{$completedExportFiles.length} {t('个', 'files')}</span>
      </div>
      <ul class="record-list">
        {#each $completedExportFiles as file}
          <li class="record-item">
            <div>
              <strong>{file.filename}</strong>
              <p>{formatDateTime(file.lastOpenedAt ?? file.createdAt)}</p>
              <p class="status-pill">{getStatusLabel(file.status)}</p>
            </div>
            <div class="button-row">
              <button type="button" onclick={() => reopenFile(file)}>{t('再次打开', 'Open Again')}</button>
              <button type="button" onclick={() => removeExportArtifact(file.id)}>{t('移除', 'Remove')}</button>
            </div>
          </li>
        {/each}
      </ul>
    {/if}

    {#if fileFailures.length > 0}
      <div class="section-header">
        <h4>{t('文件级失败', 'File-Level Failures')}</h4>
        <span>{fileFailures.length} {t('个', 'files')}</span>
      </div>
      <ul class="record-list">
        {#each fileFailures as file}
          <li class="record-item failed">
            <div>
              <strong>{file.filename}</strong>
              <p>{formatDateTime(file.createdAt)}</p>
              <p>{file.errorMessage ?? t('未知错误', 'Unknown error')}</p>
            </div>
            <div class="button-row">
              {#if file.downloadUrl}
                <button type="button" onclick={() => reopenFile(file)}>{t('重新打开', 'Reopen')}</button>
              {/if}
              <button type="button" onclick={() => removeExportArtifact(file.id)}>{t('移除', 'Remove')}</button>
            </div>
          </li>
        {/each}
      </ul>
    {/if}

    {#if $failedExportAttempts.length > 0}
      <div class="section-header">
        <h4>{t('批量失败记录与重试', 'Batch Failures And Retry')}</h4>
        <span>{$failedExportAttempts.length} {t('个', 'items')}</span>
      </div>
      <ul class="record-list">
        {#each $failedExportAttempts as failed}
          <li class="record-item failed">
            <div>
              <strong>{failed.kind === 'session-package' ? t('会话导出失败', 'Session Export Failed') : t('配置导出失败', 'Config Export Failed')}</strong>
              <p>{formatDateTime(failed.createdAt)}</p>
              <p>{failed.errorMessage}</p>
            </div>
            <div class="button-row">
              <button type="button" onclick={() => retryFailedExport(failed.id)} disabled={isBusy}>
                {t('重试', 'Retry')}
              </button>
              <button type="button" onclick={() => removeFailedExportAttempt(failed.id)}>
                {t('移除', 'Remove')}
              </button>
            </div>
          </li>
        {/each}
      </ul>
    {/if}
  </section>
</section>

<style>
  .workspace-card {
    margin-top: 1rem;
    padding: 1rem;
    border: 1px solid #d6dfeb;
    border-radius: 16px;
    background: #ffffff;
    color: #1f2937;
  }

  .workspace-header,
  .subpanel-header,
  .toolbar,
  .button-row,
  .section-header {
    display: flex;
    gap: 0.75rem;
    flex-wrap: wrap;
  }

  .workspace-header,
  .subpanel-header,
  .section-header {
    justify-content: space-between;
    align-items: flex-start;
  }

  .workspace-header h2,
  .workspace-header p,
  .subpanel-header h3,
  .subpanel-header p,
  .section-header h4,
  .section-header span {
    margin: 0;
  }

  .route-chip {
    padding: 0.2rem 0.55rem;
    border-radius: 999px;
    background: #eef4ff;
    color: #0b5cab;
    font-size: 0.85rem;
  }

  .summary-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
    gap: 0.75rem;
    margin-top: 1rem;
  }

  .summary-card {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
    padding: 0.8rem;
    border: 1px solid #d6dfeb;
    border-radius: 12px;
    background: #f8fbff;
  }

  .summary-card.warn {
    border-color: #edd39c;
    background: #fff8e8;
  }

  .subpanel {
    margin-top: 1rem;
    padding: 1rem;
    border: 1px solid #d6dfeb;
    border-radius: 14px;
    background: #fdfefe;
  }

  .toolbar {
    margin-top: 1rem;
    align-items: center;
  }

  .wide-field {
    min-width: min(100%, 280px);
    flex: 1 1 280px;
  }

  label {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }

  .checkbox-row {
    flex-direction: row;
    align-items: center;
  }

  select,
  button,
  input {
    color: #1f2937;
    background: #ffffff;
    border: 1px solid #cbd5e1;
  }

  .status-message {
    color: #0b5cab;
  }

  .error-message {
    color: #b42318;
  }

  .status-pill {
    display: inline-flex;
    width: fit-content;
    padding: 0.12rem 0.45rem;
    border-radius: 999px;
    background: #eef4ff;
    color: #0b5cab;
  }

  .file-list,
  .record-list {
    margin: 0.9rem 0 0;
    padding-left: 1.2rem;
  }

  .file-list {
    color: #475467;
  }

  .record-list {
    list-style: none;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .record-item {
    display: flex;
    justify-content: space-between;
    gap: 1rem;
    align-items: flex-start;
    padding: 0.85rem;
    border-radius: 12px;
    background: #ffffff;
    border: 1px solid #dbe4f0;
    color: #1f2937;
  }

  .record-item.failed {
    border-color: #f2c5bd;
    background: #fff7f6;
  }

  .record-item p {
    margin: 0.25rem 0 0;
    color: #4a5f7b;
  }
</style>
