<script lang="ts">
  import { DateTime } from 'luxon';
  import type {
    ManualSnapshot,
    MatchStatus,
    MeetingEventType,
    SessionRecord,
    SnapshotParticipant,
  } from '../../lib/models';
  import {
    aliasMappingsQuery,
    clearSessionReconciliation,
    createProvisionalPersonAndMatch,
    exportSessionArtifacts,
    markSessionZoomNameAsGuest,
    matchSessionZoomName,
    rosterPeopleQuery,
    splitSessionZoomName,
  } from '../../lib/repository';
  import {
    getLiveStatusLabel,
    getMatchStatusLabel,
    getParticipantLocationLabel,
    getSessionModeLabel,
  } from '../../lib/session-labels';
  import SessionReconciliationPanel from './SessionReconciliationPanel.svelte';

  const eventTypeLabels: Record<MeetingEventType, string> = {
    joinedBefore: '启动时已在会中',
    join: '进入会议',
    leave: '离开会议',
    waitingRoomJoinFromOutside: '从外部进入等候室',
    waitingRoomJoinFromMeeting: '从会议进入等候室',
    waitingRoomJoinedBefore: '启动时已在等候室',
    waitingRoomLeave: '离开等候室',
  };

  interface SnapshotParticipantChange {
    before: SnapshotParticipant;
    after: SnapshotParticipant;
  }

  interface SnapshotComparison {
    current: ManualSnapshot;
    previous: ManualSnapshot;
    joined: SnapshotParticipant[];
    left: SnapshotParticipant[];
    moved: SnapshotParticipantChange[];
    rematched: SnapshotParticipantChange[];
  }

  let { session }: { session: SessionRecord } = $props();
  let exportMessage = $state('');
  let isBusy = $state(false);

  const aliasMappings = aliasMappingsQuery;
  const rosterPeople = rosterPeopleQuery;

  let duplicateCounts = $derived.by(() => {
    const counts = new Map<string, number>();
    for (const row of session.derivedRows) {
      counts.set(row.zoomName, (counts.get(row.zoomName) ?? 0) + 1);
    }
    return counts;
  });

  let eventCounts = $derived.by(() => {
    const counts = new Map<MeetingEventType, number>();
    for (const event of session.rawEvents) {
      counts.set(event.type, (counts.get(event.type) ?? 0) + 1);
    }
    return counts;
  });

  let summary = $derived.by(() => ({
    totalRows: session.derivedRows.length,
    present: session.derivedRows.filter((row) => row.currentStatus === 'present').length,
    missing: session.derivedRows.filter((row) => row.currentStatus === 'missing').length,
    late: session.derivedRows.filter((row) => row.currentStatus === 'late').length,
    unresolved: session.derivedRows.filter((row) =>
      ['unmatched', 'ambiguous'].includes(row.matchStatus)
    ).length,
    guests: session.derivedRows.filter((row) => row.matchStatus === 'guest').length,
    snapshots: session.manualSnapshots.length,
    decisions: session.reconciliationDecisions.length,
    events: session.rawEvents.length,
  }));

  let startTime = $derived(DateTime.fromISO(session.startedAt));
  let endTime = $derived(
    session.endedAt ? DateTime.fromISO(session.endedAt) : undefined
  );

  let sortedSnapshots = $derived.by(() =>
    [...session.manualSnapshots].sort((left, right) =>
      right.timestamp.localeCompare(left.timestamp)
    )
  );

  let snapshotComparisons = $derived.by(() => {
    return sortedSnapshots
      .slice(0, -1)
      .map((current, index) => {
        const previous = sortedSnapshots[index + 1];
        const currentMap = new Map(
          current.participants.map((participant) => [participant.participantUUID, participant])
        );
        const previousMap = new Map(
          previous.participants.map((participant) => [participant.participantUUID, participant])
        );

        const joined: SnapshotParticipant[] = [];
        const left: SnapshotParticipant[] = [];
        const moved: SnapshotParticipantChange[] = [];
        const rematched: SnapshotParticipantChange[] = [];

        for (const participant of current.participants) {
          const before = previousMap.get(participant.participantUUID);
          if (!before) {
            joined.push(participant);
            continue;
          }

          if (before.location !== participant.location) {
            moved.push({ before, after: participant });
          }

          if (
            before.matchStatus !== participant.matchStatus ||
            (before.matchedPersonId ?? '') !== (participant.matchedPersonId ?? '') ||
            (before.matchedCanonicalName ?? '') !==
              (participant.matchedCanonicalName ?? '')
          ) {
            rematched.push({ before, after: participant });
          }
        }

        for (const participant of previous.participants) {
          if (!currentMap.has(participant.participantUUID)) {
            left.push(participant);
          }
        }

        return {
          current,
          previous,
          joined: joined.sort((left, right) =>
            getParticipantSortLabel(left).localeCompare(getParticipantSortLabel(right), 'zh-CN')
          ),
          left: left.sort((left, right) =>
            getParticipantSortLabel(left).localeCompare(getParticipantSortLabel(right), 'zh-CN')
          ),
          moved: moved.sort((left, right) =>
            getParticipantSortLabel(left.after).localeCompare(
              getParticipantSortLabel(right.after),
              'zh-CN'
            )
          ),
          rematched: rematched.sort((left, right) =>
            getParticipantSortLabel(left.after).localeCompare(
              getParticipantSortLabel(right.after),
              'zh-CN'
            )
          ),
        } satisfies SnapshotComparison;
      });
  });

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

  function requireSessionId() {
    if (!session.id) {
      throw new Error('当前会话缺少档案 ID，无法保存对照修改。');
    }
    return Number(session.id);
  }

  async function runArchiveAction(action: () => Promise<unknown>) {
    isBusy = true;
    try {
      await action();
    } finally {
      isBusy = false;
    }
  }

  async function applyManualMatch(zoomName: string, personId: string) {
    await runArchiveAction(() =>
      matchSessionZoomName({
        sessionId: requireSessionId(),
        zoomName,
        personId,
      })
    );
  }

  async function markAsGuest(zoomName: string) {
    await runArchiveAction(() =>
      markSessionZoomNameAsGuest({
        sessionId: requireSessionId(),
        zoomName,
      })
    );
  }

  async function createProvisionalPerson(zoomName: string, canonicalName: string) {
    await runArchiveAction(() =>
      createProvisionalPersonAndMatch({
        sessionId: requireSessionId(),
        zoomName,
        canonicalName,
      })
    );
  }

  async function clearDecision(zoomName: string) {
    await runArchiveAction(() =>
      clearSessionReconciliation({
        sessionId: requireSessionId(),
        zoomName,
      })
    );
  }

  async function splitDecision(zoomName: string, personIds: string[]) {
    await runArchiveAction(() =>
      splitSessionZoomName({
        sessionId: requireSessionId(),
        zoomName,
        personIds,
      })
    );
  }

  function getShortParticipantSuffix(participantUUID?: string) {
    if (!participantUUID) {
      return '';
    }

    const compact = participantUUID.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    return compact.slice(-4) || participantUUID.slice(-4).toLowerCase();
  }

  function formatZoomName(row: SessionRecord['derivedRows'][number]) {
    const duplicateCount = duplicateCounts.get(row.zoomName) ?? 0;
    if (duplicateCount > 1 && row.participantUUID) {
      return `${row.zoomName} · ${getShortParticipantSuffix(row.participantUUID)}`;
    }
    return row.zoomNames.join(' / ') || row.zoomName;
  }

  function formatSnapshotParticipant(participant: SnapshotParticipant) {
    return participant.matchedCanonicalName
      ? `${participant.matchedCanonicalName} / ${participant.screenName}`
      : participant.screenName;
  }

  function getParticipantSortLabel(participant: SnapshotParticipant) {
    return participant.matchedCanonicalName ?? participant.screenName;
  }

  function getSnapshotMatchLabel(participant: SnapshotParticipant) {
    return getMatchStatusLabel(participant.matchStatus as MatchStatus);
  }

  function getEventTypeLabel(value: MeetingEventType) {
    return eventTypeLabels[value] ?? value;
  }

  function formatSnapshotTime(value: string) {
    return DateTime.fromISO(value).toFormat('yyyy-LL-dd HH:mm:ss');
  }
</script>

<section class="session-detail">
  <div class="header-row">
    <div>
      <h2>当前会话详情</h2>
      <p>会话编号：{session.sessionId}</p>
    </div>
    <button type="button" onclick={handleExport}>导出 JSON / CSV</button>
  </div>

  {#if exportMessage}
    <p class="status">{exportMessage}</p>
  {/if}

  <div class="summary-grid">
    <div><strong>模式：</strong>{getSessionModeLabel(session.mode)}</div>
    <div><strong>开始时间：</strong>{startTime.toFormat('yyyy-LL-dd HH:mm:ss')}</div>
    <div><strong>结束时间：</strong>{endTime?.toFormat('yyyy-LL-dd HH:mm:ss') ?? '尚未结束'}</div>
    <div><strong>需要导出：</strong>{session.needsExport ? '是' : '否'}</div>
    <div><strong>会议号：</strong>{session.meetingId ?? '未知'}</div>
    <div><strong>会议标题：</strong>{session.meetingTopic ?? '未知'}</div>
  </div>

  <section class="subpanel">
    <div class="subpanel-header">
      <h3>会话概况</h3>
      <span>导出前快速核对</span>
    </div>
    <div class="summary-grid compact">
      <div class="summary-card"><strong>统计行</strong><span>{summary.totalRows}</span></div>
      <div class="summary-card"><strong>当前在会</strong><span>{summary.present}</span></div>
      <div class="summary-card"><strong>缺席</strong><span>{summary.missing}</span></div>
      <div class="summary-card"><strong>迟到</strong><span>{summary.late}</span></div>
      <div class="summary-card"><strong>未解决匹配</strong><span>{summary.unresolved}</span></div>
      <div class="summary-card"><strong>来宾</strong><span>{summary.guests}</span></div>
      <div class="summary-card"><strong>手动快照</strong><span>{summary.snapshots}</span></div>
      <div class="summary-card"><strong>人工判定</strong><span>{summary.decisions}</span></div>
      <div class="summary-card"><strong>原始事件</strong><span>{summary.events}</span></div>
    </div>
  </section>

  <SessionReconciliationPanel
    {session}
    rosterPeople={$rosterPeople ?? []}
    aliasMappings={$aliasMappings ?? []}
    {isBusy}
    onMatch={applyManualMatch}
    onMarkGuest={markAsGuest}
    onCreateProvisional={createProvisionalPerson}
    onClearDecision={clearDecision}
    onSplit={splitDecision}
  />

  <section class="subpanel">
    <div class="subpanel-header">
      <h3>原始事件统计</h3>
      <span>{session.rawEvents.length} 条</span>
    </div>

    {#if session.rawEvents.length > 0}
      <div class="summary-grid compact">
        {#each Object.entries(eventTypeLabels) as [eventType, label]}
          <div class="summary-card">
            <strong>{label}</strong>
            <span>{eventCounts.get(eventType as MeetingEventType) ?? 0}</span>
          </div>
        {/each}
      </div>

      <details class="detail-box">
        <summary>查看最近事件</summary>
        <ul class="event-list">
          {#each [...session.rawEvents].slice(-20).reverse() as event}
            <li>
              <strong>{event.participant.screenName}</strong>
              <span>{getEventTypeLabel(event.type)} · {DateTime.fromISO(event.timestamp).toFormat('yyyy-LL-dd HH:mm:ss')}</span>
            </li>
          {/each}
        </ul>
      </details>
    {:else}
      <p>当前没有原始事件记录。</p>
    {/if}
  </section>

  <section class="subpanel">
    <div class="subpanel-header">
      <h3>出席状态</h3>
      <span>{session.derivedRows.length} 行</span>
    </div>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th scope="col">姓名</th>
            <th scope="col">Zoom 名称</th>
            <th scope="col">位置</th>
            <th scope="col">角色</th>
            <th scope="col">首次进入</th>
            <th scope="col">状态</th>
            <th scope="col">匹配</th>
            <th scope="col">组别</th>
            <th scope="col">在线分钟</th>
          </tr>
        </thead>
        <tbody>
          {#each session.derivedRows as row}
            <tr>
              <td>{row.canonicalName ?? '未匹配'}</td>
              <td>{formatZoomName(row)}</td>
              <td>{getParticipantLocationLabel(row.currentLocation)}</td>
              <td>{row.role ?? ''}</td>
              <td>{row.firstJoinAt ? DateTime.fromISO(row.firstJoinAt).toFormat('HH:mm:ss') : ''}</td>
              <td>{getLiveStatusLabel(row.currentStatus)}</td>
              <td>{getMatchStatusLabel(row.matchStatus)}</td>
              <td>{row.subgroup ?? ''}</td>
              <td>{row.totalPresenceMinutes}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>

  <section class="subpanel">
    <div class="subpanel-header">
      <h3>手动快照</h3>
      <span>{session.manualSnapshots.length} 次</span>
    </div>

    {#if snapshotComparisons.length > 0}
      <details class="detail-box">
        <summary>查看相邻快照变化对比</summary>
        <div class="comparison-stack">
          {#each snapshotComparisons as comparison}
            <article class="comparison-entry">
              <div class="subpanel-header">
                <h4>
                  {formatSnapshotTime(comparison.current.timestamp)}
                  对比
                  {formatSnapshotTime(comparison.previous.timestamp)}
                </h4>
                <span>
                  新增 {comparison.joined.length} · 离开 {comparison.left.length} ·
                  位置变化 {comparison.moved.length} · 匹配变化 {comparison.rematched.length}
                </span>
              </div>

              <div class="comparison-grid">
                <section class="comparison-card">
                  <strong>新增出现</strong>
                  {#if comparison.joined.length > 0}
                    <ul>
                      {#each comparison.joined as participant}
                        <li>{formatSnapshotParticipant(participant)}</li>
                      {/each}
                    </ul>
                  {:else}
                    <p>无</p>
                  {/if}
                </section>

                <section class="comparison-card">
                  <strong>离开快照</strong>
                  {#if comparison.left.length > 0}
                    <ul>
                      {#each comparison.left as participant}
                        <li>{formatSnapshotParticipant(participant)}</li>
                      {/each}
                    </ul>
                  {:else}
                    <p>无</p>
                  {/if}
                </section>

                <section class="comparison-card">
                  <strong>位置变化</strong>
                  {#if comparison.moved.length > 0}
                    <ul>
                      {#each comparison.moved as change}
                        <li>
                          {formatSnapshotParticipant(change.after)}：
                          {getParticipantLocationLabel(change.before.location)}
                          到
                          {getParticipantLocationLabel(change.after.location)}
                        </li>
                      {/each}
                    </ul>
                  {:else}
                    <p>无</p>
                  {/if}
                </section>

                <section class="comparison-card">
                  <strong>匹配变化</strong>
                  {#if comparison.rematched.length > 0}
                    <ul>
                      {#each comparison.rematched as change}
                        <li>
                          {change.after.screenName}：
                          {getSnapshotMatchLabel(change.before)}
                          到
                          {getSnapshotMatchLabel(change.after)}
                          {#if change.before.matchedCanonicalName || change.after.matchedCanonicalName}
                            （{change.before.matchedCanonicalName ?? '未匹配'}
                            →
                            {change.after.matchedCanonicalName ?? '未匹配'}）
                          {/if}
                        </li>
                      {/each}
                    </ul>
                  {:else}
                    <p>无</p>
                  {/if}
                </section>
              </div>
            </article>
          {/each}
        </div>
      </details>
    {:else if sortedSnapshots.length === 1}
      <p class="comparison-empty">至少需要两次手动快照才能进行对比。</p>
    {/if}

    {#if sortedSnapshots.length > 0}
      <div class="snapshot-stack">
        {#each sortedSnapshots as snapshot}
          <details class="detail-box">
            <summary>
              {formatSnapshotTime(snapshot.timestamp)}
              · 共 {snapshot.participants.length} 人
            </summary>
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th scope="col">姓名/Zoom 名称</th>
                    <th scope="col">位置</th>
                    <th scope="col">匹配状态</th>
                    <th scope="col">参与者标识</th>
                  </tr>
                </thead>
                <tbody>
                  {#each snapshot.participants as participant}
                    <tr>
                      <td>{formatSnapshotParticipant(participant)}</td>
                      <td>{getParticipantLocationLabel(participant.location)}</td>
                      <td>{getSnapshotMatchLabel(participant)}</td>
                      <td>{participant.participantUUID}</td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          </details>
        {/each}
      </div>
    {:else}
      <p>暂无手动快照。</p>
    {/if}
  </section>
</section>

<style>
  .session-detail {
    margin-top: 1rem;
    padding: 1rem;
    border: 1px solid #d1d9e6;
    border-radius: 14px;
    text-align: left;
    background: #fffdf7;
    color: #1f2937;
  }

  .header-row,
  .subpanel-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 1rem;
  }

  .header-row h2,
  .header-row p,
  .subpanel-header h3,
  .subpanel-header span {
    margin: 0;
  }

  .summary-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 0.6rem;
    margin: 1rem 0;
  }

  .summary-grid.compact {
    grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
    margin: 0.75rem 0 0;
  }

  .summary-grid > div,
  .summary-card {
    color: #1f2937;
  }

  .summary-card,
  .subpanel {
    border-radius: 12px;
    border: 1px solid #e6dcc8;
    background: #ffffff;
  }

  .summary-card {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    padding: 0.75rem;
  }

  .subpanel {
    margin-top: 1rem;
    padding: 1rem;
  }

  .table-wrap {
    overflow-x: auto;
    margin-top: 0.75rem;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    background: white;
    color: #1f2937;
  }

  th,
  td {
    border: 1px solid #e5e7eb;
    padding: 0.5rem;
    vertical-align: top;
  }

  th {
    background: #f8fafc;
  }

  .detail-box {
    margin-top: 0.75rem;
  }

  .detail-box summary {
    cursor: pointer;
    font-weight: 600;
  }

  .snapshot-stack,
  .comparison-stack,
  .event-list {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    margin-top: 0.75rem;
  }

  .comparison-entry,
  .comparison-card {
    border-radius: 12px;
    border: 1px solid #e6dcc8;
    background: #ffffff;
    color: #1f2937;
  }

  .comparison-entry {
    padding: 0.85rem;
  }

  .comparison-entry h4 {
    margin: 0;
  }

  .comparison-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    gap: 0.75rem;
    margin-top: 0.75rem;
  }

  .comparison-card {
    padding: 0.75rem;
  }

  .comparison-card strong {
    display: block;
    margin-bottom: 0.5rem;
  }

  .comparison-card ul {
    margin: 0;
    padding-left: 1.1rem;
  }

  .comparison-card p,
  .comparison-empty {
    margin: 0.75rem 0 0;
    color: #475467;
  }

  .event-list {
    list-style: none;
    padding: 0;
  }

  .event-list li {
    display: flex;
    justify-content: space-between;
    gap: 1rem;
    flex-wrap: wrap;
    padding: 0.75rem;
    border-radius: 12px;
    background: #ffffff;
    border: 1px solid #e6dcc8;
  }

  .status {
    color: #0b5cab;
  }

  button {
    color: #1f2937;
    background: #ffffff;
    border: 1px solid #cbd5e1;
  }
</style>
