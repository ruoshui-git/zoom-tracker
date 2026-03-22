<script lang="ts">
  import { liveQuery } from 'dexie';
  import zoomSdk from '@zoom/appssdk';
  import { DateTime } from 'luxon';
  import { onMount } from 'svelte';
  import { link } from 'svelte-spa-router';
  import active from 'svelte-spa-router/active';
  import { db } from '../../database/db';
  import { importSessionBundles, sessionListQuery } from '../../lib/repository';
  import { trackerData } from '../../stores/zoom';
  import ConfigManager from '../common/ConfigManager.svelte';
  import TrackerDataDisplay from '../common/TrackerDataDisplay.svelte';
  import { handleEndRecord } from '../common/utils';
  import RecordsRouter from './RecordsRouter.svelte';

  type TrackerIndexRow = [number, string, string | undefined];

  let hasMeetingConnected = $state(false);
  let connectionStatus = $state('');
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

  let activeSession = $derived.by(() =>
    ($sessionRecords ?? []).find((session) => session.isActive)
  );
  let sessionsNeedingExport = $derived.by(() =>
    ($sessionRecords ?? []).filter((session) => session.needsExport)
  );
  let completedSessions = $derived.by(() =>
    ($sessionRecords ?? []).filter((session) => !session.isActive)
  );
  let recentSessions = $derived.by(() => ($sessionRecords ?? []).slice(0, 8));

  onMount(async () => {
    zoomSdk.onConnect(() => {
      hasMeetingConnected = true;
      connectionStatus = '会议端已连接，档案页面会自动刷新。';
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

  function formatDateTime(value?: string) {
    if (!value) {
      return '未结束';
    }
    return DateTime.fromISO(value).toFormat('yyyy-LL-dd HH:mm:ss');
  }
</script>

<section class="client-shell">
  <div class="status-strip">
    <span>会议连接：{hasMeetingConnected ? '已连接' : '未连接'}</span>
    {#if connectionStatus}
      <span>{connectionStatus}</span>
    {/if}
  </div>

  <ConfigManager />

  <section class="overview-panel">
    <div class="overview-header">
      <div>
        <h1>档案与会务总览</h1>
        <p>这里优先展示新的 Dexie 会话档案流程，方便会前配置、会后导出和历史追溯。</p>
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

    <div class="summary-grid">
      <article class="summary-card">
        <strong>活动会话</strong>
        <span>{activeSession ? '1' : '0'}</span>
      </article>
      <article class="summary-card warn">
        <strong>待导出会话</strong>
        <span>{sessionsNeedingExport.length}</span>
      </article>
      <article class="summary-card">
        <strong>已完成会话</strong>
        <span>{completedSessions.length}</span>
      </article>
      <article class="summary-card muted">
        <strong>旧格式记录</strong>
        <span>{$dbIndexes?.length ?? 0}</span>
      </article>
    </div>

    {#if sessionsNeedingExport.length > 0}
      <div class="export-banner">
        <strong>导出提醒</strong>
        <span>
          当前有 {sessionsNeedingExport.length} 份会话仍标记为待导出。建议尽快打开详情页导出
          JSON/CSV，避免只依赖本地缓存。
        </span>
      </div>
    {/if}
  </section>

  <section class="archive-panel">
    <div class="archive-header">
      <div>
        <h2>当前活动会话</h2>
        <p>会中时这里会显示最新会话的核心信息和快捷入口。</p>
      </div>
    </div>

    {#if activeSession}
      <article class="active-session-card">
        <div class="session-meta">
          <strong>{activeSession.meetingTopic ?? '未命名会议'}</strong>
          <span>会话编号：{activeSession.sessionId}</span>
          <span>
            {activeSession.mode === 'roster' ? '花名册模式' : '通用模式'} ·
            开始于 {formatDateTime(activeSession.startedAt)}
          </span>
          <span>
            当前共 {activeSession.derivedRows.length} 行，手动快照 {activeSession.manualSnapshots.length}
            次
          </span>
        </div>
        <a href={`/client/records/${activeSession.id}`} class="action-link" use:link use:active>
          打开会话详情
        </a>
      </article>
    {:else}
      <p class="empty-state">当前没有活动中的新格式会话。</p>
    {/if}
  </section>

  <section class="archive-panel">
    <div class="archive-header">
      <div>
        <h2>最近会话档案</h2>
        <p>优先显示新的会话归档格式，可直接进入详情页查看与导出。</p>
      </div>
    </div>

    {#if recentSessions.length > 0}
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">会话</th>
              <th scope="col">开始时间</th>
              <th scope="col">结束时间</th>
              <th scope="col">模式</th>
              <th scope="col">状态</th>
              <th scope="col">操作</th>
            </tr>
          </thead>
          <tbody>
            {#each recentSessions as session}
              <tr>
                <td>
                  <strong>{session.meetingTopic ?? session.sessionId}</strong>
                  <div class="cell-note">{session.sessionId}</div>
                </td>
                <td>{formatDateTime(session.startedAt)}</td>
                <td>{formatDateTime(session.endedAt)}</td>
                <td>{session.mode === 'roster' ? '花名册模式' : '通用模式'}</td>
                <td>
                  {#if session.isActive}
                    进行中
                  {:else if session.needsExport}
                    待导出
                  {:else}
                    已归档
                  {/if}
                </td>
                <td>
                  <a href={`/client/records/${session.id}`} use:link use:active>查看详情</a>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {:else}
      <p class="empty-state">暂无新格式会话。</p>
    {/if}
  </section>

  <details class="legacy-panel">
    <summary>旧格式兼容区</summary>
    <p class="legacy-copy">
      下面内容仅用于迁移期查看或收尾，新的主要工作流应使用上面的会话档案列表。
    </p>

    {#if $trackerData}
      {#if hasMeetingConnected}
        <div class="legacy-live-panel">
          <h3>旧格式实时记录</h3>
          <TrackerDataDisplay trackerData={$trackerData} />
        </div>
      {:else}
        <div class="legacy-live-panel">
          <p>检测到旧格式记录尚未结束。</p>
          <button type="button" onclick={handleEndRecord}>结束旧格式记录</button>
        </div>
      {/if}
    {:else}
      <p class="empty-state">当前没有旧格式进行中记录。</p>
    {/if}

    <div class="date-filter">
      <label>
        旧格式开始月份筛选
        <input type="text" bind:value={startDateFilterText} />
      </label>
    </div>

    {#if $dbIndexes && $dbIndexes.length > 0}
      <div class="table-wrap">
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
                <td>{startTime}</td>
                <td>{endTime ?? '未结束'}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {:else}
      <p class="empty-state">没有符合筛选条件的旧格式记录。</p>
    {/if}
  </details>
</section>

<RecordsRouter />

<style>
  .client-shell {
    text-align: left;
    color: #1f2937;
  }

  .status-strip,
  .overview-header,
  .archive-header,
  .active-session-card,
  .session-meta {
    display: flex;
    gap: 0.75rem;
    flex-wrap: wrap;
  }

  .status-strip {
    margin-bottom: 1rem;
    color: #475467;
  }

  .overview-header,
  .archive-header,
  .active-session-card {
    justify-content: space-between;
    align-items: flex-start;
  }

  .overview-panel,
  .archive-panel,
  .legacy-panel {
    margin: 1rem 0;
    padding: 1rem;
    border: 1px solid #d1d9e6;
    border-radius: 16px;
    background: #fffdf7;
    color: #1f2937;
  }

  .overview-header h1,
  .overview-header p,
  .archive-header h2,
  .archive-header p,
  .legacy-panel summary {
    margin: 0;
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
    gap: 0.35rem;
    padding: 0.85rem;
    border-radius: 12px;
    border: 1px solid #e6dcc8;
    background: #ffffff;
    color: #1f2937;
  }

  .summary-card.warn {
    background: #fff8e8;
    border-color: #edd39c;
  }

  .summary-card.muted {
    background: #f8fafc;
    border-color: #d0d5dd;
  }

  .export-banner,
  .active-session-card {
    margin-top: 1rem;
    padding: 0.9rem;
    border-radius: 12px;
    border: 1px solid #edd39c;
    background: #fff8e8;
    color: #7a2e0b;
  }

  .active-session-card {
    border-color: #d1d9e6;
    background: #ffffff;
    color: #1f2937;
  }

  .session-meta {
    flex-direction: column;
    gap: 0.25rem;
  }

  .table-wrap {
    overflow-x: auto;
    margin-top: 0.75rem;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    background: #ffffff;
    color: #1f2937;
  }

  th,
  td {
    border: 1px solid #e5e7eb;
    padding: 0.55rem;
    vertical-align: top;
  }

  th {
    background: #f8fafc;
  }

  .cell-note {
    margin-top: 0.2rem;
    color: #667085;
    font-size: 0.86rem;
  }

  .archive-status {
    color: #0b5cab;
  }

  .empty-state,
  .legacy-copy {
    color: #475467;
  }

  .legacy-panel summary {
    cursor: pointer;
    font-weight: 600;
  }

  .legacy-live-panel,
  .date-filter {
    margin-top: 1rem;
  }

  .date-filter input,
  button {
    color: #1f2937;
    background: #ffffff;
    border: 1px solid #cbd5e1;
  }

  .hidden-input {
    display: none;
  }

  .action-link,
  :global(a.active) {
    color: #0b5cab;
  }
</style>
