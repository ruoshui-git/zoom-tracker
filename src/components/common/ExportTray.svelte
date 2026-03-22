<script lang="ts">
  import { DateTime } from 'luxon';
  import {
    clearPendingExportFiles,
    pendingExportFiles,
    removePendingExportFile,
  } from '../../lib/export-queue';

  let copyMessage = $state('');

  async function copyContent(content: string) {
    try {
      await navigator.clipboard.writeText(content);
      copyMessage = '导出内容已复制到剪贴板。';
    } catch (error) {
      console.error(error);
      copyMessage = `复制失败：${error instanceof Error ? error.message : String(error)}`;
    }
  }

  function formatTimestamp(value: string) {
    return DateTime.fromISO(value).toFormat('yyyy-LL-dd HH:mm:ss');
  }
</script>

{#if $pendingExportFiles.length > 0}
  <section class="export-tray">
    <div class="header-row">
      <div>
        <h2>导出文件托盘</h2>
        <p>如果 Zoom 客户端没有直接弹出下载，这里会保留所有已生成的导出文件。</p>
      </div>
      <button type="button" onclick={clearPendingExportFiles}>清空托盘</button>
    </div>

    {#if copyMessage}
      <p class="copy-message">{copyMessage}</p>
    {/if}

    <ul class="file-list">
      {#each $pendingExportFiles as file}
        <li class="file-item">
          <div class="file-meta">
            <strong>{file.filename}</strong>
            <p>{formatTimestamp(file.createdAt)}</p>
          </div>
          <div class="button-row">
            <a href={file.url} download={file.filename}>下载</a>
            <button type="button" onclick={() => copyContent(file.content)}>复制内容</button>
            <button type="button" onclick={() => removePendingExportFile(file.id)}>移除</button>
          </div>
        </li>
      {/each}
    </ul>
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
  }
  @media (max-width: 720px) {
    .header-row,
    .file-item {
      flex-direction: column;
    }
  }
</style>
