<script lang="ts">
  import { DateTime } from 'luxon';
  import type {
    RaiseHandCapture,
    RaiseHandEntry,
    ZoomParticipantRecord,
  } from '../../lib/models';
  import { pickText, uiLanguage } from '../../lib/i18n';
  import { buildPinyin } from '../../lib/name-utils';

  type RaiseHandPanelProps = {
    raiseHandEntries: RaiseHandEntry[];
    raiseHandCaptures: RaiseHandCapture[];
    isBusy?: boolean;
    onCapture: () => Promise<void>;
    participants?: ZoomParticipantRecord[];
  };

  let {
    raiseHandEntries = [],
    raiseHandCaptures = [],
    isBusy = false,
    onCapture,
    participants = [],
  }: RaiseHandPanelProps = $props();

  let isCurrentOpen = $state(true);
  let isHistoryOpen = $state(true);
  let isCapturesOpen = $state(true);
  let historySearch = $state('');
  let expandedCaptureId = $state<string | null>(null);
  let previousCaptureCount = $state(0);
  let previousLatestCaptureId = $state<string | null>(null);

  // Auto-open captures panel and expand latest capture when new capture is added
  $effect(() => {
    const latestCaptureId = sortedCaptures[0]?.id ?? null;
    const captureCount = sortedCaptures.length;

    if (
      captureCount > previousCaptureCount ||
      (latestCaptureId && latestCaptureId !== previousLatestCaptureId)
    ) {
      // New capture detected - open panel and expand the latest capture
      isCapturesOpen = true;
      expandedCaptureId = latestCaptureId;
      console.log(
        '[RaiseHandPanel] Auto-expanded latest capture:',
        latestCaptureId
      );
    }

    previousCaptureCount = captureCount;
    previousLatestCaptureId = latestCaptureId;
  });

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  // Compute active hands (raised but not lowered)
  const activeHands = $derived.by(() => {
    const activeMap = new Map<string, RaiseHandEntry>();

    for (const entry of raiseHandEntries) {
      if (entry.action === 'raise') {
        activeMap.set(entry.participantUUID, entry);
      } else if (entry.action === 'lower') {
        activeMap.delete(entry.participantUUID);
      }
    }

    // Sort by receivedAt (ms precision) for accurate ordering, fallback to sequence then timestamp
    return Array.from(activeMap.values()).sort((a, b) => {
      // Primary: receivedAt (milliseconds precision - most accurate)
      const receivedA = a.receivedAt ?? 0;
      const receivedB = b.receivedAt ?? 0;
      if (receivedA !== receivedB) return receivedA - receivedB;

      // Secondary: sequence number
      const seqA = a.sequence ?? 0;
      const seqB = b.sequence ?? 0;
      if (seqA !== seqB) return seqA - seqB;

      // Tertiary: timestamp (seconds precision - least accurate)
      return a.timestamp.localeCompare(b.timestamp);
    });
  });

  // Captures in reverse chronological order (newest first)
  const sortedCaptures = $derived.by(() => {
    return [...raiseHandCaptures].sort((a, b) =>
      b.timestamp.localeCompare(a.timestamp)
    );
  });

  // Filtered history - sorted by receivedAt (most accurate), then sequence, then timestamp
  const filteredHistory = $derived.by(() => {
    const normalizedSearch = historySearch.trim().toLowerCase();

    const filtered = raiseHandEntries.filter((entry) => {
      if (!normalizedSearch) return true;
      const nameLower = entry.screenName.toLowerCase();
      const pinyin = buildPinyin(entry.screenName).toLowerCase();
      return (
        nameLower.includes(normalizedSearch) ||
        pinyin.includes(normalizedSearch)
      );
    });

    // Sort by receivedAt first (ms precision), then sequence, then timestamp (newest first)
    return filtered.sort((a, b) => {
      // Primary: receivedAt (milliseconds precision - most accurate)
      const receivedA = a.receivedAt ?? 0;
      const receivedB = b.receivedAt ?? 0;
      if (receivedA !== receivedB) return receivedB - receivedA; // Newest first

      // Secondary: sequence number (higher = newer)
      const seqA = a.sequence ?? -1;
      const seqB = b.sequence ?? -1;
      if (seqA !== seqB) return seqB - seqA;

      // Tertiary: timestamp (seconds precision - least accurate)
      return b.timestamp.localeCompare(a.timestamp);
    });
  });

  // Lookup participant name from current roster for lower hand events
  function lookupParticipantName(uuid: string, timestamp: string): string {
    // First try to find in current participants
    const currentParticipant = participants.find(
      (p) => p.participantUUID === uuid
    );
    if (currentParticipant) {
      return currentParticipant.screenName;
    }

    // Try to find from historical entries (raise events have names)
    const raiseEntry = raiseHandEntries.find(
      (e) =>
        e.participantUUID === uuid &&
        e.action === 'raise' &&
        e.screenName !== 'Unknown'
    );
    if (raiseEntry) {
      return raiseEntry.screenName;
    }

    return 'Unknown';
  }

  function formatTime(timestamp: string) {
    return DateTime.fromISO(timestamp).toFormat('HH:mm:ss');
  }

  function clearHistoryFilter() {
    historySearch = '';
  }
</script>

<!-- Section A: Current Hand Raises -->
<details class="subpanel" bind:open={isCurrentOpen}>
  <summary class="generic-summary">
    <div>
      <h3>{t('当前举手', 'Current Hand Raises')}</h3>
      <span>{activeHands.length} {t('人', 'people')}</span>
    </div>
    <button
      type="button"
      class="capture-button"
      onclick={(e) => {
        e.stopPropagation();
        void onCapture?.();
      }}
      disabled={isBusy || activeHands.length === 0}
    >
      {t('捕捉举手人员列表', 'Capture Raise Hand List')}
    </button>
  </summary>

  {#if activeHands.length > 0}
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>{t('时间', 'Time')}</th>
            <th>{t('姓名', 'Name')}</th>
          </tr>
        </thead>
        <tbody>
          {#each activeHands as entry}
            <tr>
              <td>{formatTime(entry.timestamp)}</td>
              <td>{entry.screenName}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {:else}
    <p class="empty-note">
      {t('当前没有人举手。', 'No one has raised their hand.')}
    </p>
  {/if}
</details>

<!-- Section B: Raise/Lower History -->
<details class="subpanel" bind:open={isHistoryOpen}>
  <summary class="generic-summary">
    <div>
      <h3>{t('举手历史', 'Raise/Lower History')}</h3>
      <span
        >{filteredHistory.length} / {raiseHandEntries.length}
        {t('条记录', 'records')}</span
      >
    </div>
  </summary>

  <div class="filters">
    <input
      type="text"
      class="search-input"
      placeholder={t('搜索姓名/拼音...', 'Search by name/pinyin...')}
      bind:value={historySearch}
    />
    {#if historySearch}
      <button type="button" class="clear-filters" onclick={clearHistoryFilter}>
        {t('清除', 'Clear')}
      </button>
    {/if}
  </div>

  {#if filteredHistory.length > 0}
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>{t('时间', 'Time')}</th>
            <th>{t('姓名', 'Name')}</th>
            <th>{t('状态', 'Status')}</th>
          </tr>
        </thead>
        <tbody>
          {#each filteredHistory as entry}
            <tr class={entry.action}>
              <td>{formatTime(entry.timestamp)}</td>
              <td
                >{entry.action === 'lower'
                  ? lookupParticipantName(
                      entry.participantUUID,
                      entry.timestamp
                    )
                  : entry.screenName}</td
              >
              <td>
                <span class="status-badge {entry.action}">
                  {entry.action === 'raise'
                    ? t('举手', 'Raised')
                    : t('放下', 'Lowered')}
                </span>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {:else}
    <p class="empty-note">
      {raiseHandEntries.length === 0
        ? t('暂无举手历史记录。', 'No raise hand history yet.')
        : t('没有符合搜索条件的记录。', 'No records matching your search.')}
    </p>
  {/if}
</details>

<!-- Section C: Captured Snapshots -->
<details class="subpanel" bind:open={isCapturesOpen}>
  <summary class="generic-summary">
    <div>
      <h3>{t('捕捉举手列表', 'Captured Raise Hand Lists')}</h3>
      <span>{sortedCaptures.length} {t('次', 'captures')}</span>
    </div>
  </summary>

  {#if sortedCaptures.length > 0}
    <div class="capture-list">
      {#each sortedCaptures as capture (capture.id)}
        <details class="capture-item" open={expandedCaptureId === capture.id}>
          <summary class="capture-summary">
            <div>
              <strong>{formatTime(capture.timestamp)}</strong>
              <span
                >{capture.totalCount} {t('人举手', 'people raised hands')}</span
              >
            </div>
          </summary>
          <ul class="capture-names">
            {#each capture.screenNames as name}
              <li>{name}</li>
            {/each}
          </ul>
        </details>
      {/each}
    </div>
  {:else}
    <p class="empty-note">
      {t('尚未捕捉举手列表。', 'No raise hand lists captured yet.')}
    </p>
  {/if}
</details>

<style>
  .raise-hand-panel {
    margin-top: 1rem;
    padding: 1rem;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    background: var(--haven-bg);
  }

  .panel-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 1rem;
  }
  
  .subpanel {
    margin-top: 0.75rem;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    background: var(--haven-bg);
    overflow: hidden;
  }

  .subpanel summary {
    cursor: pointer;
    list-style: none;
  }

  .subpanel summary::-webkit-details-marker {
    display: none;
  }

  .generic-summary {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 0.75rem;
    flex-wrap: wrap;
    padding: 8px 14px;
    background: var(--haven-surface);
    transition: background var(--haven-transition);
  }

  .generic-summary h3 {
    margin: 0;
    font-size: 16px;
    font-weight: 600;
    color: var(--haven-text);
  }

  .generic-summary span {
    font-size: 12px;
    color: var(--haven-primary);
    background: var(--haven-primary-tint);
    border-radius: var(--haven-radius-pill);
    padding: 2px 8px;
  }

  .subpanel > summary::after {
    content: '▸';
    color: var(--haven-text-muted);
    font-size: 1.5rem;
    transition: transform var(--haven-transition);
  }

  .subpanel[open] > summary::after {
    transform: rotate(90deg);
  }

  .table-wrap {
    margin-top: 0.75rem;
    overflow: auto;
    max-height: 200px;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius);
  }

  table {
    width: 100%;
    border-collapse: collapse;
    table-layout: fixed;
    font-size: 14px;
    background: var(--haven-bg);
    color: var(--haven-text);
  }

  th,
  td {
    padding: 6px;
    text-align: left;
    border-bottom: 1px solid var(--haven-border);
    color: var(--haven-text);
  }

  th {
    background: var(--haven-surface);
    white-space: normal;
    font-size: 12px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.3px;
    color: var(--haven-text-secondary);
    position: sticky;
    top: 0;
  }

  tbody tr:last-child td {
    border-bottom: none;
  }

  tbody tr.raise:hover {
    background: var(--haven-success-bg);
  }

  tbody tr.lower:hover {
    background: var(--haven-danger-bg);
  }

  .status-badge {
    display: inline-block;
    padding: 0.2rem 0.5rem;
    border-radius: var(--haven-radius-pill);
    font-size: 0.75rem;
    font-weight: 500;
  }

  .status-badge.raise {
    background: var(--haven-success-bg);
    color: var(--haven-success);
  }

  .status-badge.raise::before {
    content: '✋ ';
    color: var(--haven-warning);
  }

  .status-badge.lower {
    background: var(--haven-danger-bg);
    color: var(--haven-danger);
  }

  .filters {
    display: flex;
    gap: 0.5rem;
    margin: 0.75rem 0;
    align-items: center;
  }

  .search-input {
    flex: 1;
    min-width: 140px;
    padding: 10px 14px;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-sm);
    font-size: 13px;
    color: var(--haven-text);
    background: var(--haven-bg);
  }

  .search-input:focus {
    border-color: var(--haven-primary);
    box-shadow: 0 0 0 3px rgba(30, 58, 95, 0.12);
    outline: none;
  }

  .clear-filters {
    padding: 0.4rem 0.75rem;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-sm);
    background: var(--haven-bg);
    color: var(--haven-text-secondary);
    font-size: 0.8rem;
    cursor: pointer;
    transition: all var(--haven-transition);
  }

  .clear-filters:hover {
    background: var(--haven-primary-wash);
    border-color: var(--haven-primary);
  }

  .capture-button {
    padding: 8px 16px;
    border: 1px solid var(--haven-primary);
    border-radius: var(--haven-radius);
    background: var(--haven-primary);
    color: var(--haven-bg);
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    transition: all var(--haven-transition);
  }

  .capture-button:hover:not(:disabled) {
    background: var(--haven-primary-hover);
    border-color: var(--haven-primary-hover);
  }

  .capture-button:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .capture-list {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    margin-top: 0.75rem;
  }

  .capture-item {
    margin-left: 0.5rem;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius);
    background: var(--haven-surface);
  }

  .capture-item summary {
    cursor: pointer;
    list-style: none;
    padding: 0.5rem 0.75rem;
  }

  .capture-item summary::-webkit-details-marker {
    display: none;
  }

  .capture-item > summary::after {
    content: '▸';
    color: var(--haven-text-muted);
    font-size: 1.2rem;
    transition: transform var(--haven-transition);
  }

  .capture-item[open] > summary::after {
    transform: rotate(90deg);
  }

  .capture-summary {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .capture-summary div {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
  }

  .capture-summary strong {
    font-size: 0.875rem;
    color: var(--haven-text);
  }

  .capture-summary span {
    font-size: 0.8rem;
    color: var(--haven-text-muted);
  }

  .capture-names {
    list-style: none;
    margin: 0;
    padding: 0.5rem 0.75rem 0.75rem;
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
  }

  .capture-names li {
    padding: 0.25rem 0.5rem;
    background: var(--haven-bg);
    border: 1px solid var(--haven-border);
    border-radius: 4px;
    font-size: 0.85rem;
    color: var(--haven-text-secondary);
  }

  .empty-note {
    margin: 0.75rem 0 0;
    padding: 1rem;
    text-align: center;
    color: var(--haven-text-muted);
    font-size: 0.875rem;
  }
</style>
