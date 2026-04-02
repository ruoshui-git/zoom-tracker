<script lang="ts">
  import { onDestroy } from 'svelte';
  import { pickText, uiLanguage } from '../../lib/i18n-core';
  import { toast } from '../../stores/toast';
  import { openDownloadUrl } from '../../lib/file-transfer';
  import Tooltip from './Tooltip.svelte';
  import {
    clearCompletedExportFiles,
    clearFailedExportAttempts,
    clearPendingExportFiles,
    collapseExportTray,
    completedExportFiles,
    dismissExportTray,
    exportTrayAttentionCount,
    exportTrayExpanded,
    exportTrayItemCount,
    exportTrayVisible,
    failedExportAttempts,
    markExportArtifactFailed,
    markExportArtifactOpened,
    markExportArtifactOpening,
    pendingExportFiles,
    removeExportArtifact,
    removeFailedExportAttempt,
    showExportTray,
    type ExportArtifactRecord,
    type FailedExportAttempt,
  } from '../../lib/export-queue';

  let copyMessage = $state('');
  let highlightedEntryIds = $state<string[]>([]);
  let previousItemCount = 0;
  let previousKnownEntryIds: string[] = [];
  const highlightTimeouts = new Map<string, ReturnType<typeof setTimeout>>();

  let uploadingFiles = $derived(
    ($pendingExportFiles ?? []).filter(
      (file) => file.status === 'uploading' || file.status === 'opening'
    )
  );
  let readyFiles = $derived(
    ($pendingExportFiles ?? []).filter((file) => file.status === 'ready')
  );
  let failedFiles = $derived(
    ($pendingExportFiles ?? []).filter((file) => file.status === 'failed')
  );
  let completedFiles = $derived($completedExportFiles ?? []);
  let batchFailedAttempts = $derived($failedExportAttempts ?? []);
  let hasAnyItems = $derived($exportTrayItemCount > 0);
  let hasAttentionItems = $derived($exportTrayAttentionCount > 0);
  let currentEntryIds = $derived([
    ...($pendingExportFiles ?? []).map((file) => file.id),
    ...($completedExportFiles ?? []).map((file) => file.id),
    ...($failedExportAttempts ?? []).map((failed) => failed.id),
  ]);
  let summaryText = $derived.by(() => {
    const parts: string[] = [];

    if (uploadingFiles.length > 0) {
      parts.push(
        t(
          `${uploadingFiles.length} 个文件准备中`,
          `${uploadingFiles.length} files preparing`
        )
      );
    }

    if (readyFiles.length > 0) {
      parts.push(
        t(`${readyFiles.length} 个可下载`, `${readyFiles.length} ready`)
      );
    }

    if (completedFiles.length > 0) {
      parts.push(
        t(
          `${completedFiles.length} 个已完成`,
          `${completedFiles.length} completed`
        )
      );
    }

    const failedCount = failedFiles.length + batchFailedAttempts.length;
    if (failedCount > 0) {
      parts.push(t(`${failedCount} 个失败`, `${failedCount} failed`));
    }

    return parts.join(' · ') || t('暂无下载任务', 'No download items');
  });
  let hasContentSections = $derived.by(
    () =>
      uploadingFiles.length > 0 ||
      readyFiles.length > 0 ||
      completedFiles.length > 0 ||
      failedFiles.length > 0 ||
      batchFailedAttempts.length > 0
  );

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  async function copyContent(content: string) {
    try {
      await navigator.clipboard.writeText(content);
      copyMessage = t(
        '文件内容已复制到剪贴板。',
        'File content copied to clipboard.'
      );
      showExportTray({ expanded: true });
    } catch (error) {
      console.error(error);
      const errorMsg = `${t('复制失败：', 'Copy failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
      copyMessage = errorMsg;
      toast.error(errorMsg);
      showExportTray({ expanded: true });
    }
  }

  async function openFile(
    file: Pick<ExportArtifactRecord, 'id' | 'filename' | 'downloadUrl'>
  ) {
    if (!file.downloadUrl) {
      const errorMsg = t(
        '下载链接还没准备好，请稍后再试。',
        'The download link is not ready yet. Please try again shortly.'
      );
      markExportArtifactFailed(file.id, errorMsg);
      toast.error(errorMsg);
      showExportTray({ expanded: true });
      return;
    }

    try {
      markExportArtifactOpening(file.id);
      await openDownloadUrl(file.downloadUrl);
      markExportArtifactOpened(file.id);
      copyMessage = `${file.filename} ${t(
        '已开始下载，请到浏览器查看。',
        'download started. Please check your browser.'
      )}`;
      collapseExportTray();
    } catch (error) {
      console.error(error);
      const message = error instanceof Error ? error.message : String(error);
      markExportArtifactFailed(file.id, message);
      const errorMsg = `${t('无法开始下载：', 'Could not start the download: ')}${message}`;
      copyMessage = errorMsg;
      toast.error(errorMsg);
      showExportTray({ expanded: true });
    }
  }

  function clearAllItems() {
    clearPendingExportFiles();
    clearCompletedExportFiles();
    clearFailedExportAttempts();
  }

  function toggleTray() {
    if ($exportTrayExpanded) {
      collapseExportTray();
      return;
    }

    showExportTray({ expanded: true });
  }

  function closeTrayBar() {
    if (hasAttentionItems) {
      collapseExportTray();
      return;
    }

    dismissExportTray();
  }

  function highlightEntry(entryId: string) {
    highlightedEntryIds = Array.from(
      new Set([...highlightedEntryIds, entryId])
    );

    const existingTimeout = highlightTimeouts.get(entryId);
    if (existingTimeout) {
      clearTimeout(existingTimeout);
    }

    const timeout = setTimeout(() => {
      highlightedEntryIds = highlightedEntryIds.filter((id) => id !== entryId);
      highlightTimeouts.delete(entryId);
    }, 1600);

    highlightTimeouts.set(entryId, timeout);
  }

  function getArtifactStatusText(file: ExportArtifactRecord) {
    switch (file.status) {
      case 'uploading':
        return t('准备下载中…', 'Preparing download...');
      case 'opening':
        return t('正在开始下载…', 'Starting download...');
      case 'ready':
        return t('可下载 - 点击开始', 'Ready - click to download');
      case 'opened':
        return t('已下载 - 请到浏览器查看', 'Downloaded - check your browser');
      case 'failed':
        return file.errorMessage ?? t('下载失败', 'Download failed');
      default:
        return file.status;
    }
  }

  function getFailedAttemptTitle(attempt: FailedExportAttempt) {
    return attempt.kind === 'session-package'
      ? t('考勤记录文件准备失败', 'Attendance record file preparation failed')
      : t('配置文件准备失败', 'Config file preparation failed');
  }

  $effect(() => {
    if ($exportTrayItemCount > previousItemCount) {
      showExportTray({ expanded: true });
    }

    previousItemCount = $exportTrayItemCount;
  });

  $effect(() => {
    const newEntryIds = currentEntryIds.filter(
      (entryId) => !previousKnownEntryIds.includes(entryId)
    );

    for (const entryId of newEntryIds) {
      highlightEntry(entryId);
    }

    previousKnownEntryIds = [...currentEntryIds];
  });

  $effect(() => {
    if (!hasAnyItems) {
      copyMessage = '';
    }
  });

  onDestroy(() => {
    for (const timeout of highlightTimeouts.values()) {
      clearTimeout(timeout);
    }
    highlightTimeouts.clear();
  });
</script>

{#if $exportTrayVisible}
  <div class="tray-shell">
    <section class="export-tray" aria-label={t('下载中心', 'Download Center')}>
      {#if $exportTrayExpanded}
        <div class="tray-panel">
          <div class="tray-panel-scroll">
            {#if copyMessage}
              <p class="tray-feedback">{copyMessage}</p>
            {/if}

            {#if !hasContentSections}
              <section class="tray-empty-state" aria-live="polite">
                <h3>{t('暂无可下载内容', 'No downloads yet')}</h3>
                <p>
                  {t(
                    '当你导出考勤记录或配置后，下载内容会显示在这里。',
                    'Exported meeting/config files will appear here.'
                  )}
                </p>
              </section>
            {/if}

            {#if uploadingFiles.length > 0}
              <section class="tray-section">
                <header class="tray-section-header">
                  <h3>{t('准备下载中', 'Preparing download')}</h3>
                  <span>{uploadingFiles.length}</span>
                </header>
                <ul class="tray-list">
                  {#each uploadingFiles as file}
                    <li
                      class="tray-item"
                      class:just-added={highlightedEntryIds.includes(file.id)}
                    >
                      <div class="tray-item-status-icon tray-item-status-icon-uploading" aria-hidden="true">
                        <span class="tray-item-spinner"></span>
                      </div>
                      <div class="tray-item-info">
                        <Tooltip content={file.filename}>
                          <p class="tray-item-name">{file.filename}</p>
                        </Tooltip>
                        <p class="tray-item-status tray-item-status-uploading">
                          {getArtifactStatusText(file)}
                        </p>
                      </div>
                      <div class="tray-item-actions">
                        <button type="button" class="tray-action-button" onclick={() => copyContent(file.content)}>
                          {t('复制', 'Copy')}
                        </button>
                        <button type="button" class="tray-action-button" onclick={() => removeExportArtifact(file.id)}>
                          {t('移除', 'Remove')}
                        </button>
                      </div>
                    </li>
                  {/each}
                </ul>
              </section>
            {/if}

            {#if readyFiles.length > 0}
              <section class="tray-section">
                <header class="tray-section-header">
                  <h3>{t('待下载', 'Ready to download')}</h3>
                  <span>{readyFiles.length}</span>
                </header>
                <ul class="tray-list">
                  {#each readyFiles as file}
                    <li
                      class="tray-item"
                      class:just-added={highlightedEntryIds.includes(file.id)}
                    >
                      <div class="tray-item-status-icon tray-item-status-icon-ready" aria-hidden="true">
                        ↓
                      </div>
                      <div class="tray-item-info">
                        <Tooltip content={file.filename}>
                          <p class="tray-item-name">{file.filename}</p>
                        </Tooltip>
                        <p class="tray-item-status tray-item-status-ready">
                          {getArtifactStatusText(file)}
                        </p>
                      </div>
                      <div class="tray-item-actions">
                        <button
                          type="button"
                          class="tray-action-button"
                          onclick={() => openFile(file)}
                          disabled={!file.downloadUrl}
                        >
                          {t('下载', 'Download')}
                        </button>
                        <button type="button" class="tray-action-button" onclick={() => copyContent(file.content)}>
                          {t('复制', 'Copy')}
                        </button>
                        <button type="button" class="tray-action-button" onclick={() => removeExportArtifact(file.id)}>
                          {t('移除', 'Remove')}
                        </button>
                      </div>
                    </li>
                  {/each}
                </ul>
              </section>
            {/if}

            {#if completedFiles.length > 0}
              <section class="tray-section">
                <header class="tray-section-header">
                  <h3>{t('已下载', 'Downloaded')}</h3>
                  <span>{completedFiles.length}</span>
                </header>
                <ul class="tray-list">
                  {#each completedFiles as file}
                    <li
                      class="tray-item"
                      class:just-added={highlightedEntryIds.includes(file.id)}
                    >
                      <div class="tray-item-status-icon tray-item-status-icon-completed" aria-hidden="true">
                        ✓
                      </div>
                      <div class="tray-item-info">
                        <Tooltip content={file.filename}>
                          <p class="tray-item-name">{file.filename}</p>
                        </Tooltip>
                        <p class="tray-item-status tray-item-status-completed">
                          {getArtifactStatusText(file)}
                        </p>
                      </div>
                      <div class="tray-item-actions">
                        <button type="button" class="tray-action-button" onclick={() => openFile(file)}>
                          {t('再次下载', 'Again')}
                        </button>
                        <button type="button" class="tray-action-button" onclick={() => copyContent(file.content)}>
                          {t('复制', 'Copy')}
                        </button>
                        <button type="button" class="tray-action-button" onclick={() => removeExportArtifact(file.id)}>
                          {t('移除', 'Remove')}
                        </button>
                      </div>
                    </li>
                  {/each}
                </ul>
              </section>
            {/if}

            {#if failedFiles.length > 0}
              <section class="tray-section">
                <header class="tray-section-header">
                  <h3>{t('下载失败', 'Download failures')}</h3>
                  <span>{failedFiles.length}</span>
                </header>
                <ul class="tray-list">
                  {#each failedFiles as file}
                    <li
                      class="tray-item tray-item-failed"
                      class:just-added={highlightedEntryIds.includes(file.id)}
                    >
                      <div class="tray-item-status-icon tray-item-status-icon-failed" aria-hidden="true">
                        !
                      </div>
                      <div class="tray-item-info">
                        <Tooltip content={file.filename}>
                          <p class="tray-item-name">{file.filename}</p>
                        </Tooltip>
                        <p class="tray-item-status tray-item-status-failed">
                          {getArtifactStatusText(file)}
                        </p>
                      </div>
                      <div class="tray-item-actions">
                        {#if file.downloadUrl}
                          <button type="button" class="tray-action-button" onclick={() => openFile(file)}>
                            {t('重试', 'Retry')}
                          </button>
                        {/if}
                        <button type="button" class="tray-action-button" onclick={() => copyContent(file.content)}>
                          {t('复制', 'Copy')}
                        </button>
                        <button type="button" class="tray-action-button" onclick={() => removeExportArtifact(file.id)}>
                          {t('移除', 'Remove')}
                        </button>
                      </div>
                    </li>
                  {/each}
                </ul>
              </section>
            {/if}

            {#if batchFailedAttempts.length > 0}
              <section class="tray-section">
                <header class="tray-section-header">
                  <h3>{t('批量下载失败记录', 'Batch export failures')}</h3>
                  <span>{batchFailedAttempts.length}</span>
                </header>
                <ul class="tray-list">
                  {#each batchFailedAttempts as failed}
                    <li
                      class="tray-item tray-item-failed"
                      class:just-added={highlightedEntryIds.includes(failed.id)}
                    >
                      <div class="tray-item-status-icon tray-item-status-icon-failed" aria-hidden="true">
                        !
                      </div>
                      <div class="tray-item-info">
                        <p class="tray-item-name">{getFailedAttemptTitle(failed)}</p>
                        <p class="tray-item-status tray-item-status-failed">
                          {failed.errorMessage}
                        </p>
                      </div>
                      <div class="tray-item-actions">
                        <button type="button" class="tray-action-button" onclick={() => removeFailedExportAttempt(failed.id)}>
                          {t('移除', 'Remove')}
                        </button>
                      </div>
                    </li>
                  {/each}
                </ul>
              </section>
            {/if}
          </div>

          <footer class="tray-footer">
            <span class="tray-footer-count">{$exportTrayItemCount} {t('项', 'items')}</span>
            <div class="tray-footer-actions">
              <button
                type="button"
                class="tray-action-button"
                onclick={clearCompletedExportFiles}
                disabled={completedFiles.length === 0}
              >
                {t('清除已完成', 'Clear completed')}
              </button>
              <button
                type="button"
                class="tray-action-button"
                onclick={clearAllItems}
                disabled={!hasAnyItems}
              >
                {t('全部清除', 'Clear all')}
              </button>
            </div>
          </footer>
        </div>
      {/if}

      <div class="tray-bar" class:tray-bar-expanded={$exportTrayExpanded}>
        <button
          type="button"
          class="tray-summary-button"
          aria-expanded={$exportTrayExpanded}
          onclick={toggleTray}
        >
          <span class="tray-summary-icon" aria-hidden="true">↓</span>
          <span class="tray-summary-text">{summaryText}</span>
          {#if uploadingFiles.length > 0}
            <span class="tray-summary-spinner" aria-hidden="true"></span>
          {/if}
        </button>

        <div class="tray-bar-actions">
          <button
            type="button"
            class="tray-bar-button"
            aria-label={$exportTrayExpanded ? t('折叠下载中心', 'Collapse download center') : t('展开下载中心', 'Expand download center')}
            onclick={toggleTray}
          >
            {$exportTrayExpanded ? '▼' : '▲'}
          </button>
          <button
            type="button"
            class="tray-bar-button"
            aria-label={hasAttentionItems ? t('收起下载中心', 'Collapse download center') : t('关闭下载中心', 'Close download center')}
            onclick={closeTrayBar}
          >
            ✕
          </button>
        </div>
      </div>
    </section>
  </div>
{/if}

<style>
  .tray-shell {
    position: fixed;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 900;
    padding: 0 0 16px;
    pointer-events: none;
  }

  .export-tray {
    width: min(90vw, 1080px);
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    pointer-events: auto;
  }

  .tray-panel {
    border: 1px solid var(--haven-border);
    border-bottom: none;
    border-radius: var(--haven-radius-lg) var(--haven-radius-lg) 0 0;
    background: var(--haven-bg);
    box-shadow: 0 -4px 16px rgba(0, 0, 0, 0.12);
    max-height: 300px;
    overflow-y: auto;
  }

  .tray-panel-scroll {
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 14px;
  }

  .tray-feedback {
    margin: 0;
    padding: 10px 12px;
    border-radius: var(--haven-radius);
    background: var(--haven-primary-wash);
    color: var(--haven-primary);
    font-size: 13px;
    line-height: 1.5;
  }

  .tray-empty-state {
    padding: 14px;
    border: 1px dashed var(--haven-border);
    border-radius: var(--haven-radius);
    background: var(--haven-surface);
    color: var(--haven-text-secondary);
  }

  .tray-empty-state h3,
  .tray-empty-state p {
    margin: 0;
  }

  .tray-empty-state h3 {
    font-size: 14px;
    font-weight: 600;
    color: var(--haven-text);
  }

  .tray-empty-state p {
    margin-top: 4px;
    font-size: 13px;
    line-height: 1.5;
  }

  .tray-section {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .tray-section-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  .tray-section-header h3,
  .tray-section-header span {
    margin: 0;
    font-size: 13px;
    line-height: 1.4;
  }

  .tray-section-header h3 {
    color: var(--haven-text-secondary);
    font-weight: 600;
  }

  .tray-section-header span {
    color: var(--haven-text-muted);
  }

  .tray-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .tray-item {
    position: relative;
    display: grid;
    grid-template-columns: 28px minmax(0, 1fr) auto;
    align-items: center;
    gap: 12px;
    padding: 10px 12px;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius);
    background: var(--haven-bg);
    overflow: hidden;
  }

  .tray-item.just-added::after {
    content: '';
    position: absolute;
    inset: 0;
    background: var(--haven-primary-wash);
    animation: tray-item-highlight 1.6s ease forwards;
    pointer-events: none;
  }

  .tray-item-failed {
    border-color: var(--haven-danger-border);
    background: var(--haven-danger-bg);
  }

  .tray-item-status-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    font-size: 14px;
    font-weight: 700;
    line-height: 1;
    flex-shrink: 0;
  }

  .tray-item-status-icon-uploading {
    background: var(--haven-primary-tint);
    color: var(--haven-primary);
  }

  .tray-item-status-icon-ready {
    background: var(--haven-primary);
    color: var(--haven-bg);
  }

  .tray-item-status-icon-completed {
    background: var(--haven-success-bg);
    color: var(--haven-success);
  }

  .tray-item-status-icon-failed {
    background: var(--haven-danger-bg);
    color: var(--haven-danger);
  }

  .tray-item-spinner,
  .tray-summary-spinner {
    display: inline-flex;
    width: 14px;
    height: 14px;
    border: 2px solid var(--haven-primary-tint);
    border-top-color: var(--haven-primary);
    border-radius: 50%;
    animation: tray-spinner 0.9s linear infinite;
  }

  .tray-item-info {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .tray-item-name,
  .tray-item-status {
    margin: 0;
  }

  .tray-item-name {
    color: var(--haven-text);
    font-size: 14px;
    font-weight: 500;
    line-height: 1.4;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .tray-item-status {
    font-size: 12px;
    line-height: 1.4;
    color: var(--haven-text-muted);
  }

  .tray-item-status-uploading,
  .tray-item-status-ready {
    color: var(--haven-primary);
  }

  .tray-item-status-completed {
    color: var(--haven-success);
  }

  .tray-item-status-failed {
    color: var(--haven-danger);
  }

  .tray-item-actions,
  .tray-footer-actions,
  .tray-bar-actions {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
  }

  .tray-action-button,
  .tray-bar-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 26px;
    padding: 4px 10px;
    border: none;
    border-radius: var(--haven-radius-sm);
    background: transparent;
    color: var(--haven-text-muted);
    font-size: 12px;
    font-weight: 600;
    line-height: 1;
    cursor: pointer;
    transition:
      background var(--haven-transition),
      color var(--haven-transition);
  }

  .tray-bar-button {
    width: 26px;
    padding: 0;
  }

  .tray-action-button:hover,
  .tray-bar-button:hover {
    background: var(--haven-primary-wash);
    color: var(--haven-primary);
  }

  .tray-action-button:focus-visible,
  .tray-bar-button:focus-visible,
  .tray-summary-button:focus-visible {
    outline: 2px solid var(--haven-primary);
    outline-offset: 2px;
  }

  .tray-action-button:disabled {
    opacity: 0.45;
    cursor: not-allowed;
    pointer-events: none;
  }

  .tray-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 10px 14px 12px;
    border-top: 1px solid var(--haven-border);
    background: var(--haven-surface);
  }

  .tray-footer-count {
    color: var(--haven-text-muted);
    font-size: 13px;
    line-height: 1.4;
  }

  .tray-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    min-height: 40px;
    padding: 0 8px 0 12px;
    border: 1px solid var(--haven-border);
    border-top: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    background: var(--haven-surface);
    box-shadow: 0 -2px 8px rgba(26, 26, 46, 0.06);
  }

  .tray-bar-expanded {
    border-radius: 0 0 var(--haven-radius-lg) var(--haven-radius-lg);
  }

  .tray-summary-button {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
    flex: 1;
    padding: 0;
    border: none;
    background: transparent;
    color: var(--haven-text);
    text-align: left;
    cursor: pointer;
  }

  .tray-summary-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    background: var(--haven-primary);
    color: var(--haven-bg);
    font-size: 14px;
    font-weight: 700;
    line-height: 1;
    flex-shrink: 0;
  }

  .tray-summary-text {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--haven-text);
    font-size: 14px;
    font-weight: 500;
    line-height: 1.4;
  }

  @keyframes tray-spinner {
    from {
      transform: rotate(0deg);
    }

    to {
      transform: rotate(360deg);
    }
  }

  @keyframes tray-item-highlight {
    from {
      opacity: 1;
    }

    to {
      opacity: 0;
    }
  }

  @media (max-width: 720px) {
    .tray-shell {
      padding: 0 8px 8px;
    }

    .export-tray {
      width: 100%;
    }

    .tray-item {
      grid-template-columns: 28px minmax(0, 1fr);
      align-items: flex-start;
    }

    .tray-item-actions {
      grid-column: 1 / -1;
      padding-left: 40px;
    }

    .tray-footer,
    .tray-bar {
      align-items: flex-start;
      flex-direction: column;
    }

    .tray-summary-button,
    .tray-bar-actions,
    .tray-footer-actions {
      width: 100%;
    }

    .tray-bar-actions,
    .tray-footer-actions {
      justify-content: flex-end;
    }
  }
</style>
