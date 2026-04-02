<script lang="ts">
  import { DateTime } from 'luxon';
  import type { MatchStatus, SnapshotParticipant } from '../../../lib/models';
  import { activeSessionQuery } from '../../../lib/repository';
  import { pickText, uiLanguage } from '../../../lib/i18n-core';
  import { toast } from '../../../stores/toast';
  import {
    getMatchStatusLabel,
    getParticipantLocationLabel,
  } from '../../../lib/session-labels';
  import { takeManualSnapshotAction } from '../meeting-runtime';

  const activeSession = activeSessionQuery;

  let isBusy = $state(false);
  let expandedSnapshotIds = $state<string[]>([]);
  let previousSnapshotCount = $state(0);
  let previousLatestSnapshotId = $state<string | null>(null);

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  let session = $derived($activeSession);
  let sortedSnapshots = $derived.by(() =>
    [...(session?.manualSnapshots ?? [])].sort((left, right) =>
      right.timestamp.localeCompare(left.timestamp)
    )
  );

  function formatSnapshotParticipant(participant: SnapshotParticipant) {
    return (
      participant.screenName +
      (participant.matchedCanonicalName && participant.matchedCanonicalName !== participant.screenName
        ? ` (${participant.matchedCanonicalName})`
        : '')
    );
  }

  function getSnapshotMatchLabel(participant: SnapshotParticipant) {
    return getMatchStatusLabel(
      participant.matchStatus as MatchStatus,
      $uiLanguage
    );
  }

  function formatSnapshotTime(value: string) {
    return DateTime.fromISO(value).toFormat('yyyy-LL-dd HH:mm:ss');
  }

  function isSnapshotExpanded(snapshotId: string) {
    return expandedSnapshotIds.includes(snapshotId);
  }

  function expandOnlySnapshot(snapshotId: string | null) {
    expandedSnapshotIds = snapshotId ? [snapshotId] : [];
  }

  function expandAllSnapshots() {
    expandedSnapshotIds = sortedSnapshots.map((snapshot) => snapshot.id);
  }

  function collapseAllSnapshots() {
    expandedSnapshotIds = [];
  }

  function handleSnapshotToggle(snapshotId: string, isOpen: boolean) {
    if (isOpen) {
      if (!expandedSnapshotIds.includes(snapshotId)) {
        expandedSnapshotIds = [...expandedSnapshotIds, snapshotId];
      }
      return;
    }

    expandedSnapshotIds = expandedSnapshotIds.filter((id) => id !== snapshotId);
  }

  $effect(() => {
    const latestSnapshotId = session?.manualSnapshots.at(-1)?.id ?? null;
    const snapshotCount = session?.manualSnapshots.length ?? 0;

    if (
      snapshotCount > previousSnapshotCount ||
      (latestSnapshotId && latestSnapshotId !== previousLatestSnapshotId)
    ) {
      expandOnlySnapshot(latestSnapshotId);
    }

    previousSnapshotCount = snapshotCount;
    previousLatestSnapshotId = latestSnapshotId;
  });

  $effect(() => {
    const availableSnapshotIds = new Set(sortedSnapshots.map((snapshot) => snapshot.id));
    const nextExpandedSnapshotIds = expandedSnapshotIds.filter((id) => availableSnapshotIds.has(id));
    if (nextExpandedSnapshotIds.length !== expandedSnapshotIds.length) {
      expandedSnapshotIds = nextExpandedSnapshotIds;
    }
  });

  async function handleTakeManualSnapshot() {
    isBusy = true;
    try {
      await takeManualSnapshotAction();
    } catch (error) {
      console.error(error);
      toast.error(
        `${t('捕捉失败：', 'Capture failed: ')}${
          error instanceof Error ? error.message : String(error)
        }`
      );
    } finally {
      isBusy = false;
    }
  }
</script>

{#if session}
  <section class="panel-shell">
    <div class="panel-header">
      <p class="panel-copy">{t('用于捕捉和回看手动考勤记录。', 'Capture and review manual attendance records.')}</p>
      <div class="panel-actions">
        <button
          type="button"
          class="panel-action-btn"
          onclick={expandAllSnapshots}
          disabled={sortedSnapshots.length === 0}
        >
          {t('全部展开', 'Expand All')}
        </button>
        <button
          type="button"
          class="panel-action-btn"
          onclick={collapseAllSnapshots}
          disabled={sortedSnapshots.length === 0}
        >
          {t('全部折叠', 'Collapse All')}
        </button>
        <button
          type="button"
          class="capture-btn"
          onclick={handleTakeManualSnapshot}
          disabled={isBusy}
        >
          {t('捕捉当前名单', 'Capture Attendance')}
        </button>
      </div>
    </div>

    <div class="capture-result-bar">
      <span class="capture-count-text">
        {t('已捕捉', 'Captured')} <strong>{sortedSnapshots.length}</strong> {t('次', 'times')}
      </span>
    </div>

    {#if sortedSnapshots.length > 0}
      <div class="snapshot-list">
        {#each sortedSnapshots as snapshot}
          <details
            class="snapshot-item"
            open={isSnapshotExpanded(snapshot.id)}
            ontoggle={(event) =>
              handleSnapshotToggle(
                snapshot.id,
                (event.currentTarget as HTMLDetailsElement).open
              )}
          >
            <summary class="snapshot-summary">
              <div>
                <strong>{formatSnapshotTime(snapshot.timestamp)}</strong>
                <span
                  >{t('共', 'Total')}
                  {snapshot.participants.length}
                  {t('人', 'participants')}</span
                >
              </div>
            </summary>

            <div class="snapshot-table-shell">
              <div class="snapshot-table-wrap">
                <table>
                  <colgroup>
                    <col class="snapshot-col-index" />
                    <col class="snapshot-col-name" />
                    <col class="snapshot-col-location" />
                  </colgroup>
                  <thead>
                    <tr>
                      <th scope="col">#</th>
                      <th scope="col">{t('姓名', 'Name')}</th>
                      <th scope="col">{t('位置', 'Location')}</th>
                      <!-- <th scope="col">{t('匹配状态', 'Match Status')}</th> -->
                      <!-- <th scope="col">{t('参与者 ID', 'Participant ID')}</th> -->
                    </tr>
                  </thead>
                  <tbody>
                    {#each snapshot.participants as participant, index}
                      <tr>
                        <td>{index + 1}</td>
                        <td>{formatSnapshotParticipant(participant)}</td>
                        <td
                          >{getParticipantLocationLabel(
                            participant.location,
                            $uiLanguage
                          )}</td
                        >
                        <!-- <td>{getSnapshotMatchLabel(participant)}</td> -->
                        <!-- <td>{participant.participantUUID}</td> -->
                      </tr>
                    {/each}
                  </tbody>
                </table>
              </div>
            </div>
          </details>
        {/each}
      </div>
    {:else}
      <p class="empty-note">
        {t('暂无手动考勤记录。', 'No manual attendance records yet.')}
      </p>
    {/if}
  </section>
{:else}
  <div class="empty-state">
    <p>
      {t(
        '当前还没有正在进行的考勤记录。',
        'There is no active attendance record yet.'
      )}
    </p>
  </div>
{/if}

<style>
  .panel-shell {
    margin-top: 0;
    padding: 0;
    border: none;
    border-radius: 0;
    background: transparent;
    color: var(--haven-text);
  }

  .panel-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .panel-actions {
    display: flex;
    align-items: center;
    gap: 4px;
    flex-wrap: wrap;
  }

  .panel-copy {
    margin: 0;
    font-size: 13px;
    color: var(--haven-text-muted);
  }

  .capture-result-bar {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 6px 0 0;
  }

  .capture-count-text {
    font-size: 14px;
    color: var(--haven-text-muted);
    font-weight: 500;
  }

  .capture-count-text strong {
    font-size: 14px;
    font-weight: 600;
    color: var(--haven-primary);
  }

  .snapshot-list {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
    margin: 0.65rem 0 0;
  }

  .snapshot-item {
    border-radius: var(--haven-radius-lg);
    background: var(--haven-bg);
    border: 1px solid var(--haven-border);
    color: var(--haven-text);
  }

  .snapshot-item summary {
    cursor: pointer;
    list-style: none;
  }

  .snapshot-item summary::-webkit-details-marker {
    display: none;
  }

  .snapshot-item > summary::after {
    content: '▸';
    color: var(--haven-text-muted);
    font-size: 1.5rem;
    transition: transform 0.15s ease;
  }

  .snapshot-item[open] > summary::after {
    transform: rotate(90deg);
  }

  .snapshot-summary {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 1rem;
    padding: 0.75rem;
  }

  .snapshot-summary div {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
  }

  .snapshot-summary strong,
  .snapshot-summary span {
    margin: 0;
  }

  .snapshot-summary strong {
    font-size: 13px;
    font-weight: 600;
    color: var(--haven-text);
  }

  .snapshot-summary span {
    font-size: 12px;
    color: var(--haven-text-muted);
  }

  .snapshot-table-shell {
    padding: 0 0.75rem 0.75rem;
  }

  .snapshot-table-wrap {
    max-height: 20rem;
    overflow: auto;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius);
  }

  table {
    width: 100%;
    border-collapse: collapse;
    background: var(--haven-bg);
    table-layout: fixed;
    font-size: 14px;
  }

  .snapshot-col-index {
    width: 8ch;
  }

  .snapshot-col-name {
    width: auto;
  }

  .snapshot-col-location {
    width: 9ch;
  }

  th,
  td {
    border: 1px solid var(--haven-border);
    padding: 6px;
    vertical-align: top;
    text-align: left;
  }

  th {
    background: var(--haven-surface);
    white-space: normal;
    font-size: 12px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.3px;
    color: var(--haven-text-secondary);
  }

  td {
    word-break: break-word;
  }

  th:first-child,
  td:first-child {
    white-space: nowrap;
  }

  td:nth-child(2) {
    white-space: normal;
  }

  .panel-action-btn,
  .capture-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 30px;
    padding: 7px 14px;
    border-radius: var(--haven-radius);
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
    transition: background var(--haven-transition), border-color var(--haven-transition), color var(--haven-transition);
  }

  .panel-action-btn {
    border: 1.5px solid var(--haven-border);
    background: var(--haven-bg);
    color: var(--haven-text-secondary);
  }

  .panel-action-btn:hover:not(:disabled) {
    background: var(--haven-primary-wash);
    color: var(--haven-primary);
  }

  .capture-btn {
    border: 1.5px solid var(--haven-primary);
    background: var(--haven-primary);
    color: var(--haven-bg);
  }

  .capture-btn:hover:not(:disabled) {
    background: var(--haven-primary-hover);
    border-color: var(--haven-primary-hover);
  }

  .panel-action-btn:focus-visible,
  .capture-btn:focus-visible {
    outline: 2px solid var(--haven-primary);
    outline-offset: 2px;
  }

  .panel-action-btn:disabled,
  .capture-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
    pointer-events: none;
  }

  .empty-note,
  .empty-state {
    padding: 1rem;
    color: var(--haven-text-muted);
    font-size: 14px;
  }

  .empty-state {
    margin-top: 1rem;
    border-radius: var(--haven-radius-lg);
    border: 1px dashed var(--haven-border);
    background: var(--haven-bg);
  }
</style>
