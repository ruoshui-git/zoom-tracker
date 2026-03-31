<script lang="ts">
  import type { SessionRecord } from '../../../lib/models';
  import { pickText, uiLanguage } from '../../../lib/i18n';
  import {
    getSessionModeLabel,
    getRecordSourceLabel,
  } from '../../../lib/session-labels';
  import StatusBadge from '../../common/StatusBadge.svelte';
  import Tooltip from '../../common/Tooltip.svelte';
  import SessionExportDropdown from './SessionExportDropdown.svelte';

  let { session, onDelete, canDelete = false }: {
    session: SessionRecord;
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
        />
        <StatusBadge
          label={getRecordSourceLabel(session.recordSource, $uiLanguage).label}
          variant={getRecordSourceLabel(session.recordSource, $uiLanguage).variant}
        />
      </div>
    </div>

    <div class="action-area">
      <div class="export-slot">
        <SessionExportDropdown sessionId={Number(session.id ?? 0)} disabled={!session.id} />
      </div>
      {#if canDelete}
        <button type="button" class="header-action-button header-action-danger" onclick={handleDeleteButton}>
          {t('删除', 'Delete')}
        </button>
      {:else}
        <Tooltip content={t('正在进行的会议不能被删除。', 'Meeting in progress, cannot be deleted.')}> 
          <button type="button" class="header-action-button header-action-disabled" disabled>
            {t('删除', 'Delete')}
          </button>
        </Tooltip>
      {/if}
    </div>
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
    font-size: var(--haven-font-h3);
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
    gap: 0.75rem;
  }

  .header-action-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    padding: 10px 18px;
    border: 1.5px solid var(--haven-border);
    border-radius: var(--haven-radius);
    background: var(--haven-bg);
    font-size: var(--haven-font-body-sm);
    font-weight: 600;
    cursor: pointer;
    transition: background var(--haven-transition), color var(--haven-transition), border-color var(--haven-transition);
  }

  .header-action-danger {
    color: var(--haven-danger);
    border-color: var(--haven-danger-border);
    background: var(--haven-danger-bg);
  }

  .header-action-danger:hover {
    background: var(--haven-danger);
    border-color: var(--haven-danger);
    color: var(--haven-bg);
  }

  .export-slot {
    display: inline-flex;
    gap: 0.5rem;
  }

  .header-action-disabled {
    opacity: 0.45;
    color: var(--haven-text-muted);
    cursor: not-allowed;
  }
</style>
