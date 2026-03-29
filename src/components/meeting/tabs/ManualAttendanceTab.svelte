<script lang="ts">
  import { DateTime } from 'luxon';
  import type { MatchStatus, SnapshotParticipant } from '../../../lib/models';
  import { activeSessionQuery } from '../../../lib/repository';
  import { pickText, uiLanguage } from '../../../lib/i18n';
  import { toast } from '../../../stores/toast';
  import {
    getMatchStatusLabel,
    getParticipantLocationLabel,
  } from '../../../lib/session-labels';
  import { takeManualSnapshotAction } from '../meeting-runtime';

  const activeSession = activeSessionQuery;

  let isBusy = $state(false);
  let expandedSnapshotId = $state<string | null>(null);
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

  function handleSnapshotToggle(snapshotId: string, isOpen: boolean) {
    expandedSnapshotId = isOpen
      ? snapshotId
      : expandedSnapshotId === snapshotId
        ? null
        : expandedSnapshotId;
  }

  $effect(() => {
    const latestSnapshotId = session?.manualSnapshots.at(-1)?.id ?? null;
    const snapshotCount = session?.manualSnapshots.length ?? 0;

    if (
      snapshotCount > previousSnapshotCount ||
      (latestSnapshotId && latestSnapshotId !== previousLatestSnapshotId)
    ) {
      expandedSnapshotId = latestSnapshotId;
    }

    previousSnapshotCount = snapshotCount;
    previousLatestSnapshotId = latestSnapshotId;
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
      <button
        type="button"
        class="capture-btn"
        onclick={handleTakeManualSnapshot}
        disabled={isBusy}
      >
        {t('捕捉当前名单', 'Capture Attendance')}
      </button>
    </div>

    {#if sortedSnapshots.length > 0}
      <div class="snapshot-list">
        {#each sortedSnapshots as snapshot}
          <details
            class="snapshot-item"
            open={expandedSnapshotId === snapshot.id}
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
        '当前还没有正在进行的会议记录。',
        'There is no active meeting record yet.'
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

  .panel-copy {
    margin: 0;
    font-size: 13px;
    color: var(--haven-text-muted);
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

  .capture-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 30px;
    padding: 7px 14px;
    border: 1.5px solid var(--haven-primary);
    border-radius: var(--haven-radius);
    background: var(--haven-primary);
    color: var(--haven-bg);
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
    transition: background var(--haven-transition), border-color var(--haven-transition);
  }

  .capture-btn:hover:not(:disabled) {
    background: var(--haven-primary-hover);
    border-color: var(--haven-primary-hover);
  }

  .capture-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .empty-note,
  .empty-state {
    padding: 1rem;
    color: var(--haven-text-muted);
  }

  .empty-state {
    margin-top: 1rem;
    border-radius: var(--haven-radius-lg);
    border: 1px dashed var(--haven-border);
    background: var(--haven-bg);
  }
</style>
