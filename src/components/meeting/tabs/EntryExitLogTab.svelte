<script lang="ts">
  import { DateTime } from 'luxon';
  import type { SessionEvent } from '../../../lib/models';
  import { activeSessionQuery } from '../../../lib/repository';
  import { pickText, uiLanguage } from '../../../lib/i18n';
  import { buildPinyin } from '../../../lib/name-utils';
  import { eventTypeLabels } from '../../../lib/event-type-labels';

  const activeSession = activeSessionQuery;

  let eventLogSearch = $state('');
  let eventLogFilter = $state<SessionEvent['type'] | 'all'>('all');

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  let session = $derived($activeSession);

  let filteredEvents = $derived.by(() => {
    const normalizedSearch = eventLogSearch.trim().toLowerCase();
    return (session?.rawEvents ?? [])
      .filter((event) => {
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
      .sort((left, right) => right.timestamp.localeCompare(left.timestamp));
  });

  function getEventTypeLabel(eventType: SessionEvent['type']) {
    const label = eventTypeLabels[eventType];
    return label ? t(label.zh, label.en) : eventType;
  }

  function formatEventTime(timestamp: string) {
    return DateTime.fromISO(timestamp).toFormat('HH:mm:ss');
  }

  function getLocationLabel(location: SessionEvent['participant']['location']) {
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
        {session.rawEvents.length} {t('条记录', 'records')}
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
{:else}
  <div class="empty-state">
    <p>{t('当前还没有正在进行的会议记录。', 'There is no active meeting record yet.')}</p>
  </div>
{/if}

<style>
  .panel-shell {
    margin-top: 1rem;
    padding: 1rem;
    border: 1px solid #d1d9e6;
    border-radius: 18px;
    background: #fffdf7;
    color: #1f2937;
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
    color: #667085;
  }

  .event-log-controls {
    display: flex;
    gap: 0.5rem;
    flex-wrap: wrap;
    margin: 1rem 0 0.75rem;
    padding: 0.75rem;
    background: #ffffff;
    border: 1px solid #e5e7eb;
    border-radius: 10px;
    color: #1f2937;
  }

  .search-input {
    flex: 1;
    min-width: 140px;
    padding: 0.4rem 0.6rem;
    border: 1px solid #d0d7de;
    border-radius: 6px;
    font-size: 0.9rem;
    color: #1f2937;
    background: #ffffff;
  }

  .filter-select,
  .clear-filters {
    padding: 0.4rem 0.6rem;
    border: 1px solid #d0d7de;
    border-radius: 6px;
    font-size: 0.9rem;
    background: #ffffff;
    color: #1f2937;
  }

  .clear-filters {
    cursor: pointer;
    background: #f6f8fa;
  }

  .event-list-scrollable {
    max-height: 28rem;
    overflow-y: auto;
    border: 1px solid #e5e7eb;
    border-radius: 10px;
    padding: 0;
    margin: 0;
    list-style: none;
    background: #ffffff;
  }

  .event-item {
    display: grid;
    grid-template-columns: 64px 1fr auto auto;
    gap: 0.5rem;
    align-items: center;
    padding: 0.5rem 0.75rem;
    border-bottom: 1px solid #f0f0f0;
    font-size: 0.9rem;
  }

  .event-item:last-child {
    border-bottom: none;
  }

  .event-time {
    color: #667085;
    font-family: monospace;
  }

  .event-name {
    font-weight: 500;
  }

  .event-type {
    color: #475467;
  }

  .event-location {
    color: #667085;
    font-size: 0.85rem;
  }

  .empty-message,
  .empty-state {
    padding: 1rem;
    color: #667085;
  }

  .empty-state {
    margin-top: 1rem;
    border-radius: 12px;
    border: 1px dashed #d6dfeb;
    background: #ffffff;
  }
</style>
