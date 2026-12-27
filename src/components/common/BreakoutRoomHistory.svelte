<script lang="ts">
  import { DateTime } from 'luxon';
  import type { SessionRecord } from '../../lib/models';
  import { breakoutDurationSeconds, buildBreakoutRounds } from '../../lib/breakout-attendance';
  import { pickText, uiLanguage } from '../../lib/i18n-core';
  import StatusBadge from './StatusBadge.svelte';

  let { session, live = false }: { session: SessionRecord; live?: boolean } = $props();
  let now = $state(new Date().toISOString());
  let selected = $state<number>();
  const observations = $derived(session.breakoutObservations ?? []);
  const latest = $derived(observations.at(-1));
  const rounds = $derived(buildBreakoutRounds(observations, session.endedAt));
  const round = $derived(rounds.find((candidate) => candidate.number === selected) ?? rounds.at(-1));

  $effect(() => {
    if (!live) return;
    const timer = setInterval(() => { now = new Date().toISOString(); }, 1000);
    return () => clearInterval(timer);
  });

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  function time(timestamp?: string) {
    return timestamp ? DateTime.fromISO(timestamp).toFormat('HH:mm:ss') : '—';
  }

  function statusLabel(status: 'joined' | 'assigned' | 'unknown') {
    if (status === 'joined') return t('已加入', 'Joined');
    if (status === 'assigned') return t('已分配', 'Assigned');
    return t('成员信息未知', 'Membership unknown');
  }
</script>

<section class="room-history">
  {#if live}
    {#if latest?.state === 'unavailable'}
      <p role="status">{t('暂时无法读取分组讨论室，正在重试。', 'Breakout room data is unavailable. Retrying.')}</p>
    {:else if latest?.state === 'open'}
      {#if latest.rooms.length === 0}
        <p>{t('分组讨论室已开启，尚未收到讨论室列表。', 'Breakout rooms are open. Waiting for the room list.')}</p>
      {/if}
      {#each latest.rooms as room (room.id)}
        <div class="room">
          <strong>{room.name || room.id}</strong>
          {#if room.members === undefined}
            <p>{statusLabel('unknown')}</p>
          {:else if room.members.length === 0}
            <p>{t('暂无成员', 'No members')}</p>
          {:else}
            <ul>
              {#each room.members as member}
                <li>
                  {member.displayName || member.participantUUID}
                  <StatusBadge compact label={statusLabel(member.status)} variant={member.status === 'joined' ? 'success' : 'info'} />
                </li>
              {/each}
            </ul>
          {/if}
        </div>
      {/each}
    {:else if latest?.state === 'closed'}
      <p>{t('分组讨论室未开启。', 'Breakout rooms are closed.')}</p>
    {:else}
      <p>{t('正在读取分组讨论室。', 'Checking breakout rooms.')}</p>
    {/if}
  {/if}

  {#if round}
    <label class="round-picker">
      {t('分组讨论轮次', 'Breakout round')}
      <select value={round.number} onchange={(event) => selected = Number(event.currentTarget.value)}>
        {#each rounds as item (item.number)}
          <option value={item.number}>{t(`第 ${item.number} 轮`, `Round ${item.number}`)} · {time(item.startedAt)}</option>
        {/each}
      </select>
    </label>
    {#if round.entries.length > 0}
      <div class="scroll">
        <table>
          <thead>
            <tr>
              <th>{t('讨论室', 'Room')}</th>
              <th>{t('Zoom 名称', 'Zoom name')}</th>
              <th>{t('状态', 'Status')}</th>
              <th>{t('时间', 'Time')}</th>
              <th>{t('确认加入时长', 'Confirmed time in room')}</th>
            </tr>
          </thead>
          <tbody>
            {#each round.entries as entry}
              {@const end = entry.endedAt ?? (live ? now : undefined)}
              <tr>
                <td>{entry.roomName || entry.roomId}</td>
                <td>{entry.displayName || entry.participantUUID || '—'}</td>
                <td>{statusLabel(entry.status)}</td>
                <td>{time(entry.startedAt)} – {time(entry.endedAt)}</td>
                <td>{entry.status === 'joined' && end ? t(
                  `${breakoutDurationSeconds(entry.startedAt, end)} 秒`,
                  `${breakoutDurationSeconds(entry.startedAt, end)} s`
                ) : '—'}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {:else}
      <p>{t('本轮没有成员记录。', 'No membership observations for this round.')}</p>
    {/if}
  {/if}
</section>

<style>
  .room-history {
    display: grid;
    gap: 10px;
    min-width: 0;
    padding: 8px;
    color: var(--haven-text);
  }

  .room {
    padding: 8px;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-sm);
  }

  ul {
    padding-inline-start: 20px;
  }

  li {
    margin-block: 4px;
  }

  p,
  ul {
    margin-block: 4px;
  }

  .round-picker {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
  }

  select {
    background: var(--haven-surface);
    color: var(--haven-text);
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-sm);
    padding: 4px;
  }

  .scroll {
    overflow-x: auto;
  }

  table {
    width: 100%;
    border-collapse: collapse;
  }

  th,
  td {
    text-align: start;
    padding: 6px;
    border-bottom: 1px solid var(--haven-border);
  }
</style>
