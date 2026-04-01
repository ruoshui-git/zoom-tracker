<script lang="ts">
  import { DateTime } from 'luxon';
  import ChipFilter, { type Chip } from '../../common/ChipFilter.svelte';
  import StatusBadge from '../../common/StatusBadge.svelte';
  import Tooltip from '../../common/Tooltip.svelte';
  import type { MeetingEventType, MovementEvent, NameChangeEvent, SessionRecord } from '../../../lib/models';
  import { activeSessionQuery } from '../../../lib/repository';
  import { pickText, uiLanguage } from '../../../lib/i18n';
  import { filterDefaults } from '../../../lib/filter-defaults-store';
  import { buildPinyin } from '../../../lib/name-utils';
  import { eventTypeLabels, compactEventTypeDisplay } from '../../../lib/event-type-labels';

  const activeSession = activeSessionQuery;

  let eventLogSearch = $state('');
  let renameLogSearch = $state('');
  let expandedFilters = $state(!$filterDefaults.allClosed);
  let showEventLogFilters = $state(!$filterDefaults.allClosed);
  let showRenameLogFilters = $state(!$filterDefaults.allClosed);

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  let session = $derived($activeSession);

  let eventTypeCounts = $derived.by(() => {
    const counts: Partial<Record<MeetingEventType, number>> = {};
    for (const event of session?.movementEvents ?? []) {
      counts[event.type] = (counts[event.type] ?? 0) + 1;
    }
    return counts;
  });

  function getEventTypeDotColor(eventType: MeetingEventType) {
    const eventTypeDotColors: Record<MeetingEventType, string> = {
      joinedBefore: 'var(--haven-success)',
      join: 'var(--haven-success)',
      leave: 'var(--haven-danger)',
      waitingRoomJoinFromOutside: 'var(--haven-warning)',
      waitingRoomJoinFromMeeting: 'var(--haven-warning)',
      waitingRoomJoinedBefore: 'var(--haven-warning)',
      waitingRoomLeave: 'var(--haven-text-muted)',
    };

    return eventTypeDotColors[eventType] ?? 'var(--haven-text-muted)';
  }

  let eventTypeChips = $derived.by(() =>
    Object.entries(eventTypeLabels).map(([eventType, label]) => ({
      id: eventType,
      label: t(label.zh, label.en),
      count: eventTypeCounts[eventType as MeetingEventType] ?? 0,
      color: getEventTypeDotColor(eventType as MeetingEventType),
      type: 'status',
    } satisfies Chip))
  );

  let selectedEventTypes = $state<string[]>([]);

  $effect(() => {
    const allChipIds = eventTypeChips.map((chip) => chip.id);
    if (allChipIds.length === 0) {
      selectedEventTypes = [];
      return;
    }

    if (
      selectedEventTypes.length === 0 ||
      selectedEventTypes.some((id) => !allChipIds.includes(id))
    ) {
      selectedEventTypes = allChipIds;
    }
  });

  let filteredEvents = $derived.by(() => {
    const normalizedSearch = eventLogSearch.trim().toLowerCase();
    const allowedTypes = new Set(selectedEventTypes);

    return (session?.movementEvents ?? [])
      .filter((event: MovementEvent) => {
        if (allowedTypes.size > 0 && !allowedTypes.has(event.type)) {
          return false;
        }

        if (normalizedSearch) {
          const nameLower = event.participant.screenName.toLowerCase();
          const pinyin = buildPinyin(event.participant.screenName).toLowerCase();
          if (!nameLower.includes(normalizedSearch) && !pinyin.includes(normalizedSearch)) {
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

  function clearEventLogFilters() {
    eventLogSearch = '';
    selectedEventTypes = eventTypeChips.map((chip) => chip.id);
  }
</script>

{#if session}
  <section class="log-section">
    <div class="section-heading-row">
      <div>
        <div class="heading-with-badge">
          <h3>{t('进出记录', 'Entry/Exit Logs')}</h3>
          <span class="section-badge">{session.movementEvents.length} {t('条记录', 'records')}</span>
        </div>
        <p>{t('查看参与者进入、离开和等候室事件。', 'Review join, leave, and waiting room events.')}</p>
      </div>
    </div>

    <div class="filter-card event-log-filter-card" class:expanded={showEventLogFilters}>
      <div
        class="filter-section-bar"
        onclick={() => { showEventLogFilters = !showEventLogFilters; }}
        role="button"
        aria-expanded={showEventLogFilters}
        tabindex="0"
        onkeydown={(event: KeyboardEvent) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            showEventLogFilters = !showEventLogFilters;
          }
        }}
      >
        <span class="filter-toggle-btn">
          <span class="filter-toggle-icon">{showEventLogFilters ? '▼' : '▶'}</span>
          <span>{t('筛选与搜索', 'Filters & Search')}</span>
        </span>
        <!-- svelte-ignore a11y_click_events_have_key_events -->
        <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
        <div class="filter-section-actions" role="group" onclick={(event) => event.stopPropagation()}>
          <Tooltip content={t('清除筛选', 'Clear Filters')}>
            <button
              type="button"
              class="filter-section-btn"
              onclick={clearEventLogFilters}
              aria-label={t('清除筛选', 'Clear Filters')}
            >
              ↺
            </button>
          </Tooltip>
        </div>
      </div>
      {#if showEventLogFilters}
        <div class="filter-panel-body">
          <div class="search-row event-log-search-row">
            <input
              type="text"
              class="search-input"
              placeholder={t('搜索姓名或拼音...', 'Search by name or pinyin...')}
              bind:value={eventLogSearch}
            />
          </div>
          <ChipFilter
            chips={eventTypeChips}
            selected={selectedEventTypes}
            title={t('事件类型', 'Event Type')}
            compact={true}
            sortable={false}
            showActiveToggle={false}
            showReorderActions={false}
            isExpanded={expandedFilters}
            onSelectedChange={(value) => (selectedEventTypes = value)}
            onReorder={() => {}}
            onToggleExpand={() => (expandedFilters = !expandedFilters)}
          />
        </div>
      {/if}
    </div>

    {#if filteredEvents.length > 0}
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col" class="col-time">{t('时间', 'Time')}</th>
              <th scope="col" class="col-name">{t('姓名', 'Name')}</th>
              <th scope="col" class="col-event-type">{t('事件类型', 'Event Type')}</th>
            </tr>
          </thead>
          <tbody>
            {#each filteredEvents as event}
              {@const display = compactEventTypeDisplay[event.type]}
              <tr>
                <td class="event-time">{formatEventTime(event.timestamp)}</td>
                <td class="event-name">{event.participant.screenName}</td>
                <td>
                  <div class="event-type-cell">
                    <span class="event-dot" style="background:{getEventTypeDotColor(event.type)}"></span>
                    <span class="event-action">{t(display.action.zh, display.action.en)}</span>
                    {#if display.location}
                      <span 
                        class="event-location-badge" 
                        class:badge-meeting={display.location.en === 'Meeting'}
                        class:badge-waiting-room={display.location.en === 'Waiting Room'}
                      >
                        {t(display.location.zh, display.location.en)}
                      </span>
                    {/if}
                    {#if display.suffix}
                      <span class="event-suffix">{t(display.suffix.zh, display.suffix.en)}</span>
                    {/if}
                  </div>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {:else}
      <p class="empty-message">
        {eventLogSearch || selectedEventTypes.length !== eventTypeChips.length
          ? t('没有符合筛选条件的事件。', 'No matching events.')
          : t('暂无事件记录。', 'No events recorded yet.')}
      </p>
    {/if}
  </section>

  <section class="log-section split-section">
    <div class="section-heading-row">
      <div>
        <div class="heading-with-badge">
          <h3>{t('改名记录', 'Name Change Logs')}</h3>
          <span class="section-badge">{session.nameChangeEvents.length} {t('条记录', 'records')}</span>
        </div>
        <p>{t('单独记录同一参与者在会议中的 Zoom 名称变化。', 'Track Zoom name changes separately from movement events.')}</p>
      </div>
    </div>

    <div class="filter-card rename-filter-card" class:expanded={showRenameLogFilters}>
      <div
        class="filter-section-bar"
        onclick={() => { showRenameLogFilters = !showRenameLogFilters; }}
        role="button"
        aria-expanded={showRenameLogFilters}
        tabindex="0"
        onkeydown={(event: KeyboardEvent) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            showRenameLogFilters = !showRenameLogFilters;
          }
        }}
      >
        <span class="filter-toggle-btn">
          <span class="filter-toggle-icon">{showRenameLogFilters ? '▼' : '▶'}</span>
          <span>{t('筛选与搜索', 'Filters & Search')}</span>
        </span>
      </div>
      {#if showRenameLogFilters}
        <div class="filter-panel-body">
          <div class="search-row single-search-row event-log-search-row">
              <input
                type="text"
                class="search-input"
                placeholder={t('搜索旧名、新名或拼音...', 'Search old/new name or pinyin...')}
                bind:value={renameLogSearch}
              />
          </div>
        </div>
      {/if}
    </div>

    {#if filteredRenames.length > 0}
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col" class="col-time">{t('时间', 'Time')}</th>
              <th scope="col">{t('旧名称', 'Previous Name')}</th>
              <th scope="col" class="col-arrow">&rarr;</th>
              <th scope="col">{t('新名称', 'New Name')}</th>
            </tr>
          </thead>
          <tbody>
            {#each filteredRenames as event}
              <tr>
                <td class="event-time">{formatEventTime(event.timestamp)}</td>
                <td class="rename-name">{event.previousScreenName}</td>
                <td class="rename-arrow">&rarr;</td>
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
  </section>
{:else}
  <div class="empty-state">
    <p>{t('当前还没有正在进行的会议记录。', 'There is no active meeting record yet.')}</p>
  </div>
{/if}

<style>
  .log-section {
    display: flex;
    flex-direction: column;
    gap: 10px;
    color: var(--haven-text);
  }

  .split-section {
    margin-top: 14px;
    padding-top: 14px;
    border-top: 1px solid var(--haven-border);
  }

  .section-heading-row {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
    text-align: left;
  }

  .section-heading-row h3,
  .section-heading-row p {
    margin: 0;
  }

  .section-heading-row h3 {
    font-size: 15px;
    font-weight: 600;
    color: var(--haven-text);
    margin-bottom: 2px;
  }

  .heading-with-badge {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 4px;
  }

  .heading-with-badge h3 {
    margin: 0;
  }

  .section-heading-row p {
    margin-top: 4px;
    font-size: 13px;
    line-height: 1.5;
    color: var(--haven-text-muted);
  }

  .section-badge {
    display: inline-block;
    font-size: 12px;
    color: var(--haven-primary);
    background: var(--haven-primary-tint);
    border-radius: var(--haven-radius-pill);
    padding: 2px 8px;
    margin-top: 2px;
  }

  .filter-card {
    display: flex;
    flex-direction: column;
    gap: 0;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius);
    background: var(--haven-surface);
    overflow: hidden;
  }

  .rename-filter-card {
    margin-top: 2px;
  }

  .filter-section-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    min-height: 30px;
    padding: 5px 8px;
    background: var(--haven-surface);
    cursor: pointer;
    transition: background var(--haven-transition), border-color var(--haven-transition);
  }

  .filter-card.expanded .filter-section-bar {
    border-bottom: 1px solid var(--haven-border);
  }

  .filter-section-bar:hover {
    background: var(--haven-primary-tint);
  }

  .filter-toggle-btn {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 13px;
    font-weight: 600;
    color: var(--haven-text);
    pointer-events: none;
  }

  .filter-toggle-icon {
    width: 10px;
    text-align: center;
    font-size: 9px;
    color: var(--haven-text-muted);
  }

  .filter-section-bar > span:not(.filter-toggle-btn) {
    font-size: 13px;
    font-weight: 600;
    color: var(--haven-text);
  }

  .filter-section-actions {
    display: flex;
    gap: 2px;
  }

  .filter-section-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 24px;
    height: 24px;
    padding: 0 6px;
    border: 1.5px solid var(--haven-border);
    border-radius: var(--haven-radius-sm);
    background: var(--haven-bg);
    color: var(--haven-text-secondary);
    font-size: 12px;
    cursor: pointer;
    transition: background var(--haven-transition), border-color var(--haven-transition), color var(--haven-transition);
  }

  .filter-section-btn:hover {
    background: var(--haven-primary-wash);
    border-color: var(--haven-primary);
    color: var(--haven-primary);
  }

  .filter-section-btn:focus-visible,
  .filter-section-bar:focus-visible {
    outline: 2px solid var(--haven-primary);
    outline-offset: 2px;
  }

  .filter-panel-body {
    background: var(--haven-bg);
    padding: 0;
  }

  .event-log-filter-card :global(.chip-header) {
    border-top: none;
    border-left: none;
    border-right: none;
    border-bottom: 1px solid var(--haven-border);
    border-radius: 0;
    background: var(--haven-bg);
    padding: 5px 8px;
  }

  .event-log-filter-card :global(.chip-header:hover) {
    background: var(--haven-primary-tint);
  }

  .event-log-filter-card :global(.chip-list) {
    padding: 6px 8px 8px;
  }

  .search-row {
    display: flex;
    align-items: center;
    justify-content: flex-start;
    gap: 8px;
    flex-wrap: wrap;
    padding: 6px 8px;
    border-top: 1px solid var(--haven-border);
  }

  .event-log-search-row {
    border-top: none;
    border-bottom: 1px solid var(--haven-border);
  }

  .single-search-row {
    justify-content: flex-start;
  }

  .search-input {
    width: 100%;
    min-height: 32px;
    padding: 4px 28px 4px 8px;
    border: 1.5px solid var(--haven-border);
    border-radius: var(--haven-radius-sm);
    background: var(--haven-bg);
    color: var(--haven-text);
    font-size: 13px;
  }

  .search-input:focus {
    border-color: var(--haven-primary);
    box-shadow: 0 0 0 2px color-mix(in srgb, var(--haven-primary) 16%, transparent);
    outline: none;
  }

  .table-wrap {
    overflow: auto;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    background: var(--haven-bg);
  }

  table {
    width: 100%;
    min-width: 0;
    border-collapse: collapse;
    table-layout: fixed;
    background: var(--haven-bg);
    color: var(--haven-text);
  }

  th,
  td {
    padding: 8px 10px;
    border-bottom: 1px solid var(--haven-border);
    text-align: left;
    vertical-align: top;
    font-size: 13px;
  }

  th {
    background: color-mix(in srgb, var(--haven-surface) 86%, var(--haven-bg));
    color: var(--haven-text-secondary);
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  tbody tr:last-child td {
    border-bottom: none;
  }

  .col-time {
    width: 92px;
  }

  .col-name {
    width: 128px;
  }

  .col-event-type {
    width: 236px;
  }

  .col-arrow {
    width: 40px;
    text-align: center;
  }

  .event-time {
    font-family: monospace;
    font-size: 12px;
    color: var(--haven-text-muted);
    white-space: nowrap;
  }

  .event-name,
  .rename-name {
    font-size: 13px;
    font-weight: 600;
    color: var(--haven-text);
    word-break: break-word;
  }

  .event-type-cell {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .event-dot {
    width: 8px;
    height: 8px;
    border-radius: 999px;
    flex-shrink: 0;
  }

  .event-action {
    font-size: 13px;
    font-weight: 500;
    color: var(--haven-text);
  }

  .event-location-badge {
    display: inline-block;
    padding: 0px 6px;
    font-size: 11px;
    border-radius: var(--haven-radius-pill);
    font-weight: 500;
  }

  .badge-meeting {
    background: var(--haven-success-bg);
    color: var(--haven-success);
  }

  .badge-waiting-room {
    background: var(--haven-warning-bg);
    color: var(--haven-warning);
  }

  .event-suffix {
    font-size: 12px;
    color: var(--haven-text-secondary);
    font-style: italic;
  }

  .rename-arrow {
    text-align: center;
    font-size: 16px;
    color: var(--haven-text-secondary);
  }

  .empty-message,
  .empty-state {
    padding: 14px;
    border: 1px dashed var(--haven-border);
    border-radius: var(--haven-radius-lg);
    background: var(--haven-surface);
    color: var(--haven-text-muted);
    font-size: 13px;
    line-height: 1.5;
  }

  @media (max-width: 640px) {
    .col-time {
      width: 84px;
    }

    .col-name {
      width: 112px;
    }

    .col-event-type {
      width: 208px;
    }

    th,
    td {
      padding: 7px 8px;
    }
  }
</style>

