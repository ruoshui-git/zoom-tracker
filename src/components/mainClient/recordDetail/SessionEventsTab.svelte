<script lang="ts">
  import { DateTime } from 'luxon';
  import ChipFilter, { type Chip } from '../../common/ChipFilter.svelte';
  import StatusBadge from '../../common/StatusBadge.svelte';
  import type { MeetingEventType, MovementEvent, NameChangeEvent, SessionRecord } from '../../../lib/models';
  import { pickText, uiLanguage } from '../../../lib/i18n';
  import { buildPinyin } from '../../../lib/name-utils';
  import { eventTypeLabels } from '../../../lib/event-type-labels';

  let { session }: { session: SessionRecord } = $props();

  let eventLogSearch = $state('');
  let renameLogSearch = $state('');
  let expandedFilters = $state(true);
  let showEventLogFilters = $state(true);
  let showRenameLogFilters = $state(true);
  let eventSortDesc = $state(true);
  let renameSortDesc = $state(true);
  let selectedEventTypes = $state<string[]>([]);

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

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

  function getEventBadgeVariant(eventType: MeetingEventType) {
    if (eventType === 'leave') {
      return 'danger';
    }
    if (eventType === 'joinedBefore' || eventType === 'join') {
      return 'success';
    }
    if (
      eventType === 'waitingRoomJoinFromOutside' ||
      eventType === 'waitingRoomJoinFromMeeting' ||
      eventType === 'waitingRoomJoinedBefore'
    ) {
      return 'warning';
    }
    return 'muted';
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

    const sorted = (session?.movementEvents ?? [])
      .filter((event: MovementEvent) => {
        if (allowedTypes.size > 0 && !allowedTypes.has(event.type)) {
          return false;
        }

        if (!normalizedSearch) {
          return true;
        }

        const lower = event.participant.screenName.toLowerCase();
        const pinyin = buildPinyin(event.participant.screenName).toLowerCase();
        return lower.includes(normalizedSearch) || pinyin.includes(normalizedSearch);
      })
      .sort((left: MovementEvent, right: MovementEvent) =>
        eventSortDesc
          ? right.timestamp.localeCompare(left.timestamp)
          : left.timestamp.localeCompare(right.timestamp)
      );

    return sorted;
  });

  let filteredRenames = $derived.by(() => {
    const normalizedSearch = renameLogSearch.trim().toLowerCase();

    const sorted = (session?.nameChangeEvents ?? [])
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
        renameSortDesc
          ? right.timestamp.localeCompare(left.timestamp)
          : left.timestamp.localeCompare(right.timestamp)
      );

    return sorted;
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
    selectedEventTypes = eventTypeChips.map((chip) => chip.id);
  }
</script>

<details class="section-detail" open>
  <summary class="section-detail-summary">
    <span class="heading-with-badge">
      <span class="section-title-text">{t('进出记录', 'Entry/Exit Log')}</span>
      <span class="section-badge">{session?.movementEvents.length ?? 0} {t('条记录', 'records')}</span>
    </span>
  </summary>

  <section class="log-section">
    <div class="section-heading-row">
      <p>{t('查看参与者进入、离开和等候室事件。', 'Review join, leave, and waiting room events.')}</p>

      <div class="sort-controls">
        <button type="button" class="sort-btn" onclick={() => (eventSortDesc = !eventSortDesc)}>
          {eventSortDesc ? t('最新优先', 'Newest First') : t('最早优先', 'Oldest First')}
        </button>
      </div>
    </div>

    <div class="event-summary-grid">
      {#each Object.entries(eventTypeLabels) as [eventType, label]}
        <div class="event-summary-card">
          <StatusBadge
            label={t(label.zh, label.en)}
            variant={getEventBadgeVariant(eventType as MeetingEventType)}
            dot
          />
          <span class="event-summary-count">{eventTypeCounts[eventType as MeetingEventType] ?? 0}</span>
        </div>
      {/each}
    </div>

    <div class="filter-card" class:expanded={showEventLogFilters}>
    <div
      class="filter-section-bar"
      role="button"
      tabindex="0"
      aria-expanded={showEventLogFilters}
      onclick={() => (showEventLogFilters = !showEventLogFilters)}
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

      <div class="filter-section-actions" role="group">
        <button
          type="button"
          class="filter-section-btn"
          onclick={(event) => {
            event.stopPropagation();
            clearEventLogFilters();
          }}
          aria-label={t('清除筛选', 'Clear Filters')}
          title={t('清除筛选', 'Clear Filters')}
        >
          ↺
        </button>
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
          compact={false}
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
              <th scope="col" class="col-location">{t('位置', 'Location')}</th>
            </tr>
          </thead>
          <tbody>
            {#each filteredEvents as event}
              <tr>
                <td class="event-time">{formatEventTime(event.timestamp)}</td>
                <td class="event-name">{event.participant.screenName}</td>
                <td>
                  <StatusBadge
                    label={getEventTypeLabel(event.type)}
                    variant={getEventBadgeVariant(event.type)}
                    dot
                  />
                </td>
                <td>
                  <StatusBadge
                    label={getLocationLabel(event.participant.location)}
                    variant={event.participant.location === 'meeting' ? 'success' : 'warning'}
                  />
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
          : t('此会议无进出记录。', 'There are no entry/exit records for this meeting.')}
      </p>
    {/if}
  </section>
</details>

<details class="section-detail" open>
  <summary class="section-detail-summary">
    <span class="heading-with-badge">
      <span class="section-title-text">{t('改名记录', 'Name Change Log')}</span>
      <span class="section-badge">{session?.nameChangeEvents.length ?? 0} {t('条记录', 'records')}</span>
    </span>
  </summary>

  <section class="log-section split-section">
    <div class="section-heading-row">
      <p>{t('记录会议中参与者的 Zoom 名称变化。', 'Track Zoom display name changes during the meeting.')}</p>

      <div class="sort-controls">
        <button type="button" class="sort-btn" onclick={() => (renameSortDesc = !renameSortDesc)}>
          {renameSortDesc ? t('最新优先', 'Newest First') : t('最早优先', 'Oldest First')}
        </button>
      </div>
    </div>

    <div class="filter-card" class:expanded={showRenameLogFilters}>
    <div
      class="filter-section-bar"
      role="button"
      tabindex="0"
      aria-expanded={showRenameLogFilters}
      onclick={() => (showRenameLogFilters = !showRenameLogFilters)}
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
              <th scope="col">{t('之前名称', 'Previous')}</th>
              <th scope="col" class="col-arrow">→</th>
              <th scope="col">{t('新名称', 'New')}</th>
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
          : t('此会议无改名记录。', 'There are no name change records for this meeting.')}
      </p>
    {/if}
  </section>
</details>

<style>
  .log-section {
    display: flex;
    flex-direction: column;
    gap: 10px;
    color: var(--haven-text);
  }

  .section-detail {
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    background: var(--haven-surface);
    padding: 16px;
  }

  .section-detail-summary {
    cursor: pointer;
    list-style: none;
    margin: 0;
    padding: 8px 4px 12px;
  }

  .section-detail-summary::-webkit-details-marker {
    display: none;
  }

  .section-title-text {
    font-size: 18px;
    font-weight: 600;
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

  .heading-with-badge {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 4px;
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

  .section-heading-row p {
    margin: 4px 0 0;
    font-size: var(--haven-font-body-sm);
    line-height: 1.6;
    color: var(--haven-text-muted);
  }

  .sort-controls {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .sort-btn {
    font-size: var(--haven-font-body-sm);
    border: 1.5px solid var(--haven-border);
    border-radius: var(--haven-radius);
    background: var(--haven-bg);
    color: var(--haven-text-secondary);
    padding: 10px 20px;
    font-weight: 500;
    cursor: pointer;
    transition: background var(--haven-transition), border-color var(--haven-transition);
  }

  .sort-btn:hover {
    border-color: var(--haven-primary);
    color: var(--haven-primary);
  }

  .event-summary-grid {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .event-summary-card {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 8px 14px;
    border-radius: var(--haven-radius-pill);
    background: var(--haven-bg);
    border: 1px solid var(--haven-border);
    font-size: var(--haven-font-body-sm);
    color: var(--haven-text);
  }

  .event-summary-count {
    font-weight: 600;
  }

  .filter-card {
    display: flex;
    flex-direction: column;
    gap: 0;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius);
    background: var(--haven-bg);
    overflow: hidden;
  }

  .filter-card.expanded .filter-section-bar {
    border-bottom: 1px solid var(--haven-border);
  }

  .filter-section-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    min-height: 40px;
    padding: 10px 14px;
    background: var(--haven-surface);
    cursor: pointer;
    transition: background var(--haven-transition), border-color var(--haven-transition);
  }

  .filter-section-bar:hover {
    background: var(--haven-primary-tint);
  }

  .filter-toggle-btn {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 15px;
    font-weight: 600;
    color: var(--haven-text);
  }

  .filter-toggle-icon {
    font-size: 10px;
    color: var(--haven-text-muted);
    width: 14px;
    text-align: center;
  }

  .filter-section-actions {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .filter-section-btn {
    background: transparent;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-pill);
    padding: 4px 8px;
    color: var(--haven-text);
    cursor: pointer;
    font-size: var(--haven-font-caption);
  }

  .filter-panel-body {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 10px 14px;
  }

  .search-row {
    display: flex;
    align-items: center;
  }

  .search-input {
    width: 100%;
    border: 1.5px solid var(--haven-border);
    border-radius: var(--haven-radius-sm);
    background: var(--haven-bg);
    color: var(--haven-text);
    padding: 7px 12px;
    font-size: var(--haven-font-body-sm);
    outline: none;
    transition: border-color var(--haven-transition);
  }

  .search-input:focus {
    border-color: var(--haven-primary);
    box-shadow: 0 0 0 3px rgba(30, 58, 95, 0.12);
  }

  .search-input::placeholder {
    color: var(--haven-text-muted);
  }

  /* === Data Table (Design Guide compliant) === */
  .table-wrap {
    overflow: auto;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    box-shadow: var(--haven-shadow-sm);
    background: var(--haven-bg);
  }

  table {
    width: 100%;
    border-collapse: collapse;
    min-width: 460px;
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

  .col-time {
    width: 90px;
  }

  .col-name {
    width: 220px;
  }

  .col-event-type,
  .col-location,
  .col-arrow {
    width: 130px;
  }

  .empty-message {
    margin: 12px 0;
    color: var(--haven-text-muted);
    font-size: var(--haven-font-body-sm);
  }

  .rename-name {
    min-width: 120px;
  }

  .rename-arrow {
    text-align: center;
    width: 30px;
  }
</style>
