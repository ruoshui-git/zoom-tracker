<script lang="ts">
  import { DateTime } from 'luxon';
  import type {
    AliasMapping,
    AttendanceRow,
    RosterPerson,
    SessionRecord,
  } from '../../lib/models';
  import { exportSessionArtifacts } from '../../lib/repository';
  import {
    getLiveStatusLabel,
    getMatchStatusLabel,
    getParticipantLocationLabel,
    getSessionModeLabel,
  } from '../../lib/session-labels';
  import SessionReconciliationPanel from '../common/SessionReconciliationPanel.svelte';

  type LiveSessionDashboardProps = {
    session: SessionRecord;
    rosterPeople: RosterPerson[];
    aliasMappings: AliasMapping[];
    isBusy?: boolean;
    onMatch: (zoomName: string, personId: string) => Promise<void>;
    onMarkGuest: (zoomName: string) => Promise<void>;
    onCreateProvisional: (zoomName: string, canonicalName: string) => Promise<void>;
    onClearDecision: (zoomName: string) => Promise<void>;
    onSplit: (zoomName: string, personIds: string[]) => Promise<void>;
  };

  const statusPriority: Record<string, number> = {
    unmatched: 0,
    missing: 1,
    late: 2,
    leftEarly: 3,
    returnedAfterLongAbsence: 4,
    guest: 5,
    present: 6,
  };

  let {
    session,
    rosterPeople,
    aliasMappings,
    isBusy = false,
    onMatch,
    onMarkGuest,
    onCreateProvisional,
    onClearDecision,
    onSplit,
  }: LiveSessionDashboardProps = $props();

  let exportMessage = $state('');

  let startTime = $derived(DateTime.fromISO(session.startedAt));
  let endTime = $derived(
    session.endedAt ? DateTime.fromISO(session.endedAt) : undefined
  );
  let isRosterMode = $derived.by(() => session.mode === 'roster' && rosterPeople.length > 0);

  let duplicateCounts = $derived.by(() => {
    const counts = new Map<string, number>();
    for (const row of session.derivedRows) {
      counts.set(row.zoomName, (counts.get(row.zoomName) ?? 0) + 1);
    }
    return counts;
  });

  let summary = $derived.by(() => ({
    total: session.derivedRows.length,
    present: session.derivedRows.filter((row) => row.currentStatus === 'present').length,
    attention: session.derivedRows.filter((row) =>
      isRosterMode
        ? ['missing', 'late', 'leftEarly', 'returnedAfterLongAbsence', 'unmatched'].includes(
            row.currentStatus
          )
        : ['leftEarly', 'returnedAfterLongAbsence'].includes(row.currentStatus)
    ).length,
    unresolved: isRosterMode
      ? session.derivedRows.filter((row) =>
          ['unmatched', 'ambiguous'].includes(row.matchStatus)
        ).length
      : 0,
    snapshots: session.manualSnapshots.length,
  }));

  let sortedRows = $derived.by(() =>
    [...session.derivedRows].sort((left, right) => {
      const priorityDiff =
        (statusPriority[left.currentStatus] ?? 99) -
        (statusPriority[right.currentStatus] ?? 99);
      if (priorityDiff !== 0) {
        return priorityDiff;
      }

      const leftLabel = left.canonicalName ?? left.zoomName;
      const rightLabel = right.canonicalName ?? right.zoomName;
      return leftLabel.localeCompare(rightLabel, 'zh-CN');
    })
  );

  function getShortParticipantSuffix(participantUUID?: string) {
    if (!participantUUID) {
      return '';
    }

    const compact = participantUUID.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    return compact.slice(-4) || participantUUID.slice(-4).toLowerCase();
  }

  function formatZoomName(row: AttendanceRow) {
    const duplicateCount = duplicateCounts.get(row.zoomName) ?? 0;
    if (duplicateCount > 1 && row.participantUUID) {
      return `${row.zoomName} · ${getShortParticipantSuffix(row.participantUUID)}`;
    }
    return row.zoomNames.join(' / ') || row.zoomName;
  }

  async function handleExport() {
    try {
      await exportSessionArtifacts(Number(session.id));
      exportMessage =
        '导出文件已生成。如果 Zoom 没有直接下载，请在页面上方的导出托盘中手动下载。';
    } catch (error) {
      console.error(error);
      exportMessage = `导出失败：${error instanceof Error ? error.message : String(error)}`;
    }
  }
</script>

<section class="dashboard-shell">
  <div class="header-row">
    <div>
      <h2>实时会务面板</h2>
      <p>会话编号：{session.sessionId}</p>
      <p>
        {getSessionModeLabel(session.mode)} · {startTime.toFormat('yyyy-LL-dd HH:mm:ss')}
        {#if endTime}
          至 {endTime.toFormat('yyyy-LL-dd HH:mm:ss')}
        {/if}
      </p>
    </div>
    <button type="button" onclick={handleExport}>导出 JSON / CSV</button>
  </div>

  {#if exportMessage}
    <p class="status-message">{exportMessage}</p>
  {/if}

  <div class="summary-grid">
    <article class="summary-card">
      <strong>已统计行</strong>
      <span>{summary.total}</span>
    </article>
    <article class="summary-card good">
      <strong>当前在会</strong>
      <span>{summary.present}</span>
    </article>
    <article class="summary-card warn">
      <strong>{isRosterMode ? '需要关注' : '离开 / 返回异常'}</strong>
      <span>{summary.attention}</span>
    </article>
    {#if isRosterMode}
      <article class="summary-card alert">
        <strong>待对照</strong>
        <span>{summary.unresolved}</span>
      </article>
    {/if}
    <article class="summary-card">
      <strong>手动快照</strong>
      <span>{summary.snapshots}</span>
    </article>
    <article class="summary-card">
      <strong>待导出</strong>
      <span>{session.needsExport ? '是' : '否'}</span>
    </article>
  </div>

  {#if isRosterMode}
    <SessionReconciliationPanel
      {session}
      {rosterPeople}
      {aliasMappings}
      {isBusy}
      {onMatch}
      {onMarkGuest}
      {onCreateProvisional}
      {onClearDecision}
      {onSplit}
    />
  {:else}
    <details class="subpanel" open={false}>
      <summary class="generic-summary">
        <div>
          <h3>花名册对照面板</h3>
          <span>当前未加载花名册，已隐藏匹配、拆分、来宾标记等对照功能。</span>
        </div>
      </summary>
    </details>
  {/if}

  <section class="subpanel">
    <div class="subpanel-header">
      <h3>实时状态</h3>
      <span>会议号：{session.meetingId ?? '未知'} · 标题：{session.meetingTopic ?? '未知'}</span>
    </div>

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            {#if isRosterMode}
              <th scope="col">姓名</th>
            {/if}
            <th scope="col">Zoom 名称</th>
            <th scope="col">状态</th>
            {#if isRosterMode}
              <th scope="col">匹配</th>
            {/if}
            <th scope="col">位置</th>
            {#if isRosterMode}
              <th scope="col">组别</th>
            {/if}
            <th scope="col">首次进入</th>
            <th scope="col">最后出现</th>
            <th scope="col">在线分钟</th>
          </tr>
        </thead>
        <tbody>
          {#each sortedRows as row}
            <tr class={`status-${row.currentStatus}`}>
              {#if isRosterMode}
                <td>
                  <strong>{row.canonicalName ?? '未匹配'}</strong>
                  {#if row.sharedName}
                    <div class="row-note">疑似共用账号名</div>
                  {/if}
                </td>
              {/if}
              <td>{formatZoomName(row)}</td>
              <td>{getLiveStatusLabel(row.currentStatus)}</td>
              {#if isRosterMode}
                <td>{getMatchStatusLabel(row.matchStatus)}</td>
              {/if}
              <td>{getParticipantLocationLabel(row.currentLocation)}</td>
              {#if isRosterMode}
                <td>{row.subgroup ?? ''}</td>
              {/if}
              <td>
                {row.firstJoinAt ? DateTime.fromISO(row.firstJoinAt).toFormat('HH:mm:ss') : ''}
              </td>
              <td>
                {row.lastSeenAt ? DateTime.fromISO(row.lastSeenAt).toFormat('HH:mm:ss') : ''}
              </td>
              <td>{row.totalPresenceMinutes}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>

  <details class="subpanel" open={isRosterMode && session.manualSnapshots.length > 0}>
    <summary class="generic-summary">
      <div>
        <h3>手动快照</h3>
        <span>{session.manualSnapshots.length} 次</span>
      </div>
    </summary>

    {#if session.manualSnapshots.length > 0}
      <ul class="snapshot-list">
        {#each [...session.manualSnapshots].reverse() as snapshot}
          <li>
            <strong>{DateTime.fromISO(snapshot.timestamp).toFormat('yyyy-LL-dd HH:mm:ss')}</strong>
            <span>共 {snapshot.participants.length} 人</span>
          </li>
        {/each}
      </ul>
    {:else}
      <p>暂无手动快照。</p>
    {/if}
  </details>
</section>

<style>
  .dashboard-shell {
    margin-top: 1rem;
    padding: 1rem;
    border: 1px solid #d1d9e6;
    border-radius: 18px;
    background: #fffdf7;
    color: #1f2937;
    text-align: left;
  }

  .header-row,
  .subpanel-header,
  .generic-summary {
    display: flex;
    gap: 0.75rem;
    flex-wrap: wrap;
  }

  .header-row,
  .subpanel-header,
  .generic-summary {
    justify-content: space-between;
    align-items: flex-start;
  }

  .header-row h2,
  .header-row p,
  .subpanel-header h3,
  .subpanel-header span,
  .generic-summary h3,
  .generic-summary span {
    margin: 0;
  }

  .summary-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
    gap: 0.75rem;
    margin: 1rem 0;
  }

  .summary-card,
  .subpanel {
    border-radius: 14px;
    border: 1px solid #e6dcc8;
    background: #ffffff;
    color: #1f2937;
  }

  .summary-card {
    padding: 0.85rem;
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }

  .summary-card.good {
    background: #effaf3;
    border-color: #b7e1c2;
  }

  .summary-card.warn {
    background: #fff9eb;
    border-color: #edd39c;
  }

  .summary-card.alert {
    background: #fff4f4;
    border-color: #f3b2a8;
  }

  .subpanel {
    padding: 1rem;
    margin-top: 1rem;
  }

  .subpanel summary {
    cursor: pointer;
    list-style: none;
  }

  .subpanel summary::-webkit-details-marker {
    display: none;
  }

  .status-message {
    color: #0b5cab;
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

  .status-present {
    background: #f7fff9;
  }

  .status-missing,
  .status-unmatched {
    background: #fff7f7;
  }

  .status-late,
  .status-leftEarly,
  .status-returnedAfterLongAbsence {
    background: #fffaf0;
  }

  .row-note {
    margin-top: 0.2rem;
    color: #9a3412;
    font-size: 0.84rem;
  }

  .snapshot-list {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
    list-style: none;
    padding: 0;
    margin: 0.75rem 0 0;
  }

  .snapshot-list li {
    display: flex;
    justify-content: space-between;
    gap: 1rem;
    flex-wrap: wrap;
    padding: 0.75rem;
    border-radius: 12px;
    background: #ffffff;
    border: 1px solid #e6dcc8;
    color: #1f2937;
  }
</style>
