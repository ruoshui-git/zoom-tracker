<script lang="ts">
  import { DateTime } from 'luxon';
  import type { MeetingEventType, MovementEvent, NameChangeEvent } from '../../../lib/models';
  import { activeSessionQuery } from '../../../lib/repository';
  import { pickText, uiLanguage } from '../../../lib/i18n';
  import { buildPinyin } from '../../../lib/name-utils';
  import { eventTypeLabels } from '../../../lib/event-type-labels';

  const activeSession = activeSessionQuery;

  let eventLogSearch = $state('');
  let eventLogFilter = $state<MeetingEventType | 'all'>('all');
  let renameLogSearch = $state('');

  const eventTypeDotColors: Record<MeetingEventType, string> = {
    joinedBefore: 'var(--haven-success)',
    join: 'var(--haven-success)',
    leave: 'var(--haven-danger)',
    waitingRoomJoinFromOutside: 'var(--haven-warning)',
    waitingRoomJoinFromMeeting: 'var(--haven-warning)',
    waitingRoomJoinedBefore: 'var(--haven-warning)',
    waitingRoomLeave: 'var(--haven-text-muted)',
  };

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  let session = $derived($activeSession);

  let filteredEvents = $derived.by(() => {
    const normalizedSearch = eventLogSearch.trim().toLowerCase();
    return (session?.movementEvents ?? [])
      .filter((event: MovementEvent) => {
        if (eventLogFilter !== 'all' && event.type !== eventLogFilter) {
          return false;
        }
        if (normalizedSearch) {
          const nameLower = event.participant.screenName.toLowerCase();
          const pinyin = buildPinyin(event.participant.screenName).toLowerCase();
          if (
            !nameLower.includes(normalizedSearch) &&
            !pinyin.includes(normalizedSearch)
          ) {
            return false;
          }
        }
        return true;
      })
      .sort((left: MovementEvent, right: MovementEvent) =>
        right.timestamp.localeCompare(left.timestamp)
      );
  });

  let filteredRenames = $derived.by(() => {
    const normalizedSearch = renameLogSearch.trim().toLowerCase();
    return (session?.nameChangeEvents ?? [])
      .filter((event: NameChangeEvent) => {
        if (!normalizedSearch) {
          return true;
        }
        const beforeLower = event.previousScreenName.toLowerCase();
        const afterLower = event.nextScreenName.toLowerCase();
        const beforePinyin = buildPinyin(event.previousScreenName).toLowerCase();
        const afterPinyin = buildPinyin(event.nextScreenName).toLowerCase();
        return (
          beforeLower.includes(normalizedSearch) ||
          afterLower.includes(normalizedSearch) ||
          beforePinyin.includes(normalizedSearch) ||
          afterPinyin.includes(normalizedSearch)
        );
      })
      .sort((left: NameChangeEvent, right: NameChangeEvent) =>
        right.timestamp.localeCompare(left.timestamp)
      );
  });

  function getEventTypeLabel(eventType: MeetingEventType) {
    const label = eventTypeLabels[eventType];
    return label ? t(label.zh, label.en) : eventType;
  }

  function formatEventTime(timestamp: string) {
    return DateTime.fromISO(timestamp).toFormat('HH:mm:ss');
  }

  function getLocationLabel(location: MovementEvent['participant']['location']) {
    return location === 'meeting'
      ? t('会议中', 'In Meeting')
      : t('等候室', 'Waiting Room');
  }

  function clearEventLogFilters() {
    eventLogSearch = '';
    eventLogFilter = 'all';
  }
</script>

{#if session}
  <section class="panel-shell">
    <div class="panel-header">
      <div>
        <h2>{t('进出记录', 'Entry/Exit Log')}</h2>
        <p>{t('查看参与者进入、离开和等候室事件。', 'Review join, leave, and waiting room events.')}</p>
      </div>
      <span class="record-count">
        {session.movementEvents.length} {t('条记录', 'records')}
      </span>
    </div>

    <div class="event-log-controls">
      <input
        type="text"
        class="search-input"
        placeholder={t('搜索姓名/拼音...', 'Search by name/pinyin...')}
        bind:value={eventLogSearch}
      />
      <select bind:value={eventLogFilter} class="filter-select">
        <option value="all">{t('全部类型', 'All Types')}</option>
        {#each Object.entries(eventTypeLabels) as [eventType, label]}
          <option value={eventType}>{t(label.zh, label.en)}</option>
        {/each}
      </select>
      <button type="button" class="clear-filters" onclick={clearEventLogFilters}>
        {t('清除筛选', 'Clear Filters')}
      </button>
    </div>

    <div class="event-log-list">
      {#if filteredEvents.length > 0}
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col" class="col-time">{t('时间', 'Time')}</th>
                <th scope="col">{t('事件类型', 'Event Type')}</th>
                <th scope="col">{t('姓名', 'Name')}</th>
                <th scope="col">{t('位置', 'Location')}</th>
              </tr>
            </thead>
            <tbody>
              {#each filteredEvents as event}
                <tr>
                  <td class="event-time">{formatEventTime(event.timestamp)}</td>
                  <td>
                    <span class="event-type-chip">
                      <span
                        class="event-dot"
                        style="background:{eventTypeDotColors[event.type] ?? 'var(--haven-text-muted)'}"
                      ></span>
                      {getEventTypeLabel(event.type)}
                    </span>
                  </td>
                  <td class="event-name">{event.participant.screenName}</td>
                  <td class="event-location">{getLocationLabel(event.participant.location)}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {:else}
        <p class="empty-message">
          {eventLogSearch || eventLogFilter !== 'all'
            ? t('没有符合筛选条件的事件。', 'No matching events.')
            : t('暂无事件记录。', 'No events recorded yet.')}
        </p>
      {/if}
    </div>
  </section>

  <section class="panel-shell">
    <div class="panel-header">
      <div>
        <h2>{t('改名记录', 'Name Change Log')}</h2>
        <p>{t('单独记录同一参与者在会议中的 Zoom 名称变化。', 'Track Zoom name changes separately from movement events.')}</p>
      </div>
      <span class="record-count">
        {session.nameChangeEvents.length} {t('条记录', 'records')}
      </span>
    </div>

    <div class="event-log-controls">
      <input
        type="text"
        class="search-input"
        placeholder={t('搜索旧名/新名/拼音...', 'Search old/new name or pinyin...')}
        bind:value={renameLogSearch}
      />
    </div>

    <div class="event-log-list">
      {#if filteredRenames.length > 0}
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col" class="col-time">{t('时间', 'Time')}</th>
                <th scope="col">{t('旧名称', 'Previous Name')}</th>
                <th scope="col" class="col-arrow">→</th>
                <th scope="col">{t('新名称', 'New Name')}</th>
              </tr>
            </thead>
            <tbody>
              {#each filteredRenames as event}
                <tr>
                  <td class="event-time">{formatEventTime(event.timestamp)}</td>
                  <td class="rename-name">{event.previousScreenName}</td>
                  <td class="rename-arrow">→</td>
                  <td class="rename-name">{event.nextScreenName}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {:else}
        <p class="empty-message">
          {renameLogSearch
            ? t('没有符合筛选条件的改名记录。', 'No matching rename events.')
            : t('暂无改名记录。', 'No rename events recorded yet.')}
        </p>
      {/if}
    </div>
  </section>
{:else}
  <div class="empty-state">
    <p>{t('当前还没有正在进行的会议记录。', 'There is no active meeting record yet.')}</p>
  </div>
{/if}

<style>
  .panel-shell {
    margin-top: 1rem;
    padding: 0.75rem;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    background: var(--haven-bg);
    color: var(--haven-text);
  }

  .panel-header {
    display: flex;
    justify-content: space-between;
    gap: 0.75rem;
    flex-wrap: wrap;
    align-items: flex-start;
    text-align: left;
  }

  .panel-header h2,
  .panel-header p {
    margin: 0;
  }

  .record-count {
    color: var(--haven-text-muted);
  }

  .event-log-controls {
    display: flex;
    gap: 0.5rem;
    flex-wrap: wrap;
    margin: 1rem 0 0.75rem;
    padding: 0.75rem;
    background: var(--haven-bg);
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius);
    color: var(--haven-text);
  }

  .search-input {
    flex: 1;
    min-width: 140px;
    padding: 0.4rem 0.6rem;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-sm);
    font-size: 13px;
    color: var(--haven-text);
    background: var(--haven-bg);
  }

  .filter-select,
  .clear-filters {
    padding: 0.4rem 0.6rem;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-sm);
    font-size: 13px;
    background: var(--haven-bg);
    color: var(--haven-text);
  }

  .clear-filters {
    cursor: pointer;
    background: var(--haven-surface);
  }

  .table-wrap {
    max-height: 28rem;
    overflow-y: auto;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius);
    background: var(--haven-bg);
  }

  table {
    width: 100%;
    border-collapse: collapse;
    table-layout: fixed;
    background: var(--haven-bg);
    color: var(--haven-text);
    font-size: 14px;
  }

  th,
  td {
    border: 1px solid var(--haven-border);
    padding: 6px;
    vertical-align: middle;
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

  .col-time {
    width: 60px;
  }

  .col-arrow {
    width: 32px;
    text-align: center;
  }

  .event-time {
    color: var(--haven-text-muted);
    font-family: monospace;
    font-size: 13px;
  }

  .event-name,
  .rename-name {
    font-weight: 500;
  }

  .event-type-chip {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }

  .event-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    flex-shrink: 0;
  }

  .event-location {
    color: var(--haven-text-muted);
  }

  .rename-arrow {
    text-align: center;
    color: var(--haven-text-secondary);
  }

  .empty-message,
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
