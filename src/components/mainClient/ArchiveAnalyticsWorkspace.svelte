<script lang="ts">
  import { DateTime } from 'luxon';
  import { link } from 'svelte-spa-router';
  import ConfirmDialog from '../common/ConfirmDialog.svelte';
  import SlideOverPanel from '../common/SlideOverPanel.svelte';
  import DataTable from '../common/DataTable.svelte';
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

  <DataTable
    items={filteredSessions}
    itemIdKey="id"
    maxHeight="24rem"
    bulkMode={true}
    selectedIds={new Set(selectedSessionIds)}
    columns={[
      {
        key: 'meetingTopic',
        title: t('会议', 'Meeting'),
        filterable: true,
        filterPlaceholder: t('筛选会议', 'Filter meeting'),
        render: (session) => {
          const topic = session.meetingTopic ?? t('未命名会议', 'Untitled Meeting');
          return `<strong>${topic}</strong><div class="cell-note">${session.sessionId}</div>`;
        },
      },
      {
        key: 'startedAt',
        title: t('开始', 'Started'),
        filterable: false,
        render: (session) => formatDateTime(session.startedAt),
      },
      {
        key: 'mode',
        title: t('模式', 'Mode'),
        filterable: true,
        filterPlaceholder: t('筛选模式', 'Filter mode'),
        render: (session) => session.mode === 'roster' ? t('花名册模式', 'Roster Mode') : t('通用模式', 'Generic Mode'),
      },
      {
        key: 'needsExport',
        title: t('导出状态', 'Export Status'),
        filterable: true,
        filterPlaceholder: t('筛选状态', 'Filter status'),
        render: (session) => session.needsExport ? t('未下载', 'Not Downloaded') : t('已下载', 'Downloaded'),
      },
      {
        key: 'derivedRows',
        title: t('统计行', 'Rows'),
        filterable: false,
        render: (session) => session.derivedRows.length,
      },
    ]}
    onBulkSelect={(session, checked) => toggleSelection(session.id, checked)}
    onSelectAll={(checked) => {
      if (checked) {
        selectFilteredSessions();
      } else {
        clearSelection();
      }
    }}
    emptyMessage={t('当前筛选条件下没有会议记录。', 'No meeting records match the current filters.')}
  >
  </DataTable>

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

    <DataTable
      items={analytics.summaries}
      itemIdKey="sessionKey"
      maxHeight="24rem"
      columns={[
        {
          key: 'meetingLabel',
          title: t('会议', 'Meeting'),
          filterable: true,
          filterPlaceholder: t('筛选会议', 'Filter meeting'),
          render: (summary) => {
            return `<strong>${summary.meetingLabel}</strong><div class="cell-note">${summary.sessionKey}</div>`;
          },
        },
        {
          key: 'mode',
          title: t('模式', 'Mode'),
          filterable: true,
          filterPlaceholder: t('筛选模式', 'Filter mode'),
          render: (summary) => summary.mode === 'roster' ? t('花名册模式', 'Roster Mode') : t('通用模式', 'Generic Mode'),
        },
        {
          key: 'totalRows',
          title: t('统计行', 'Rows'),
          filterable: false,
        },
        {
          key: 'missingCount',
          title: t('缺席', 'Missing'),
          filterable: false,
        },
        {
          key: 'lateCount',
          title: t('迟到', 'Late'),
          filterable: false,
        },
        {
          key: 'unmatchedCount',
          title: t('未匹配', 'Unmatched'),
          filterable: false,
        },
        {
          key: 'guestCount',
          title: t('来宾', 'Guests'),
          filterable: false,
        },
        {
          key: 'snapshotCount',
          title: t('手动考勤', 'Manual Attendance'),
          filterable: false,
        },
        {
          key: 'decisionCount',
          title: t('判定', 'Decisions'),
          filterable: false,
        },
        {
          key: 'needsExport',
          title: t('导出', 'Export'),
          filterable: false,
          render: (summary) => summary.needsExport ? t('未下载', 'Not Downloaded') : t('已下载', 'Downloaded'),
        },
      ]}
      emptyMessage={t('当前没有分析数据。', 'No analytics data available.')}
    >
    </DataTable>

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

      <DataTable
        items={filteredParticipantSummaries}
        itemIdKey="participantKey"
        maxHeight="24rem"
        clickableRows={true}
        onRowClick={(summary) => {
          selectedParticipantKey = summary.participantKey === selectedParticipantKey ? '' : summary.participantKey;
        }}
        columns={[
          {
            key: 'displayName',
            title: t('参与者', 'Participant'),
            filterable: true,
            filterPlaceholder: t('筛选参与者', 'Filter participant'),
            render: (summary) => {
              const zoomNames = summary.zoomNames.join(' / ');
              const selectedClass = summary.participantKey === selectedParticipantKey ? 'selected-row' : '';
              return `<button type="button" class="${selectedClass} participant-link">${summary.displayName}</button><div class="cell-note">${zoomNames}</div>`;
            },
          },
          {
            key: 'personId',
            title: t('固定编号', 'Person ID'),
            filterable: true,
            filterPlaceholder: t('筛选编号', 'Filter ID'),
            render: (summary) => summary.personId ?? t('无', 'None'),
          },
          {
            key: 'group',
            title: t('组别', 'Group'),
            filterable: true,
            filterPlaceholder: t('筛选组别', 'Filter group'),
          },
          {
            key: 'sessionCount',
            title: t('出现会次', 'Sessions'),
            filterable: false,
          },
          {
            key: 'missingCount',
            title: t('缺席', 'Missing'),
            filterable: false,
          },
          {
            key: 'lateCount',
            title: t('迟到', 'Late'),
            filterable: false,
          },
          {
            key: 'unmatchedCount',
            title: t('未匹配', 'Unmatched'),
            filterable: false,
          },
          {
            key: 'guestCount',
            title: t('来宾', 'Guests'),
            filterable: false,
          },
          {
            key: 'sharedNameCount',
            title: t('共名提示', 'Shared-Name Hints'),
            filterable: false,
          },
          {
            key: 'totalPresenceMinutes',
            title: t('累计在线分钟', 'Total Minutes Present'),
            filterable: false,
          },
        ]}
        emptyMessage={t('当前筛选条件下没有参与者摘要。', 'No participant summaries match the current filters.')}
      >
      </DataTable>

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

          <DataTable
            items={participantDrilldownRows}
            itemIdKey="sessionId"
            maxHeight="24rem"
            columns={[
              {
                key: 'meetingLabel',
                title: t('会次', 'Session'),
                filterable: true,
                filterPlaceholder: t('筛选会次', 'Filter session'),
                render: (row) => {
                  const label = row.meetingLabel;
                  const time = formatDateTime(row.startedAt);
                  return `<strong>${label}</strong><div class="cell-note">${time}</div>`;
                },
              },
              {
                key: 'mode',
                title: t('模式', 'Mode'),
                filterable: false,
                render: (row) => row.mode === 'roster' ? t('花名册模式', 'Roster Mode') : t('通用模式', 'Generic Mode'),
              },
              {
                key: 'currentStatus',
                title: t('状态', 'Status'),
                filterable: true,
                filterPlaceholder: t('筛选状态', 'Filter status'),
                render: (row) => getLiveStatusLabel(row.currentStatus, $uiLanguage),
              },
              {
                key: 'matchStatus',
                title: t('匹配', 'Match'),
                filterable: true,
                filterPlaceholder: t('筛选匹配', 'Filter match'),
                render: (row) => getMatchStatusLabel(row.matchStatus, $uiLanguage),
              },
              {
                key: 'zoomNames',
                title: t('Zoom 名称', 'Zoom Name'),
                filterable: true,
                filterPlaceholder: t('筛选名称', 'Filter name'),
                render: (row) => {
                  const names = row.zoomNames;
                  const shared = row.sharedName ? `<div class="cell-note">${t('疑似共用名', 'Possible Shared Name')}</div>` : '';
                  return `${names}${shared}`;
                },
              },
              {
                key: 'firstJoinAt',
                title: t('首次进入', 'First Join'),
                filterable: false,
                render: (row) => row.firstJoinAt ? formatDateTime(row.firstJoinAt) : t('无', 'None'),
              },
              {
                key: 'lastSeenAt',
                title: t('最后出现', 'Last Seen'),
                filterable: false,
                render: (row) => row.lastSeenAt ? formatDateTime(row.lastSeenAt) : t('无', 'None'),
              },
              {
                key: 'totalPresenceMinutes',
                title: t('在线分钟', 'Minutes Present'),
                filterable: false,
              },
              {
                key: 'absenceCount',
                title: t('离开次数', 'Absence Count'),
                filterable: false,
              },
              {
                key: 'action',
                title: t('操作', 'Action'),
                filterable: false,
                render: (row) => {
                  return `<a href="/client/records/${row.sessionId}" use:link>${t('打开档案', 'Open Archive')}</a>`;
                },
              },
            ]}
            emptyMessage={t('当前没有参与者会次明细。', 'No participant session details available.')}
          >
          </DataTable>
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

  .drilldown-panel {
    margin-top: 1rem;
    padding: 1rem;
    border: 1px solid #d6dfeb;
    border-radius: 14px;
    background: #fffdf7;
    color: #1f2937;
  }
</style>
