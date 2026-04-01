<script lang="ts">
  import { DateTime } from 'luxon';
  import type { SessionRecord, AttendanceRow } from '../../../lib/models';
  import { pickText, uiLanguage } from '../../../lib/i18n';
  import { deleteSessionById, rosterPeopleQuery, meetingProfilesQuery } from '../../../lib/repository';
  import SessionAttendanceTable from './SessionAttendanceTable.svelte';
  import SessionEventsTab from './SessionEventsTab.svelte';
  import SessionRaiseHandTab from './SessionRaiseHandTab.svelte';
  import { toast } from '../../../stores/toast';
  import SessionReconciliationSummary from '../../common/SessionReconciliationSummary.svelte';
  import SessionSnapshotsTab from './SessionSnapshotsTab.svelte';
  import ConfirmDialog from '../../common/ConfirmDialog.svelte';
  import SessionDetailHeader from './SessionDetailHeader.svelte';

  type SessionDetailTab = 'overview' | 'autoAttendance' | 'events' | 'raiseHand' | 'manualSnapshots';
  type AutoAttendanceSubTab = 'status' | 'matching' | 'settings';
  type TabItem = {
    id: SessionDetailTab;
    zh: string;
    en: string;
    count: number;
    show: boolean;
  };

  let { session, onDeleted }: { session: SessionRecord; onDeleted?: () => void } = $props();
  let activeTab = $state<SessionDetailTab>('autoAttendance');
  let activeSubTab = $state<AutoAttendanceSubTab>('status');
  let activeSessionIdentity = $state<string | number | undefined>(undefined);
  let attendanceFilterPreset = $state<'here' | 'late' | 'leftEarly' | 'returned' | 'missing' | 'ignored' | 'total' | null>(null);

  // Delete confirmation dialog state
  let isDeleteDialogOpen = $state(false);

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  const rosterPeople = rosterPeopleQuery;
  const profiles = meetingProfilesQuery;

  function isMatchedAttendanceRow(row: AttendanceRow) {
    return row.matchStatus !== 'guest' && row.matchStatus !== 'unmatched';
  }

  function getEndedSessionReturnedParticipantIds(currentSession: SessionRecord) {
    const returnedIds = new Set<string>();
    const lastLeaveByParticipant = new Map<string, string>();

    for (const event of [...(currentSession.movementEvents ?? [])].sort((left, right) =>
      left.timestamp.localeCompare(right.timestamp)
    )) {
      if (!event.sessionParticipantId) continue;

      if (event.type === 'leave' || event.type === 'waitingRoomLeave') {
        lastLeaveByParticipant.set(event.sessionParticipantId, event.timestamp);
        continue;
      }

      const lastLeaveAt = lastLeaveByParticipant.get(event.sessionParticipantId);
      if (!lastLeaveAt) continue;

      const gapMinutes = DateTime.fromISO(event.timestamp)
        .diff(DateTime.fromISO(lastLeaveAt), 'minutes')
        .minutes;
      if (gapMinutes > currentSession.returnWindowMinutes) {
        returnedIds.add(event.sessionParticipantId);
      }
    }

    return returnedIds;
  }

  let summary = $derived.by(() => ({
    totalRows: session.derivedRows.length,
    present: session.derivedRows.filter((row) => row.currentStatus === 'present').length,
    missing: session.derivedRows.filter((row) => row.currentStatus === 'missing').length,
    late: session.derivedRows.filter((row) => row.currentStatus === 'late').length,
    unresolved: session.derivedRows.filter((row) => ['unmatched'].includes(row.matchStatus)).length,
    guests: session.derivedRows.filter((row) => row.matchStatus === 'guest').length,
    snapshots: session.manualSnapshots.length,
    decisions: session.reconciliationDecisions.length,
    events: session.movementEvents.length,
  }));

  let canDelete = $derived.by(() => !(session.isActive && session.recordSource === 'meeting_live'));

  let attendanceSummary = $derived.by(() => {
    const rows = session.derivedRows ?? [];
    const isEnded = !!session.endedAt && !session.isActive;
    const endedReturnedParticipantIds = isEnded
      ? getEndedSessionReturnedParticipantIds(session)
      : new Set<string>();

    let here: number;
    if (isEnded) {
      // For ended sessions, "Here" = all matched people who were ever seen during the session
      here = rows.filter((r) => isMatchedAttendanceRow(r) && r.hasBeenSeen).length;
    } else {
      // Live session: "Here" = matched people currently present
      here = rows.filter((r) => isMatchedAttendanceRow(r) && r.isCurrentlyPresent).length;
    }

    const late = rows.filter((r) => isMatchedAttendanceRow(r) && r.isCurrentlyPresent && r.wasLate).length;
    const left = rows.filter((r) => isMatchedAttendanceRow(r) && r.currentStatus === 'leftEarly').length;
    const returned = isEnded
      ? rows.filter(
          (r) =>
            isMatchedAttendanceRow(r) &&
            !!r.sessionParticipantId &&
            endedReturnedParticipantIds.has(r.sessionParticipantId)
        ).length
      : rows.filter(
          (r) =>
            isMatchedAttendanceRow(r) &&
            r.isCurrentlyPresent &&
            r.currentStatus === 'returnedAfterLongAbsence'
        ).length;
    const missing = rows.filter((r) => isMatchedAttendanceRow(r) && r.currentStatus === 'missing').length;
    const ignored = isEnded
      ? rows.filter((r) => !isMatchedAttendanceRow(r) && r.hasBeenSeen).length
      : rows.filter((r) => !isMatchedAttendanceRow(r) && r.isCurrentlyPresent).length;
    const total = rows.filter(isMatchedAttendanceRow).length;
    return { here, late, left, returned, missing, ignored, total };
  });

  // Resolve profile name from selectedProfileId or guessedProfileId
  let activeProfileName = $derived.by(() => {
    const profileId = session.selectedProfileId || session.guessedProfileId;
    if (!profileId) {
      return null;
    }
    const profileList = $profiles ?? [];
    const found = profileList.find((p) => p.id === profileId);
    return found?.name ?? null;
  });

  $effect(() => {
    const nextSessionIdentity = session.id ?? session.originSessionKey ?? session.sessionId;
    if (activeSessionIdentity !== nextSessionIdentity) {
      activeSessionIdentity = nextSessionIdentity;
      activeTab = 'autoAttendance';
      activeSubTab = 'status';
      attendanceFilterPreset = null;
    }
  });

  // Reset sub-tab when switching to autoAttendance tab
  $effect(() => {
    if (activeTab === 'autoAttendance') {
      activeSubTab = 'status';
    }
  });

  function formatDateTime(value?: string) {
    if (!value) {
      return t('未知', 'Unknown');
    }
    const dt = DateTime.fromISO(value);
    return dt.isValid ? dt.toFormat('yyyy-LL-dd HH:mm:ss') : t('未知', 'Unknown');
  }

  function getDurationText() {
    const end = session.endedAt ? DateTime.fromISO(session.endedAt) : DateTime.local();
    const start = DateTime.fromISO(session.startedAt);
    if (!start.isValid || !end.isValid || end < start) {
      return '00:00';
    }
    const totalMinutes = Math.max(0, Math.floor(end.diff(start, 'minutes').minutes));
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  }

  function getMeetingUUIDSummary() {
    if (!session.meetingUUID) {
      return { display: t('未知', 'Unknown'), tooltip: '' };
    }
    const full = session.meetingUUID;
    const trimmed = full.length <= 16 ? full : `${full.slice(0, 8)}...${full.slice(-4)}`;
    return { display: trimmed, tooltip: full };
  }

  const privilegeAcquiredText = $derived.by(() => {
    if (!session.privilegeAcquiredAt) {
      return t('未知', 'Unknown');
    }
    const dt = DateTime.fromISO(session.privilegeAcquiredAt);
    if (!dt.isValid) {
      return t('未知', 'Unknown');
    }
    return dt.toFormat('HH:mm:ss');
  });

  const includedSubgroupsText = $derived.by(() => {
    if (session.selectedIncludedSubgroups?.length) {
      return session.selectedIncludedSubgroups.join('，');
    }
    return t('全部', 'All');
  });

  const exportStatusText = $derived.by(() => {
    if (!session.exportedAt) {
      return t('待导出', 'Pending Export');
    }
    const dt = DateTime.fromISO(session.exportedAt);
    return dt.isValid
      ? `${t('已导出', 'Exported')} ${dt.toFormat('yyyy-LL-dd HH:mm:ss')}`
      : t('已导出', 'Exported');
  });

  function getTabItems(): TabItem[] {
    const raiseHandCount = (session.raiseHandEntries?.length ?? 0) + (session.raiseHandCaptures?.length ?? 0);
    return [
      { id: 'overview', zh: '概况', en: 'Overview', count: 0, show: true },
      { id: 'autoAttendance', zh: '自动考勤', en: 'Auto Attendance', count: summary.totalRows, show: true },
      {
        id: 'events',
        zh: '事件记录',
        en: 'Events',
        count: summary.events,
        show: true,
      },
      {
        id: 'raiseHand',
        zh: '举手记录',
        en: 'Raise Hand',
        count: raiseHandCount,
        show: raiseHandCount > 0,
      },
      {
        id: 'manualSnapshots',
        zh: '手动考勤',
        en: 'Snapshots',
        count: summary.snapshots,
        show: true,
      },
    ];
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
      toast.success(t('已成功删除会议记录。', 'Meeting record deleted successfully.'));
      isDeleteDialogOpen = false;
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
</script>

<section class="session-detail">
  <SessionDetailHeader
    {session}
    canDelete={canDelete}
    onDelete={handleDelete}
  />

  <div class="tab-shell">
    <div class="tab-bar" role="tablist" aria-label={t('会议记录详情标签页', 'Meeting record detail tabs')}>
      {#each getTabItems() as tab}
        {#if tab.show}
          <button
            type="button"
            role="tab"
            class="tab"
            class:tab-active={activeTab === tab.id}
            aria-selected={activeTab === tab.id}
            onclick={() => {
              activeTab = tab.id;
              if (tab.id !== 'autoAttendance') {
                attendanceFilterPreset = null;
              }
            }}
          >
            {t(tab.zh, tab.en)}
            {#if tab.count > 0}
              <span class="count-badge">{tab.count}</span>
            {/if}
          </button>
        {/if}
      {/each}
    </div>

    <div class="tab-content">
      {#key activeSessionIdentity}
        {#if activeTab === 'overview'}
          <div class="tab-panel">
            <section class="info-section first-subpanel overview-meta-section">
              <h3 class="section-header">{t('会议信息', 'Meeting Metadata')}</h3>
              <div class="metadata-grid">
                <article class="info-card">
                  <p class="info-card-title">{t('会议号', 'Meeting ID')}</p>
                  <p class="info-card-value">{session.meetingId ?? t('未知', 'Unknown')}</p>
                </article>

                <article class="info-card">
                  <p class="info-card-title">{t('开始时间', 'Start')}</p>
                  <p class="info-card-value">{formatDateTime(session.startedAt)}</p>
                </article>

                <article class="info-card">
                  <p class="info-card-title">{t('结束时间', 'End')}</p>
                  <p class="info-card-value">{session.endedAt ? formatDateTime(session.endedAt) : t('进行中', 'In Progress')}</p>
                </article>

                <article class="info-card">
                  <p class="info-card-title">{t('时长', 'Duration')}</p>
                  <p class="info-card-value">{getDurationText()}</p>
                </article>

                <article class="info-card">
                  <p class="info-card-title">{t('使用 Profile', 'Profile Used')}</p>
                  <p class="info-card-value">{activeProfileName ?? t('未设定', 'Not Set')}</p>
                </article>

                <article class="info-card">
                  <p class="info-card-title">{t('数据来源', 'Record Source')}</p>
                  <p class="info-card-value">{session.recordSource}</p>
                </article>

                <article class="info-card">
                  <p class="info-card-title">{t('版本号', 'Revision')}</p>
                  <p class="info-card-value">{session.sessionRevision}</p>
                </article>

                <article class="info-card">
                  <p class="info-card-title">{t('权限获取时间', 'Privilege Acquired')}</p>
                  <p class="info-card-value">{privilegeAcquiredText}</p>
                </article>

                <article class="info-card">
                  <p class="info-card-title">{t('导出状态', 'Export Status')}</p>
                  <p class="info-card-value">{exportStatusText}</p>
                </article>

                <article class="info-card">
                  <p class="info-card-title">{t('会议 UUID', 'Meeting UUID')}</p>
                  <p class="info-card-value" title={getMeetingUUIDSummary().tooltip}>{getMeetingUUIDSummary().display}</p>
                </article>
              </div>
            </section>

            <section class="info-section">
              <h3 class="section-header">{t('会议概况', 'Meeting Summary')}</h3>
              <div class="summary-grid compact">
                <div class="summary-card"><strong>{t('总计', 'Total')}</strong><span>{summary.totalRows}</span></div>
                <div class="summary-card"><strong>{t('到场', 'Present')}</strong><span>{summary.present}</span></div>
                <div class="summary-card"><strong>{t('缺席', 'Missing')}</strong><span>{summary.missing}</span></div>
                <div class="summary-card"><strong>{t('迟到', 'Late')}</strong><span>{summary.late}</span></div>
                {#if summary.unresolved > 0}
                  <div class="summary-card"><strong>{t('未匹配', 'Unmatched')}</strong><span>{summary.unresolved}</span></div>
                {/if}
                <div class="summary-card"><strong>{t('来宾', 'Guests')}</strong><span>{summary.guests}</span></div>
                <div class="summary-card"><strong>{t('手动考勤', 'Manual Snapshots')}</strong><span>{summary.snapshots}</span></div>
                {#if summary.decisions > 0}
                  <div class="summary-card"><strong>{t('名单匹配记录', 'Matching Decisions')}</strong><span>{summary.decisions}</span></div>
                {/if}
                <div class="summary-card"><strong>{t('进出记录', 'Events')}</strong><span>{summary.events}</span></div>
              </div>
            </section>

          </div>
        {:else if activeTab === 'autoAttendance'}
          <div class="tab-panel">
            <!-- Sub-tabs for Auto Attendance -->
            <div class="sub-tab-group" role="tablist" aria-label={t('自动考勤子标签页', 'Auto Attendance sub-tabs')}>
              <button
                type="button"
                role="tab"
                class="sub-tab-btn"
                class:active={activeSubTab === 'status'}
                aria-selected={activeSubTab === 'status'}
                onclick={() => { activeSubTab = 'status'; }}
              >
                {t('状态', 'Status')}
              </button>
              <button
                type="button"
                role="tab"
                class="sub-tab-btn"
                class:active={activeSubTab === 'matching'}
                aria-selected={activeSubTab === 'matching'}
                onclick={() => { activeSubTab = 'matching'; }}
              >
                {t('匹配', 'Matching')}
              </button>
              <button
                type="button"
                role="tab"
                class="sub-tab-btn"
                class:active={activeSubTab === 'settings'}
                aria-selected={activeSubTab === 'settings'}
                onclick={() => { activeSubTab = 'settings'; }}
              >
                {t('设置', 'Settings')}
              </button>
            </div>

            {#if activeSubTab === 'status'}
              <section class="info-section first-subpanel">
                <div class="summary-strip">
                  <button type="button" class="stat-button stat-here" onclick={() => (attendanceFilterPreset = 'here')}>
                    {t('到场', 'Here')} <span>{attendanceSummary.here}</span>
                  </button>
                  <button type="button" class="stat-button stat-late" onclick={() => (attendanceFilterPreset = 'late')}>
                    {t('迟到', 'Late')} <span>{attendanceSummary.late}</span>
                  </button>
                  <button type="button" class="stat-button stat-left" onclick={() => (attendanceFilterPreset = 'leftEarly')}>
                    {t('早退', 'Left')} <span>{attendanceSummary.left}</span>
                  </button>
                  <button type="button" class="stat-button stat-returned" onclick={() => (attendanceFilterPreset = 'returned')}>
                    {t('返回', 'Returned')} <span>{attendanceSummary.returned}</span>
                  </button>
                  <button type="button" class="stat-button stat-missing" onclick={() => (attendanceFilterPreset = 'missing')}>
                    {t('缺席', 'Missing')} <span>{attendanceSummary.missing}</span>
                  </button>
                  <button type="button" class="stat-button stat-ignored" onclick={() => (attendanceFilterPreset = 'ignored')}>
                    {t('不计入', 'Ignored')} <span>{attendanceSummary.ignored}</span>
                  </button>
                  <button type="button" class="stat-button stat-total" onclick={() => (attendanceFilterPreset = 'total')}>
                    {t('总计', 'Total')} <span>{attendanceSummary.total}</span>
                  </button>
                </div>
              </section>

              <section class="info-section">
                <h3 class="section-header">{t('出席情况', 'Attendance Status')}</h3>
                <SessionAttendanceTable session={session} filterPreset={attendanceFilterPreset} />
              </section>
            {:else if activeSubTab === 'matching'}
              <section class="info-section first-subpanel">
                <SessionReconciliationSummary {session} rosterPeople={$rosterPeople ?? []} />
              </section>
            {:else if activeSubTab === 'settings'}
              <section class="info-section first-subpanel">
                <h3 class="section-header">{t('考勤设置', 'Attendance Settings')}</h3>
                <div class="metadata-grid">
                  <article class="info-card">
                    <p class="info-card-title">{t('使用 Profile', 'Profile Used')}</p>
                    <p class="info-card-value">{activeProfileName ?? t('未设定', 'Not Set')}</p>
                  </article>

                  <article class="info-card">
                    <p class="info-card-title">{t('迟到阈值', 'Late Threshold')}</p>
                    <p class="info-card-value">{session.lateThresholdMinutes ?? 0} {t('分钟', 'minutes')}</p>
                  </article>

                  <article class="info-card">
                    <p class="info-card-title">{t('返回窗口', 'Return Window')}</p>
                    <p class="info-card-value">{session.returnWindowMinutes ?? 0} {t('分钟', 'minutes')}</p>
                  </article>

                  <article class="info-card">
                    <p class="info-card-title">{t('适用范围', 'Included Subgroups')}</p>
                    <p class="info-card-value">{includedSubgroupsText}</p>
                  </article>
                </div>
              </section>
            {/if}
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
      {/key}
    </div>
  </div>
</section>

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
    overflow-x: auto;
    overflow-y: hidden;
    max-width: 100%;
    scrollbar-width: thin;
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
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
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

  .count-badge {
    min-width: 20px;
    min-height: 20px;
    padding: 0 6px;
    border-radius: 999px;
    background: var(--haven-primary-soft);
    color: var(--haven-primary);
    font-size: 0.75rem;
    font-weight: 700;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .tab-content {
    padding: 24px;
    background: var(--haven-bg);
    font-size: var(--haven-font-body-sm);
    color: var(--haven-text-secondary);
  }

  .tab-panel {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  /* Sub-tab segmented button group */
  .sub-tab-group {
    display: inline-flex;
    border: 1.5px solid var(--haven-border);
    border-radius: var(--haven-radius);
    overflow: hidden;
    margin-bottom: 1rem;
  }

  .sub-tab-btn {
    font-size: 15px;
    font-weight: 500;
    padding: 8px 20px;
    border: none;
    background: var(--haven-bg);
    color: var(--haven-text-secondary);
    cursor: pointer;
    transition: all var(--haven-transition);
  }

  .sub-tab-btn:not(:last-child) {
    border-right: 1.5px solid var(--haven-border);
  }

  .sub-tab-btn.active {
    background: var(--haven-primary-tint);
    color: var(--haven-primary);
    font-weight: 600;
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

  .metadata-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
    gap: 0.75rem;
  }

  .info-card {
    padding: 0.75rem;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    background: var(--haven-surface);
  }

  .info-card-title {
    margin: 0;
    font-size: 0.75rem;
    text-transform: uppercase;
    color: var(--haven-text-muted);
    letter-spacing: 0.03em;
  }

  .info-card-value {
    margin: 0.35rem 0 0;
    font-size: 1rem;
    font-weight: 700;
    color: var(--haven-text);
    word-break: break-word;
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
    margin-left: 0.35rem;
  }

  .first-subpanel {
    margin-top: 0;
  }

  .summary-strip {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
  }

  .stat-button {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    padding: 10px 14px;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius);
    background: var(--haven-bg);
    font-size: var(--haven-font-body-sm);
    font-weight: 600;
    cursor: pointer;
    color: var(--haven-text);
  }

  .stat-button span {
    font-weight: 700;
  }

  .stat-here { background: var(--haven-success-bg); border-color: var(--haven-success-border); color: var(--haven-success); }
  .stat-late { background: var(--haven-warning-bg); border-color: var(--haven-warning-border); color: var(--haven-warning); }
  .stat-left { background: var(--haven-danger-bg); border-color: var(--haven-danger-border); color: var(--haven-danger); }
  .stat-returned { background: var(--haven-info-bg); border-color: var(--haven-info-border); color: var(--haven-info); }
  .stat-missing { background: var(--haven-surface); border-color: var(--haven-border); color: var(--haven-text-secondary); }
  .stat-ignored { background: var(--haven-surface); border-color: var(--haven-border); color: var(--haven-text-muted); }
  .stat-total { background: var(--haven-primary-tint); border-color: var(--haven-primary); color: var(--haven-primary); }
</style>
