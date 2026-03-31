<script lang="ts">
  import { DateTime } from 'luxon';
  import {
    activeSessionQuery,
    meetingProfilesQuery,
    rosterPeopleQuery,
  } from '../../../lib/repository';
  import { pickText, uiLanguage } from '../../../lib/i18n';
  import { toast } from '../../../stores/toast';
  import {
    getLiveStatusLabel,
    getParticipantLocationLabel,
  } from '../../../lib/session-labels';
  import { buildPinyin } from '../../../lib/name-utils';
  import { sortGroupsByProfilePatterns } from '../../../lib/profile-patterns';
  import ChipFilter from '../../common/ChipFilter.svelte';
  import SortableFilterStack from './SortableFilterStack.svelte';
  import TableTooltip from '../../common/TableTooltip.svelte';
  import Tooltip from '../../common/Tooltip.svelte';
  import {
    formatDuplicateAwareZoomName,
    getCurrentProfileForSession,
    refreshLatestRosterAction,
  } from '../meeting-runtime';

  const activeSession = activeSessionQuery;
  const meetingProfiles = meetingProfilesQuery;
  const rosterPeople = rosterPeopleQuery;

  const statusColors: Record<string, string> = {
    present: 'var(--haven-success)',
    late: 'var(--haven-warning)',
    returnedAfterLongAbsence: 'var(--haven-info)',
    leftEarly: 'var(--haven-danger)',
    waitingRoom: 'var(--haven-warning)',
    missing: 'var(--haven-text-muted)',
  };

  const statusDotColors: Record<string, string> = {
    present: 'var(--haven-success)',
    late: 'var(--haven-warning)',
    returnedAfterLongAbsence: 'var(--haven-info)',
    leftEarly: 'var(--haven-danger)',
    waitingRoom: 'var(--haven-warning)',
    missing: 'var(--haven-text-muted)',
    unmatched: 'var(--haven-text-muted)',
    guest: 'var(--haven-text-muted)',
  };

  const DEFAULT_STATUS_SELECTION = [
    'present',
    'late',
    'missing',
    'leftEarly',
    'returnedAfterLongAbsence',
  ];

  const DEFAULT_STATUS_ORDER = [
    'present',
    'late',
    'returnedAfterLongAbsence',
    'leftEarly',
    'missing',
  ];

  const DEFAULT_EXPECTATION_SELECTION = ['expected', 'unexpected'];
  const DEFAULT_EXPECTATION_ORDER = ['expected', 'unexpected'];
  const DEFAULT_FILTER_SECTION_ORDER = ['expectation', 'status', 'group'];

  let isBusy = $state(false);
  let liveStatusSearch = $state('');
  let expectationFilterActive = $state(true);
  let expectationExpanded = $state(true);
  let statusFilterActive = $state(true);
  let groupFilterActive = $state(true);
  let selectedExpectationScopes = $state<string[]>([...DEFAULT_EXPECTATION_SELECTION]);
  let statusExpanded = $state(true);
  let groupExpanded = $state(true);
  let selectedStatuses = $state<string[]>([...DEFAULT_STATUS_SELECTION]);
  let selectedGroups = $state<string[]>([]);
  let expectationChipOrder = $state<string[]>([...DEFAULT_EXPECTATION_ORDER]);
  let statusChipOrder = $state<string[]>([...DEFAULT_STATUS_ORDER]);
  let groupChipOrder = $state<string[]>([]);
  let filterSectionOrder = $state<string[]>([...DEFAULT_FILTER_SECTION_ORDER]);
  let pinyinSortAscending = $state(true);
  let showFilters = $state(true);
  let isFlashing = $state(false);
  let tableElement: HTMLTableElement | null = $state(null);
  let columnWidths = $state<Record<string, string>>({
    index: '4ch',
    name: '8ch',
    status: '10ch',
    location: '10ch',
    group: '12ch',
    firstJoin: '10ch',
    lastSeen: '12ch',
    minutes: '10ch',
  });
  let resizingColumn = $state<string | null>(null);
  let resizeStartX = 0;
  let resizeStartWidth = 0;

  const MIN_INDEX_COLUMN_WIDTH = 20;
  const MIN_TABLE_COLUMN_WIDTH = 60;

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  function getExpectationId(row: { isExpected: boolean }) {
    return row.isExpected ? 'expected' : 'unexpected';
  }

  function getExpectationLabel(expectationId: string) {
    return expectationId === 'expected'
      ? t('应到成员', 'Expected Roster')
      : t('范围外成员', 'Unexpected Roster');
  }

  let session = $derived($activeSession);
  let currentProfile = $derived.by(() =>
    getCurrentProfileForSession(session, $meetingProfiles ?? [])
  );
  let isRosterMode = $derived.by(
    () => session?.mode === 'roster' && ($rosterPeople?.length ?? 0) > 0
  );

  let duplicateCounts = $derived.by(() => {
    const counts = new Map<string, number>();
    for (const row of session?.derivedRows ?? []) {
      counts.set(row.zoomName, (counts.get(row.zoomName) ?? 0) + 1);
    }
    return counts;
  });

  let simultaneousDuplicates = $derived.by(() => {
    const counts = new Map<string, number>();
    for (const participant of session?.latestRoster ?? []) {
      counts.set(participant.screenName, (counts.get(participant.screenName) ?? 0) + 1);
    }

    return [...counts.entries()]
      .filter(([, count]) => count > 1)
      .map(([name, count]) => ({ name, count }))
      .sort((left, right) => left.name.localeCompare(right.name, 'zh-CN'));
  });

  let matchedRows = $derived.by(() => {
    return (session?.derivedRows ?? []).filter((row) => {
      if (isRosterMode && !row.canonicalName) {
        return false;
      }
      if (['unmatched', 'guest'].includes(row.matchStatus)) {
        return false;
      }
      return true;
    });
  });

  let unmatchedCount = $derived.by(() => {
    return (session?.derivedRows ?? []).filter((row) => {
      return ['unmatched', 'guest'].includes(row.matchStatus);
    }).length;
  });

  let hasUnexpectedRosterParticipants = $derived.by(() => {
    if (!isRosterMode) {
      return false;
    }
    return matchedRows.some((row) => !row.isExpected);
  });

  let filterSections = $derived.by(() =>
    filterSectionOrder.map((id) => ({
      id,
      label: id === 'expectation'
        ? t('范围筛选', 'Roster Scope')
        : id === 'group'
          ? t('分组筛选', 'Groups')
          : t('状态筛选', 'Status'),
      visible: id === 'expectation'
        ? isRosterMode && hasUnexpectedRosterParticipants
        : id === 'group'
          ? isRosterMode
          : true,
    }))
  );

  let filterSectionStackKey = $derived.by(
    () => filterSections.filter((section) => section.visible).map((section) => section.id).join('|')
  );

  let allGroups = $derived.by(() => {
    const groups = new Set<string>();
    for (const person of $rosterPeople ?? []) {
      if (person.group) {
        groups.add(person.group);
      }
    }
    return Array.from(groups).sort((a, b) => a.localeCompare(b, 'zh-CN'));
  });

  $effect(() => {
    groupChipOrder = currentProfile?.groupSortOrder?.length
      ? sortGroupsByProfilePatterns(allGroups, currentProfile.groupSortOrder)
      : [...allGroups];
  });

  let previousGroupsKey = '';
  $effect(() => {
    const currentKey = [...allGroups].sort().join('\x00');
    if (currentKey === previousGroupsKey) {
      return;
    }
    const previousGroups = previousGroupsKey ? previousGroupsKey.split('\x00') : [];
    const added = allGroups.filter((group) => !previousGroups.includes(group));
    const removed = previousGroups.filter((group) => !allGroups.includes(group));
    if (added.length > 0 || removed.length > 0) {
      selectedGroups = [...selectedGroups.filter((group) => !removed.includes(group)), ...added];
    }
    previousGroupsKey = currentKey;
  });

  let sortedRows = $derived.by(() => {
    const rows = [...matchedRows];
    return rows.sort((left, right) => {
      for (const sectionId of filterSectionOrder) {
        if (sectionId === 'expectation' && isRosterMode && hasUnexpectedRosterParticipants && expectationFilterActive) {
          const leftExpectationId = getExpectationId(left);
          const rightExpectationId = getExpectationId(right);
          const leftExpectationIndex = expectationChipOrder.indexOf(leftExpectationId);
          const rightExpectationIndex = expectationChipOrder.indexOf(rightExpectationId);
          const leftExpectationSelected = selectedExpectationScopes.includes(leftExpectationId);
          const rightExpectationSelected = selectedExpectationScopes.includes(rightExpectationId);

          if (leftExpectationSelected && !rightExpectationSelected) return -1;
          if (!leftExpectationSelected && rightExpectationSelected) return 1;
          if (leftExpectationIndex !== rightExpectationIndex) {
            return leftExpectationIndex - rightExpectationIndex;
          }
          continue;
        }

        if (sectionId === 'status' && statusFilterActive) {
          const leftStatusIndex = statusChipOrder.indexOf(left.currentStatus);
          const rightStatusIndex = statusChipOrder.indexOf(right.currentStatus);
          const leftStatusSelected = selectedStatuses.includes(left.currentStatus);
          const rightStatusSelected = selectedStatuses.includes(right.currentStatus);

          if (leftStatusSelected && !rightStatusSelected) return -1;
          if (!leftStatusSelected && rightStatusSelected) return 1;
          if (leftStatusIndex !== rightStatusIndex) {
            return leftStatusIndex - rightStatusIndex;
          }
          continue;
        }

        if (sectionId === 'group' && isRosterMode && groupFilterActive) {
          const leftGroup = left.group || '';
          const rightGroup = right.group || '';
          const leftGroupIndex = groupChipOrder.indexOf(leftGroup);
          const rightGroupIndex = groupChipOrder.indexOf(rightGroup);
          const leftGroupSelected = selectedGroups.includes(leftGroup);
          const rightGroupSelected = selectedGroups.includes(rightGroup);

          if (leftGroupSelected && !rightGroupSelected) return -1;
          if (!leftGroupSelected && rightGroupSelected) return 1;
          if (leftGroupIndex !== rightGroupIndex) {
            return leftGroupIndex - rightGroupIndex;
          }
        }
      }

      const leftPinyin = left.pinyin || buildPinyin(left.canonicalName || left.zoomName);
      const rightPinyin = right.pinyin || buildPinyin(right.canonicalName || right.zoomName);
      const compare = leftPinyin.localeCompare(rightPinyin, 'zh-CN');
      return pinyinSortAscending ? compare : -compare;
    });
  });

  let filteredRows = $derived.by(() => {
    const normalizedSearch = liveStatusSearch.trim().toLowerCase();
    return sortedRows.filter((row) => {
      if (isRosterMode && hasUnexpectedRosterParticipants && expectationFilterActive) {
        if (selectedExpectationScopes.length === 0 || !selectedExpectationScopes.includes(getExpectationId(row))) {
          return false;
        }
      }

      if (statusFilterActive) {
        if (selectedStatuses.length === 0 || !selectedStatuses.includes(row.currentStatus)) {
          return false;
        }
      }

      if (isRosterMode && groupFilterActive) {
        if (selectedGroups.length === 0 || !selectedGroups.includes(row.group || '')) {
          return false;
        }
      }

      if (!normalizedSearch) {
        return true;
      }

      const zoomNameLower = row.zoomName.toLowerCase();
      const canonicalNameLower = (row.canonicalName ?? '').toLowerCase();
      const zoomPinyin = buildPinyin(row.zoomName).toLowerCase();
      const canonicalPinyin = row.canonicalName ? buildPinyin(row.canonicalName).toLowerCase() : '';
      return (
        zoomNameLower.includes(normalizedSearch) ||
        canonicalNameLower.includes(normalizedSearch) ||
        zoomPinyin.includes(normalizedSearch) ||
        canonicalPinyin.includes(normalizedSearch)
      );
    });
  });

  function startColumnResize(column: string, event: MouseEvent) {
    resizingColumn = column;
    resizeStartX = event.clientX;
    const currentWidth = columnWidths[column];
    resizeStartWidth = currentWidth?.endsWith('ch')
      ? Math.round(parseFloat(currentWidth) * 8)
      : parseInt(currentWidth) || 96;
    document.addEventListener('mousemove', handleColumnResize);
    document.addEventListener('mouseup', stopColumnResize);
    event.preventDefault();
    event.stopPropagation();
  }

  function handleColumnResize(event: MouseEvent) {
    if (!resizingColumn) {
      return;
    }
    const deltaX = event.clientX - resizeStartX;
    const newWidth = resizingColumn === 'index'
      ? Math.max(MIN_INDEX_COLUMN_WIDTH, resizeStartWidth + deltaX)
      : Math.max(MIN_TABLE_COLUMN_WIDTH, resizeStartWidth + deltaX);
    columnWidths[resizingColumn] = `${newWidth}px`;
  }

  function stopColumnResize() {
    resizingColumn = null;
    document.removeEventListener('mousemove', handleColumnResize);
    document.removeEventListener('mouseup', stopColumnResize);
  }

  async function runBusy(action: () => Promise<void>) {
    isBusy = true;
    try {
      await action();
      isFlashing = true;
      setTimeout(() => {
        isFlashing = false;
      }, 1200);
    } catch (error) {
      console.error(error);
      toast.error(`${t('操作失败：', 'Operation failed: ')}${error instanceof Error ? error.message : String(error)}`);
    } finally {
      isBusy = false;
    }
  }

  function resetAllFilters() {
    liveStatusSearch = '';
    statusFilterActive = true;
    statusExpanded = true;
    selectedStatuses = [...DEFAULT_STATUS_SELECTION];
    statusChipOrder = [...DEFAULT_STATUS_ORDER];
    groupFilterActive = true;
    groupExpanded = true;
    selectedGroups = [...allGroups];
    groupChipOrder = [...allGroups];
    expectationFilterActive = true;
    expectationExpanded = true;
    selectedExpectationScopes = [...DEFAULT_EXPECTATION_SELECTION];
    expectationChipOrder = [...DEFAULT_EXPECTATION_ORDER];
    filterSectionOrder = [...DEFAULT_FILTER_SECTION_ORDER];
  }

  function expandAllFilters() {
    statusExpanded = true;
    groupExpanded = true;
    expectationExpanded = true;
  }

  function collapseAllFilters() {
    statusExpanded = false;
    groupExpanded = false;
    expectationExpanded = false;
  }
</script>

{#if session}
  <section class="status-shell">
    {#if simultaneousDuplicates.length > 0}
      <div class="duplicate-warning">
        <strong>{t('重复姓名提醒：', 'Duplicate name warning:')}</strong>
        <span>{simultaneousDuplicates.map((duplicate) => `${duplicate.name} (${duplicate.count}${t('人', ' people')})`).join('、')}</span>
      </div>
    {/if}

    <div class="result-bar" aria-live="polite">
      <span class="result-count">
        {t('当前显示', 'Showing')} <strong>{filteredRows.length}</strong> / {matchedRows.length} {t('人', 'participants')}{unmatchedCount > 0 ? ` (${unmatchedCount} ${t('未匹配', 'unmatched')})` : ''}
      </span>
      <Tooltip content={t('刷新', 'Refresh')}>
        <button
          type="button"
          class="result-refresh-btn"
          onclick={() => runBusy(refreshLatestRosterAction)}
          disabled={isBusy}
          aria-label={t('刷新', 'Refresh')}
        >
          ↻
        </button>
      </Tooltip>
    </div>

    <div class="filter-panel" class:expanded={showFilters}>
      <div
        class="filter-section-bar"
        onclick={() => { showFilters = !showFilters; }}
        role="button"
        aria-expanded={showFilters}
        tabindex="0"
        onkeydown={(event: KeyboardEvent) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            showFilters = !showFilters;
          }
        }}
      >
        <span class="filter-toggle-btn">
          <span class="filter-toggle-icon">{showFilters ? '▼' : '▶'}</span>
          <span>{t('筛选与排序', 'Filters & Sort')}</span>
        </span>
        <!-- svelte-ignore a11y_click_events_have_key_events -->
        <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
        <div class="filter-section-actions" role="group" onclick={(event) => event.stopPropagation()}>
          <Tooltip content={t('全部重置', 'Reset All')}>
            <button type="button" class="filter-section-btn" onclick={resetAllFilters}>↺</button>
          </Tooltip>
          <Tooltip content={t('全部展开', 'Expand All')}>
            <button type="button" class="filter-section-btn" onclick={expandAllFilters}>⊞</button>
          </Tooltip>
          <Tooltip content={t('全部折叠', 'Collapse All')}>
            <button type="button" class="filter-section-btn" onclick={collapseAllFilters}>⊟</button>
          </Tooltip>
        </div>
      </div>

      {#if showFilters}
        <div class="filter-panel-body">
          <div class="filter-name-search">
            <div class="filter-name-input-wrap">
              <input
                type="text"
                class="filter-name-input"
                placeholder={t('姓名/拼音…', 'Name / pinyin…')}
                bind:value={liveStatusSearch}
              />
              {#if liveStatusSearch}
                <button
                  type="button"
                  class="filter-name-clear"
                  onclick={() => { liveStatusSearch = ''; }}
                  aria-label={t('清除', 'Clear')}
                >✕</button>
              {/if}
            </div>
            <Tooltip content={t('切换姓名排序方向', 'Toggle name sort direction')}>
              <button type="button" class="sort-dir-btn" onclick={() => { pinyinSortAscending = !pinyinSortAscending; }}>
                {pinyinSortAscending ? 'A→Z' : 'Z→A'}
              </button>
            </Tooltip>
          </div>

          <div class="filter-groups-container">
            {#key filterSectionStackKey}
              <SortableFilterStack
                sections={filterSections}
                onSectionReorder={(newOrder) => {
                  filterSectionOrder = newOrder;
                }}
              >
              {#snippet expectation({ handleAttach, isSortingSections })}
                {#snippet expectationSectionHandle()}
                  <span
                    class="header-drag-handle"
                    {@attach handleAttach}
                    role="button"
                    tabindex="0"
                    aria-label={t('拖动范围筛选分组', 'Drag roster scope section')}
                    onclick={(event) => event.stopPropagation()}
                    onkeydown={(event) => event.stopPropagation()}
                  >
                    ⋮⋮
                  </span>
                {/snippet}

                {#key expectationChipOrder}
                  <ChipFilter
                    compact={true}
                    title={t('范围筛选', 'Roster Scope')}
                    sectionHandle={expectationSectionHandle}
                    chips={expectationChipOrder.map((id) => ({
                      id,
                      label: getExpectationLabel(id),
                      count: matchedRows.filter((row) => getExpectationId(row) === id).length,
                      type: 'expectation' as const,
                    }))}
                    selected={selectedExpectationScopes}
                    isExpanded={isSortingSections ? false : expectationExpanded}
                    showReset={true}
                    isActive={expectationFilterActive}
                    hideEmptyChips={true}
                    onSelectedChange={(selected) => { selectedExpectationScopes = selected; }}
                    onReorder={(newOrder) => { expectationChipOrder = newOrder; }}
                    onSelectAll={() => { selectedExpectationScopes = [...DEFAULT_EXPECTATION_SELECTION]; }}
                    onInvertOrder={() => { expectationChipOrder = [...expectationChipOrder].reverse(); }}
                    onIsActiveChange={(active) => { expectationFilterActive = active; }}
                    onToggleExpand={() => { expectationExpanded = !expectationExpanded; }}
                    onReset={() => {
                      expectationFilterActive = true;
                      expectationExpanded = true;
                      selectedExpectationScopes = [...DEFAULT_EXPECTATION_SELECTION];
                      expectationChipOrder = [...DEFAULT_EXPECTATION_ORDER];
                    }}
                  />
                {/key}
              {/snippet}

              {#snippet status({ handleAttach, isSortingSections })}
                {#snippet statusSectionHandle()}
                  <span
                    class="header-drag-handle"
                    {@attach handleAttach}
                    role="button"
                    tabindex="0"
                    aria-label={t('拖动状态筛选分组', 'Drag status section')}
                    onclick={(event) => event.stopPropagation()}
                    onkeydown={(event) => event.stopPropagation()}
                  >
                    ⋮⋮
                  </span>
                {/snippet}

                {#key statusChipOrder}
                  <ChipFilter
                    compact={true}
                    title={t('状态筛选', 'Status')}
                    sectionHandle={statusSectionHandle}
                    chips={statusChipOrder.map((id) => ({
                      id,
                      label: getLiveStatusLabel(id, $uiLanguage),
                      count: matchedRows.filter((row) => row.currentStatus === id).length,
                      color: statusColors[id],
                      type: 'status' as const,
                    }))}
                    selected={selectedStatuses}
                    isExpanded={isSortingSections ? false : statusExpanded}
                    showReset={true}
                    isActive={statusFilterActive}
                    hideEmptyChips={true}
                    onSelectedChange={(selected) => { selectedStatuses = selected; }}
                    onReorder={(newOrder) => { statusChipOrder = newOrder; }}
                    onSelectAll={() => { selectedStatuses = [...DEFAULT_STATUS_SELECTION]; }}
                    onInvertOrder={() => { statusChipOrder = [...statusChipOrder].reverse(); }}
                    onIsActiveChange={(active) => { statusFilterActive = active; }}
                    onToggleExpand={() => { statusExpanded = !statusExpanded; }}
                    onReset={() => {
                      statusFilterActive = true;
                      statusExpanded = true;
                      selectedStatuses = [...DEFAULT_STATUS_SELECTION];
                      statusChipOrder = [...DEFAULT_STATUS_ORDER];
                    }}
                  />
                {/key}
              {/snippet}

              {#snippet group({ handleAttach, isSortingSections })}
                {#snippet groupSectionHandle()}
                  <span
                    class="header-drag-handle"
                    {@attach handleAttach}
                    role="button"
                    tabindex="0"
                    aria-label={t('拖动分组筛选分组', 'Drag group section')}
                    onclick={(event) => event.stopPropagation()}
                    onkeydown={(event) => event.stopPropagation()}
                  >
                    ⋮⋮
                  </span>
                {/snippet}

                {#key groupChipOrder}
                  <ChipFilter
                    compact={true}
                    title={t('分组筛选', 'Groups')}
                    sectionHandle={groupSectionHandle}
                    chips={groupChipOrder.map((id) => ({
                      id,
                      label: id || t('未分组', 'Ungrouped'),
                      count: matchedRows.filter((row) => (row.group || '') === id).length,
                      type: 'group' as const,
                    }))}
                    selected={selectedGroups}
                    isExpanded={isSortingSections ? false : groupExpanded}
                    showReset={true}
                    isActive={groupFilterActive}
                    hideEmptyChips={true}
                    onSelectedChange={(selected) => { selectedGroups = selected; }}
                    onReorder={(newOrder) => { groupChipOrder = newOrder; }}
                    onSelectAll={() => { selectedGroups = [...allGroups]; }}
                    onInvertOrder={() => { groupChipOrder = [...groupChipOrder].reverse(); }}
                    onIsActiveChange={(active) => { groupFilterActive = active; }}
                    onToggleExpand={() => { groupExpanded = !groupExpanded; }}
                    onReset={() => {
                      groupFilterActive = true;
                      groupExpanded = true;
                      selectedGroups = [...allGroups];
                      groupChipOrder = [...allGroups];
                    }}
                  />
                {/key}
              {/snippet}
              </SortableFilterStack>
            {/key}
          </div>
        </div>
      {/if}
    </div>

    <div class="table-wrap">
      <table bind:this={tableElement} class:flash={isFlashing}>
        <thead>
          <tr>
            <th scope="col" style="width: {columnWidths['index']}" class="th-resizable"><span>#</span><!-- svelte-ignore a11y_no_noninteractive_element_interactions --><div class="th-resize-handle" onmousedown={(event) => startColumnResize('index', event)} role="separator" aria-label={t('调整列宽', 'Resize column')}></div></th>
            <th scope="col" style="width: {columnWidths['name']}" class="th-resizable"><span>{isRosterMode ? t('姓名', 'Name') : t('Zoom 名称', 'Zoom Name')}</span><!-- svelte-ignore a11y_no_noninteractive_element_interactions --><div class="th-resize-handle" onmousedown={(event) => startColumnResize('name', event)} role="separator" aria-label={t('调整列宽', 'Resize column')}></div></th>
            <th scope="col" style="width: {columnWidths['status']}" class="th-resizable"><span>{t('状态', 'Status')}</span><!-- svelte-ignore a11y_no_noninteractive_element_interactions --><div class="th-resize-handle" onmousedown={(event) => startColumnResize('status', event)} role="separator" aria-label={t('调整列宽', 'Resize column')}></div></th>
            <th scope="col" style="width: {columnWidths['location']}" class="th-resizable"><span>{t('位置', 'Location')}</span><!-- svelte-ignore a11y_no_noninteractive_element_interactions --><div class="th-resize-handle" onmousedown={(event) => startColumnResize('location', event)} role="separator" aria-label={t('调整列宽', 'Resize column')}></div></th>
            {#if isRosterMode}
              <th scope="col" style="width: {columnWidths['group']}" class="th-resizable"><span>{t('组别', 'Group')}</span><!-- svelte-ignore a11y_no_noninteractive_element_interactions --><div class="th-resize-handle" onmousedown={(event) => startColumnResize('group', event)} role="separator" aria-label={t('调整列宽', 'Resize column')}></div></th>
            {/if}
            <th scope="col" style="width: {columnWidths['firstJoin']}" class="th-resizable"><span>{t('首次进入', 'First Join')}</span><!-- svelte-ignore a11y_no_noninteractive_element_interactions --><div class="th-resize-handle" onmousedown={(event) => startColumnResize('firstJoin', event)} role="separator" aria-label={t('调整列宽', 'Resize column')}></div></th>
            <th scope="col" style="width: {columnWidths['lastSeen']}" class="th-resizable"><span>{t('最后进入/退出', 'Last Entry/Exit')}</span><!-- svelte-ignore a11y_no_noninteractive_element_interactions --><div class="th-resize-handle" onmousedown={(event) => startColumnResize('lastSeen', event)} role="separator" aria-label={t('调整列宽', 'Resize column')}></div></th>
            <th scope="col" style="width: {columnWidths['minutes']}" class="th-resizable"><span>{t('在线分钟', 'Minutes Present')}</span><!-- svelte-ignore a11y_no_noninteractive_element_interactions --><div class="th-resize-handle" onmousedown={(event) => startColumnResize('minutes', event)} role="separator" aria-label={t('调整列宽', 'Resize column')}></div></th>
          </tr>
        </thead>
        <tbody>
          {#each filteredRows as row, index}
            <tr class={`status-${row.currentStatus}`}>
              <td><span class="cell-content" data-tooltip={(index + 1).toString()}>{index + 1}</span></td>
              <td>
                {#if isRosterMode}
                  {@const nameInfo = `${row.canonicalName ?? t('未匹配', 'Unmatched')}${row.canonicalName && row.canonicalName !== row.zoomName ? ` (${row.zoomName})` : ''}${row.sharedName ? ' · ' + t('疑似共用账号名', 'Possible Shared Account Name') : ''}`}
                  {@const tooltipContent = !row.isExpected ? `${nameInfo}\n${t('⚠️ 范围外参会者：此成员已匹配到花名册，但其分组不在当前会议配置的包含范围内。', '⚠️ Unexpected participant: matched to the roster, but their group is outside the current meeting profile.')}` : nameInfo}
                  <span class="cell-content name-cell-content" data-tooltip={tooltipContent}>
                    {#if !row.isExpected}
                      <span class="unexpected-indicator" role="img" aria-label={t('范围外参会者', 'Unexpected roster participant')}>⚠️</span>
                    {/if}
                    <strong>{row.canonicalName ?? t('未匹配', 'Unmatched')}</strong>
                    {#if row.canonicalName && row.canonicalName !== row.zoomName}
                      ({row.zoomName})
                    {/if}
                    {#if row.sharedName}
                      <div class="row-note">{t('疑似共用账号名', 'Possible Shared Account Name')}</div>
                    {/if}
                  </span>
                {:else}
                  <span class="cell-content" data-tooltip={formatDuplicateAwareZoomName({ zoomName: row.zoomName, participantUUID: row.participantUUID, duplicateCount: duplicateCounts.get(row.zoomName) ?? 0, zoomNames: row.zoomNames })}>
                    <strong>{formatDuplicateAwareZoomName({ zoomName: row.zoomName, participantUUID: row.participantUUID, duplicateCount: duplicateCounts.get(row.zoomName) ?? 0, zoomNames: row.zoomNames })}</strong>
                  </span>
                {/if}
              </td>
              <td><span class="cell-content status-chip" data-tooltip={getLiveStatusLabel(row.currentStatus, $uiLanguage)}><span class="status-dot" style="background:{statusDotColors[row.currentStatus] ?? 'var(--haven-text-muted)'}"></span>{getLiveStatusLabel(row.currentStatus, $uiLanguage)}</span></td>
              <td>
                {#if row.currentLocation === 'waiting-room'}
                  <span class="cell-content waiting-room-pill" data-tooltip={getParticipantLocationLabel(row.currentLocation, $uiLanguage)}>{getParticipantLocationLabel(row.currentLocation, $uiLanguage)}</span>
                {:else}
                  <span class="cell-content" data-tooltip={getParticipantLocationLabel(row.currentLocation, $uiLanguage)}>{getParticipantLocationLabel(row.currentLocation, $uiLanguage)}</span>
                {/if}
              </td>
              {#if isRosterMode}
                <td><span class="cell-content" data-tooltip={row.group ?? ''}>{row.group ?? ''}</span></td>
              {/if}
              <td><span class="cell-content" data-tooltip={row.firstJoinAt ? DateTime.fromISO(row.firstJoinAt).toFormat('HH:mm:ss') : ''}>{row.firstJoinAt ? DateTime.fromISO(row.firstJoinAt).toFormat('HH:mm:ss') : ''}</span></td>
              <td><span class="cell-content" data-tooltip={row.lastSeenAt ? DateTime.fromISO(row.lastSeenAt).toFormat('HH:mm:ss') : ''}>{row.lastSeenAt ? DateTime.fromISO(row.lastSeenAt).toFormat('HH:mm:ss') : ''}</span></td>
              <td><span class="cell-content" data-tooltip={row.totalPresenceMinutes.toString()}>{row.totalPresenceMinutes}</span></td>
            </tr>
          {/each}
        </tbody>
      </table>
      <TableTooltip targetTable={tableElement} />
    </div>
  </section>
{/if}

<style>
  .status-shell {
    color: var(--haven-text);
  }

  .duplicate-warning {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    align-items: flex-start;
    margin-bottom: 8px;
    padding: 8px 10px;
    border: 1px solid var(--haven-danger-border);
    border-radius: var(--haven-radius);
    background: var(--haven-danger-bg);
    color: var(--haven-danger);
    font-size: 13px;
  }

  .result-bar {
    display: flex;
    align-items: center;
    justify-content: flex-start;
    gap: 8px;
    margin: 6px 0;
  }

  .result-count {
    font-size: 14px;
    color: var(--haven-text-muted);
    font-weight: 500;
    text-align: left;
  }

  .result-count strong {
    font-size: 14px;
    font-weight: 600;
    color: var(--haven-primary);
  }

  .result-refresh-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    padding: 0;
    border-radius: 50%;
    border: 1.5px solid var(--haven-border);
    background: var(--haven-surface);
    color: var(--haven-text-secondary);
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    transition: background var(--haven-transition), border-color var(--haven-transition), color var(--haven-transition);
  }

  .result-refresh-btn:hover:not(:disabled) {
    border-color: var(--haven-primary);
    color: var(--haven-primary);
  }

  .result-refresh-btn:focus-visible,
  .filter-section-btn:focus-visible,
  .sort-dir-btn:focus-visible,
  .filter-name-clear:focus-visible {
    outline: 2px solid var(--haven-primary);
    outline-offset: 2px;
  }

  .result-refresh-btn:disabled,
  .filter-section-btn:disabled,
  .sort-dir-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
    pointer-events: none;
  }

  .filter-panel {
    margin-top: 8px;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius);
    overflow: hidden;
    background: var(--haven-surface);
  }

  .filter-panel-body {
    background: var(--haven-bg);
  }

  .filter-section-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 5px 8px;
    background: var(--haven-surface);
    cursor: pointer;
    transition: background var(--haven-transition), border-color var(--haven-transition);
  }

  .filter-panel.expanded .filter-section-bar {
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

  .filter-section-actions {
    display: flex;
    gap: 2px;
  }

  .filter-section-btn,
  .sort-dir-btn {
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

  .filter-section-btn:hover,
  .sort-dir-btn:hover {
    background: var(--haven-primary-wash);
    border-color: var(--haven-primary);
    color: var(--haven-primary);
  }

  .filter-name-search {
    display: flex;
    align-items: center;
    gap: 5px;
    padding: 5px 8px;
    border-bottom: 1px solid var(--haven-border);
    background: var(--haven-bg);
  }

  .filter-name-input-wrap {
    position: relative;
    flex: 1;
  }

  .filter-name-input {
    width: 100%;
    padding: 4px 26px 4px 8px;
    border: 1.5px solid var(--haven-border);
    border-radius: var(--haven-radius-sm);
    font-size: 13px;
    color: var(--haven-text);
    background: var(--haven-bg);
    outline: none;
    transition: border-color var(--haven-transition), box-shadow var(--haven-transition);
  }

  .filter-name-input:focus {
    border-color: var(--haven-primary);
    box-shadow: 0 0 0 2px rgba(30, 58, 95, 0.12);
  }

  .filter-name-input::placeholder {
    color: var(--haven-text-muted);
  }

  .filter-name-clear {
    position: absolute;
    right: 4px;
    top: 50%;
    transform: translateY(-50%);
    padding: 2px 3px;
    border: none;
    border-radius: 3px;
    background: none;
    color: var(--haven-text-muted);
    font-size: 11px;
    cursor: pointer;
    line-height: 1;
  }

  .filter-name-clear:hover {
    color: var(--haven-danger);
  }

  .filter-groups-container {
    background: var(--haven-bg);
  }

  .table-wrap {
    overflow-x: auto;
    margin-top: 8px;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    box-shadow: var(--haven-shadow-sm);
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
    padding: 6px;
    border: 1px solid var(--haven-border);
    vertical-align: top;
  }

  th {
    background: var(--haven-surface);
    font-size: 12px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.3px;
    color: var(--haven-text-secondary);
  }

  td {
    white-space: nowrap;
    overflow: hidden;
    max-width: 0;
  }

  .cell-content {
    display: inline-block;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    vertical-align: top;
  }

  .name-cell-content {
    display: inline-flex;
    align-items: flex-start;
    gap: 4px;
  }

  .status-chip {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }

  .status-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    flex-shrink: 0;
  }

  .waiting-room-pill {
    display: inline-flex;
    align-items: center;
    padding: 2px 8px;
    border-radius: var(--haven-radius-pill);
    border: 1px solid var(--haven-warning-border);
    background: var(--haven-warning-bg);
    color: var(--haven-warning);
    font-size: 12px;
    font-weight: 600;
    line-height: 1.35;
  }

  .row-note {
    margin-top: 2px;
    color: var(--haven-warning);
    font-size: 12px;
  }

  tr.status-missing {
    opacity: 0.55;
  }

  tr.status-missing td {
    font-style: italic;
  }

  tr.status-late {
    background-color: color-mix(in srgb, var(--haven-warning-bg) 50%, white);
  }

  tr.status-leftEarly {
    background-color: color-mix(in srgb, var(--haven-danger-bg) 50%, white);
  }

  tr.status-returnedAfterLongAbsence {
    background-color: color-mix(in srgb, var(--haven-info-bg) 50%, white);
  }

  tr.status-guest,
  tr.status-unmatched {
    background-color: var(--haven-surface);
  }

  .th-resizable {
    position: relative;
    user-select: none;
  }

  .th-resizable > span {
    user-select: text;
  }

  .th-resize-handle {
    position: absolute;
    right: 0;
    top: 0;
    bottom: 0;
    width: 8px;
    cursor: col-resize;
    border-right: 2px solid transparent;
    transition: background-color var(--haven-transition);
  }

  .th-resize-handle:hover,
  .th-resize-handle:active {
    background: rgba(30, 58, 95, 0.15);
    border-right-color: var(--haven-primary);
  }

  @keyframes flash-highlight {
    0% {
      background-color: var(--haven-warning-bg);
    }
    100% {
      background-color: var(--haven-bg);
    }
  }

  table.flash {
    animation: flash-highlight 1.2s ease-out;
  }

  @media (max-width: 480px) {
    .result-bar {
      grid-template-columns: 1fr;
    }

    .result-bar-left,
    .result-bar-center,
    .result-bar-right {
      justify-content: center;
    }
  }
</style>