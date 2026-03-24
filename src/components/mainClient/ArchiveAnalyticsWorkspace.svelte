<script lang="ts">
  import { DateTime } from 'luxon';
  import { link } from 'svelte-spa-router';
  import type { ArchiveAnalyticsResult } from '../../lib/new-app/contracts';
  import {
    getWorkspaceSummary,
    getWorkspaceTitle,
    pickText,
    uiLanguage,
  } from '../../lib/i18n';
  import { normalizeName } from '../../lib/name-utils';
  import { NEW_APP_VIEW_REGISTRY } from '../../lib/new-app/contracts';
  import { frontendArchitecture } from '../../lib/new-app/frontend-architecture';
  import { sessionListQuery } from '../../lib/repository';
  import { getLiveStatusLabel, getMatchStatusLabel } from '../../lib/session-labels';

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
  let selectedParticipantKey = $state('');
  let analytics = $state<ArchiveAnalyticsResult | null>(null);
  let isBusy = $state(false);
  let errorMessage = $state('');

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
    selectedParticipantKey = '';
    errorMessage = '';
  }

  async function runAnalytics() {
    if (selectedSessionIds.length === 0) {
      analytics = null;
      errorMessage = t('请先选择至少一份会议记录。', 'Select at least one meeting record first.');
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
      errorMessage = `${t('计算失败：', 'Calculation failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
    } finally {
      isBusy = false;
    }
  }

  function formatDateTime(value?: string) {
    if (!value) {
      return t('未结束', 'Not Ended');
    }
    return DateTime.fromISO(value).toFormat('yyyy-LL-dd HH:mm:ss');
  }

  function buildParticipantKey(args: { personId?: number; zoomName: string }) {
    return typeof args.personId === 'number'
      ? `person:${args.personId}`
      : `zoom:${normalizeName(args.zoomName)}`;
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
        String(summary.personId ?? '').toLowerCase().includes(keyword) ||
        (summary.canonicalName ?? '').toLowerCase().includes(keyword) ||
        (summary.group ?? '').toLowerCase().includes(keyword) ||
        summary.zoomNames.some((zoomName) => zoomName.toLowerCase().includes(keyword))
      );
    });
  });

  let selectedSessions = $derived.by(() => {
    const analyticsSessionIds = new Set(analytics?.sessionIds ?? []);
    return ($sessionRecords ?? [])
      .filter((session) => typeof session.id === 'number' && analyticsSessionIds.has(Number(session.id)))
      .sort((left, right) => right.startedAt.localeCompare(left.startedAt));
  });

  let participantDrilldownRows = $derived.by(() => {
    if (!selectedParticipantKey) {
      return [];
    }

    return selectedSessions
      .flatMap((session) => {
        const matchingRows = session.derivedRows.filter(
          (row) =>
            buildParticipantKey({
              personId: row.personId,
              zoomName: row.zoomName,
            }) === selectedParticipantKey
        );

        return matchingRows.map((row) => ({
          sessionId: Number(session.id),
          sessionKey: session.sessionId,
          meetingLabel: session.meetingTopic ?? session.sessionId,
          startedAt: session.startedAt,
          endedAt: session.endedAt,
          mode: session.mode,
          displayName: row.canonicalName ?? (row.zoomNames.join(' / ') || row.zoomName),
          zoomNames: row.zoomNames.join(' / ') || row.zoomName,
          currentStatus: row.currentStatus,
          matchStatus: row.matchStatus,
          group: row.group ?? '',
          attendanceLevel: row.attendanceLevel ?? '',
          firstJoinAt: row.firstJoinAt,
          lastSeenAt: row.lastSeenAt,
          totalPresenceMinutes: row.totalPresenceMinutes,
          absenceCount: row.absenceCount,
          sharedName: row.sharedName,
          notes: row.notes ?? '',
        }));
      })
      .sort((left, right) => right.startedAt.localeCompare(left.startedAt));
  });

  let selectedParticipantSummary = $derived.by(() =>
    (analytics?.participantSummaries ?? []).find(
      (summary) => summary.participantKey === selectedParticipantKey
    )
  );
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
      <input bind:value={searchText} type="text" placeholder={t('会议主题 / 会议号', 'Meeting topic / meeting ID')} />
    </label>

    <label>
      {t('模式', 'Mode')}
      <select bind:value={modeFilter}>
        <option value="all">{t('全部模式', 'All modes')}</option>
        <option value="generic">{t('通用模式', 'Generic mode')}</option>
        <option value="roster">{t('花名册模式', 'Roster mode')}</option>
      </select>
    </label>

    <label>
      {t('导出状态', 'Export Status')}
      <select bind:value={exportFilter}>
        <option value="all">{t('全部状态', 'All statuses')}</option>
        <option value="needs-export">{t('未下载', 'Not Downloaded')}</option>
        <option value="archived">{t('已下载', 'Downloaded')}</option>
      </select>
    </label>

    <div class="mini-actions">
      <button type="button" onclick={selectRecentSessions}>{t('选择最近 5 场', 'Select Recent 5')}</button>
      <button type="button" onclick={selectFilteredSessions}>{t('选择当前筛选结果', 'Select Filtered')}</button>
      <button type="button" onclick={clearSelection}>{t('清空', 'Clear')}</button>
      <button type="button" onclick={runAnalytics} disabled={isBusy}>
        {t('计算', 'Compute')} {selectedSessionIds.length} {t('场统计', 'session stats')}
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
          <th scope="col">{t('选择', 'Select')}</th>
          <th scope="col">{t('会议', 'Meeting')}</th>
          <th scope="col">{t('开始', 'Started')}</th>
          <th scope="col">{t('模式', 'Mode')}</th>
          <th scope="col">{t('导出状态', 'Export Status')}</th>
          <th scope="col">{t('统计行', 'Rows')}</th>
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
                <strong>{session.meetingTopic ?? t('未命名会议', 'Untitled Meeting')}</strong>
                <div class="cell-note">{session.sessionId}</div>
              </td>
              <td>{formatDateTime(session.startedAt)}</td>
              <td>{session.mode === 'roster' ? t('花名册模式', 'Roster Mode') : t('通用模式', 'Generic Mode')}</td>
              <td>{session.needsExport ? t('未下载', 'Not Downloaded') : t('已下载', 'Downloaded')}</td>
              <td>{session.derivedRows.length}</td>
            </tr>
          {/each}
        {:else}
          <tr>
            <td colspan="6" class="empty-cell">{t('当前筛选条件下没有会议记录。', 'No meeting records match the current filters.')}</td>
          </tr>
        {/if}
      </tbody>
    </table>
  </div>

  {#if analytics}
    <div class="summary-grid">
      <article class="summary-card">
        <strong>{t('统计会议数', 'Meetings Counted')}</strong>
        <span>{analytics.sessionCount}</span>
      </article>
      <article class="summary-card">
        <strong>{t('参与者摘要数', 'Participant Summaries')}</strong>
        <span>{analytics.participantCount}</span>
      </article>
      <article class="summary-card">
        <strong>{t('累计统计行', 'Total Rows')}</strong>
        <span>{analytics.totals.totalRows}</span>
      </article>
      <article class="summary-card warn">
        <strong>{t('缺席 + 迟到', 'Missing + Late')}</strong>
        <span>{analytics.totals.missingCount + analytics.totals.lateCount}</span>
      </article>
      <article class="summary-card warn">
        <strong>{t('未匹配', 'Unmatched')}</strong>
        <span>{analytics.totals.unmatchedCount}</span>
      </article>
      <article class="summary-card">
        <strong>{t('来宾', 'Guests')}</strong>
        <span>{analytics.totals.guestCount}</span>
      </article>
      <article class="summary-card">
        <strong>{t('待导出会议', 'Meetings Pending Export')}</strong>
        <span>{analytics.totals.needsExportCount}</span>
      </article>
    </div>

    <div class="summary-grid compact">
      <article class="summary-card">
        <strong>{t('通用模式', 'Generic Mode')}</strong>
        <span>{analytics.modeBreakdown.generic}</span>
      </article>
      <article class="summary-card">
        <strong>{t('花名册模式', 'Roster Mode')}</strong>
        <span>{analytics.modeBreakdown.roster}</span>
      </article>
      <article class="summary-card">
        <strong>{t('久离后返回', 'Returned After Long Absence')}</strong>
        <span>{analytics.totals.returnAfterAbsenceCount}</span>
      </article>
      <article class="summary-card">
        <strong>{t('早退 / 离开', 'Left Early / Away')}</strong>
        <span>{analytics.totals.leftEarlyCount}</span>
      </article>
      <article class="summary-card">
        <strong>{t('手动考勤', 'Manual Attendance')}</strong>
        <span>{analytics.totals.snapshotCount}</span>
      </article>
      <article class="summary-card">
        <strong>{t('人工判定', 'Manual Decisions')}</strong>
        <span>{analytics.totals.decisionCount}</span>
      </article>
    </div>

    <div class="table-wrap analytics-table">
      <table>
        <thead>
          <tr>
            <th scope="col">{t('会议', 'Meeting')}</th>
            <th scope="col">{t('模式', 'Mode')}</th>
            <th scope="col">{t('统计行', 'Rows')}</th>
            <th scope="col">{t('缺席', 'Missing')}</th>
            <th scope="col">{t('迟到', 'Late')}</th>
            <th scope="col">{t('未匹配', 'Unmatched')}</th>
            <th scope="col">{t('来宾', 'Guests')}</th>
            <th scope="col">{t('手动考勤', 'Manual Attendance')}</th>
            <th scope="col">{t('判定', 'Decisions')}</th>
            <th scope="col">{t('导出', 'Export')}</th>
          </tr>
        </thead>
        <tbody>
          {#each analytics.summaries as summary}
            <tr>
              <td>
                <strong>{summary.meetingLabel}</strong>
                <div class="cell-note">{summary.sessionKey}</div>
              </td>
              <td>{summary.mode === 'roster' ? t('花名册模式', 'Roster Mode') : t('通用模式', 'Generic Mode')}</td>
              <td>{summary.totalRows}</td>
              <td>{summary.missingCount}</td>
              <td>{summary.lateCount}</td>
              <td>{summary.unmatchedCount}</td>
              <td>{summary.guestCount}</td>
              <td>{summary.snapshotCount}</td>
              <td>{summary.decisionCount}</td>
              <td>{summary.needsExport ? t('未下载', 'Not Downloaded') : t('已下载', 'Downloaded')}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>

    <section class="participant-panel">
      <div class="participant-header">
        <div>
          <h3>{t('参与者视角', 'Participant View')}</h3>
          <p>{t('按人员/Zoom 名称聚合所选档案，便于看历史缺席、迟到、未匹配和共名情况。', 'Group the selected archives by person or Zoom name to review missing, late, unmatched, and shared-name history.')}</p>
        </div>
        <label class="participant-search">
          {t('搜索参与者', 'Search Participants')}
          <input bind:value={participantSearchText} type="text" placeholder={t('姓名 / 固定编号 / Zoom 名称 / 组别', 'Name / person ID / Zoom name / group')} />
        </label>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">{t('参与者', 'Participant')}</th>
              <th scope="col">{t('固定编号', 'Person ID')}</th>
              <th scope="col">{t('组别', 'Group')}</th>
              <th scope="col">{t('出现会次', 'Sessions')}</th>
              <th scope="col">{t('缺席', 'Missing')}</th>
              <th scope="col">{t('迟到', 'Late')}</th>
              <th scope="col">{t('未匹配', 'Unmatched')}</th>
              <th scope="col">{t('来宾', 'Guests')}</th>
              <th scope="col">{t('共名提示', 'Shared-Name Hints')}</th>
              <th scope="col">{t('累计在线分钟', 'Total Minutes Present')}</th>
            </tr>
          </thead>
          <tbody>
            {#if filteredParticipantSummaries.length > 0}
              {#each filteredParticipantSummaries as summary}
                <tr>
                  <td>
                    <button
                      type="button"
                      class:selected-row={summary.participantKey === selectedParticipantKey}
                      class="participant-link"
                      onclick={() =>
                        (selectedParticipantKey =
                          summary.participantKey === selectedParticipantKey
                            ? ''
                            : summary.participantKey)}
                    >
                      {summary.displayName}
                    </button>
                    <div class="cell-note">{summary.zoomNames.join(' / ')}</div>
                  </td>
                  <td>{summary.personId ?? t('无', 'None')}</td>
                  <td>{summary.group ?? ''}</td>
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
                <td colspan="10" class="empty-cell">{t('当前筛选条件下没有参与者摘要。', 'No participant summaries match the current filters.')}</td>
              </tr>
            {/if}
          </tbody>
        </table>
      </div>

      {#if selectedParticipantSummary}
        <section class="drilldown-panel">
          <div class="participant-header">
            <div>
              <h3>{t('参与者会次明细', 'Participant Session Detail')}</h3>
              <p>
                {selectedParticipantSummary.displayName}
                {#if selectedParticipantSummary.personId}
                  · {selectedParticipantSummary.personId}
                {/if}
              </p>
            </div>
            <button type="button" onclick={() => (selectedParticipantKey = '')}>{t('关闭明细', 'Close Detail')}</button>
          </div>

          <div class="summary-grid compact">
            <article class="summary-card">
              <strong>{t('出现会次', 'Sessions')}</strong>
              <span>{selectedParticipantSummary.sessionCount}</span>
            </article>
            <article class="summary-card">
              <strong>{t('缺席 / 迟到', 'Missing / Late')}</strong>
              <span>
                {selectedParticipantSummary.missingCount + selectedParticipantSummary.lateCount}
              </span>
            </article>
            <article class="summary-card">
              <strong>{t('未匹配 / 来宾', 'Unmatched / Guests')}</strong>
              <span>
                {selectedParticipantSummary.unmatchedCount + selectedParticipantSummary.guestCount}
              </span>
            </article>
            <article class="summary-card">
              <strong>{t('累计在线分钟', 'Total Minutes Present')}</strong>
              <span>{selectedParticipantSummary.totalPresenceMinutes}</span>
            </article>
          </div>

          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">{t('会次', 'Session')}</th>
                  <th scope="col">{t('模式', 'Mode')}</th>
                  <th scope="col">{t('状态', 'Status')}</th>
                  <th scope="col">{t('匹配', 'Match')}</th>
                  <th scope="col">{t('Zoom 名称', 'Zoom Name')}</th>
                  <th scope="col">{t('首次进入', 'First Join')}</th>
                  <th scope="col">{t('最后出现', 'Last Seen')}</th>
                  <th scope="col">{t('在线分钟', 'Minutes Present')}</th>
                  <th scope="col">{t('离开次数', 'Absence Count')}</th>
                  <th scope="col">{t('操作', 'Action')}</th>
                </tr>
              </thead>
              <tbody>
                {#each participantDrilldownRows as row}
                  <tr>
                    <td>
                      <strong>{row.meetingLabel}</strong>
                      <div class="cell-note">{formatDateTime(row.startedAt)}</div>
                    </td>
                    <td>{row.mode === 'roster' ? t('花名册模式', 'Roster Mode') : t('通用模式', 'Generic Mode')}</td>
                    <td>{getLiveStatusLabel(row.currentStatus, $uiLanguage)}</td>
                    <td>{getMatchStatusLabel(row.matchStatus, $uiLanguage)}</td>
                    <td>
                      {row.zoomNames}
                      {#if row.sharedName}
                        <div class="cell-note">{t('疑似共用名', 'Possible Shared Name')}</div>
                      {/if}
                    </td>
                    <td>{row.firstJoinAt ? formatDateTime(row.firstJoinAt) : t('无', 'None')}</td>
                    <td>{row.lastSeenAt ? formatDateTime(row.lastSeenAt) : t('无', 'None')}</td>
                    <td>{row.totalPresenceMinutes}</td>
                    <td>{row.absenceCount}</td>
                    <td>
                      <a href={`/client/records/${row.sessionId}`} use:link>{t('打开档案', 'Open Archive')}</a>
                    </td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        </section>
      {/if}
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

  .participant-link {
    padding: 0;
    border: 0;
    background: transparent;
    color: #0b5cab;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  .participant-link.selected-row {
    color: #7a2e0b;
    font-weight: 700;
  }

  .drilldown-panel {
    margin-top: 1rem;
    padding: 1rem;
    border: 1px solid #d6dfeb;
    border-radius: 14px;
    background: #fffdf7;
    color: #1f2937;
  }
</style>
