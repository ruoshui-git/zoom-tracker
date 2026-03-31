<script lang="ts">
  import { DateTime } from 'luxon';
  import type { ManualSnapshot, SessionRecord, SnapshotParticipant } from '../../../lib/models';
  import { pickText, uiLanguage } from '../../../lib/i18n';
  import { getMatchStatusLabel, getParticipantLocationLabel } from '../../../lib/session-labels';
  import StatusBadge from '../../common/StatusBadge.svelte';

  let { session }: { session: SessionRecord } = $props();

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  function formatSnapshotTime(value: string) {
    return DateTime.fromISO(value).toFormat('yyyy-LL-dd HH:mm:ss');
  }

  function formatSnapshotParticipant(participant: SnapshotParticipant) {
    return participant.matchedCanonicalName
      ? `${participant.matchedCanonicalName} / ${participant.screenName}`
      : participant.screenName;
  }

  function getParticipantSortLabel(participant: SnapshotParticipant) {
    return participant.matchedCanonicalName ?? participant.screenName;
  }

  function getSnapshotMatchLabel(participant: SnapshotParticipant) {
    return getMatchStatusLabel(participant.matchStatus, $uiLanguage);
  }

  const sortedSnapshots = $derived.by(() =>
    [...(session.manualSnapshots ?? [])].sort((left, right) =>
      right.timestamp.localeCompare(left.timestamp)
    )
  );

  interface SnapshotParticipantChange {
    before: SnapshotParticipant;
    after: SnapshotParticipant;
  }

  interface SnapshotComparison {
    current: ManualSnapshot;
    previous: ManualSnapshot;
    joined: SnapshotParticipant[];
    left: SnapshotParticipant[];
    moved: SnapshotParticipantChange[];
    rematched: SnapshotParticipantChange[];
  }

  const snapshotComparisons = $derived.by(() => {
    return sortedSnapshots
      .slice(0, -1)
      .map((current, index) => {
        const previous = sortedSnapshots[index + 1];
        const currentMap = new Map(
          current.participants.map((participant) => [participant.participantUUID, participant])
        );
        const previousMap = new Map(
          previous.participants.map((participant) => [participant.participantUUID, participant])
        );

        const joined: SnapshotParticipant[] = [];
        const left: SnapshotParticipant[] = [];
        const moved: SnapshotParticipantChange[] = [];
        const rematched: SnapshotParticipantChange[] = [];

        for (const participant of current.participants) {
          const before = previousMap.get(participant.participantUUID);
          if (!before) {
            joined.push(participant);
            continue;
          }

          if (before.location !== participant.location) {
            moved.push({ before, after: participant });
          }

          if (
            before.matchStatus !== participant.matchStatus ||
            (before.matchedPersonId ?? '') !== (participant.matchedPersonId ?? '') ||
            (before.matchedCanonicalName ?? '') !== (participant.matchedCanonicalName ?? '')
          ) {
            rematched.push({ before, after: participant });
          }
        }

        for (const participant of previous.participants) {
          if (!currentMap.has(participant.participantUUID)) {
            left.push(participant);
          }
        }

        return {
          current,
          previous,
          joined: joined.sort((left, right) =>
            getParticipantSortLabel(left).localeCompare(getParticipantSortLabel(right), 'zh-CN')
          ),
          left: left.sort((left, right) =>
            getParticipantSortLabel(left).localeCompare(getParticipantSortLabel(right), 'zh-CN')
          ),
          moved: moved.sort((left, right) =>
            getParticipantSortLabel(left.after).localeCompare(getParticipantSortLabel(right.after), 'zh-CN')
          ),
          rematched: rematched.sort((left, right) =>
            getParticipantSortLabel(left.after).localeCompare(getParticipantSortLabel(right.after), 'zh-CN')
          ),
        } satisfies SnapshotComparison;
      });
  });
</script>

<section class="manual-snapshots-tab">
  <h3 class="section-header">
    {t('手动考勤对比', 'Snapshot Comparison')} <span class="count-badge">{sortedSnapshots.length} {t('次', 'items')}</span>
  </h3>

  {#if sortedSnapshots.length === 0}
    <p class="empty-message">{t('暂无手动考勤记录。', 'No manual attendance records yet.')}</p>
  {:else}
    {#if snapshotComparisons.length > 0}
      <details class="detail-box" open={false}>
        <summary>{t('展示手动考勤对比', 'View snapshot comparisons')}</summary>
        <div class="comparison-stack">
          {#each snapshotComparisons as comparison}
            <article class="comparison-entry">
              <div class="comparison-header">
                <h4>
                  {formatSnapshotTime(comparison.current.timestamp)} {t('vs', 'vs')} {formatSnapshotTime(comparison.previous.timestamp)}
                </h4>
                <span>
                  {t('新增', 'Joined')} {comparison.joined.length} · {t('离开', 'Left')} {comparison.left.length} · {t('位置变化', 'Location Changes')} {comparison.moved.length} · {t('匹配状态变化', 'Match Status Changes')} {comparison.rematched.length}
                </span>
              </div>

              <div class="comparison-grid">
                <section class="comparison-card">
                  <strong>{t('新增', 'Joined')}</strong>
                  {#if comparison.joined.length > 0}
                    <ul>
                      {#each comparison.joined as participant}
                        <li>
                          <StatusBadge label={formatSnapshotParticipant(participant)} variant="success" compact />
                        </li>
                      {/each}
                    </ul>
                  {:else}
                    <p>{t('无', 'None')}</p>
                  {/if}
                </section>

                <section class="comparison-card">
                  <strong>{t('离开', 'Left')}</strong>
                  {#if comparison.left.length > 0}
                    <ul>
                      {#each comparison.left as participant}
                        <li>
                          <StatusBadge label={formatSnapshotParticipant(participant)} variant="danger" compact />
                        </li>
                      {/each}
                    </ul>
                  {:else}
                    <p>{t('无', 'None')}</p>
                  {/if}
                </section>

                <section class="comparison-card">
                  <strong>{t('位置变化', 'Location Changes')}</strong>
                  {#if comparison.moved.length > 0}
                    <ul>
                      {#each comparison.moved as change}
                        <li>
                          {formatSnapshotParticipant(change.after)}：
                          <StatusBadge label={getParticipantLocationLabel(change.before.location, $uiLanguage)} variant="info" compact />
                          {t('→', '→')}
                          <StatusBadge label={getParticipantLocationLabel(change.after.location, $uiLanguage)} variant="warning" compact />
                        </li>
                      {/each}
                    </ul>
                  {:else}
                    <p>{t('无', 'None')}</p>
                  {/if}
                </section>

                <section class="comparison-card">
                  <strong>{t('匹配状态变化', 'Match Status Changes')}</strong>
                  {#if comparison.rematched.length > 0}
                    <ul>
                      {#each comparison.rematched as change}
                        <li>
                          {change.after.screenName}：
                          <StatusBadge label={getSnapshotMatchLabel(change.before)} variant="muted" compact />
                          {t('→', '→')}
                          <StatusBadge label={getSnapshotMatchLabel(change.after)} variant="info" compact />
                          {#if change.before.matchedCanonicalName || change.after.matchedCanonicalName}
                            <span class="delta-item">
                              ({change.before.matchedCanonicalName ?? t('未匹配', 'Unmatched')} → {change.after.matchedCanonicalName ?? t('未匹配', 'Unmatched')})
                            </span>
                          {/if}
                        </li>
                      {/each}
                    </ul>
                  {:else}
                    <p>{t('无', 'None')}</p>
                  {/if}
                </section>
              </div>
            </article>
          {/each}
        </div>
      </details>
    {:else if sortedSnapshots.length === 1}
      <p class="comparison-empty">{t('至少需要两次手动考勤才能对比。', 'At least two manual snapshots are required for comparison.')}</p>
    {/if}

    <div class="snapshot-stack">
      {#each sortedSnapshots as snapshot, index}
        <details class="detail-box" open={false}>
          <summary>
            {formatSnapshotTime(snapshot.timestamp)} · {t('共', 'Total')} {snapshot.participants.length} {t('人', 'participants')}
          </summary>

          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">#</th>
                  <th scope="col">{t('姓名', 'Name')}</th>
                  <th scope="col">{t('位置', 'Location')}</th>
                  <th scope="col">{t('匹配', 'Match')}</th>
                </tr>
              </thead>
              <tbody>
                {#each snapshot.participants as participant, idx}
                  <tr>
                    <td>{idx + 1}</td>
                    <td>{formatSnapshotParticipant(participant)}</td>
                    <td>
                      <StatusBadge
                        label={getParticipantLocationLabel(participant.location, $uiLanguage)}
                        variant={participant.location === 'meeting' ? 'success' : 'warning'}
                        compact
                      />
                    </td>
                    <td>
                      <StatusBadge
                        label={getSnapshotMatchLabel(participant)}
                        variant={participant.matchStatus === 'matched' ? 'success' : participant.matchStatus === 'guest' ? 'muted' : 'info'}
                        compact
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

  .comparison-stack,
  .snapshot-stack {
    display: grid;
    gap: 0.75rem;
    margin-top: 0.75rem;
  }

  .comparison-entry,
  .detail-box {
    border: 1px solid var(--haven-border);
    border-radius: 10px;
    background: var(--haven-surface);
    padding: 0.75rem;
  }

  .comparison-header {
    display: flex;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 0.5rem;
    margin-bottom: 0.5rem;
    font-weight: 600;
  }

  .comparison-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.75rem;
  }

  .comparison-card {
    border: 1px solid var(--haven-border);
    border-radius: 10px;
    padding: 0.6rem;
    background: var(--haven-bg);
  }

  .table-wrap {
    margin-top: 0.5rem;
    overflow: auto;
    max-height: 320px;
  }

  table {
    width: 100%;
    border-collapse: collapse;
  }

  th,
  td {
    padding: 0.45rem 0.65rem;
    text-align: left;
    border-bottom: 1px solid var(--haven-border);
  }

  th {
    font-weight: 700;
  }

  .empty-message,
  .comparison-empty {
    color: var(--haven-text-muted);
    padding: 0.5rem 0;
  }

  .delta-item {
    margin-left: 0.4rem;
    color: var(--haven-text-secondary);
    font-size: 0.9rem;
  }
</style>
