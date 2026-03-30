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

  type SessionDetailTab = 'overview' | 'reconciliation' | 'events' | 'raiseHand' | 'manualSnapshots';

  let { session, onDeleted }: { session: SessionRecord; onDeleted?: () => void } = $props();
  let isBusy = $state(false);
  let activeTab = $state<SessionDetailTab>('overview');
  let activeSessionIdentity = $state<string | number | undefined>(undefined);
  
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

  $effect(() => {
    const nextSessionIdentity = session.id ?? session.originSessionKey ?? session.sessionId;
    if (activeSessionIdentity !== nextSessionIdentity) {
      activeSessionIdentity = nextSessionIdentity;
      activeTab = 'overview';
    }
  });

  const tabLabels: Array<{ id: SessionDetailTab; zh: string; en: string }> = [
    { id: 'overview', zh: '会议概况', en: 'Overview' },
    { id: 'reconciliation', zh: '名单匹配', en: 'Name Matching' },
    { id: 'events', zh: '事件记录', en: 'Events' },
    { id: 'raiseHand', zh: '举手记录', en: 'Raise Hand' },
    { id: 'manualSnapshots', zh: '手动名单', en: 'Manual Snapshots' },
  ];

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
      <p>{t('会议编号：', 'Meeting ID: ')}{session.sessionId}</p>
    </div>
    <div class="export-buttons">
      <button type="button" class="btn btn-secondary" onclick={handleExportJson}>{t('导出 JSON', 'Export JSON')}</button>
      <button type="button" class="btn btn-secondary" onclick={handleExportSummary}>{t('导出汇总 CSV', 'Export Summary CSV')}</button>
      <button type="button" class="btn btn-secondary" onclick={handleExportSnapshots}>{t('导出手动记录名单 CSV', 'Export Manual Records CSV')}</button>
      {#if canDelete}
        <button
          type="button"
          class="btn btn-danger"
          onclick={handleDelete}
        >
          {t('删除', 'Delete')}
        </button>
      {:else}
        <Tooltip content={t('正在进行的会议不能被删除。', 'Meeting in progress, cannot be deleted.')}>
          <button
            type="button"
            class="btn btn-secondary btn-disabled"
            disabled
          >
            {t('删除', 'Delete')}
          </button>
        </Tooltip>
      {/if}
    </div>
  </div>

  <div class="tab-shell">
    <div class="tab-bar" role="tablist" aria-label={t('会议记录详情标签页', 'Meeting record detail tabs')}>
      {#each tabLabels as tab}
        <button
          type="button"
          role="tab"
          class="tab"
          class:tab-active={activeTab === tab.id}
          aria-selected={activeTab === tab.id}
          onclick={() => {
            activeTab = tab.id;
          }}
        >
          {t(tab.zh, tab.en)}
        </button>
      {/each}
    </div>

    <div class="tab-content">
      {#if activeTab === 'overview'}
        <div class="tab-panel">
          <div class="summary-grid meta-grid">
            <article class="info-card">
              <p class="info-card-title">{t('模式', 'Mode')}</p>
              <p class="info-card-value">{getSessionModeLabel(session.mode, $uiLanguage)}</p>
            </article>
            <article class="info-card">
              <p class="info-card-title">{t('开始时间', 'Started At')}</p>
              <p class="info-card-value">{startTime.toFormat('yyyy-LL-dd HH:mm:ss')}</p>
            </article>
            <article class="info-card">
              <p class="info-card-title">{t('结束时间', 'Ended At')}</p>
              <p class="info-card-value">{endTime?.toFormat('yyyy-LL-dd HH:mm:ss') ?? t('尚未结束', 'Not Ended')}</p>
            </article>
            <article class="info-card">
              <p class="info-card-title">{t('待导出', 'To Export')}</p>
              <p class="info-card-value">{session.needsExport ? t('是', 'Yes') : t('否', 'No')}</p>
            </article>
            <article class="info-card">
              <p class="info-card-title">{t('会议号', 'Meeting ID')}</p>
              <p class="info-card-value">{session.meetingId ?? t('未知', 'Unknown')}</p>
            </article>
            <article class="info-card">
              <p class="info-card-title">{t('会议标题', 'Meeting Topic')}</p>
              <p class="info-card-value">{session.meetingTopic ?? t('未知', 'Unknown')}</p>
            </article>
          </div>

          <section class="info-section first-subpanel">
            <h3 class="section-header">{t('会议概况', 'Meeting Summary')} <span class="count-badge">{t('导出前核对', 'Pre-export review')}</span></h3>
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

          <section class="info-section">
            <h3 class="section-header">{t('出席情况', 'Attendance Status')} <span class="count-badge">{session.derivedRows.length} {t('人', 'people')}</span></h3>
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
        </div>
      {:else if activeTab === 'reconciliation'}
        <div class="tab-panel">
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
        </div>
      {:else if activeTab === 'events'}
        <div class="tab-panel">
          <section class="info-section first-subpanel">
            <h3 class="section-header">{t('进出统计', 'Entry/Exit Statistics')} <span class="count-badge">{session.movementEvents.length} {t('条', 'items')}</span></h3>

            {#if session.movementEvents.length > 0}
              <div class="summary-grid compact">
                {#each Object.entries(eventTypeLabels) as [eventType, label]}
                  <div class="summary-card">
                    <strong>{t(label.zh, label.en)}</strong>
                    <span>{eventCounts.get(eventType as MeetingEventType) ?? 0}</span>
                  </div>
                {/each}
              </div>

              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">{t('时间', 'Time')}</th>
                      <th scope="col">{t('姓名', 'Name')}</th>
                      <th scope="col">{t('事件类型', 'Event Type')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {#each [...session.movementEvents].sort((left, right) => right.timestamp.localeCompare(left.timestamp)) as event}
                      <tr>
                        <td class="event-time">{DateTime.fromISO(event.timestamp).toFormat('HH:mm:ss')}</td>
                        <td>{event.participant.screenName}</td>
                        <td>{getEventTypeLabel(event.type)}</td>
                      </tr>
                    {/each}
                  </tbody>
                </table>
              </div>
            {:else}
              <p>{t('此次会议没有进出记录。', 'There are no entry/exit records in this meeting.')}</p>
            {/if}
          </section>

          <section class="info-section">
            <h3 class="section-header">{t('改名记录', 'Name Change History')} <span class="count-badge">{session.nameChangeEvents.length} {t('条', 'items')}</span></h3>

            {#if session.nameChangeEvents.length > 0}
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">{t('时间', 'Time')}</th>
                      <th scope="col">{t('之前的名字', 'Previous Name')}</th>
                      <th scope="col">{t('新的名字', 'New Name')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {#each [...session.nameChangeEvents].sort((left, right) => right.timestamp.localeCompare(left.timestamp)) as event}
                      <tr>
                        <td class="event-time">{DateTime.fromISO(event.timestamp).toFormat('HH:mm:ss')}</td>
                        <td>{event.previousScreenName}</td>
                        <td>{event.nextScreenName}</td>
                      </tr>
                    {/each}
                  </tbody>
                </table>
              </div>
            {:else}
              <p>{t('此次会议没有改名记录。', 'There are no name change records in this meeting.')}</p>
            {/if}
          </section>
        </div>
      {:else if activeTab === 'raiseHand'}
        <div class="tab-panel">
          <section class="info-section first-subpanel">
            <h3 class="section-header">{t('举手动作记录', 'Raise Hand Action Log')} <span class="count-badge">{session.raiseHandEntries?.length ?? 0} {t('条', 'items')}</span></h3>

            {#if session.raiseHandEntries && session.raiseHandEntries.length > 0}
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">{t('时间', 'Time')}</th>
                      <th scope="col">{t('姓名', 'Name')}</th>
                      <th scope="col">{t('操作', 'Action')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {#each [...session.raiseHandEntries].sort((left, right) => right.receivedAt - left.receivedAt) as entry}
                      <tr>
                        <td class="event-time">{DateTime.fromISO(entry.timestamp).toFormat('HH:mm:ss')}</td>
                        <td>{entry.screenName}</td>
                        <td>{entry.action === 'raise' ? t('举手', 'Raise') : t('放下', 'Lower')}</td>
                      </tr>
                    {/each}
                  </tbody>
                </table>
              </div>
            {:else}
              <p>{t('此次会议没有举手动作记录。', 'There are no raise hand action records in this meeting.')}</p>
            {/if}
          </section>

          {#if session.raiseHandCaptures && session.raiseHandCaptures.length > 0}
            <section class="info-section">
              <h3 class="section-header">{t('举手快照', 'Raise Hand Snapshots')} <span class="count-badge">{session.raiseHandCaptures.length} {t('次', 'times')}</span></h3>

              <div class="comparison-stack">
                {#each [...session.raiseHandCaptures].sort((left, right) => right.timestamp.localeCompare(left.timestamp)) as capture}
                  <article class="comparison-entry">
                    <div class="comparison-header">
                      <h4>{DateTime.fromISO(capture.timestamp).toFormat('yyyy-LL-dd HH:mm:ss')}</h4>
                      <span>{capture.totalCount} {t('人举手', 'hands raised')}</span>
                    </div>

                    {#if capture.screenNames.length > 0}
                      <ul class="capture-list">
                        {#each capture.screenNames as screenName}
                          <li>{screenName}</li>
                        {/each}
                      </ul>
                    {:else}
                      <p class="empty-message">{t('无', 'None')}</p>
                    {/if}
                  </article>
                {/each}
              </div>
            </section>
          {/if}
        </div>
      {:else}
        <div class="tab-panel">
          <section class="info-section first-subpanel">
            <h3 class="section-header">{t('手动名单记录', 'Manual Attendance Records')} <span class="count-badge">{session.manualSnapshots.length} {t('次', 'items')}</span></h3>

            {#if snapshotComparisons.length > 0}
              <details class="detail-box">
                <summary>{t('查看手动记录对比', 'Compare Manual Records')}</summary>
                <div class="comparison-stack">
                  {#each snapshotComparisons as comparison}
                    <article class="comparison-entry">
                      <div class="comparison-header">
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
        </div>
      {/if}
    </div>
  </div>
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
    margin-top: 0.5rem;
    padding: 0;
    text-align: left;
    color: var(--haven-text);
  }

  .tab-shell {
    margin-top: 0.75rem;
  }

  .tab-bar {
    display: flex;
    gap: 0;
    border-bottom: 2px solid var(--haven-border);
    margin-bottom: 0;
    scrollbar-width: none;
  }

  .tab-bar::-webkit-scrollbar {
    width: 0;
    height: 0;
  }

  .tab {
    flex: 0 0 auto;
    font-family: inherit;
    font-size: var(--haven-font-body-sm);
    font-weight: 500;
    padding: 12px 24px;
    border: none;
    background: transparent;
    color: var(--haven-text-muted);
    cursor: pointer;
    border-bottom: 2px solid transparent;
    margin-bottom: -2px;
    transition: color var(--haven-transition), border-color var(--haven-transition);
  }

  .tab:hover {
    color: var(--haven-text-secondary);
    background: transparent;
  }

  .tab-active {
    color: var(--haven-primary);
    border-bottom-color: var(--haven-primary);
    font-weight: 600;
  }

  .tab-content {
    padding: 24px;
    border: 1px solid var(--haven-border);
    border-top: none;
    border-radius: 0 0 var(--haven-radius-lg) var(--haven-radius-lg);
    background: var(--haven-bg);
    font-size: var(--haven-font-body-sm);
    color: var(--haven-text-secondary);
  }

  .tab-panel {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .header-row {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 1rem;
  }

  .header-row p {
    margin: 0;
    color: var(--haven-text-secondary);
    font-size: var(--haven-font-body-sm);
    font-weight: 500;
  }

  .summary-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 0.75rem;
    margin: 0;
  }

  .summary-grid.compact {
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    margin: 0.75rem 0 0;
  }

  .summary-card {
    color: var(--haven-text);
  }

  .summary-card,
  .comparison-card,
  .comparison-entry {
    border-radius: var(--haven-radius-lg);
    border: 1px solid var(--haven-border);
    background: var(--haven-bg);
    box-shadow: var(--haven-shadow-sm);
  }

  .summary-card {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    padding: 20px;
  }

  .summary-card strong {
    font-size: 14px;
    font-weight: 600;
    color: var(--haven-text-muted);
    text-transform: uppercase;
    letter-spacing: 0.3px;
  }

  .summary-card span {
    display: block;
    font-size: 36px;
    font-weight: 700;
    line-height: 1.1;
    color: var(--haven-text);
  }

  .info-section {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .section-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 16px;
    font-weight: 600;
    color: var(--haven-text);
    margin: 0;
    padding-bottom: 0.75rem;
    border-bottom: 1px solid var(--haven-border);
  }

  .count-badge {
    font-size: 14px;
    color: var(--haven-text-muted);
    font-weight: 500;
  }

  .first-subpanel {
    margin-top: 0;
  }

  .meta-grid {
    grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    margin-bottom: 0;
  }

  .info-card {
    padding: 20px;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    background: var(--haven-bg);
    box-shadow: var(--haven-shadow-sm);
  }

  .info-card-title {
    font-size: 14px;
    font-weight: 600;
    color: var(--haven-text-muted);
    text-transform: uppercase;
    letter-spacing: 0.3px;
    margin: 0 0 8px;
  }

  .info-card-value {
    font-size: var(--haven-font-body);
    font-weight: 600;
    color: var(--haven-text);
    margin: 0;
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
    padding: 14px 16px;
    vertical-align: middle;
    font-size: var(--haven-font-body-sm);
  }

  th {
    text-align: left;
    background: var(--haven-surface);
    font-size: 14px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.3px;
    color: var(--haven-text-secondary);
    border-bottom: 1px solid var(--haven-border);
  }

  td {
    border-bottom: 1px solid var(--haven-border);
  }

  tbody tr:last-child td {
    border-bottom: none;
  }

  tbody tr:hover {
    background: var(--haven-primary-wash);
  }

  .snapshot-stack,
  .comparison-stack {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    margin-top: 0.75rem;
  }

  .comparison-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 1rem;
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
    font-size: 14px;
    font-weight: 600;
    color: var(--haven-text-muted);
    text-transform: uppercase;
    letter-spacing: 0.3px;
    margin-bottom: 0.75rem;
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

  .capture-list {
    list-style: none;
    margin: 0.75rem 0 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .capture-list li {
    padding: 0.5rem 0;
    color: var(--haven-text);
    font-size: var(--haven-font-body-sm);
    border-bottom: 1px solid var(--haven-border);
  }

  .capture-list li:last-child {
    border-bottom: none;
  }

  .empty-message {
    margin: 0.75rem 0 0;
    color: var(--haven-text-muted);
    font-style: italic;
  }

  .export-buttons {
    display: flex;
    gap: 0.75rem;
    flex-wrap: wrap;
  }

  .export-buttons .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    color: var(--haven-text-secondary);
    background: var(--haven-bg);
    border: 1.5px solid transparent;
    border-radius: var(--haven-radius);
    font-size: var(--haven-font-body-sm);
    font-weight: 500;
    line-height: 1;
    padding: 10px 20px;
    cursor: pointer;
    transition:
      background var(--haven-transition),
      border-color var(--haven-transition),
      color var(--haven-transition),
      box-shadow var(--haven-transition);
    white-space: nowrap;
  }

  .export-buttons .btn:focus-visible {
    outline: 2px solid var(--haven-primary);
    outline-offset: 2px;
  }

  .export-buttons .btn-secondary {
    background: var(--haven-bg);
    color: var(--haven-text-secondary);
    border-color: var(--haven-border);
  }

  .export-buttons .btn-secondary:hover {
    background: var(--haven-surface);
    border-color: #c8cad4;
    cursor: pointer;
  }

  .export-buttons .btn-danger {
    border-color: transparent;
    background: var(--haven-danger);
    color: var(--haven-bg);
  }

  .export-buttons .btn-danger:hover {
    background: var(--haven-danger-hover);
    border-color: var(--haven-danger-hover);
    color: var(--haven-bg);
    cursor: pointer;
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
    color: var(--haven-text-muted);
  }

  .export-buttons .btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
    pointer-events: none;
  }

  @media (max-width: 900px) {
    .tab-content {
      padding: 16px;
    }

    .tab {
      padding: 12px 18px;
    }
  }
</style>
