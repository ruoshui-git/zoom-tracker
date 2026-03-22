<script lang="ts">
  import { DateTime } from 'luxon';
  import type { ArchiveAnalyticsResult } from '../../lib/new-app/contracts';
  import { NEW_APP_VIEW_REGISTRY } from '../../lib/new-app/contracts';
  import { frontendArchitecture } from '../../lib/new-app/frontend-architecture';
  import { sessionListQuery } from '../../lib/repository';

  const view = NEW_APP_VIEW_REGISTRY.find((entry) => entry.id === 'archive-analytics');

  if (!view) {
    throw new Error('archive-analytics view registration is missing.');
  }

  const sessionRecords = sessionListQuery;

  let searchText = $state('');
  let modeFilter = $state<'all' | 'generic' | 'roster'>('all');
  let exportFilter = $state<'all' | 'needs-export' | 'archived'>('all');
  let selectedSessionIds = $state<number[]>([]);
  let participantSearchText = $state('');
  let analytics = $state<ArchiveAnalyticsResult | null>(null);
  let isBusy = $state(false);
  let errorMessage = $state('');

  let filteredSessions = $derived.by(() => {
    const keyword = searchText.trim().toLowerCase();
    return ($sessionRecords ?? []).filter((session) => {
      const matchesKeyword =
        !keyword ||
        session.sessionId.toLowerCase().includes(keyword) ||
        (session.meetingTopic ?? '').toLowerCase().includes(keyword) ||
        (session.meetingId ?? '').toLowerCase().includes(keyword);
      const matchesMode = modeFilter === 'all' || session.mode === modeFilter;
      const matchesExport =
        exportFilter === 'all' ||
        (exportFilter === 'needs-export' && session.needsExport) ||
        (exportFilter === 'archived' && !session.needsExport);
      return matchesKeyword && matchesMode && matchesExport;
    });
  });

  function isSelected(id?: number) {
    return typeof id === 'number' && selectedSessionIds.includes(id);
  }

  function toggleSelection(id?: number, checked = false) {
    if (typeof id !== 'number') {
      return;
    }

    if (checked) {
      selectedSessionIds = [...new Set([...selectedSessionIds, id])];
      return;
    }

    selectedSessionIds = selectedSessionIds.filter((value) => value !== id);
  }

  function selectFilteredSessions() {
    selectedSessionIds = filteredSessions
      .map((session) => session.id)
      .filter((id): id is number => typeof id === 'number');
  }

  function selectRecentSessions() {
    selectedSessionIds = filteredSessions
      .slice(0, 5)
      .map((session) => session.id)
      .filter((id): id is number => typeof id === 'number');
  }

  function clearSelection() {
    selectedSessionIds = [];
    analytics = null;
    errorMessage = '';
  }

  async function runAnalytics() {
    if (selectedSessionIds.length === 0) {
      analytics = null;
      errorMessage = '请先选择至少一份会话档案。';
      return;
    }

    isBusy = true;
    errorMessage = '';

    try {
      analytics = await frontendArchitecture.computeArchiveAnalytics({
        sessionIds: selectedSessionIds,
      });
    } catch (error) {
      console.error(error);
      analytics = null;
      errorMessage = `计算失败：${error instanceof Error ? error.message : String(error)}`;
    } finally {
      isBusy = false;
    }
  }

  function formatDateTime(value?: string) {
    if (!value) {
      return '未结束';
    }
    return DateTime.fromISO(value).toFormat('yyyy-LL-dd HH:mm:ss');
  }

  let filteredParticipantSummaries = $derived.by(() => {
    const keyword = participantSearchText.trim().toLowerCase();
    const participantSummaries = analytics?.participantSummaries ?? [];
    if (!keyword) {
      return participantSummaries;
    }

    return participantSummaries.filter((summary) => {
      return (
        summary.displayName.toLowerCase().includes(keyword) ||
        (summary.personId ?? '').toLowerCase().includes(keyword) ||
        (summary.canonicalName ?? '').toLowerCase().includes(keyword) ||
        (summary.subgroup ?? '').toLowerCase().includes(keyword) ||
        summary.zoomNames.some((zoomName) => zoomName.toLowerCase().includes(keyword))
      );
    });
  });
</script>

<section class="workspace-card">
  <div class="workspace-header">
    <div>
      <h2>{view.title}</h2>
      <p>{view.summary}</p>
    </div>
    <span class="route-chip">{view.route}</span>
  </div>

  <div class="toolbar">
    <label>
      搜索
      <input bind:value={searchText} type="text" placeholder="会议主题 / 会议号 / 会话编号" />
    </label>

    <label>
      模式
      <select bind:value={modeFilter}>
        <option value="all">全部模式</option>
        <option value="generic">通用模式</option>
        <option value="roster">花名册模式</option>
      </select>
    </label>

    <label>
      导出状态
      <select bind:value={exportFilter}>
        <option value="all">全部状态</option>
        <option value="needs-export">待导出</option>
        <option value="archived">已归档</option>
      </select>
    </label>

    <div class="mini-actions">
      <button type="button" onclick={selectRecentSessions}>选择最近 5 场</button>
      <button type="button" onclick={selectFilteredSessions}>选择当前筛选结果</button>
      <button type="button" onclick={clearSelection}>清空</button>
      <button type="button" onclick={runAnalytics} disabled={isBusy}>
        计算 {selectedSessionIds.length} 场统计
      </button>
    </div>
  </div>

  {#if errorMessage}
    <p class="error-message">{errorMessage}</p>
  {/if}

  <div class="table-wrap">
    <table>
      <thead>
        <tr>
          <th scope="col">选择</th>
          <th scope="col">会话</th>
          <th scope="col">开始</th>
          <th scope="col">模式</th>
          <th scope="col">导出状态</th>
          <th scope="col">统计行</th>
        </tr>
      </thead>
      <tbody>
        {#if filteredSessions.length > 0}
          {#each filteredSessions as session}
            <tr>
              <td>
                <input
                  type="checkbox"
                  checked={isSelected(session.id)}
                  onchange={(event) =>
                    toggleSelection(session.id, (event.currentTarget as HTMLInputElement).checked)}
                />
              </td>
              <td>
                <strong>{session.meetingTopic ?? '未命名会议'}</strong>
                <div class="cell-note">{session.sessionId}</div>
              </td>
              <td>{formatDateTime(session.startedAt)}</td>
              <td>{session.mode === 'roster' ? '花名册模式' : '通用模式'}</td>
              <td>{session.needsExport ? '待导出' : '已归档'}</td>
              <td>{session.derivedRows.length}</td>
            </tr>
          {/each}
        {:else}
          <tr>
            <td colspan="6" class="empty-cell">当前筛选条件下没有会话档案。</td>
          </tr>
        {/if}
      </tbody>
    </table>
  </div>

  {#if analytics}
    <div class="summary-grid">
      <article class="summary-card">
        <strong>统计会话数</strong>
        <span>{analytics.sessionCount}</span>
      </article>
      <article class="summary-card">
        <strong>参与者摘要数</strong>
        <span>{analytics.participantCount}</span>
      </article>
      <article class="summary-card">
        <strong>累计统计行</strong>
        <span>{analytics.totals.totalRows}</span>
      </article>
      <article class="summary-card warn">
        <strong>缺席 + 迟到</strong>
        <span>{analytics.totals.missingCount + analytics.totals.lateCount}</span>
      </article>
      <article class="summary-card warn">
        <strong>未匹配</strong>
        <span>{analytics.totals.unmatchedCount}</span>
      </article>
      <article class="summary-card">
        <strong>来宾</strong>
        <span>{analytics.totals.guestCount}</span>
      </article>
      <article class="summary-card">
        <strong>待导出会话</strong>
        <span>{analytics.totals.needsExportCount}</span>
      </article>
    </div>

    <div class="summary-grid compact">
      <article class="summary-card">
        <strong>通用模式</strong>
        <span>{analytics.modeBreakdown.generic}</span>
      </article>
      <article class="summary-card">
        <strong>花名册模式</strong>
        <span>{analytics.modeBreakdown.roster}</span>
      </article>
      <article class="summary-card">
        <strong>久离后返回</strong>
        <span>{analytics.totals.returnAfterAbsenceCount}</span>
      </article>
      <article class="summary-card">
        <strong>早退 / 离开</strong>
        <span>{analytics.totals.leftEarlyCount}</span>
      </article>
      <article class="summary-card">
        <strong>手动快照</strong>
        <span>{analytics.totals.snapshotCount}</span>
      </article>
      <article class="summary-card">
        <strong>人工判定</strong>
        <span>{analytics.totals.decisionCount}</span>
      </article>
    </div>

    <div class="table-wrap analytics-table">
      <table>
        <thead>
          <tr>
            <th scope="col">会话</th>
            <th scope="col">模式</th>
            <th scope="col">统计行</th>
            <th scope="col">缺席</th>
            <th scope="col">迟到</th>
            <th scope="col">未匹配</th>
            <th scope="col">来宾</th>
            <th scope="col">快照</th>
            <th scope="col">判定</th>
            <th scope="col">导出</th>
          </tr>
        </thead>
        <tbody>
          {#each analytics.summaries as summary}
            <tr>
              <td>
                <strong>{summary.meetingLabel}</strong>
                <div class="cell-note">{summary.sessionKey}</div>
              </td>
              <td>{summary.mode === 'roster' ? '花名册模式' : '通用模式'}</td>
              <td>{summary.totalRows}</td>
              <td>{summary.missingCount}</td>
              <td>{summary.lateCount}</td>
              <td>{summary.unmatchedCount}</td>
              <td>{summary.guestCount}</td>
              <td>{summary.snapshotCount}</td>
              <td>{summary.decisionCount}</td>
              <td>{summary.needsExport ? '待导出' : '已归档'}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>

    <section class="participant-panel">
      <div class="participant-header">
        <div>
          <h3>参与者视角</h3>
          <p>按人员/Zoom 名称聚合所选档案，便于看历史缺席、迟到、未匹配和共名情况。</p>
        </div>
        <label class="participant-search">
          搜索参与者
          <input bind:value={participantSearchText} type="text" placeholder="姓名 / 固定编号 / Zoom 名称 / 组别" />
        </label>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">参与者</th>
              <th scope="col">固定编号</th>
              <th scope="col">组别</th>
              <th scope="col">出现会次</th>
              <th scope="col">缺席</th>
              <th scope="col">迟到</th>
              <th scope="col">未匹配</th>
              <th scope="col">来宾</th>
              <th scope="col">共名提示</th>
              <th scope="col">累计在线分钟</th>
            </tr>
          </thead>
          <tbody>
            {#if filteredParticipantSummaries.length > 0}
              {#each filteredParticipantSummaries as summary}
                <tr>
                  <td>
                    <strong>{summary.displayName}</strong>
                    <div class="cell-note">{summary.zoomNames.join(' / ')}</div>
                  </td>
                  <td>{summary.personId ?? '无'}</td>
                  <td>{summary.subgroup ?? ''}</td>
                  <td>{summary.sessionCount}</td>
                  <td>{summary.missingCount}</td>
                  <td>{summary.lateCount}</td>
                  <td>{summary.unmatchedCount}</td>
                  <td>{summary.guestCount}</td>
                  <td>{summary.sharedNameCount}</td>
                  <td>{summary.totalPresenceMinutes}</td>
                </tr>
              {/each}
            {:else}
              <tr>
                <td colspan="10" class="empty-cell">当前筛选条件下没有参与者摘要。</td>
              </tr>
            {/if}
          </tbody>
        </table>
      </div>
    </section>
  {/if}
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
  .toolbar,
  .mini-actions,
  .participant-header {
    display: flex;
    gap: 0.75rem;
    flex-wrap: wrap;
  }

  .workspace-header {
    justify-content: space-between;
    align-items: flex-start;
  }

  .participant-header {
    justify-content: space-between;
    align-items: flex-end;
    margin-top: 1rem;
  }

  .workspace-header h2,
  .workspace-header p,
  .participant-header h3,
  .participant-header p {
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

  .participant-search {
    min-width: min(100%, 260px);
  }

  input,
  select,
  button {
    color: #1f2937;
    background: #ffffff;
    border: 1px solid #cbd5e1;
  }

  .error-message {
    color: #b42318;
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

  .summary-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
    gap: 0.75rem;
    margin-top: 1rem;
  }

  .summary-grid.compact {
    grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  }

  .summary-card {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
    padding: 0.8rem;
    border: 1px solid #d6dfeb;
    border-radius: 12px;
    background: #f8fbff;
  }

  .summary-card.warn {
    border-color: #edd39c;
    background: #fff8e8;
  }

  .participant-panel {
    margin-top: 1rem;
    padding-top: 0.25rem;
  }
</style>
