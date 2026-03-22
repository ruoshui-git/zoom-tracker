<script lang="ts">
  import { DateTime } from 'luxon';
  import {
    clearCompletedExportFiles,
    clearFailedExportAttempts,
    clearPendingExportFiles,
    completedExportFiles,
    failedExportAttempts,
    markPendingExportFileCompleted,
    pendingExportFiles,
    removeCompletedExportFile,
    removeFailedExportAttempt,
    removePendingExportFile,
  } from '../../lib/export-queue';

  let copyMessage = $state('');

  async function copyContent(content: string, fileId?: string) {
    try {
      await navigator.clipboard.writeText(content);
      copyMessage = '导出内容已复制到剪贴板。';
      if (fileId) {
        markPendingExportFileCompleted(fileId);
      }
    } catch (error) {
      console.error(error);
      copyMessage = `复制失败：${error instanceof Error ? error.message : String(error)}`;
    }
  }

  function formatTimestamp(value: string) {
    return DateTime.fromISO(value).toFormat('yyyy-LL-dd HH:mm:ss');
  }
</script>

{#if $pendingExportFiles.length > 0 || $completedExportFiles.length > 0 || $failedExportAttempts.length > 0}
  <section class="export-tray">
    <div class="header-row">
      <div>
        <h2>导出文件托盘</h2>
        <p>如果 Zoom 客户端没有直接弹出下载，这里会保留导出文件、已完成记录和失败重试线索。</p>
      </div>
      <div class="button-row">
        <button type="button" onclick={clearPendingExportFiles}>清空待处理</button>
        <button type="button" onclick={clearCompletedExportFiles}>清空已完成</button>
        <button type="button" onclick={clearFailedExportAttempts}>清空失败记录</button>
      </div>
    </div>

    {#if copyMessage}
      <p class="copy-message">{copyMessage}</p>
    {/if}

    {#if $pendingExportFiles.length > 0}
      <div class="section-header">
        <h3>待处理导出</h3>
        <span>{$pendingExportFiles.length} 个</span>
      </div>
      <ul class="file-list">
        {#each $pendingExportFiles as file}
          <li class="file-item">
            <div class="file-meta">
              <strong>{file.filename}</strong>
              <p>{formatTimestamp(file.createdAt)}</p>
            </div>
            <div class="button-row">
              <a
                href={file.url}
                download={file.filename}
                onclick={() => markPendingExportFileCompleted(file.id)}
              >
                下载
              </a>
              <button type="button" onclick={() => copyContent(file.content, file.id)}>复制内容</button>
              <button type="button" onclick={() => removePendingExportFile(file.id)}>移除</button>
            </div>
          </li>
        {/each}
      </ul>
    {/if}

    {#if $completedExportFiles.length > 0}
      <div class="section-header">
        <h3>已完成导出</h3>
        <span>{$completedExportFiles.length} 个</span>
      </div>
      <ul class="file-list">
        {#each $completedExportFiles as file}
          <li class="file-item">
            <div class="file-meta">
              <strong>{file.filename}</strong>
              <p>{formatTimestamp(file.createdAt)}</p>
            </div>
            <div class="button-row">
              <a href={file.url} download={file.filename}>再次下载</a>
              <button type="button" onclick={() => copyContent(file.content)}>复制内容</button>
              <button type="button" onclick={() => removeCompletedExportFile(file.id)}>移除</button>
            </div>
          </li>
        {/each}
      </ul>
    {/if}

    {#if $failedExportAttempts.length > 0}
      <div class="section-header">
        <h3>失败记录</h3>
        <span>{$failedExportAttempts.length} 个</span>
      </div>
      <ul class="file-list">
        {#each $failedExportAttempts as failed}
          <li class="file-item">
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

  .file-meta p {
    margin: 0.25rem 0 0;
    color: #4a5f7b;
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
