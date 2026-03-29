<script lang="ts">
  import { activeSessionQuery, rosterPeopleQuery } from '../../../lib/repository';
  import { pickText, uiLanguage } from '../../../lib/i18n';
  import { getSessionModeLabel } from '../../../lib/session-labels';
  import Tooltip from '../../common/Tooltip.svelte';
  import AttendanceStatusSubview from './AttendanceStatusSubview.svelte';
  import AttendanceNameMatchingSubview from './AttendanceNameMatchingSubview.svelte';
  import AttendanceSettingsInfoSubview from './AttendanceSettingsInfoSubview.svelte';

  type AutoSubview = 'status' | 'matching' | 'settings';

  const activeSession = activeSessionQuery;
  const rosterPeople = rosterPeopleQuery;

  let activeSubview = $state<AutoSubview>('status');

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  let session = $derived($activeSession);
  let unmatchedCount = $derived.by(() => {
    const ids = new Set<string>();
    for (const row of session?.derivedRows ?? []) {
      if (row.matchStatus !== 'unmatched') {
        continue;
      }
      ids.add(row.sessionParticipantId || row.participantUUID || row.zoomName);
    }
    return ids.size;
  });
</script>

{#if session}
  <section class="attendance-shell">
    <nav class="subnav" aria-label={t('\u81ea\u52a8\u8003\u52e4\u5b50\u5bfc\u822a', 'Auto attendance sub navigation')}>
      <button
        type="button"
        class="subnav-item"
        class:is-active={activeSubview === 'status'}
        onclick={() => {
          activeSubview = 'status';
        }}
      >
        {t('\u72b6\u6001', 'Status')}
      </button>
      <button
        type="button"
        class="subnav-item"
        class:is-active={activeSubview === 'matching'}
        class:needs-attention={unmatchedCount > 0}
        onclick={() => {
          activeSubview = 'matching';
        }}
      >
        <span>{t('\u59d3\u540d\u5bf9\u7167', 'Name Matching')}</span>
        {#if unmatchedCount > 0}
          <span class="subnav-count">{unmatchedCount}</span>
        {/if}
      </button>
      <button
        type="button"
        class="subnav-item"
        class:is-active={activeSubview === 'settings'}
        onclick={() => {
          activeSubview = 'settings';
        }}
      >
        {t('\u8bbe\u7f6e\u4e0e\u4fe1\u606f', 'Settings & Info')}
      </button>
    </nav>

    <div class="subview-shell">
      {#if activeSubview === 'status'}
        <AttendanceStatusSubview />
      {:else if activeSubview === 'matching'}
        <AttendanceNameMatchingSubview />
      {:else}
        <AttendanceSettingsInfoSubview />
      {/if}
    </div>
  </section>
{:else}
  <div class="empty-state">
    <p>{t('\u5f53\u524d\u8fd8\u6ca1\u6709\u6b63\u5728\u8fdb\u884c\u7684\u4f1a\u8bae\u8bb0\u5f55\u3002', 'There is no active meeting record yet.')}</p>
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

 

  .status-header-copy strong {
    font-size: 14px;
    font-weight: 600;
    color: var(--haven-text);
  }

  .status-header-label {
    font-size: 12px;
    font-weight: 600;
    color: var(--haven-text-secondary);
  }



  .subnav {
    display: flex;
    gap: 0;
    /* overflow-x: auto; */
    border-bottom: 1px solid var(--haven-border);
    margin-bottom: 2px;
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

  .subview-shell {
    min-width: 0;
  }

  .mode-toggle-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 26px;
    padding: 4px 10px;
    border-radius: var(--haven-radius-sm);
    border: 1px solid var(--haven-border);
    background: var(--haven-bg);
    color: var(--haven-text-secondary);
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    transition: background var(--haven-transition), border-color var(--haven-transition), color var(--haven-transition);
  }

  .mode-toggle-btn:hover:not(:disabled) {
    border-color: var(--haven-primary);
    color: var(--haven-primary);
    background: var(--haven-primary-wash);
  }

  .mode-toggle-btn:focus-visible,
  .subnav-item:focus-visible {
    outline: 2px solid var(--haven-primary);
    outline-offset: 2px;
  }

  .mode-toggle-btn:disabled,
  .subnav-item:disabled {
    opacity: 0.45;
    cursor: not-allowed;
    pointer-events: none;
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

