<script lang="ts">
  import { DateTime } from 'luxon';
  import { link } from 'svelte-spa-router';
  import active from 'svelte-spa-router/active';
  import {
    getWorkspaceSummary,
    getWorkspaceTitle,
    pickText,
    uiLanguage,
  } from '../../lib/i18n';
  import { NEW_APP_VIEW_REGISTRY } from '../../lib/new-app/contracts';
  import { sessionListQuery } from '../../lib/repository';

  const view = NEW_APP_VIEW_REGISTRY.find((entry) => entry.id === 'archive-history');

  if (!view) {
    throw new Error('archive-history view registration is missing.');
  }

  const sessionRecords = sessionListQuery;

  let searchText = $state('');
  let statusFilter = $state<'all' | 'active' | 'pending' | 'archived'>('all');
  let modeFilter = $state<'all' | 'generic' | 'roster'>('all');

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  let filteredSessions = $derived.by(() => {
    const keyword = searchText.trim().toLowerCase();
    return ($sessionRecords ?? []).filter((session) => {
      const matchesKeyword =
        !keyword ||
        session.sessionId.toLowerCase().includes(keyword) ||
        (session.meetingTopic ?? '').toLowerCase().includes(keyword) ||
        (session.meetingId ?? '').toLowerCase().includes(keyword);
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' && session.isActive) ||
        (statusFilter === 'pending' && !session.isActive && session.needsExport) ||
        (statusFilter === 'archived' && !session.isActive && !session.needsExport);
      const matchesMode = modeFilter === 'all' || session.mode === modeFilter;
      return matchesKeyword && matchesStatus && matchesMode;
    });
  });

  function formatDateTime(value?: string) {
    if (!value) {
      return t('未结束', 'Not Ended');
    }
    return DateTime.fromISO(value).toFormat('yyyy-LL-dd HH:mm:ss');
  }
</script>

<section class="workspace-card">
  <div class="workspace-header">
    <div>
      <h2>{getWorkspaceTitle(view.id, $uiLanguage)}</h2>
      <p>{getWorkspaceSummary(view.id, $uiLanguage)}</p>
    </div>
    <span class="route-chip">{view.route}</span>
  </div>

  <div class="toolbar">
    <label>
      {t('搜索', 'Search')}
      <input bind:value={searchText} type="text" placeholder={t('会议主题 / 会议号 / 会话编号', 'Meeting topic / meeting ID / session ID')} />
    </label>

    <label>
      {t('状态', 'Status')}
      <select bind:value={statusFilter}>
        <option value="all">{t('全部状态', 'All statuses')}</option>
        <option value="active">{t('进行中', 'Active')}</option>
        <option value="pending">{t('待导出', 'Pending export')}</option>
        <option value="archived">{t('已归档', 'Archived')}</option>
      </select>
    </label>

    <label>
      {t('模式', 'Mode')}
      <select bind:value={modeFilter}>
        <option value="all">{t('全部模式', 'All modes')}</option>
        <option value="generic">{t('通用模式', 'Generic mode')}</option>
        <option value="roster">{t('花名册模式', 'Roster mode')}</option>
      </select>
    </label>
  </div>

  <div class="table-wrap">
    <table>
      <thead>
        <tr>
          <th scope="col">{t('会话', 'Session')}</th>
          <th scope="col">{t('开始', 'Started')}</th>
          <th scope="col">{t('结束', 'Ended')}</th>
          <th scope="col">{t('模式', 'Mode')}</th>
          <th scope="col">{t('状态', 'Status')}</th>
          <th scope="col">{t('操作', 'Action')}</th>
        </tr>
      </thead>
      <tbody>
        {#if filteredSessions.length > 0}
          {#each filteredSessions as session}
            <tr>
              <td>
                <strong>{session.meetingTopic ?? t('未命名会议', 'Untitled Meeting')}</strong>
                <div class="cell-note">{session.sessionId}</div>
                {#if session.meetingId}
                  <div class="cell-note">{t('会议号：', 'Meeting ID: ')}{session.meetingId}</div>
                {/if}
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
                <a href={`/client/records/${session.id}`} use:link use:active>{t('打开详情', 'Open Detail')}</a>
              </td>
            </tr>
          {/each}
        {:else}
          <tr>
            <td colspan="6" class="empty-cell">{t('当前筛选条件下没有档案记录。', 'No archive records match the current filters.')}</td>
          </tr>
        {/if}
      </tbody>
    </table>
  </div>
</section>

<style>
  .workspace-card {
    margin-top: 1rem;
    padding: 1rem;
    border: 1px solid #d6dfeb;
    border-radius: 16px;
    background: #ffffff;
    color: #1f2937;
  }

  .workspace-header,
  .toolbar {
    display: flex;
    gap: 0.75rem;
    flex-wrap: wrap;
  }

  .workspace-header {
    justify-content: space-between;
    align-items: flex-start;
  }

  .workspace-header h2,
  .workspace-header p {
    margin: 0;
  }

  .route-chip {
    padding: 0.2rem 0.55rem;
    border-radius: 999px;
    background: #eef4ff;
    color: #0b5cab;
    font-size: 0.85rem;
  }

  .toolbar {
    margin-top: 1rem;
    align-items: flex-end;
  }

  label {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }

  input,
  select {
    color: #1f2937;
    background: #ffffff;
    border: 1px solid #cbd5e1;
  }

  .table-wrap {
    margin-top: 1rem;
    overflow-x: auto;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    background: #ffffff;
    color: #1f2937;
  }

  th,
  td {
    padding: 0.55rem;
    border: 1px solid #e5e7eb;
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

  .empty-cell {
    text-align: center;
    color: #667085;
  }
</style>
