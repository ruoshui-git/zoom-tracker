<script lang="ts">
  import { DateTime } from 'luxon';
  import { link } from 'svelte-spa-router';
  import active from 'svelte-spa-router/active';
  import {
    getWorkspaceTitle,
    pickText,
    uiLanguage,
  } from '../../lib/i18n';
  import { NEW_APP_VIEW_REGISTRY } from '../../lib/new-app/contracts';
  import { importSessionBundles, sessionListQuery } from '../../lib/repository';
  import ConfigManager from '../common/ConfigManager.svelte';
  import ClientWorkspacesRouter from './ClientWorkspacesRouter.svelte';
  import RecordsRouter from './RecordsRouter.svelte';

  let archiveImportInput: HTMLInputElement | null = null;
  let archiveStatusMessage = $state('');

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
  const workspaceViews = NEW_APP_VIEW_REGISTRY.filter((view) => view.surface === 'client');

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  async function handleArchiveImport(files: FileList | null) {
    const selectedFiles = files ? Array.from(files) : [];
    if (selectedFiles.length === 0) {
      return;
    }

    try {
      const imported = await importSessionBundles(selectedFiles);
      archiveStatusMessage = t(
        `成功导入 ${imported} 份会话档案。`,
        `Imported ${imported} session archive(s).`
      );
    } catch (error) {
      console.error(error);
      archiveStatusMessage = `${t('导入失败：', 'Import failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
    }
  }

  function formatDateTime(value?: string) {
    if (!value) {
      return t('未结束', 'Not Ended');
    }
    return DateTime.fromISO(value).toFormat('yyyy-LL-dd HH:mm:ss');
  }
</script>

<section class="client-shell">
  <div class="status-strip">
    <span>
      {activeSession
        ? t(
            '检测到活动会议，档案页会通过共享 Dexie 数据自动刷新。',
            'An active meeting is running. This archive view will refresh through shared Dexie state.'
          )
        : t(
            '当前没有活动会议，档案视图仍会保持实时同步。',
            'There is no active meeting right now, but the archive view still stays live-synced.'
          )}
    </span>
  </div>

  <ConfigManager />

  <section class="overview-panel">
    <div class="overview-header">
      <div>
        <h1>{t('档案与会务总览', 'Archive And Operations Overview')}</h1>
        <p>
          {t(
            '这里优先展示新的 Dexie 会话档案流程，方便会前配置、会后导出和历史追溯。',
            'This screen prioritizes the new Dexie session archive flow for prep, export, and historical review.'
          )}
        </p>
      </div>
      <button type="button" onclick={() => archiveImportInput?.click()}>
        {t('导入会话 JSON', 'Import Session JSON')}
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
        <strong>{t('活动会话', 'Active Sessions')}</strong>
        <span>{activeSession ? '1' : '0'}</span>
      </article>
      <article class="summary-card warn">
        <strong>{t('待导出会话', 'Pending Export')}</strong>
        <span>{sessionsNeedingExport.length}</span>
      </article>
      <article class="summary-card">
        <strong>{t('已完成会话', 'Completed Sessions')}</strong>
        <span>{completedSessions.length}</span>
      </article>
    </div>

    {#if sessionsNeedingExport.length > 0}
      <div class="export-banner">
        <strong>{t('导出提醒', 'Export Reminder')}</strong>
        <span>
          {t(
            `当前有 ${sessionsNeedingExport.length} 份会话仍标记为待导出。建议尽快打开详情页导出 JSON/CSV，避免只依赖本地缓存。`,
            `${sessionsNeedingExport.length} session(s) are still marked for export. Open the detail pages soon and export JSON/CSV so you are not relying only on local cache.`
          )}
        </span>
      </div>
    {/if}
  </section>

  <section class="workspace-panel">
    <div class="archive-header">
      <div>
        <h2>{t('新工作台', 'New Workspaces')}</h2>
        <p>
          {t(
            '把正在沉淀的新架构入口接到可用页面，便于继续扩展配置预览、批处理、分析和导出流程。',
            'These pages expose the newer architecture so config preview, batch actions, analytics, and export flows can keep growing.'
          )}
        </p>
      </div>
    </div>

    <nav class="workspace-nav" aria-label={t('新工作台导航', 'Workspace Navigation')}>
      {#each workspaceViews as view}
        <a href={view.route} class="workspace-link" use:link use:active>
          {getWorkspaceTitle(view.id, $uiLanguage)}
        </a>
      {/each}
    </nav>

    <ClientWorkspacesRouter />
  </section>

  <section class="archive-panel">
    <div class="archive-header">
      <div>
        <h2>{t('当前活动会话', 'Current Active Session')}</h2>
        <p>{t('会中时这里会显示最新会话的核心信息和快捷入口。', 'During a meeting this section shows the latest session summary and quick entry points.')}</p>
      </div>
    </div>

    {#if activeSession}
      <article class="active-session-card">
        <div class="session-meta">
          <strong>{activeSession.meetingTopic ?? t('未命名会议', 'Untitled Meeting')}</strong>
          <span>{t('会话编号：', 'Session ID: ')}{activeSession.sessionId}</span>
          <span>
            {activeSession.mode === 'roster' ? t('花名册模式', 'Roster Mode') : t('通用模式', 'Generic Mode')} · {t('开始于', 'Started')}
            {formatDateTime(activeSession.startedAt)}
          </span>
          <span>
            {t('当前共', 'Currently')} {activeSession.derivedRows.length} {t('行，手动快照', 'rows, manual snapshots')} {activeSession.manualSnapshots.length} {t('次', '')}
          </span>
        </div>
        <a href={`/client/records/${activeSession.id}`} class="action-link" use:link use:active>
          {t('打开会话详情', 'Open Session Detail')}
        </a>
      </article>
    {:else}
      <p class="empty-state">{t('当前没有活动中的新格式会话。', 'There is no active new-format session right now.')}</p>
    {/if}
  </section>

  <section class="archive-panel">
    <div class="archive-header">
      <div>
        <h2>{t('最近会话档案', 'Recent Session Archives')}</h2>
        <p>{t('优先显示新的会话归档格式，可直接进入详情页查看与导出。', 'The latest new-format session archives are listed here for direct inspection and export.')}</p>
      </div>
    </div>

    {#if recentSessions.length > 0}
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">{t('会话', 'Session')}</th>
              <th scope="col">{t('开始时间', 'Started At')}</th>
              <th scope="col">{t('结束时间', 'Ended At')}</th>
              <th scope="col">{t('模式', 'Mode')}</th>
              <th scope="col">{t('状态', 'Status')}</th>
              <th scope="col">{t('操作', 'Action')}</th>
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
                <td>{session.mode === 'roster' ? t('花名册模式', 'Roster Mode') : t('通用模式', 'Generic Mode')}</td>
                <td>
                  {#if session.isActive}
                    {t('进行中', 'Active')}
                  {:else if session.needsExport}
                    {t('待导出', 'Pending Export')}
                  {:else}
                    {t('已归档', 'Archived')}
                  {/if}
                </td>
                <td>
                  <a href={`/client/records/${session.id}`} use:link use:active>{t('查看详情', 'View Detail')}</a>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {:else}
      <p class="empty-state">{t('暂无新格式会话。', 'No new-format sessions yet.')}</p>
    {/if}
  </section>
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
  .workspace-panel {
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
  .archive-header p {
    margin: 0;
  }

  .workspace-nav {
    display: flex;
    gap: 0.6rem;
    flex-wrap: wrap;
    margin-top: 0.9rem;
  }

  .workspace-link {
    display: inline-flex;
    align-items: center;
    min-height: 2.25rem;
    padding: 0.35rem 0.8rem;
    border-radius: 999px;
    border: 1px solid #d6dfeb;
    background: #ffffff;
    color: #0b5cab;
    text-decoration: none;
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
  .cell-note {
    color: #475467;
  }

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

  :global(.workspace-link.active) {
    background: #0b5cab;
    border-color: #0b5cab;
    color: #ffffff;
  }
</style>
