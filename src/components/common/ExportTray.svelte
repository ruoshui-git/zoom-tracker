<script lang="ts">
  import { DateTime } from 'luxon';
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
      copyMessage = `${file.filename} ${t('已开始下载，请到浏览器查看。', 'download started. Please check your browser.')}`;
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
</script>

{#if $pendingExportFiles.length > 0 || $completedExportFiles.length > 0 || $failedExportAttempts.length > 0}
  <section class="export-tray">
    <div class="header-row">
      <div>
        <h2>{t('下载中心', 'Download Center')}</h2>
        <p>
          {t(
            '文件会通过浏览器开始下载。请到浏览器查看下载情况；下载链接大约 5 分钟后会失效。',
            'Files are downloaded through your browser. Please check there for download progress. Links expire after about 5 minutes.'
          )}
        </p>
      </div>
    </div>
    <div class="header-actions">
      <div class="button-row">
        <button type="button" onclick={clearPendingExportFiles}
          >{t('清空未下载记录', 'Clear pending downloads')}</button
        >
        <button type="button" onclick={clearCompletedExportFiles}
          >{t('清空已下载记录', 'Clear downloaded')}</button
        >
        <button type="button" onclick={clearFailedExportAttempts}
          >{t('清空失败记录', 'Clear failures')}</button
        >
      </div>
    </div>

    <hr />
    {#if copyMessage}
      <p class="copy-message">{copyMessage}</p>
    {/if}

    {#if uploadingFiles.length > 0}
      <div class="section-header">
        <h3>{t('准备下载中', 'Preparing download')}</h3>
        <span>{uploadingFiles.length} {t('个', 'files')}</span>
      </div>
      <ul class="file-list">
        {#each uploadingFiles as file}
          <li class="file-item">
            <div class="file-meta">
              <strong>{file.filename}</strong>
              <p>{formatTimestamp(file.createdAt)}</p>
              <p class="status-pill">{getStatusLabel(file.status)}</p>
            </div>
            <div class="button-row">
              <button type="button" onclick={() => copyContent(file.content)}
                >{t('复制文件内容', 'Copy file content')}</button
              >
              <button
                type="button"
                onclick={() => removeExportArtifact(file.id)}
                >{t('移除', 'Remove')}</button
              >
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
          <li class="file-item">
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
                <a href={file.downloadUrl} target="_blank" rel="noreferrer"
                  >{t('打开备用链接', 'Open backup link')}</a
                >
              {/if}
              <button type="button" onclick={() => copyContent(file.content)}
                >{t('复制文件内容', 'Copy file content')}</button
              >
              <button
                type="button"
                onclick={() => removeExportArtifact(file.id)}
                >{t('移除', 'Remove')}</button
              >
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
          <li class="file-item file-item-failed">
            <div class="file-meta">
              <strong>{file.filename}</strong>
              <p>{formatTimestamp(file.createdAt)}</p>
              <p class="error-text">
                {file.errorMessage ?? t('未知错误', 'Unknown error')}
              </p>
            </div>
            <div class="button-row">
              {#if file.downloadUrl}
                <button type="button" onclick={() => openFile(file)}
                  >{t('重试下载', 'Retry download')}</button
                >
              {/if}
              <button type="button" onclick={() => copyContent(file.content)}
                >{t('复制文件内容', 'Copy file content')}</button
              >
              <button
                type="button"
                onclick={() => removeExportArtifact(file.id)}
                >{t('移除', 'Remove')}</button
              >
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
          <li class="file-item">
            <div class="file-meta">
              <strong>{file.filename}</strong>
              <p>
                {t(
                  '最近开始下载：',
                  'Last download started: '
                )}{formatTimestamp(file.lastOpenedAt)}
              </p>
            </div>
            <div class="button-row">
              <button type="button" onclick={() => openFile(file)}
                >{t('再次下载', 'Download again')}</button
              >
              <button type="button" onclick={() => copyContent(file.content)}
                >{t('复制文件内容', 'Copy file content')}</button
              >
              <button
                type="button"
                onclick={() => removeExportArtifact(file.id)}
                >{t('移除', 'Remove')}</button
              >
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
          <li class="file-item file-item-failed">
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
                >{t('移除', 'Remove')}</button
              >
            </div>
          </li>
        {/each}
      </ul>
    {/if}
  </section>
{/if}

<style>
  .export-tray {
    margin: 1rem 0 1.5rem;
    padding: 1rem;
    border: 1px solid #c7d7ef;
    border-radius: 14px;
    background: #f5f9ff;
    text-align: left;
    color: #1f2937;
  }

  .header-row {
    display: block;
    margin-bottom: 0.75rem;
  }

  .header-row h2,
  .header-row p {
    margin: 0;
  }

  .header-actions {
    margin-bottom: 0.75rem;
  }

  .header-actions .button-row {
    flex-wrap: nowrap;
  }

  .copy-message {
    color: #0b5cab;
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
    background: white;
    border: 1px solid #dbe4f0;
    color: #1f2937;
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
  .header-row button {
    color: #1f2937;
    background-color: #e8f0f8;
    border: 1px solid #c7d7ef;
  }

  .button-row button:hover,
  .button-row a:hover,
  .header-row button:hover {
    background-color: #d4e4f1;
    border-color: #a8c5e0;
  }

  .button-row button:focus-visible,
  .button-row a:focus-visible,
  .header-row button:focus-visible {
    outline: 2px solid #0b5cab;
    outline-offset: 2px;
  }

  @media (max-width: 720px) {
    .file-item {
      flex-direction: column;
    }

    .header-actions .button-row {
      flex-wrap: wrap;
    }
  }
</style>
