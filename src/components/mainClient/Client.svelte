<script lang="ts">
  import { liveQuery } from 'dexie';
  import zoomSdk from '@zoom/appssdk';
  import { DateTime } from 'luxon';
  import { db } from '../../database/db';
  import {
    importSessionBundles,
    sessionListQuery,
  } from '../../lib/repository';
  import { trackerData } from '../../stores/zoom';
  import ConfigManager from '../common/ConfigManager.svelte';
  import TrackerDataDisplay from '../common/TrackerDataDisplay.svelte';
  import { handleEndRecord } from '../common/utils';
  import { onMount } from 'svelte';
  import { link } from 'svelte-spa-router';
  import active from 'svelte-spa-router/active';
  import RecordsRouter from './RecordsRouter.svelte';

  type TrackerIndexRow = [number, string, string | undefined];

  let hasMeetingConnected = $state(false);
  let startDateFilterText = $state(DateTime.now().toLocal().toFormat('yyyy-LL'));
  let archiveImportInput: HTMLInputElement | null = null;
  let archiveStatusMessage = $state('');

  let dbIndexes = $derived.by(() =>
    liveQuery(async () => {
      const keys = await db.trackerDataTb
        .orderBy('[id+startTime+endTime]')
        .reverse()
        .filter((d) => d.startTime.startsWith(startDateFilterText))
        .keys();

      return keys.map((key) => {
        const [id, startTime, endTime] = key as unknown as TrackerIndexRow;
        return [id, startTime, endTime];
      });
    })
  );

  let sessionRecords = $derived.by(() => sessionListQuery);

  let connectionStatus = $state('');

  onMount(async () => {
    zoomSdk.onConnect(() => {
      hasMeetingConnected = true;
      setTimeout(() => {
        connectionStatus = '';
      }, 5000);
    });
    zoomSdk.onMeeting(() => {
      handleEndRecord();
    });
  });

  async function handleArchiveImport(files: FileList | null) {
    const selectedFiles = files ? Array.from(files) : [];
    if (selectedFiles.length === 0) {
      return;
    }

    try {
      const imported = await importSessionBundles(selectedFiles);
      archiveStatusMessage = `成功导入 ${imported} 份会话档案。`;
    } catch (error) {
      console.error(error);
      archiveStatusMessage = `导入失败：${error instanceof Error ? error.message : String(error)}`;
    }
  }
</script>

<p>会议连接状态：{hasMeetingConnected}</p>
{#if connectionStatus}
  <p>{connectionStatus}</p>
{/if}

<ConfigManager />

<section class="archive-panel">
  <div class="archive-header">
    <div>
      <h2>新档案历史</h2>
      <p>这里显示新的会话档案格式，可导入 JSON 会话包。</p>
    </div>
    <button type="button" onclick={() => archiveImportInput?.click()}>
      导入会话 JSON
    </button>
    <input
      bind:this={archiveImportInput}
      class="hidden-input"
      type="file"
      accept=".json,application/json"
      multiple
      onchange={(event) =>
        handleArchiveImport((event.currentTarget as HTMLInputElement).files)}
    />
  </div>

  {#if archiveStatusMessage}
    <p class="archive-status">{archiveStatusMessage}</p>
  {/if}

  {#if $sessionRecords && $sessionRecords.length > 0}
    <table>
      <thead>
        <tr>
          <th scope="col">ID</th>
          <th scope="col">开始时间</th>
          <th scope="col">结束时间</th>
          <th scope="col">模式</th>
          <th scope="col">待导出</th>
        </tr>
      </thead>
      <tbody>
        {#each $sessionRecords as session}
          <tr>
            <td><a href={`/client/records/${session.id}`} use:link use:active>{session.id}</a></td>
            <td><a href={`/client/records/${session.id}`} use:link use:active>{session.startedAt}</a></td>
            <td><a href={`/client/records/${session.id}`} use:link use:active>{session.endedAt ?? '进行中'}</a></td>
            <td>{session.mode === 'roster' ? '花名册模式' : '通用模式'}</td>
            <td>{session.needsExport ? '是' : '否'}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  {:else}
    <p>暂无新档案会话。</p>
  {/if}
</section>

{#if $trackerData}
  {#if hasMeetingConnected}
    <hr />
    <h2>会议正在进行中</h2>
    <TrackerDataDisplay trackerData={$trackerData} />
  {:else}
    <p>会议结束后未结束记录</p>
    <button onclick={handleEndRecord}>点此结束记录</button>
  {/if}
{:else}
  <p>暂无正在进展的记录</p>
{/if}

<hr />
<h2>旧格式前期记录</h2>

<div class="date-filter">
  <label>
    输入开始日期以筛选记录 <br />
    <input type="text" bind:value={startDateFilterText} />
  </label>
</div>

{#if $dbIndexes && $dbIndexes.join('')}
  <table>
    <thead>
      <tr>
        <th scope="col">ID</th>
        <th scope="col">开始时间</th>
        <th scope="col">结束时间</th>
      </tr>
    </thead>
    <tbody>
      {#each $dbIndexes as [id, startTime, endTime]}
        <tr>
          <td><a href={`/client/records/${id}`} use:link use:active>{id}</a></td>
          <td><a href={`/client/records/${id}`} use:link use:active>{startTime}</a></td>
          <td><a href={`/client/records/${id}`} use:link use:active>{endTime}</a></td>
        </tr>
      {/each}
    </tbody>
  </table>
{:else}
  <p>无记录</p>
{/if}

<RecordsRouter />

<style>
  table,
  th,
  td {
    border: 1px solid;
    padding: 5px;
  }

  table {
    width: 100%;
    border-collapse: collapse;
  }

  .date-filter {
    display: block;
    margin: 1% 0;
  }

  .archive-panel {
    margin: 1rem 0 2rem;
    text-align: left;
  }

  .archive-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 1rem;
    margin-bottom: 0.75rem;
  }

  .archive-header h2,
  .archive-header p {
    margin: 0;
  }

  .archive-status {
    color: #0b5cab;
  }

  .hidden-input {
    display: none;
  }

  :global(a.active) {
    color: red;
  }
</style>
