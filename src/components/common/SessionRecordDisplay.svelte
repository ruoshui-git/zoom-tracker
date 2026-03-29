<script lang="ts">
  import { DateTime } from 'luxon';
  import type {
    ManualSnapshot,
    MatchStatus,
    MeetingEventType,
    SessionRecord,
    SnapshotParticipant,
  } from '../../lib/models';
  import { pickText, uiLanguage } from '../../lib/i18n';
  import {
    aliasMappingsQuery,
    clearSessionReconciliation,
    createProvisionalPersonAndMatch,
    deleteSessionById,
    exportSessionArtifacts,
    markSessionParticipantAsGuest,
    matchSessionParticipant,
    rosterPeopleQuery,
    splitSessionParticipant,
  } from '../../lib/repository';
  import {
    getLiveStatusLabel,
    getMatchStatusLabel,
    getParticipantLocationLabel,
    getSessionModeLabel,
  } from '../../lib/session-labels';
  import { eventTypeLabels } from '../../lib/event-type-labels';
  import { toast } from '../../stores/toast';
  import SessionReconciliationPanel from './SessionReconciliationPanel.svelte';
  import ConfirmDialog from './ConfirmDialog.svelte';
  import Tooltip from './Tooltip.svelte';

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

  let { session, onDeleted }: { session: SessionRecord; onDeleted?: () => void } = $props();
  let isBusy = $state(false);
  
  // Delete confirmation dialog state
  let isDeleteDialogOpen = $state(false);

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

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
    for (const event of session.movementEvents) {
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
      ['unmatched'].includes(row.matchStatus)
    ).length,
    guests: session.derivedRows.filter((row) => row.matchStatus === 'guest').length,
    snapshots: session.manualSnapshots.length,
    decisions: session.reconciliationDecisions.length,
    events: session.movementEvents.length,
  }));

  let startTime = $derived(DateTime.fromISO(session.startedAt));
  let endTime = $derived(
    session.endedAt ? DateTime.fromISO(session.endedAt) : undefined
  );
  let canDelete = $derived(!(session.isActive && session.recordSource === 'meeting_live'));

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
      toast.success(t(
        '导出文件已上传，并尝试打开 Zoom 下载页。若没有弹出，可到页面上方的导出中心托盘重新打开。',
        'Export files were uploaded and the Zoom download page was opened. If nothing popped up, reopen it from the export tray at the top.'
      ));
    } catch (error) {
      console.error(error);
      toast.error(`${t('导出失败：', 'Export failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`);
    }
  }

  async function handleExportJson() {
    try {
      await exportSessionArtifacts(Number(session.id), { includeJson: true, includeSummaryCsv: false, includeSnapshotCsv: false });
      toast.success(t('JSON 文件已导出。', 'JSON file exported.'));
    } catch (error) {
      console.error(error);
      toast.error(`${t('导出失败：', 'Export failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`);
    }
  }

  async function handleExportSummary() {
    try {
      await exportSessionArtifacts(Number(session.id), { includeJson: false, includeSummaryCsv: true, includeSnapshotCsv: false });
      toast.success(t('汇总 CSV 文件已导出。', 'Summary CSV file exported.'));
    } catch (error) {
      console.error(error);
      toast.error(`${t('导出失败：', 'Export failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`);
    }
  }

  async function handleExportSnapshots() {
    try {
      await exportSessionArtifacts(Number(session.id), { includeJson: false, includeSummaryCsv: false, includeSnapshotCsv: true });
      toast.success(t('手动考勤 CSV 文件已导出。', 'Manual Attendance CSV file exported.'));
    } catch (error) {
      console.error(error);
      toast.error(`${t('导出失败：', 'Export failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`);
    }
  }
  
  async function handleDelete() {
    isDeleteDialogOpen = true;
  }
  
  async function confirmDelete() {
    if (!session.id) {
      toast.error(t('删除失败：会话 ID 无效', 'Delete failed: Invalid session ID'));
      return;
    }

    try {
      await deleteSessionById(session.id);
      toast.success(t(
        `已成功删除会议记录。`,
        `Meeting record deleted successfully.`
      ));
      isDeleteDialogOpen = false;

      // Notify parent to close panel
      onDeleted?.();
    } catch (error) {
      console.error(error);
      toast.error(`${t('删除失败：', 'Delete failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`);
    }
  }
  
  function cancelDelete() {
    isDeleteDialogOpen = false;
  }

  function requireSessionId() {
    if (!session.id) {
      throw new Error(
        t(
          '当前会议缺少档案 ID，无法保存对照修改。',
          'The current meeting is missing an archive ID, so reconciliation changes cannot be saved.'
        )
      );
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

  async function applyManualMatch(sessionParticipantId: string, personId: number) {
    await runArchiveAction(() =>
      matchSessionParticipant({
        sessionId: requireSessionId(),
        sessionParticipantId,
        personId,
      })
    );
  }

  async function markAsGuest(sessionParticipantId: string) {
    await runArchiveAction(() =>
      markSessionParticipantAsGuest({
        sessionId: requireSessionId(),
        sessionParticipantId,
      })
    );
  }

  async function createProvisionalPerson(
    sessionParticipantId: string,
    canonicalName: string
  ) {
    await runArchiveAction(() =>
      createProvisionalPersonAndMatch({
        sessionId: requireSessionId(),
        sessionParticipantId,
        canonicalName,
      })
    );
  }

  async function clearDecision(sessionParticipantId: string) {
    await runArchiveAction(() =>
      clearSessionReconciliation({
        sessionId: requireSessionId(),
        sessionParticipantId,
      })
    );
  }

  async function splitDecision(sessionParticipantId: string, personIds: number[]) {
    await runArchiveAction(() =>
      splitSessionParticipant({
        sessionId: requireSessionId(),
        sessionParticipantId,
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
    return getMatchStatusLabel(participant.matchStatus as MatchStatus, $uiLanguage);
  }

  function getEventTypeLabel(value: MeetingEventType) {
    const label = eventTypeLabels[value];
    return label ? t(label.zh, label.en) : value;
  }

  function formatSnapshotTime(value: string) {
    return DateTime.fromISO(value).toFormat('yyyy-LL-dd HH:mm:ss');
  }
</script>

<section class="session-detail">
  <div class="header-row">
    <div>
      <h2>{t('会议记录详情', 'Meeting Record Detail')}</h2>
      <p>{t('会议编号：', 'Meeting ID: ')}{session.sessionId}</p>
    </div>
    <div class="export-buttons">
      <button type="button" onclick={handleExportJson}>{t('导出 JSON', 'Export JSON')}</button>
      <button type="button" onclick={handleExportSummary}>{t('导出汇总 CSV', 'Export Summary CSV')}</button>
      <button type="button" onclick={handleExportSnapshots}>{t('导出手动记录名单 CSV', 'Export Manual Records CSV')}</button>
      {#if canDelete}
        <button
          type="button"
          class="btn-delete"
          onclick={handleDelete}
        >
          {t('删除', 'Delete')}
        </button>
      {:else}
        <Tooltip content={t('正在进行的会议不能被删除。', 'Meeting in progress, cannot be deleted.')}>
          <button
            type="button"
            class="btn-disabled"
            disabled
          >
            {t('删除', 'Delete')}
          </button>
        </Tooltip>
      {/if}
    </div>
  </div>

  <div class="summary-grid">
    <div><strong>{t('模式：', 'Mode: ')}</strong>{getSessionModeLabel(session.mode, $uiLanguage)}</div>
    <div><strong>{t('开始时间：', 'Started At: ')}</strong>{startTime.toFormat('yyyy-LL-dd HH:mm:ss')}</div>
    <div><strong>{t('结束时间：', 'Ended At: ')}</strong>{endTime?.toFormat('yyyy-LL-dd HH:mm:ss') ?? t('尚未结束', 'Not Ended')}</div>
    <div><strong>{t('待导出：', 'To Export: ')}</strong>{session.needsExport ? t('是', 'Yes') : t('否', 'No')}</div>
    <div><strong>{t('会议号：', 'Meeting ID: ')}</strong>{session.meetingId ?? t('未知', 'Unknown')}</div>
    <div><strong>{t('会议标题：', 'Meeting Topic: ')}</strong>{session.meetingTopic ?? t('未知', 'Unknown')}</div>
  </div>

  <section class="subpanel">
    <div class="subpanel-header">
      <h3>{t('会议概况', 'Meeting Summary')}</h3>
      <span>{t('导出前核对', 'Pre-export review')}</span>
    </div>
    <div class="summary-grid compact">
      <div class="summary-card"><strong>{t('名单人数(包含早退)', 'Total People (Including Early Departures)')}</strong><span>{summary.totalRows}</span></div>
      <div class="summary-card"><strong>{t('当前在会', 'Currently Present')}</strong><span>{summary.present}</span></div>
      <div class="summary-card"><strong>{t('缺席', 'Missing')}</strong><span>{summary.missing}</span></div>
      <div class="summary-card"><strong>{t('迟到', 'Late')}</strong><span>{summary.late}</span></div>
      {#if summary.unresolved > 0}
        <div class="summary-card"><strong>{t('待处理', 'To Process')}</strong><span>{summary.unresolved}</span></div>
      {/if}
      <div class="summary-card"><strong>{t('来宾', 'Guests')}</strong><span>{summary.guests}</span></div>
      <div class="summary-card"><strong>{t('手动名单记录', 'Manual Attendance Records')}</strong><span>{summary.snapshots}</span></div>
      {#if summary.decisions > 0}
        <div class="summary-card"><strong>{t('人工判定', 'Manual Decisions')}</strong><span>{summary.decisions}</span></div>
      {/if}
      <div class="summary-card"><strong>{t('进出记录', 'Entry/Exit Records')}</strong><span>{summary.events}</span></div>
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
      <h3>{t('进出统计', 'Entry/Exit Statistics')}</h3>
      <span>{session.movementEvents.length} {t('条', 'items')}</span>
    </div>

    {#if session.movementEvents.length > 0}
        <div class="summary-grid compact">
          {#each Object.entries(eventTypeLabels) as [eventType, label]}
            <div class="summary-card">
              <strong>{t(label.zh, label.en)}</strong>
              <span>{eventCounts.get(eventType as MeetingEventType) ?? 0}</span>
            </div>
          {/each}
        </div>

      <details class="detail-box">
        <summary>{t('查看全部记录', 'View All Records')}</summary>
        <ul class="event-list">
          {#each [...session.movementEvents].slice(-20).reverse() as event}
            <li>
              <strong>{event.participant.screenName}</strong>
              <span>{getEventTypeLabel(event.type)} · {DateTime.fromISO(event.timestamp).toFormat('yyyy-LL-dd HH:mm:ss')}</span>
            </li>
          {/each}
        </ul>
      </details>
    {:else}
      <p>{t('此次会议没有进出记录。', 'There are no entry/exit records in this meeting.')}</p>
    {/if}
  </section>

  <section class="subpanel">
    <div class="subpanel-header">
      <h3>{t('改名记录', 'Name Change History')}</h3>
      <span>{session.nameChangeEvents.length} {t('条', 'items')}</span>
    </div>

    {#if session.nameChangeEvents.length > 0}
      <details class="detail-box">
        <summary>{t('查看全部改名记录', 'View All Name Changes')}</summary>
        <ul class="event-list">
          {#each [...session.nameChangeEvents].slice(-20).reverse() as event}
            <li>
              <strong>{event.previousScreenName} → {event.nextScreenName}</strong>
              <span>{DateTime.fromISO(event.timestamp).toFormat('yyyy-LL-dd HH:mm:ss')}</span>
            </li>
          {/each}
        </ul>
      </details>
    {:else}
      <p>{t('此次会议没有改名记录。', 'There are no name change records in this meeting.')}</p>
    {/if}
  </section>

  <section class="subpanel">
    <div class="subpanel-header">
      <h3>{t('出席情况', 'Attendance Status')}</h3>
      <span>{session.derivedRows.length} {t('人', 'people')}</span>
    </div>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th scope="col">{t('姓名', 'Name')}</th>
            <th scope="col">{t('Zoom 名称', 'Zoom Name')}</th>
            <th scope="col">{t('位置', 'Location')}</th>
            <th scope="col">{t('角色', 'Role')}</th>
            <th scope="col">{t('首次进入', 'First Join')}</th>
            <th scope="col">{t('状态', 'Status')}</th>
            <th scope="col">{t('用户名匹配状态', 'Alias Match Status')}</th>
            <th scope="col">{t('组别', 'Group')}</th>
            <th scope="col">{t('在线分钟', 'Minutes Present')}</th>
          </tr>
        </thead>
        <tbody>
          {#each session.derivedRows as row}
            <tr>
              <td>{row.canonicalName ?? t('未匹配', 'Unmatched')}</td>
              <td>{formatZoomName(row)}</td>
              <td>{getParticipantLocationLabel(row.currentLocation, $uiLanguage)}</td>
              <td>{row.role ?? ''}</td>
              <td>{row.firstJoinAt ? DateTime.fromISO(row.firstJoinAt).toFormat('HH:mm:ss') : ''}</td>
              <td>{getLiveStatusLabel(row.currentStatus, $uiLanguage)}</td>
              <td>{getMatchStatusLabel(row.matchStatus, $uiLanguage)}</td>
              <td>{row.group ?? ''}</td>
              <td>{row.totalPresenceMinutes}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>

  <section class="subpanel">
    <div class="subpanel-header">
      <h3>{t('手动名单记录', 'Manual Attendance Records')}</h3>
      <span>{session.manualSnapshots.length} {t('次', 'items')}</span>
    </div>

    {#if snapshotComparisons.length > 0}
      <details class="detail-box">
        <summary>{t('查看手动记录对比', 'Compare Manual Records')}</summary>
        <div class="comparison-stack">
          {#each snapshotComparisons as comparison}
            <article class="comparison-entry">
              <div class="subpanel-header">
                <h4>
                  {formatSnapshotTime(comparison.current.timestamp)}
                  {t('对比', 'vs')}
                  {formatSnapshotTime(comparison.previous.timestamp)}
                </h4>
                <span>
                  {t('新增', 'Joined')} {comparison.joined.length} · {t('离开', 'Left')} {comparison.left.length} ·
                  {t('位置变化', 'Moves')} {comparison.moved.length} · {t('匹配状态变化', 'Match Status Changes')} {comparison.rematched.length}
                </span>
              </div>

              <div class="comparison-grid">
                <section class="comparison-card">
                  <strong>{t('新增', 'New Arrivals')}</strong>
                  {#if comparison.joined.length > 0}
                    <ul>
                      {#each comparison.joined as participant}
                        <li>{formatSnapshotParticipant(participant)}</li>
                      {/each}
                    </ul>
                  {:else}
                    <p>{t('无', 'None')}</p>
                  {/if}
                </section>

                <section class="comparison-card">
                  <strong>{t('减少', 'Missing From Current Snapshot')}</strong>
                  {#if comparison.left.length > 0}
                    <ul>
                      {#each comparison.left as participant}
                        <li>{formatSnapshotParticipant(participant)}</li>
                      {/each}
                    </ul>
                  {:else}
                    <p>{t('无', 'None')}</p>
                  {/if}
                </section>

                <section class="comparison-card">
                  <strong>{t('位置变化', 'Location Changes')}</strong>
                  {#if comparison.moved.length > 0}
                    <ul>
                      {#each comparison.moved as change}
                        <li>
                          {formatSnapshotParticipant(change.after)}：
                          {getParticipantLocationLabel(change.before.location, $uiLanguage)}
                          {t('到', 'to')}
                          {getParticipantLocationLabel(change.after.location, $uiLanguage)}
                        </li>
                      {/each}
                    </ul>
                  {:else}
                    <p>{t('无', 'None')}</p>
                  {/if}
                </section>

                <section class="comparison-card">
                  <strong>{t('匹配状态变化', 'Match Status Changes')}</strong>
                  {#if comparison.rematched.length > 0}
                    <ul>
                      {#each comparison.rematched as change}
                        <li>
                          {change.after.screenName}：
                          {getSnapshotMatchLabel(change.before)}
                          {t('to', 'to')}
                          {getSnapshotMatchLabel(change.after)}
                          {#if change.before.matchedCanonicalName || change.after.matchedCanonicalName}
                            （{change.before.matchedCanonicalName ?? t('未匹配', 'Unmatched')}
                            →
                            {change.after.matchedCanonicalName ?? t('未匹配', 'Unmatched')}）
                          {/if}
                        </li>
                      {/each}
                    </ul>
                  {:else}
                    <p>{t('无', 'None')}</p>
                  {/if}
                </section>
              </div>
            </article>
          {/each}
        </div>
      </details>
    {:else if sortedSnapshots.length === 1}
      <p class="comparison-empty">{t('至少需要两次手动考勤名单才能进行对比。', 'At least two manual snapshots are required for comparison.')}</p>
    {/if}

    {#if sortedSnapshots.length > 0}
      <div class="snapshot-stack">
        {#each sortedSnapshots as snapshot}
          <details class="detail-box">
            <summary>
              {formatSnapshotTime(snapshot.timestamp)}
              · {t('共', 'Total')} {snapshot.participants.length} {t('人', 'participants')}
            </summary>
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th scope="col">{t('姓名/Zoom 名称', 'Name / Zoom Name')}</th>
                    <th scope="col">{t('位置', 'Location')}</th>
                    <th scope="col">{t('用户名匹配状态', 'Alias Match Status')}</th>
                    <th scope="col">{t('参与者标识', 'Participant Identifier')}</th>
                  </tr>
                </thead>
                <tbody>
                  {#each snapshot.participants as participant}
                    <tr>
                      <td>{formatSnapshotParticipant(participant)}</td>
                      <td>{getParticipantLocationLabel(participant.location, $uiLanguage)}</td>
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
      <p>{t('暂无手动考勤名单。', 'No manual attendance records yet.')}</p>
    {/if}
  </section>
</section>

<!-- Delete confirmation dialog -->
<ConfirmDialog
  isOpen={isDeleteDialogOpen}
  title={t('删除会议记录', 'Delete Meeting Record')}
  message={t(
    `确定要删除会议记录 "${session.meetingTopic || session.sessionId || '未知会议'}" 吗？此操作无法撤销。`,
    `Are you sure you want to delete the meeting record "${session.meetingTopic || session.sessionId || 'Unknown Meeting'}"? This action cannot be undone.`
  )}
  confirmText={t('删除', 'Delete')}
  cancelText={t('取消', 'Cancel')}
  isDestructive={true}
  onConfirm={confirmDelete}
  onCancel={cancelDelete}
/>

<style>
  .session-detail {
    margin-top: 1rem;
    padding: 1rem;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    text-align: left;
    background: var(--haven-bg);
    color: var(--haven-text);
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
    color: var(--haven-text);
  }

  .summary-card,
  .subpanel {
    border-radius: var(--haven-radius-lg);
    border: 1px solid var(--haven-border);
    background: var(--haven-bg);
    box-shadow: var(--haven-shadow-sm);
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
    background: var(--haven-bg);
    color: var(--haven-text);
  }

  th,
  td {
    border: 1px solid var(--haven-border);
    padding: 14px 16px;
    vertical-align: top;
    font-size: var(--haven-font-body-sm);
  }

  th {
    background: var(--haven-surface);
    font-size: 14px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.3px;
    color: var(--haven-text-secondary);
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
    border-radius: var(--haven-radius-lg);
    border: 1px solid var(--haven-border);
    background: var(--haven-bg);
    color: var(--haven-text);
    box-shadow: var(--haven-shadow-sm);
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
    color: var(--haven-text-muted);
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
    border-radius: var(--haven-radius-lg);
    background: var(--haven-bg);
    border: 1px solid var(--haven-border);
  }

  .export-buttons {
    display: flex;
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  .export-buttons button {
    color: var(--haven-text);
    background: var(--haven-bg);
    border: 1.5px solid var(--haven-border);
    border-radius: var(--haven-radius);
    font-size: var(--haven-font-body-sm);
    padding: 10px 20px;
    transition: background var(--haven-transition), border-color var(--haven-transition);
  }

  .export-buttons .btn-delete {
    border-color: var(--haven-danger);
    background: var(--haven-danger);
    color: var(--haven-bg);
  }

  .export-buttons .btn-delete:hover {
    background: var(--haven-danger);
    border-color: var(--haven-danger);
    opacity: 0.9;
  }

  .export-buttons .btn-disabled {
    border-color: var(--haven-border);
    background: var(--haven-surface);
    color: var(--haven-text-muted);
    cursor: not-allowed;
    opacity: 0.45;
  }

  .export-buttons .btn-disabled:hover {
    background: var(--haven-surface);
    border-color: var(--haven-border);
  }

  button {
    color: var(--haven-text);
    background: var(--haven-bg);
    border: 1.5px solid var(--haven-border);
    border-radius: var(--haven-radius);
    font-size: var(--haven-font-body-sm);
    padding: 10px 20px;
    transition: background var(--haven-transition), border-color var(--haven-transition);
  }

  button:disabled {
    opacity: 0.45;
    cursor: not-allowed;
    pointer-events: none;
  }
</style>
