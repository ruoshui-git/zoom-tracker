<script lang="ts">
  import { DateTime } from 'luxon';
  import { onDestroy, tick } from 'svelte';
  import { pickText, uiLanguage } from '../../lib/i18n';
  import { toast } from '../../stores/toast';
  import { openDownloadUrl } from '../../lib/file-transfer';
  import SlideOverPanel from './SlideOverPanel.svelte';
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
    removeExportArtifact,
    removeFailedExportAttempt,
  } from '../../lib/export-queue';

  let copyMessage = $state('');
  let isTrayOpen = $state(false);
  let highlightedEntryIds = $state<string[]>([]);
  let previousItemCount = 0;
  let previousKnownEntryIds: string[] = [];
  const highlightTimeouts = new Map<string, ReturnType<typeof setTimeout>>();

  let uploadingFiles = $derived(
    ($pendingExportFiles ?? []).filter((file) => file.status === 'uploading')
  );
  let readyFiles = $derived(
    ($pendingExportFiles ?? []).filter((file) =>
      ['ready', 'opening'].includes(file.status)
    )
  );
  let failedFiles = $derived(
    ($pendingExportFiles ?? []).filter((file) => file.status === 'failed')
  );
  let totalItemCount = $derived(
    ($pendingExportFiles?.length ?? 0) +
      ($completedExportFiles?.length ?? 0) +
      ($failedExportAttempts?.length ?? 0)
  );
  let hasAnyItems = $derived(totalItemCount > 0);
  let currentEntryIds = $derived([
    ...($pendingExportFiles ?? []).map((file) => file.id),
    ...($completedExportFiles ?? []).map((file) => file.id),
    ...($failedExportAttempts ?? []).map((failed) => failed.id),
  ]);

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
    } catch (error) {
      console.error(error);
      const errorMsg = `${t('复制失败：', 'Copy failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
      copyMessage = errorMsg;
      toast.error(errorMsg);
    }
  }

  async function openFile(file: {
    id: string;
    filename: string;
    downloadUrl?: string;
  }) {
    if (!file.downloadUrl) {
      const errorMsg = t(
        '下载链接还没准备好，请稍后再试。',
        'The download link is not ready yet. Please try again shortly.'
      );
      markExportArtifactFailed(file.id, errorMsg);
      toast.error(errorMsg);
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
      // Close the tray so the download page is visible
      closeTray();
    } catch (error) {
      console.error(error);
      const message = error instanceof Error ? error.message : String(error);
      markExportArtifactFailed(file.id, message);
      const errorMsg = `${t('无法开始下载：', 'Could not start the download: ')}${message}`;
      copyMessage = errorMsg;
      toast.error(errorMsg);
    }
  }

  function formatTimestamp(value?: string) {
    if (!value) {
      return t('未记录', 'Not recorded');
    }

    return DateTime.fromISO(value).toFormat('yyyy-LL-dd HH:mm:ss');
  }

  function getStatusLabel(status: string) {
    switch (status) {
      case 'uploading':
        return t('准备下载中', 'Preparing download');
      case 'ready':
        return t('可下载', 'Ready to download');
      case 'opening':
        return t('正在开始下载', 'Starting download');
      case 'opened':
        return t('已下载', 'Downloaded');
      case 'failed':
        return t('下载失败', 'Download failed');
      default:
        return status;
    }
  }

  function stopSummaryToggle(event: Event) {
    event.preventDefault();
    event.stopPropagation();
  }

  function openTray() {
    isTrayOpen = true;
  }

  function closeTray() {
    isTrayOpen = false;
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
    }, 3200);

    highlightTimeouts.set(entryId, timeout);
  }

  $effect(() => {
    if (totalItemCount > previousItemCount) {
      isTrayOpen = true;
    }

    previousItemCount = totalItemCount;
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

  onDestroy(() => {
    for (const timeout of highlightTimeouts.values()) {
      clearTimeout(timeout);
    }
    highlightTimeouts.clear();
  });
</script>

{#if !isTrayOpen}
  <button type="button" class="floating-open-button" onclick={openTray}>
    {t('下载中心', 'Download Center')}
  </button>
{/if}

<SlideOverPanel
  isOpen={isTrayOpen}
  title={t('下载中心', 'Download Center')}
  onClose={closeTray}
  initialWidth={550}
  minWidth={400}
  maxWidth={900}
  zIndex={2000}
>
  <div class="export-tray-content">
    <div class="help-callout">
      <strong>{t('导出提示', 'Export tip')}</strong>
      <p>
        {t(
          '文件会通过系统浏览器开始下载；如果浏览器未自动下载，可以"再次下载"或直接"复制文件内容"。',
          'Files are downloaded through your system browser; if the download does not start automatically, you can "Download again" or directly "Copy file content".'
        )}
      </p>
    </div>

    <div class="tray-actions">
      <span class="item-count">{totalItemCount} {t('项', 'items')}</span>
      <div class="button-row">
        <button
          type="button"
          disabled={$pendingExportFiles.length === 0}
          onclick={clearPendingExportFiles}
        >
          {t('清空未下载记录', 'Clear pending downloads')}
        </button>
        <button
          type="button"
          disabled={$completedExportFiles.length === 0}
          onclick={clearCompletedExportFiles}
        >
          {t('清空已下载记录', 'Clear downloaded')}
        </button>
        <button
          type="button"
          disabled={$failedExportAttempts.length === 0}
          onclick={clearFailedExportAttempts}
        >
          {t('清空失败记录', 'Clear failures')}
        </button>
      </div>
    </div>

    {#if copyMessage}
      <p class="copy-message">{copyMessage}</p>
    {/if}

    {#if !hasAnyItems}
      <p class="empty-state">
        {t(
          '当前没有下载任务。',
          'There are no download jobs yet.'
        )}
      </p>
    {/if}

    {#if uploadingFiles.length > 0}
      <div class="section-header">
        <h3>{t('准备下载中', 'Preparing download')}</h3>
        <span>{uploadingFiles.length} {t('个', 'files')}</span>
      </div>
      <ul class="file-list">
        {#each uploadingFiles as file}
          <li
            class:just-added={highlightedEntryIds.includes(file.id)}
            class="file-item"
          >
            <div class="file-meta">
              <strong>{file.filename}</strong>
              <p>{formatTimestamp(file.createdAt)}</p>
              <p class="status-pill">{getStatusLabel(file.status)}</p>
            </div>
            <div class="button-row">
              <button type="button" onclick={() => copyContent(file.content)}>
                {t('复制文件内容', 'Copy file content')}
              </button>
              <button
                type="button"
                onclick={() => removeExportArtifact(file.id)}
              >
                {t('移除', 'Remove')}
              </button>
            </div>
          </li>
        {/each}
      </ul>
    {/if}

    {#if readyFiles.length > 0}
      <div class="section-header">
        <h3>{t('待下载', 'Ready To Download')}</h3>
        <span>{readyFiles.length} {t('个', 'files')}</span>
      </div>
      <ul class="file-list">
        {#each readyFiles as file}
          <li
            class:just-added={highlightedEntryIds.includes(file.id)}
            class="file-item"
          >
            <div class="file-meta">
              <strong>{file.filename}</strong>
              <p>{formatTimestamp(file.createdAt)}</p>
              <p class="status-pill">{getStatusLabel(file.status)}</p>
            </div>
            <div class="button-row">
              <button
                type="button"
                onclick={() => openFile(file)}
                disabled={!file.downloadUrl}
              >
                {file.status === 'opening'
                  ? t('正在开始下载…', 'Starting download...')
                  : t('开始下载', 'Start download')}
              </button>
              {#if file.downloadUrl}
                <a href={file.downloadUrl} target="_blank" rel="noreferrer">
                  {t('打开备用链接', 'Open backup link')}
                </a>
              {/if}
              <button type="button" onclick={() => copyContent(file.content)}>
                {t('复制文件内容', 'Copy file content')}
              </button>
              <button
                type="button"
                onclick={() => removeExportArtifact(file.id)}
              >
                {t('移除', 'Remove')}
              </button>
            </div>
          </li>
        {/each}
      </ul>
    {/if}

    {#if failedFiles.length > 0}
      <div class="section-header">
        <h3>{t('下载失败', 'Download failures')}</h3>
        <span>{failedFiles.length} {t('个', 'files')}</span>
      </div>
      <ul class="file-list">
        {#each failedFiles as file}
          <li
            class:just-added={highlightedEntryIds.includes(file.id)}
            class="file-item file-item-failed"
          >
            <div class="file-meta">
              <strong>{file.filename}</strong>
              <p>{formatTimestamp(file.createdAt)}</p>
              <p class="error-text">
                {file.errorMessage ?? t('未知错误', 'Unknown error')}
              </p>
            </div>
            <div class="button-row">
              {#if file.downloadUrl}
                <button type="button" onclick={() => openFile(file)}>
                  {t('重试下载', 'Retry download')}
                </button>
              {/if}
              <button type="button" onclick={() => copyContent(file.content)}>
                {t('复制文件内容', 'Copy file content')}
              </button>
              <button
                type="button"
                onclick={() => removeExportArtifact(file.id)}
              >
                {t('移除', 'Remove')}
              </button>
            </div>
          </li>
        {/each}
      </ul>
    {/if}

    {#if $completedExportFiles.length > 0}
      <div class="section-header">
        <h3>{t('已下载', 'Downloaded')}</h3>
        <span>{$completedExportFiles.length} {t('个', 'files')}</span>
      </div>
      <ul class="file-list">
        {#each $completedExportFiles as file}
          <li
            class:just-added={highlightedEntryIds.includes(file.id)}
            class="file-item"
          >
            <div class="file-meta">
              <strong>{file.filename}</strong>
              <p>
                {t('最近开始下载：', 'Last download started: ')}
                {formatTimestamp(file.lastOpenedAt)}
              </p>
            </div>
            <div class="button-row">
              <button type="button" onclick={() => openFile(file)}>
                {t('再次下载', 'Download again')}
              </button>
              <button type="button" onclick={() => copyContent(file.content)}>
                {t('复制文件内容', 'Copy file content')}
              </button>
              <button
                type="button"
                onclick={() => removeExportArtifact(file.id)}
              >
                {t('移除', 'Remove')}
              </button>
            </div>
          </li>
        {/each}
      </ul>
    {/if}

    {#if $failedExportAttempts.length > 0}
      <div class="section-header">
        <h3>{t('批量下载失败记录', 'Batch download failures')}</h3>
        <span>{$failedExportAttempts.length} {t('个', 'items')}</span>
      </div>
      <ul class="file-list">
        {#each $failedExportAttempts as failed}
          <li
            class:just-added={highlightedEntryIds.includes(failed.id)}
            class="file-item file-item-failed"
          >
            <div class="file-meta">
              <strong>
                {failed.kind === 'session-package'
                  ? t('会议记录文件准备失败', 'Meeting record file preparation failed')
                  : t('配置文件准备失败', 'Config file preparation failed')}
              </strong>
              <p>{formatTimestamp(failed.createdAt)}</p>
              <p>{failed.errorMessage}</p>
            </div>
            <div class="button-row">
              <button
                type="button"
                onclick={() => removeFailedExportAttempt(failed.id)}
              >
                {t('移除', 'Remove')}
              </button>
            </div>
          </li>
        {/each}
      </ul>
    {/if}
  </div>
</SlideOverPanel>

<style>
  .floating-open-button {
    position: fixed;
    right: 1rem;
    bottom: 3rem;
    z-index: 2100;
    min-height: 2.75rem;
    padding: 0.6rem 1rem;
    border-radius: 999px;
    border: 1px solid #0b5cab;
    background: #0b5cab;
    color: #ffffff;
    box-shadow: 0 12px 28px rgba(11, 92, 171, 0.24);
  }

  .floating-open-button:hover {
    background: #094985;
    border-color: #094985;
  }

  .floating-open-button:focus-visible {
    outline: 2px solid #0b5cab;
    outline-offset: 3px;
  }

  .export-tray-content {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .help-callout {
    padding: 0.75rem;
    border-radius: 8px;
    background: #fff9eb;
    border: 1px solid #fcd34d;
  }

  .help-callout strong {
    display: block;
    margin-bottom: 0.25rem;
    color: #92400e;
    font-size: 0.9rem;
  }

  .help-callout p {
    margin: 0;
    color: #78350f;
    font-size: 0.85rem;
    line-height: 1.4;
  }

  .tray-actions {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.75rem;
    flex-wrap: wrap;
  }

  .item-count {
    color: #4a5f7b;
    font-size: 0.9rem;
    white-space: nowrap;
  }

  .button-row {
    display: flex;
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  .copy-message {
    color: #0b5cab;
    margin: 0;
  }

  .empty-state {
    color: #4a5f7b;
  }

  .section-header {
    display: flex;
    justify-content: space-between;
    gap: 1rem;
    align-items: center;
    margin-top: 1rem;
  }

  .section-header h3,
  .section-header span {
    margin: 0;
  }

  .file-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .file-item {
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

  .file-item.just-added {
    border-color: #7cb4ee;
    background: linear-gradient(180deg, #fffef7 0%, #eef7ff 100%);
    box-shadow:
      0 0 0 1px rgba(124, 180, 238, 0.25),
      0 12px 26px rgba(11, 92, 171, 0.12);
    animation: export-entry-flash 1.6s ease 2;
  }

  .file-item-failed {
    border-color: #f2c5bd;
    background: #fff7f6;
  }

  .file-meta p {
    margin: 0.25rem 0 0;
    color: #4a5f7b;
  }

  .status-pill {
    display: inline-flex;
    width: fit-content;
    padding: 0.12rem 0.45rem;
    border-radius: 999px;
    background: #eef4ff;
    color: #0b5cab;
  }

  .error-text {
    color: #b42318;
  }

  .button-row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    align-items: center;
  }

  .button-row button {
    color: #1f2937;
    background-color: #e8f0f8;
    border: 1px solid #c7d7ef;
  }

  .button-row button:hover {
    background-color: #d4e4f1;
    border-color: #a8c5e0;
  }

  .button-row button:focus-visible {
    outline: 2px solid #0b5cab;
    outline-offset: 2px;
  }

  @keyframes export-entry-flash {
    0% {
      transform: translateY(-2px);
      box-shadow:
        0 0 0 1px rgba(124, 180, 238, 0.15),
        0 0 0 0 rgba(11, 92, 171, 0.24);
    }

    35% {
      transform: translateY(0);
      box-shadow:
        0 0 0 1px rgba(124, 180, 238, 0.3),
        0 0 0 10px rgba(11, 92, 171, 0.08);
    }

    100% {
      transform: translateY(0);
      box-shadow:
        0 0 0 1px rgba(124, 180, 238, 0.25),
        0 12px 26px rgba(11, 92, 171, 0.12);
    }
  }

  @media (max-width: 720px) {
    .floating-open-button {
      right: 0.75rem;
      bottom: 0.75rem;
    }

    .file-item {
      flex-direction: column;
    }
  }
</style>
