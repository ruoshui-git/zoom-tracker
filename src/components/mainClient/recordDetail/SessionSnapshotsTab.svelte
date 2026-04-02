<script lang="ts">
  import { DateTime } from 'luxon';
  import type { SessionRecord, SnapshotParticipant } from '../../../lib/models';
  import { pickText, uiLanguage } from '../../../lib/i18n-core';
  import { getMatchStatusLabel, getParticipantLocationLabel } from '../../../lib/session-labels';
  import StatusBadge from '../../common/StatusBadge.svelte';
  import Tooltip from '../../common/Tooltip.svelte';

  let { session }: { session: SessionRecord } = $props();

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  function formatSnapshotTime(value: string) {
    return DateTime.fromISO(value).toFormat('yyyy-LL-dd HH:mm:ss');
  }

  function getSnapshotMatchLabel(participant: SnapshotParticipant) {
    return getMatchStatusLabel(participant.matchStatus, $uiLanguage);
  }

  const sortedSnapshots = $derived.by(() =>
    [...(session.manualSnapshots ?? [])].sort((left, right) =>
      right.timestamp.localeCompare(left.timestamp)
    )
  );
</script>

<section class="manual-snapshots-tab">
  <h3 class="section-header">
    {t('手动考勤记录', 'Manual Attendance Records')} <span class="count-badge">{sortedSnapshots.length} {t('次', 'items')}</span>
  </h3>

  {#if sortedSnapshots.length === 0}
    <p class="empty-message">{t('暂无手动考勤记录。', 'No manual attendance records yet.')}</p>
  {:else}
    <div class="snapshot-stack">
      {#each sortedSnapshots as snapshot}
        <details class="detail-box" open={false}>
          <summary>
            {formatSnapshotTime(snapshot.timestamp)} · {t('共', 'Total')} {snapshot.participants.length} {t('人', 'participants')}
          </summary>

          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">#</th>
                  <th scope="col">
                    {t('姓名', 'Name')}
                    <Tooltip content={t('Zoom 用户名显示在徽章中', 'Zoom display name shown in badge')}>
                      <span class="column-hint">ℹ</span>
                    </Tooltip>
                  </th>
                  <th scope="col">{t('位置', 'Location')}</th>
                  <th scope="col">{t('姓名匹配', 'Name Match')}</th>
                </tr>
              </thead>
              <tbody>
                {#each snapshot.participants as participant, idx}
                  <tr>
                    <td>{idx + 1}</td>
                    <td>
                      <span class="name-primary">
                        {participant.matchedCanonicalName ?? participant.screenName}
                      </span>
                      {#if participant.matchedCanonicalName && participant.screenName !== participant.matchedCanonicalName}
                        <Tooltip content={t('Zoom 用户名', 'Zoom Display Name')}>
                          <span class="name-zoom-badge">
                            {participant.screenName}
                          </span>
                        </Tooltip>
                      {/if}
                    </td>
                    <td>
                      <StatusBadge
                        label={getParticipantLocationLabel(participant.location, $uiLanguage)}
                        variant={participant.location === 'meeting' ? 'success' : 'warning'}
                      />
                    </td>
                    <td>
                      <StatusBadge
                        label={getSnapshotMatchLabel(participant)}
                        variant={participant.matchStatus === 'matched' ? 'success' : participant.matchStatus === 'guest' ? 'muted' : 'info'}
                      />
                    </td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        </details>
      {/each}
    </div>
  {/if}
</section>

<style>
  .manual-snapshots-tab {
    margin-top: 0.5rem;
    color: var(--haven-text);
  }

  .section-header {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 20px;
    font-weight: 600;
    color: var(--haven-text);
    margin: 0 0 12px;
  }

  .count-badge {
    font-size: var(--haven-font-caption);
    color: var(--haven-primary);
    background: var(--haven-primary-tint);
    border-radius: var(--haven-radius-pill);
    padding: 2px 10px;
    font-weight: 600;
  }

  .snapshot-stack {
    display: grid;
    gap: 0.75rem;
    margin-top: 0.75rem;
  }

  .detail-box {
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    background: var(--haven-surface);
    padding: 16px;
  }

  details > summary {
    cursor: pointer;
  }

  /* === Data Table (Design Guide compliant) === */
  .table-wrap {
    margin-top: 0.75rem;
    overflow: auto;
    max-height: 400px;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    box-shadow: var(--haven-shadow-sm);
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

  .column-hint {
    margin-left: 6px;
    font-size: 12px;
    opacity: 0.6;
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

  .name-primary {
    font-weight: 500;
  }

  .name-zoom-badge {
    display: inline-block;
    margin-left: 6px;
    padding: 1px 8px;
    font-size: 12px;
    color: var(--haven-text-muted);
    background: var(--haven-surface);
    border-radius: var(--haven-radius-pill);
    vertical-align: middle;
  }

  .empty-message {
    color: var(--haven-text-muted);
    padding: 0.5rem 0;
    font-size: var(--haven-font-body-sm);
  }
</style>
