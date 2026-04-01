<script lang="ts">
  import { DateTime } from 'luxon';
  import type { SessionRecord, RaiseHandEntry, RaiseHandCapture } from '../../../lib/models';
  import { pickText, uiLanguage } from '../../../lib/i18n';
  import { resolveRaiseHandParticipantName } from '../../../lib/raise-hand-utils';
  import StatusBadge from '../../common/StatusBadge.svelte';

  let { session }: { session: SessionRecord } = $props();

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  let entries = $state<RaiseHandEntry[]>([]);
  let captures = $state<RaiseHandCapture[]>([]);

  $effect(() => {
    entries = session.raiseHandEntries ?? [];
    captures = session.raiseHandCaptures ?? [];
  });

  let sortedEntries = $derived.by(() =>
    [...entries].sort((left, right) => {
      if (right.receivedAt !== left.receivedAt) {
        return right.receivedAt - left.receivedAt;
      }
      return (right.sequence ?? 0) - (left.sequence ?? 0);
    })
  );

  let sortedCaptures = $derived.by(() =>
    [...captures].sort((left, right) => right.timestamp.localeCompare(left.timestamp))
  );

  function getRaiseHandEntryName(entry: RaiseHandEntry) {
    return resolveRaiseHandParticipantName({
      participantUUID: entry.participantUUID,
      raiseHandEntries: entries,
      participants: session.latestRoster ?? [],
      fallback: entry.screenName || 'Unknown',
    });
  }
</script>

<section class="raise-hand-tab">
  {#if sortedEntries.length === 0 && sortedCaptures.length === 0}
    <p class="empty-state">{t('此会议没有举手记录。', 'There are no raise hand records for this meeting.')}</p>
  {/if}

  <details class="section" open>
    <summary class="section-title">
      {t('举手动作记录', 'Raise Hand Action Log')} · {sortedEntries.length} {t('条', 'items')}
    </summary>

    {#if sortedEntries.length > 0}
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
            {#each sortedEntries as entry}
              <tr>
                <td class="event-time">{DateTime.fromISO(entry.timestamp).toFormat('HH:mm:ss')}</td>
                <td>{getRaiseHandEntryName(entry)}</td>
                <td>
                  <StatusBadge
                    label={entry.action === 'raise' ? t('举手', 'Raise') : t('放下', 'Lower')}
                    variant={entry.action === 'raise' ? 'success' : 'neutral'}
                  />
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {:else}
      <p>{t('此会议无举手动作记录。', 'No raise hand action records in this meeting.')}</p>
    {/if}
  </details>

  <details class="section" open>
    <summary class="section-title">
      {t('举手快照', 'Raise Hand Snapshots')} · {sortedCaptures.length} {t('次', 'times')}
    </summary>

    {#if sortedCaptures.length > 0}
      <div class="capture-stack">
        {#each sortedCaptures as capture}
          <details class="capture-card">
            <summary class="capture-summary">
              <span class="expand-indicator">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                  <path d="M6 4l4 4-4 4" />
                </svg>
              </span>
              <span>{DateTime.fromISO(capture.timestamp).toFormat('yyyy-LL-dd HH:mm:ss')}</span>
              <span>{capture.totalCount} {t('人举手', 'hands raised')}</span>
            </summary>

            {#if capture.screenNames.length > 0}
              <div class="screen-name-pills">
                {#each capture.screenNames as name}
                  <span class="pill">{name}</span>
                {/each}
              </div>
            {:else}
              <p class="empty-message">{t('此快照无举手人员。', 'No raised hands in this snapshot.')}</p>
            {/if}
          </details>
        {/each}
      </div>
    {:else}
      <p>{t('此会议无举手快照。', 'No raise hand snapshots in this meeting.')}</p>
    {/if}
  </details>
</section>

<style>
  .raise-hand-tab {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .section {
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    padding: 16px;
    background: var(--haven-surface);
  }

  .section-title {
    font-weight: 600;
    font-size: 20px;
    overflow-wrap: anywhere;
    color: var(--haven-text);
    cursor: pointer;
  }

  details > summary {
    cursor: pointer;
  }

  /* === Data Table (Design Guide compliant) === */
  .table-wrap {
    overflow: auto;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    box-shadow: var(--haven-shadow-sm);
    margin-top: 0.75rem;
  }

  table {
    width: 100%;
    border-collapse: collapse;
  }

  th {
    background: var(--haven-surface);
    position: sticky;
    top: 0;
    z-index: 2;
    font-size: 14px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.3px;
    color: var(--haven-text-secondary);
    padding: 14px 16px;
    text-align: left;
    border-bottom: 1px solid var(--haven-border);
  }

  td {
    padding: 14px 16px;
    text-align: left;
    border-bottom: 1px solid var(--haven-border);
    font-size: var(--haven-font-body-sm);
    color: var(--haven-text);
  }

  tbody tr:hover {
    background: var(--haven-primary-wash);
  }

  .event-time {
    white-space: nowrap;
  }

  .capture-stack {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    margin-top: 0.75rem;
  }

  .capture-card {
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    background: var(--haven-bg);
  }

  .capture-summary {
    cursor: pointer;
    display: flex;
    align-items: center;
    width: 100%;
    font-weight: 600;
    padding: 14px 16px;
    gap: 8px;
    color: var(--haven-text);
    font-size: var(--haven-font-body-sm);
  }

  .expand-indicator {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 20px;
    height: 20px;
    color: var(--haven-text-muted);
    transition: transform var(--haven-transition);
    flex-shrink: 0;
  }

  /* Rotate chevron when details is open */
  details[open] > .capture-summary > .expand-indicator {
    transform: rotate(90deg);
  }

  .screen-name-pills {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    padding: 12px 16px;
  }

  .pill {
    background: var(--haven-primary-tint);
    color: var(--haven-text);
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-pill);
    padding: 4px 12px;
    font-size: var(--haven-font-body-sm);
  }

  .empty-state,
  .empty-message {
    font-size: var(--haven-font-body-sm);
    color: var(--haven-text-muted);
    margin: 0.6rem 0;
  }
</style>
