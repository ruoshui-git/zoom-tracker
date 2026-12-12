  <script lang="ts">
  import { DateTime } from 'luxon';
  import { push } from 'svelte-spa-router';
  import DataTable from '../common/DataTable.svelte';
  import GroupLabel from '../common/GroupLabel.svelte';
  import type { ArchiveAnalyticsResult } from '../../lib/repository';
  import { groupIdentity, groupMatchesSearch } from '../../lib/roster-groups';
  import { pickText, uiLanguage } from '../../lib/i18n-core';
  import { normalizeName } from '../../lib/name-utils';
  import {
    computeArchiveAnalyticsSummary,
    rosterGroupsQuery,
    sessionListQuery,
  } from '../../lib/repository';
  import { getLiveStatusLabel, getMatchStatusLabel } from '../../lib/session-labels';
  import { openMeetingRecordDetail } from '../../stores/client-navigation';

  const sessionRecords = sessionListQuery;
  const groups = rosterGroupsQuery;

  let modeFilter = $state<'all' | 'generic' | 'roster'>('all');
  let startTimeFilter = $state('');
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
    return ($sessionRecords ?? []).filter((session) => {
      const matchesMode = modeFilter === 'all' || session.mode === modeFilter;
      const matchesStartTime = !startTimeFilter ||
        (session.startedAt ?? '').startsWith(startTimeFilter);
      return matchesMode && matchesStartTime;
    });
  });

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
      errorMessage = t('请先选择至少一份考勤记录。', 'Select at least one attendance record first.');
      return;
    }

    isBusy = true;
    errorMessage = '';

    try {
      analytics = await computeArchiveAnalyticsSummary(selectedSessionIds);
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

  function getCurrentStatusBadgeClass(status: string) {
    if (status === 'present') {
      return 'status-success';
    }
    if (status === 'late') {
      return 'status-warning';
    }
    if (status === 'leftEarly') {
      return 'status-danger';
    }
    if (status === 'returnedAfterLongAbsence') {
      return 'status-info';
    }
    return 'status-neutral';
  }

  function getMatchStatusBadgeClass(status: string) {
    if (status === 'matched') {
      return 'status-success';
    }
    if (status === 'split' || status === 'guest') {
      return 'status-info';
    }
    if (status === 'ambiguous') {
      return 'status-warning';
    }
    return 'status-neutral';
  }

  async function handleOpenArchive(sessionId: number) {
    openMeetingRecordDetail(sessionId);
    await push('/client/meeting-records/records');
  }

  $effect(() => {
    (
      window as Window & {
        openMeetingRecordFromAnalytics?: (sessionId: number) => void;
      }
    ).openMeetingRecordFromAnalytics = (sessionId: number) => {
      void handleOpenArchive(sessionId);
    };

    return () => {
      delete (
        window as Window & {
          openMeetingRecordFromAnalytics?: (sessionId: number) => void;
        }
      ).openMeetingRecordFromAnalytics;
    };
  });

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
        ((summary.personId !== undefined || groupIdentity(summary.group)) &&
          groupMatchesSearch(summary.group, keyword, $groups ?? [])) ||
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

{#snippet analyticsGroupCell(summary: { group?: string; personId?: number })}
  {#if summary.personId !== undefined || groupIdentity(summary.group)}
    <GroupLabel code={summary.group} groups={$groups ?? []} />
  {:else}
    —
  {/if}
{/snippet}

  {#snippet tableHeader()}
    <h2>{t('考勤记录分析', 'Attendance Record Analysis')}</h2>
    <p>{t('分析考勤记录并查看参与者统计信息', 'Analyze attendance records and view participant statistics')}</p>
  {/snippet}

  {#snippet tableFilters()}
    <label>
      {t('模式', 'Mode')}
      <select bind:value={modeFilter}>
        <option value="all">{t('全部模式', 'All modes')}</option>
        <option value="generic">{t('通用模式', 'Generic mode')}</option>
        <option value="roster">{t('花名册模式', 'Roster mode')}</option>
      </select>
    </label>

    <label>
      {t('开始时间', 'Start Time')}
      <input
        bind:value={startTimeFilter}
        type="text"
        placeholder={t('例如：2024-03-15T14:30', 'e.g. 2024-03-15T14:30')}
      />
    </label>
  {/snippet}

  {#if errorMessage}
    <p class="error-message">{errorMessage}</p>
  {/if}

  <DataTable
    header={tableHeader}
    filters={tableFilters}
    items={filteredSessions}
    itemIdKey="id"
    bulkMode={true}
    selectedIds={new Set(selectedSessionIds)}
    showCountBadge={true}
    totalCount={($sessionRecords ?? []).length}
    countLabel="条记录"
    countLabelEn="records"
    bulkActions={{
      primaryActions: [
        {
          label: '选择最近 5 场',
          labelEn: 'Select Recent 5',
          onClick: selectRecentSessions,
          variant: 'default'
        },
        {
          label: '选择当前筛选结果',
          labelEn: 'Select Filtered',
          onClick: selectFilteredSessions,
          variant: 'default'
        },
        {
          label: '清空',
          labelEn: 'Clear',
          onClick: clearSelection,
          variant: 'default'
        },
        {
          label: '计算',
          labelEn: 'Compute',
          onClick: runAnalytics,
          disabled: (ids) => isBusy || ids.length === 0,
          variant: 'primary'
        }
      ],
      showExitBulkModeButton: false,
      countFormatter: (count) => `${count} ${t('场统计', 'session stats')}`
    }}
    columns={[
      {
        key: 'meetingTopic',
        title: t('会议', 'Meeting'),
        render: (session) => {
          const topic = session.meetingTopic ?? t('未命名会议', 'Untitled Meeting');
          return `<strong>${topic}</strong><div class="cell-note">${session.sessionId}</div>`;
        },
      },
      {
        key: 'startedAt',
        title: t('开始', 'Started'),
        render: (session) => formatDateTime(session.startedAt),
      },
      {
        key: 'mode',
        title: t('模式', 'Mode'),
        render: (session) => session.mode === 'roster' ? t('花名册模式', 'Roster Mode') : t('通用模式', 'Generic Mode'),
      },
      {
        key: 'needsExport',
        title: t('导出状态', 'Export Status'),
        render: (session) => session.needsExport ? t('未下载', 'Not Downloaded') : t('已下载', 'Downloaded'),
      },
      {
        key: 'derivedRows',
        title: t('统计行', 'Rows'),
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
    emptyMessage={t('当前筛选条件下没有考勤记录。', 'No attendance records match the current filters.')}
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
        <strong>{t('缺席 + 迟到', 'Absent + Late')}</strong>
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
          title: t('缺席', 'Absent'),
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
          <p>{t('按人员/Zoom 名称聚合所选考勤记录，便于查看缺席、迟到、未匹配和共名情况。', 'Group the selected attendance records by person or Zoom name to review missing, late, unmatched, and shared-name history.')}</p>
        </div>
        <label class="participant-search">
          {t('搜索参与者', 'Search Participants')}
          <input bind:value={participantSearchText} type="text" placeholder={t('姓名 / 固定编号 / Zoom 名称 / 组别', 'Name / person ID / Zoom name / group')} />
        </label>
      </div>

      <DataTable
        items={filteredParticipantSummaries}
        itemIdKey="participantKey"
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
            title: t('分组', 'Group'),
            filterable: true,
            filterPlaceholder: t('筛选组别', 'Filter group'),
            cell: analyticsGroupCell,
          },
          {
            key: 'sessionCount',
            title: t('出现会次', 'Sessions'),
            filterable: false,
          },
          {
            key: 'missingCount',
            title: t('缺席', 'Absent'),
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
              <strong>{t('缺席 / 迟到', 'Absent / Late')}</strong>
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
            columns={[
              {
                key: 'meetingLabel',
                title: t('会次', 'Session'),
                filterable: true,
                filterPlaceholder: t('筛选会次', 'Filter session'),
                render: (row) => {
                  const label = row.meetingLabel;
                  const time = formatDateTime(row.startedAt);
                  return `<strong>${label}</strong><div class="cell-note session-date-note">${time}</div>`;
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
                render: (row) => {
                  const label = getLiveStatusLabel(row.currentStatus, $uiLanguage);
                  const badgeClass = getCurrentStatusBadgeClass(row.currentStatus);
                  return `<span class="status-badge ${badgeClass}">${label}</span>`;
                },
              },
              {
                key: 'matchStatus',
                title: t('匹配', 'Match'),
                filterable: true,
                filterPlaceholder: t('筛选匹配', 'Filter match'),
                render: (row) => {
                  const label = getMatchStatusLabel(row.matchStatus, $uiLanguage);
                  const badgeClass = getMatchStatusBadgeClass(row.matchStatus);
                  return `<span class="status-badge ${badgeClass}">${label}</span>`;
                },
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
                render: (row) => row.totalPresenceMinutes,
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
                  return `
                    <button
                      type="button"
                      class="archive-link-button"
                      onclick="window.openMeetingRecordFromAnalytics?.(${row.sessionId})"
                    >
                      ${t('打开考勤记录', 'Open Attendance Record')}
                    </button>
                  `;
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

<style>

  .participant-header {
    display: flex;
    gap: 12px;
    flex-wrap: wrap;
  }

  .participant-header {
    justify-content: space-between;
    align-items: flex-end;
    margin-top: 16px;
  }

  .participant-header h3,
  .participant-header p {
    margin: 0;
  }

  label {
    display: flex;
    flex-direction: column;
    gap: 6px;
    color: var(--haven-text-secondary);
    font-size: 15px;
    font-weight: 600;
  }

  .participant-search {
    min-width: min(100%, 260px);
  }

  input,
  select {
    color: var(--haven-text);
    background: var(--haven-bg);
    border: 1.5px solid var(--haven-border);
    border-radius: var(--haven-radius);
    font-size: var(--haven-font-body-sm);
    padding: 10px 14px;
    transition:
      border-color var(--haven-transition),
      box-shadow var(--haven-transition);
  }

  input:focus,
  select:focus {
    border-color: var(--haven-primary);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--haven-primary) 12%, transparent);
  }

  input:focus-visible,
  select:focus-visible,
  button:focus-visible,
  :global(.archive-link-button:focus-visible),
  :global(.participant-link:focus-visible) {
    outline: 2px solid var(--haven-primary);
    outline-offset: 2px;
  }

  .error-message {
    color: var(--haven-danger);
    margin: 0;
    font-size: var(--haven-font-body-sm);
    font-weight: 500;
  }

  .summary-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 16px;
    margin-top: 16px;
  }

  .summary-grid.compact {
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  }

  .summary-card {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 16px 20px;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    background: var(--haven-bg);
    box-shadow: var(--haven-shadow-sm);
    color: var(--haven-text);
  }

  .summary-card strong {
    color: var(--haven-text-muted);
    font-size: var(--haven-font-caption);
    font-weight: 500;
    letter-spacing: 0.03em;
    text-transform: uppercase;
  }

  .summary-card span {
    color: var(--haven-text);
    font-size: 28px;
    font-weight: 700;
    line-height: 1.2;
  }

  .summary-grid.compact .summary-card span {
    font-size: 24px;
  }

  .summary-card.warn {
    border-left: 4px solid var(--haven-warning);
    padding-left: 16px;
  }

  .participant-panel {
    margin-top: 16px;
    padding-top: 4px;
  }

  .drilldown-panel {
    margin-top: 16px;
    padding: 16px;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    background: var(--haven-bg);
    color: var(--haven-text);
    box-shadow: var(--haven-shadow-md);
  }

  :global(.archive-link-button) {
    align-items: center;
    background: var(--haven-bg);
    border: 1.5px solid var(--haven-border);
    border-radius: var(--haven-radius);
    color: var(--haven-primary);
    cursor: pointer;
    display: inline-flex;
    font-size: 14px;
    font-weight: 600;
    justify-content: center;
    padding: 7px 14px;
    text-decoration: none;
    transition:
      border-color var(--haven-transition),
      background-color var(--haven-transition),
      color var(--haven-transition);
  }

  :global(.archive-link-button:hover) {
    border-color: var(--haven-primary);
    background: var(--haven-primary-wash);
  }

  :global(.participant-link) {
    background: transparent;
    border: none;
    color: var(--haven-primary);
    cursor: pointer;
    font: inherit;
    padding: 0;
    text-decoration: none;
  }

  :global(.participant-link:hover) {
    text-decoration: underline;
  }

  :global(.participant-link.selected-row) {
    color: var(--haven-primary-hover);
    font-weight: 700;
  }

  :global(.status-badge) {
    align-items: center;
    background: var(--haven-surface);
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-pill);
    color: var(--haven-text-secondary);
    display: inline-flex;
    font-size: 14px;
    font-weight: 600;
    justify-content: center;
    line-height: 1.2;
    min-height: 28px;
    padding: 4px 10px;
    white-space: nowrap;
  }

  :global(.status-badge.status-success) {
    background: var(--haven-success-bg);
    border-color: var(--haven-success-border);
    color: var(--haven-success);
  }

  :global(.status-badge.status-warning) {
    background: var(--haven-warning-bg);
    border-color: var(--haven-warning-border);
    color: var(--haven-warning);
  }

  :global(.status-badge.status-danger) {
    background: var(--haven-danger-bg);
    border-color: var(--haven-danger-border);
    color: var(--haven-danger);
  }

  :global(.status-badge.status-info) {
    background: var(--haven-info-bg);
    border-color: var(--haven-info-border);
    color: var(--haven-info);
  }

  :global(.status-badge.status-neutral) {
    background: var(--haven-surface);
    border-color: var(--haven-border);
    color: var(--haven-text-secondary);
  }

  :global(.session-date-note) {
    color: var(--haven-text);
    font-size: 14px;
  }

  :global(.metric-muted) {
    color: var(--haven-text-muted);
  }
</style>
