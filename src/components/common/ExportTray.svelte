<script lang="ts">
  import { DateTime } from 'luxon';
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

  let uploadingFiles = $derived(($pendingExportFiles ?? []).filter((file) => file.status === 'uploading'));
  let readyFiles = $derived(
    ($pendingExportFiles ?? []).filter((file) => ['ready', 'opening'].includes(file.status))
  );
  let failedFiles = $derived(($pendingExportFiles ?? []).filter((file) => file.status === 'failed'));

  async function copyContent(content: string) {
    try {
      await navigator.clipboard.writeText(content);
      copyMessage = '导出内容已复制到剪贴板。';
    } catch (error) {
      console.error(error);
      copyMessage = `复制失败：${error instanceof Error ? error.message : String(error)}`;
    }
  }

  async function openFile(file: {
    id: string;
    filename: string;
    downloadUrl?: string;
  }) {
    if (!file.downloadUrl) {
      markExportArtifactFailed(file.id, '下载链接尚未准备好，请稍后再试。');
      return;
    }

    try {
      markExportArtifactOpening(file.id);
      await openDownloadUrl(file.downloadUrl);
      markExportArtifactOpened(file.id);
      copyMessage = `${file.filename} 的下载页已打开。`;
    } catch (error) {
      console.error(error);
      const message = error instanceof Error ? error.message : String(error);
      markExportArtifactFailed(file.id, message);
      copyMessage = `打开下载页失败：${message}`;
    }
  }

  function formatTimestamp(value?: string) {
    if (!value) {
      return '未记录';
    }

    return DateTime.fromISO(value).toFormat('yyyy-LL-dd HH:mm:ss');
  }

  function getStatusLabel(status: string) {
    switch (status) {
      case 'uploading':
        return '上传中';
      case 'ready':
        return '待打开';
      case 'opening':
        return '打开中';
      case 'opened':
        return '已打开';
      case 'failed':
        return '失败';
      default:
        return status;
    }
  }
</script>

{#if $pendingExportFiles.length > 0 || $completedExportFiles.length > 0 || $failedExportAttempts.length > 0}
  <section class="export-tray">
    <div class="header-row">
      <div>
        <h2>导出中心托盘</h2>
        <p>导出文件会先上传到下载 Worker，再打开 Zoom 可访问的下载页。下载链接大约 5 分钟后过期。</p>
      </div>
      <div class="button-row">
        <button type="button" onclick={clearPendingExportFiles}>清空未完成</button>
        <button type="button" onclick={clearCompletedExportFiles}>清空已打开</button>
        <button type="button" onclick={clearFailedExportAttempts}>清空失败记录</button>
      </div>
    </div>

    {#if copyMessage}
      <p class="copy-message">{copyMessage}</p>
    {/if}

    {#if uploadingFiles.length > 0}
      <div class="section-header">
        <h3>上传中</h3>
        <span>{uploadingFiles.length} 个</span>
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
              <button type="button" onclick={() => copyContent(file.content)}>复制内容</button>
              <button type="button" onclick={() => removeExportArtifact(file.id)}>移除</button>
            </div>
          </li>
        {/each}
      </ul>
    {/if}

    {#if readyFiles.length > 0}
      <div class="section-header">
        <h3>待下载</h3>
        <span>{readyFiles.length} 个</span>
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
              <button type="button" onclick={() => openFile(file)} disabled={!file.downloadUrl}>
                {file.status === 'opening' ? '打开中…' : '打开下载页'}
              </button>
              {#if file.downloadUrl}
                <a href={file.downloadUrl} target="_blank" rel="noreferrer">复制后备链接</a>
              {/if}
              <button type="button" onclick={() => copyContent(file.content)}>复制内容</button>
              <button type="button" onclick={() => removeExportArtifact(file.id)}>移除</button>
            </div>
          </li>
        {/each}
      </ul>
    {/if}

    {#if failedFiles.length > 0}
      <div class="section-header">
        <h3>文件级失败</h3>
        <span>{failedFiles.length} 个</span>
      </div>
      <ul class="file-list">
        {#each failedFiles as file}
          <li class="file-item file-item-failed">
            <div class="file-meta">
              <strong>{file.filename}</strong>
              <p>{formatTimestamp(file.createdAt)}</p>
              <p class="error-text">{file.errorMessage ?? '未知错误'}</p>
            </div>
            <div class="button-row">
              {#if file.downloadUrl}
                <button type="button" onclick={() => openFile(file)}>重新打开</button>
              {/if}
              <button type="button" onclick={() => copyContent(file.content)}>复制内容</button>
              <button type="button" onclick={() => removeExportArtifact(file.id)}>移除</button>
            </div>
          </li>
        {/each}
      </ul>
    {/if}

    {#if $completedExportFiles.length > 0}
      <div class="section-header">
        <h3>已打开下载页</h3>
        <span>{$completedExportFiles.length} 个</span>
      </div>
      <ul class="file-list">
        {#each $completedExportFiles as file}
          <li class="file-item">
            <div class="file-meta">
              <strong>{file.filename}</strong>
              <p>最近打开：{formatTimestamp(file.lastOpenedAt)}</p>
            </div>
            <div class="button-row">
              <button type="button" onclick={() => openFile(file)}>再次打开</button>
              <button type="button" onclick={() => copyContent(file.content)}>复制内容</button>
              <button type="button" onclick={() => removeExportArtifact(file.id)}>移除</button>
            </div>
          </li>
        {/each}
      </ul>
    {/if}

    {#if $failedExportAttempts.length > 0}
      <div class="section-header">
        <h3>批量导出失败记录</h3>
        <span>{$failedExportAttempts.length} 个</span>
      </div>
      <ul class="file-list">
        {#each $failedExportAttempts as failed}
          <li class="file-item file-item-failed">
            <div class="file-meta">
              <strong>{failed.kind === 'session-package' ? '会话导出失败' : '配置导出失败'}</strong>
              <p>{formatTimestamp(failed.createdAt)}</p>
              <p>{failed.errorMessage}</p>
            </div>
            <div class="button-row">
              <button type="button" onclick={() => removeFailedExportAttempt(failed.id)}>移除</button>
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
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 1rem;
    margin-bottom: 0.75rem;
  }

  .header-row h2,
  .header-row p {
    margin: 0;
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
    .header-row,
    .file-item {
      flex-direction: column;
    }
  }
</style>
