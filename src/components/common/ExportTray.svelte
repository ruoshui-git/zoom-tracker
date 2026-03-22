<script lang="ts">
  import { DateTime } from 'luxon';
  import { onDestroy, tick } from 'svelte';
  import { pickText, uiLanguage } from '../../lib/i18n';
  import { openDownloadUrl } from '../../lib/file-transfer';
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
  let trayElement = $state<HTMLDetailsElement | null>(null);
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
      copyMessage = `${t('复制失败：', 'Copy failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
    }
  }

  async function openFile(file: {
    id: string;
    filename: string;
    downloadUrl?: string;
  }) {
    if (!file.downloadUrl) {
      markExportArtifactFailed(
        file.id,
        t(
          '下载链接还没准备好，请稍后再试。',
          'The download link is not ready yet. Please try again shortly.'
        )
      );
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
    } catch (error) {
      console.error(error);
      const message = error instanceof Error ? error.message : String(error);
      markExportArtifactFailed(file.id, message);
      copyMessage = `${t('无法开始下载：', 'Could not start the download: ')}${message}`;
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

  async function openTray() {
    isTrayOpen = true;
    await tick();
    trayElement?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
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

{#if !hasAnyItems && !isTrayOpen}
  <button type="button" class="floating-open-button" onclick={openTray}>
    {t('下载中心', 'Download Center')}
  </button>
{/if}

{#if hasAnyItems || isTrayOpen}
  <details bind:this={trayElement} class="export-tray" bind:open={isTrayOpen}>
    <summary class="tray-summary">
      <div class="header-row">
        <div class="header-copy">
          <h2>{t('下载中心', 'Download Center')}</h2>

          <div class="help-callout">
            <strong>{t('导出提示', 'Export tip')}</strong>
            <p>
              {t(
                '文件会通过系统浏览器开始下载；如果浏览器未自动下载，可以“再次下载”或直接“复制文件内容”。',
                'Files are downloaded through your system browser; if the download does not start automatically, you can "Download again" or directly "Copy file content".'
              )}
            </p>
          </div>
        </div>
        <span class="tray-count">{totalItemCount} {t('项', 'items')}</span>
      </div>
    </summary>

    <div class="header-actions">
      <div class="button-row">
        <button
          type="button"
          disabled={$pendingExportFiles.length === 0}
          onclick={(event) => {
            stopSummaryToggle(event);
            clearPendingExportFiles();
          }}
        >
          {t('清空未下载记录', 'Clear pending downloads')}
        </button>
        <button
          type="button"
          disabled={$completedExportFiles.length === 0}
          onclick={(event) => {
            stopSummaryToggle(event);
            clearCompletedExportFiles();
          }}
        >
          {t('清空已下载记录', 'Clear downloaded')}
        </button>
        <button
          type="button"
          disabled={$failedExportAttempts.length === 0}
          onclick={(event) => {
            stopSummaryToggle(event);
            clearFailedExportAttempts();
          }}
        >
          {t('清空失败记录', 'Clear failures')}
        </button>
      </div>
    </div>

    <hr />

    {#if copyMessage}
      <p class="copy-message">{copyMessage}</p>
    {/if}

    {#if !hasAnyItems}
      <p class="empty-state">
        {t(
          '当前还没有导出任务。生成会话或配置导出后，这里会显示下载状态、失败记录和重新打开入口。',
          'There are no export jobs yet. After generating a session or config export, this tray will show download status, failures, and reopen actions.'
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
                  ? t('会话文件准备失败', 'Session file preparation failed')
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
  </details>
{/if}

<style>
  .floating-open-button {
    position: fixed;
    right: 1rem;
    bottom: 1rem;
    z-index: 40;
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

  .export-tray {
    margin: 1rem 0 1.5rem;
    padding: 1rem;
    border: 1px solid #c7d7ef;
    border-radius: 14px;
    background: #f5f9ff;
    text-align: left;
    color: #1f2937;
  }

  .export-tray summary {
    cursor: pointer;
    list-style: none;
  }

  .export-tray summary::-webkit-details-marker {
    display: none;
  }

  .export-tray > summary::after {
    content: '▸';
    color: #667085;
    font-size: 1.5rem;
    line-height: 1;
    flex-shrink: 0;
    transition: transform 0.16s ease;
  }

  .export-tray[open] > summary::after {
    transform: rotate(90deg);
  }

  .tray-summary {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 0.75rem;
  }

  .header-row {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 0.75rem;
    flex: 1;
    margin-bottom: 0.75rem;
  }

  .header-copy h2,
  .header-copy p {
    margin: 0;
  }

  .tray-count {
    color: #4a5f7b;
    white-space: nowrap;
  }

  .header-actions {
    margin-bottom: 0.75rem;
  }

  .header-actions .button-row {
    flex-wrap: nowrap;
  }

  .copy-message {
    color: #0b5cab;
    margin: 0.75rem 0 0;
  }

  .empty-state {
    margin: 0.75rem 0 0;
    color: #4a5f7b;
  }

  .help-callout {
    margin-top: 0.75rem;
    padding: 0.8rem 0.9rem;
    border: 1px solid #b8d3f2;
    border-radius: 12px;
    background: linear-gradient(180deg, #ffffff 0%, #eef6ff 100%);
    color: #0f172a;
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.45);
  }

  .help-callout strong,
  .help-callout p {
    margin: 0;
  }

  .help-callout strong {
    display: block;
    color: #0b5cab;
  }

  .help-callout p {
    margin-top: 0.3rem;
    color: #36506b;
    line-height: 1.45;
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

  .button-row button,
  .button-row a,
  .header-actions button {
    color: #1f2937;
    background-color: #e8f0f8;
    border: 1px solid #c7d7ef;
  }

  .button-row button:hover,
  .button-row a:hover,
  .header-actions button:hover {
    background-color: #d4e4f1;
    border-color: #a8c5e0;
  }

  .button-row button:focus-visible,
  .button-row a:focus-visible,
  .header-actions button:focus-visible {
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

    .header-row,
    .tray-summary {
      flex-direction: column;
    }

    .file-item {
      flex-direction: column;
    }

    .header-actions .button-row {
      flex-wrap: wrap;
    }
  }
</style>
