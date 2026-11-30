<script lang="ts">
  import {  router, replace } from 'svelte-spa-router';
  import { activeSessionQuery, aliasMappingsQuery, rosterPeopleQuery } from '../../../lib/repository';
  import { pickText, uiLanguage } from '../../../lib/i18n-core';
  import { getSessionModeLabel } from '../../../lib/session-labels';
  import Tooltip from '../../common/Tooltip.svelte';
  import AttendanceStatusSubview from './AttendanceStatusSubview.svelte';
  import AttendanceNameMatchingSubview from './AttendanceNameMatchingSubview.svelte';
  import AttendanceSettingsInfoSubview from './AttendanceSettingsInfoSubview.svelte';
  import NameChangeLogSubview from './NameChangeLogSubview.svelte';
  import { getNameChangeReviewParticipantIds } from '../../../lib/session-engine';

  type AutoSubview = 'status' | 'matching' | 'settings' | 'nameChanges';

  const activeSession = activeSessionQuery;
  const rosterPeople = rosterPeopleQuery;
  const aliasMappings = aliasMappingsQuery;

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  let session = $derived($activeSession);
  
  // Derive active subview from current location
  let activeSubview = $derived.by(() => {
    const path = router.location.split('/').pop() || '';
    
    if (path === 'matching') return 'matching';
    if (path === 'settings') return 'settings';
    if (path === 'name-changes') return 'nameChanges';
    return 'status';
  });

  let unmatchedCount = $derived.by(() => {
    const currentSession = session;
    if (!currentSession) {
      return 0;
    }

    const pendingParticipantIds = new Set(
      (currentSession.derivedRows ?? [])
        .filter((row) => row.matchStatus === 'unmatched' && Boolean(row.sessionParticipantId))
        .map((row) => row.sessionParticipantId as string)
    );

    const decisions = currentSession.reconciliationDecisions || [];
    const blockedActions = new Set([
      'match',
      'guest',
      'split',
      'name_change_keep_match',
    ]);
    for (const decision of decisions) {
      if (blockedActions.has(decision.action)) {
        pendingParticipantIds.delete(decision.sessionParticipantId);
      }
    }

    const nameChangeIds = getNameChangeReviewParticipantIds(
      currentSession,
      $rosterPeople ?? [],
      $aliasMappings ?? []
    );
    return new Set([...pendingParticipantIds, ...nameChangeIds]).size;
  });

  let nameChangeCount = $derived((session?.nameChangeEvents ?? []).length);

  function handleSubviewChange(subview: AutoSubview) {
    if (subview === 'status') {
      replace('/tracker/status');
    } else if (subview === 'matching') {
      replace('/tracker/status/matching');
    } else if (subview === 'nameChanges') {
      replace('/tracker/status/name-changes');
    } else {
      replace('/tracker/status/settings');
    }
  }
</script>

{#if session}
  <section class="attendance-shell">
    <nav class="subnav" aria-label={t('自动考勤子导航', 'Auto attendance sub navigation')}>
      <button
        type="button"
        class="subnav-item"
        class:is-active={activeSubview === 'status'}
        onclick={() => handleSubviewChange('status')}
      >
        {t('状态', 'Status')}
      </button>
      {#if session.mode === 'roster'}
        <button
          type="button"
          class="subnav-item"
          class:is-active={activeSubview === 'matching'}
          class:needs-attention={unmatchedCount > 0}
          onclick={() => handleSubviewChange('matching')}
        >
          <span>{t('昵称匹配', 'Name Matching')}</span>
          {#if unmatchedCount > 0}
            <span class="subnav-count">{unmatchedCount}</span>
          {/if}
        </button>
      {/if}
      <button
        type="button"
        class="subnav-item"
        class:is-active={activeSubview === 'nameChanges'}
        onclick={() => handleSubviewChange('nameChanges')}
      >
        <span>{t('改名记录', 'Name Changes')}</span>
        {#if nameChangeCount > 0}
          <span class="subnav-count-muted">{nameChangeCount}</span>
        {/if}
      </button>
      <button
        type="button"
        class="subnav-item"
        class:is-active={activeSubview === 'settings'}
        onclick={() => handleSubviewChange('settings')}
      >
        {t('设置与信息', 'Settings & Info')}
      </button>
    </nav>

    <div class="subview-shell">
      {#if activeSubview === 'status'}
        <AttendanceStatusSubview />
      {:else if activeSubview === 'matching'}
        <AttendanceNameMatchingSubview />
      {:else if activeSubview === 'nameChanges'}
        <NameChangeLogSubview />
      {:else}
        <AttendanceSettingsInfoSubview />
      {/if}
    </div>
  </section>
{:else}
  <div class="empty-state">
    <p>{t('当前还没有正在进行的考勤记录。', 'There is no active attendance record yet.')}</p>
  </div>
{/if}

<style>
  .attendance-shell {
    padding: 8px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    color: var(--haven-text);
  }

  .subnav {
    display: flex;
    gap: 0;
    overflow-x: auto;
    overflow-y: hidden;
    padding-bottom: 2px;
    border-bottom: 1px solid var(--haven-border);
    margin-bottom: 2px;
    scrollbar-width: thin;
  }

  .subnav-item {
    font-family: inherit;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 30px;
    padding: 6px 12px;
    border: none;
    border-bottom: 2px solid transparent;
    margin-bottom: -1px;
    background: transparent;
    color: var(--haven-text-muted);
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    white-space: nowrap;
    transition: color var(--haven-transition), border-color var(--haven-transition);
  }

  .subnav-item:hover {
    color: var(--haven-text-secondary);
  }

  .subnav-item.is-active {
    background: transparent;
    border-bottom-color: var(--haven-primary);
    color: var(--haven-primary);
    font-weight: 600;
  }

  .subnav-item.needs-attention {
    border-bottom-color: transparent;
    color: var(--haven-warning);
  }

  .subnav-item.needs-attention.is-active {
    background: transparent;
    border-bottom-color: var(--haven-warning);
    color: var(--haven-warning);
  }

  .subnav-count {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 20px;
    height: 20px;
    padding: 0 6px;
    border-radius: var(--haven-radius-pill);
    background: var(--haven-warning);
    color: var(--haven-bg);
    font-size: 12px;
    font-weight: 700;
    line-height: 1;
  }

  .subnav-count-muted {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 20px;
    height: 20px;
    padding: 0 6px;
    border-radius: var(--haven-radius-pill);
    background: var(--haven-primary-tint);
    color: var(--haven-primary);
    font-size: 12px;
    font-weight: 700;
    line-height: 1;
  }

  .subview-shell {
    min-width: 0;
  }

  .empty-state {
    padding: 12px;
    margin: 8px;
    border-radius: var(--haven-radius-lg);
    border: 1px dashed var(--haven-border);
    background: var(--haven-bg);
    color: var(--haven-text-muted);
    font-size: 14px;
  }
</style>

