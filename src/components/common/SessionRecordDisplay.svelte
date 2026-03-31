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
    deleteSessionById,
    rosterPeopleQuery,
  } from '../../lib/repository';
  import { resolveRaiseHandParticipantName } from '../../lib/raise-hand-utils';
  import {
    getMatchStatusLabel,
    getParticipantLocationLabel,
  } from '../../lib/session-labels';
  import SessionAttendanceTable from '../mainClient/recordDetail/SessionAttendanceTable.svelte';
  import SessionEventsTab from '../mainClient/recordDetail/SessionEventsTab.svelte';  import SessionRaiseHandTab from '../mainClient/recordDetail/SessionRaiseHandTab.svelte';  import { eventTypeLabels } from '../../lib/event-type-labels';
  import { toast } from '../../stores/toast';
  import SessionReconciliationSummary from './SessionReconciliationSummary.svelte';
  import SessionSnapshotsTab from '../mainClient/recordDetail/SessionSnapshotsTab.svelte';
  import ConfirmDialog from './ConfirmDialog.svelte';
  import SessionDetailHeader from '../mainClient/recordDetail/SessionDetailHeader.svelte';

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
  let overviewFilterPreset = $state<'here' | 'late' | 'leftEarly' | 'returned' | 'missing' | 'ignored' | 'total' | null>(null);
  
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
      overviewFilterPreset = null;
    }
  });

  const tabLabels: Array<{ id: SessionDetailTab; zh: string; en: string }> = [
    { id: 'overview', zh: '会议概况', en: 'Overview' },
    { id: 'reconciliation', zh: '名单匹配', en: 'Name Matching' },
    { id: 'events', zh: '事件记录', en: 'Events' },
    { id: 'raiseHand', zh: '举手记录', en: 'Raise Hand' },
    { id: 'manualSnapshots', zh: '手动名单', en: 'Manual Snapshots' },
  ];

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

  function getRaiseHandEntryName(entry: SessionRecord['raiseHandEntries'][number]) {
    return resolveRaiseHandParticipantName({
      participantUUID: entry.participantUUID,
      raiseHandEntries: session.raiseHandEntries ?? [],
      participants: session.latestRoster ?? [],
      fallback: entry.screenName || 'Unknown',
    });
  }

</script>

<section class="session-detail">
  <SessionDetailHeader
    {session}
    canDelete={canDelete}
    onDelete={handleDelete}
    onFilterPreset={(preset) => {
      overviewFilterPreset = preset;
    }}
  />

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
          

          <section class="info-section first-subpanel">
            <h3 class="section-header">{t('会议概况', 'Meeting Summary')} <span class="count-badge">{t('导出前核对', 'Pre-export review')}</span></h3>
            <div class="summary-grid compact">
              <div class="summary-card"><strong>{t('总计', 'Total People (Including Early Departures)')}</strong><span>{summary.totalRows}</span></div>
              <div class="summary-card"><strong>{t('到场', 'Currently Present')}</strong><span>{summary.present}</span></div>
              <div class="summary-card"><strong>{t('缺席', 'Missing')}</strong><span>{summary.missing}</span></div>
              <div class="summary-card"><strong>{t('迟到', 'Late')}</strong><span>{summary.late}</span></div>
              {#if summary.unresolved > 0}
                <div class="summary-card"><strong>{t('未匹配', 'To Process')}</strong><span>{summary.unresolved}</span></div>
              {/if}
              <div class="summary-card"><strong>{t('来宾', 'Guests')}</strong><span>{summary.guests}</span></div>
              <div class="summary-card"><strong>{t('手动考勤', 'Manual Attendance Records')}</strong><span>{summary.snapshots}</span></div>
              {#if summary.decisions > 0}
                <div class="summary-card"><strong>{t('名单匹配记录', 'Manual Decisions')}</strong><span>{summary.decisions}</span></div>
              {/if}
              <div class="summary-card"><strong>{t('进出记录', 'Entry/Exit Records')}</strong><span>{summary.events}</span></div>
            </div>
          </section>

          <section class="info-section">
            <h3 class="section-header">{t('出席情况', 'Attendance Status')}</h3>
            <SessionAttendanceTable session={session} filterPreset={overviewFilterPreset} />
          </section>
        </div>
      {:else if activeTab === 'reconciliation'}
        <div class="tab-panel">
          <SessionReconciliationSummary
            {session}
            rosterPeople={$rosterPeople ?? []}
          />
        </div>
      {:else if activeTab === 'events'}
        <div class="tab-panel">
          <SessionEventsTab {session} />
        </div>
      {:else if activeTab === 'raiseHand'}
        <div class="tab-panel">
          <SessionRaiseHandTab {session} />
        </div>
      {:else}
        <div class="tab-panel">
          <SessionSnapshotsTab {session} />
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

  .summary-card {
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




  @media (max-width: 900px) {
    .tab-content {
      padding: 16px;
    }

    .tab {
      padding: 12px 18px;
    }
  }
</style>
