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
        <ul class="event-list-scrollable">
          {#each filteredEvents as event}
            <li class="event-item">
              <span class="event-time">{formatEventTime(event.timestamp)}</span>
              <span class="event-name">{event.participant.screenName}</span>
              <span class="event-type">{getEventTypeLabel(event.type)}</span>
              <span class="event-location">{getLocationLabel(event.participant.location)}</span>
            </li>
          {/each}
        </ul>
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
        <ul class="event-list-scrollable">
          {#each filteredRenames as event}
            <li class="rename-item">
              <span class="event-time">{formatEventTime(event.timestamp)}</span>
              <span class="rename-from">{event.previousScreenName}</span>
              <span class="rename-arrow">→</span>
              <span class="rename-to">{event.nextScreenName}</span>
            </li>
          {/each}
        </ul>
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
    padding: 1rem;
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

  .event-list-scrollable {
    max-height: 28rem;
    overflow-y: auto;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius);
    padding: 0;
    margin: 0;
    list-style: none;
    background: var(--haven-bg);
  }

  .event-item,
  .rename-item {
    display: grid;
    gap: 0.5rem;
    align-items: center;
    padding: 0.5rem 0.75rem;
    border-bottom: 1px solid var(--haven-border);
    font-size: 0.9rem;
  }

  .event-item {
    grid-template-columns: 64px 1fr auto auto;
  }

  .rename-item {
    grid-template-columns: 64px 1fr auto 1fr;
  }

  .event-item:last-child,
  .rename-item:last-child {
    border-bottom: none;
  }

  .event-item:hover,
  .rename-item:hover {
    background: var(--haven-primary-wash);
  }

  .event-time {
    color: var(--haven-text-muted);
    font-family: monospace;
    font-size: 13px;
  }

  .event-name,
  .rename-from,
  .rename-to {
    font-weight: 500;
  }

  .event-type,
  .rename-arrow {
    color: var(--haven-text-secondary);
  }

  .event-location {
    color: var(--haven-text-muted);
    font-size: 0.85rem;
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
