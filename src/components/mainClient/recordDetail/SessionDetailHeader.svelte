<script lang="ts">
  import { DateTime } from 'luxon';
  import type { SessionRecord } from '../../../lib/models';
  import { pickText, uiLanguage } from '../../../lib/i18n';
  import {
    getSessionModeLabel,
    getRecordSourceLabel,
  } from '../../../lib/session-labels';
  import StatusBadge from '../../common/StatusBadge.svelte';
  import Tooltip from '../../common/Tooltip.svelte';
  import SessionExportDropdown from './SessionExportDropdown.svelte';

  let { session, onFilterPreset, onDelete, canDelete = false }: {
    session: SessionRecord;
    onFilterPreset?: ((preset: 'here' | 'late' | 'leftEarly' | 'returned' | 'missing' | 'ignored' | 'total' | null) => void);
    onDelete?: () => void;
    canDelete?: boolean;
  } = $props();

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  function getSessionTitle() {
    if (session.meetingTopic && session.meetingTopic.trim().length > 0) {
      return session.meetingTopic;
    }
    return t('会议 ', 'Meeting ') + session.sessionId;
  }

  function formatDateTime(value?: string) {
    if (!value) return t('未知', 'Unknown');
    const dt = DateTime.fromISO(value);
    return dt.isValid ? dt.toFormat('yyyy-LL-dd HH:mm:ss') : t('未知', 'Unknown');
  }

  function getDurationText() {
    const end = session.endedAt ? DateTime.fromISO(session.endedAt) : DateTime.local();
    const start = DateTime.fromISO(session.startedAt);
    if (!start.isValid || !end.isValid) {
      return t('未知', 'Unknown');
    }

    if (end < start) {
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
    if (session.exportedAt) {
      const dt = DateTime.fromISO(session.exportedAt);
      if (dt.isValid) {
        return `${t('已导出', 'Exported')} ${dt.toFormat('yyyy-LL-dd HH:mm:ss')}`;
      }
      return t('已导出', 'Exported');
    }
    return t('待导出', 'Pending Export');
  });

  const summaryStats = $derived.by(() => {
    const rows = session.derivedRows ?? [];
    const here = rows.filter((r) => r.isCurrentlyPresent && r.matchStatus !== 'guest' && r.matchStatus !== 'unmatched').length;
    const late = rows.filter((r) => r.wasLate).length;
    const left = rows.filter((r) => r.currentStatus === 'leftEarly').length;
    const returned = rows.filter((r) => r.currentStatus === 'returnedAfterLongAbsence').length;
    const missing = rows.filter((r) => r.currentStatus === 'missing').length;
    const ignored = rows.filter((r) => r.matchStatus === 'unmatched' || r.matchStatus === 'guest').length;
    const total = rows.filter((r) => r.matchStatus !== 'unmatched' && r.matchStatus !== 'guest').length;
    return { here, late, left, returned, missing, ignored, total };
  });

  let activeFilter = $state<'here' | 'late' | 'leftEarly' | 'returned' | 'missing' | 'ignored' | 'total' | null>(null);

  function handleFilterClick(preset: 'here' | 'late' | 'leftEarly' | 'returned' | 'missing' | 'ignored' | 'total') {
    activeFilter = activeFilter === preset ? null : preset;
    onFilterPreset?.(activeFilter);
  }

  function handleDeleteButton() {
    if (!canDelete) {
      return;
    }
    onDelete?.();
  }
</script>

<section class="session-detail-header">
  <div class="header-top">
    <div class="title-area">
      <h3>{getSessionTitle()}</h3>
      <div class="badges">
        <StatusBadge
          label={getSessionModeLabel(session.mode, $uiLanguage)}
          variant={session.mode === 'roster' ? 'info' : 'neutral'}
          compact
        />
        <StatusBadge
          label={getRecordSourceLabel(session.recordSource, $uiLanguage).label}
          variant={getRecordSourceLabel(session.recordSource, $uiLanguage).variant}
          compact
        />
      </div>
    </div>

    <div class="action-area">
      <div class="export-slot">
        <SessionExportDropdown sessionId={Number(session.id ?? 0)} disabled={!session.id} />
      </div>
      {#if canDelete}
        <button type="button" class="btn btn-danger" onclick={handleDeleteButton}>
          {t('删除', 'Delete')}
        </button>
      {:else}
        <Tooltip content={t('正在进行的会议不能被删除。', 'Meeting in progress, cannot be deleted.')}> 
          <button type="button" class="btn btn-secondary btn-disabled" disabled>
            {t('删除', 'Delete')}
          </button>
        </Tooltip>
      {/if}
    </div>
  </div>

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
      <p class="info-card-value">
        {#if session.endedAt}
          {formatDateTime(session.endedAt)}
        {:else}
          <StatusBadge label={t('进行中', 'In Progress')} variant="warning" compact />
        {/if}
      </p>
    </article>

    <article class="info-card">
      <p class="info-card-title">{t('时长', 'Duration')}</p>
      <p class="info-card-value">{getDurationText()}</p>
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
      <p class="info-card-title">{t('数据来源', 'Record Source')}</p>
      <p class="info-card-value">
        <StatusBadge
          label={getRecordSourceLabel(session.recordSource, $uiLanguage).label}
          variant={getRecordSourceLabel(session.recordSource, $uiLanguage).variant}
          compact
        />
      </p>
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
      <p class="info-card-title">{t('适用范围', 'Included Subgroups')}</p>
      <p class="info-card-value">{includedSubgroupsText}</p>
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

  <div class="summary-strip">
    <button
      type="button"
      class="stat-button {activeFilter === 'here' ? 'active' : ''}"
      onclick={() => handleFilterClick('here')}
      style="color: var(--haven-success); border-color: var(--haven-success-border);"
    >
      {t('到场', 'Here')}
      <span>{summaryStats.here}</span>
    </button>
    <button
      type="button"
      class="stat-button {activeFilter === 'late' ? 'active' : ''}"
      onclick={() => handleFilterClick('late')}
      style="color: var(--haven-warning); border-color: var(--haven-warning-border);"
    >
      {t('迟到', 'Late')}
      <span>{summaryStats.late}</span>
    </button>
    <button
      type="button"
      class="stat-button {activeFilter === 'leftEarly' ? 'active' : ''}"
      onclick={() => handleFilterClick('leftEarly')}
      style="color: var(--haven-danger); border-color: var(--haven-danger-border);"
    >
      {t('早退', 'Left')}
      <span>{summaryStats.left}</span>
    </button>
    <button
      type="button"
      class="stat-button {activeFilter === 'returned' ? 'active' : ''}"
      onclick={() => handleFilterClick('returned')}
      style="color: var(--haven-info); border-color: var(--haven-info-border);"
    >
      {t('返回', 'Returned')}
      <span>{summaryStats.returned}</span>
    </button>
    <button
      type="button"
      class="stat-button {activeFilter === 'missing' ? 'active' : ''}"
      onclick={() => handleFilterClick('missing')}
      style="color: var(--haven-text-muted); border-color: var(--haven-border);"
    >
      {t('缺席', 'Missing')}
      <span>{summaryStats.missing}</span>
    </button>
    <button
      type="button"
      class="stat-button {activeFilter === 'ignored' ? 'active' : ''}"
      onclick={() => handleFilterClick('ignored')}
      style="color: var(--haven-text-secondary); border-color: var(--haven-border);"
    >
      {t('不计入', 'Ignored')}
      <span>{summaryStats.ignored}</span>
    </button>
    <button
      type="button"
      class="stat-button {activeFilter === 'total' ? 'active' : ''}"
      onclick={() => handleFilterClick('total')}
      style="color: var(--haven-text); border-color: var(--haven-border);"
    >
      {t('总计', 'Total')}
      <span>{summaryStats.total}</span>
    </button>
  </div>
</section>

<style>
  .session-detail-header {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    margin-bottom: 1rem;
    color: var(--haven-text);
  }

  .header-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 1rem;
  }

  .title-area h3 {
    margin: 0;
    font-size: 1.25rem;
    font-weight: 700;
  }

  .badges {
    margin-top: 0.5rem;
    display: flex;
    gap: 0.5rem;
  }

  .action-area {
    display: flex;
    align-items: center;
    gap: 0.5rem;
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

  .summary-strip {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
  }

  .stat-button {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    padding: 8px 12px;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius);
    background: var(--haven-bg);
    font-size: 0.85rem;
    cursor: pointer;
    color: var(--haven-text);
  }

  .stat-button span {
    font-weight: 700;
  }

  .stat-button.active {
    box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.2);
  }

  .export-slot {
    display: inline-flex;
    gap: 0.5rem;
  }

  .btn-disabled {
    opacity: 0.45;
  }
</style>
