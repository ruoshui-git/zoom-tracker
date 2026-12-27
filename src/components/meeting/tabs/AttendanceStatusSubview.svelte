<script lang="ts">
  import { onDestroy, untrack } from 'svelte';
  import { DateTime } from 'luxon';
  import {
    activeSessionQuery,
    meetingProfilesQuery,
    rosterPeopleQuery,
    rosterGroupsQuery,
  } from '../../../lib/repository';
  import { createAppDebugLogger } from '../../../lib/debug-log';
  import { pickText, uiLanguage } from '../../../lib/i18n-core';
  import { toast } from '../../../stores/toast';
  import { appActions } from '../../../stores/app-state';
  import { filterDefaults } from '../../../lib/filter-defaults-store';
  import {
    getMatchStatusLabel,
    getMatchStatusVariant,
    getParticipantLocationLabel,
  } from '../../../lib/session-labels';
  import {
    ATTENDANCE_TAGS,
    deriveAttendanceTags,
    getPresetTags,
    sortAttendanceTagsByPriority,
    type AttendanceTag,
  } from '../../../lib/attendance-status';
  import { buildPinyin, GROUP_UNGROUPED, normalizeGroup } from '../../../lib/name-utils';
  import { sortGroupsByProfilePatterns } from '../../../lib/profile-patterns';
  import { compareGroupCodes, groupMatchesSearch, groupName } from '../../../lib/roster-groups';
  import GroupLabel from '../../common/GroupLabel.svelte';
  import StatusBadge from '../../common/StatusBadge.svelte';
  import type { SummaryStatKey } from '../../../lib/status-summary-config';
  import ChipFilter from '../../common/ChipFilter.svelte';
  import SortableFilterStack from './SortableFilterStack.svelte';
  import TableTooltip from '../../common/TableTooltip.svelte';
  import Tooltip from '../../common/Tooltip.svelte';
  import {
    formatDuplicateAwareZoomName,
    getCurrentProfileForSession,
    refreshLatestRosterAction,
  } from '../meeting-runtime';

  const log = createAppDebugLogger('attendance-status-subview');

  const activeSession = activeSessionQuery;
  const meetingProfiles = meetingProfilesQuery;
  const rosterPeople = rosterPeopleQuery;
  const rosterGroups = rosterGroupsQuery;

  const tagInfoById = new Map(ATTENDANCE_TAGS.map((tag) => [tag.id, tag]));
  const DEFAULT_STATUS_TAG_SELECTION: AttendanceTag[] = [
    'seen',
    'full_present',
    'late',
    'returned',
    'left_early',
    'missing',
  ];

  const DEFAULT_EXPECTATION_SELECTION = ['expected', 'unexpected'];
  const DEFAULT_EXPECTATION_ORDER = ['expected', 'unexpected'];
  const DEFAULT_FILTER_SECTION_ORDER = ['expectation', 'group'];
  const LIVE_COLUMNS_STORAGE_KEY = 'attendflow.liveColumns.v1';
  const optionalColumns = [
    { id: 'status', zh: '状态', en: 'Status' },
    { id: 'location', zh: '位置', en: 'Location' },
    { id: 'group', zh: '分组', en: 'Group' },
    { id: 'firstJoin', zh: '首次进入', en: 'First Join' },
    { id: 'lastSeen', zh: '最后进入/退出', en: 'Last Entry/Exit' },
    { id: 'minutes', zh: '在线分钟', en: 'Minutes Present' },
  ] as const;
  type OptionalColumn = (typeof optionalColumns)[number]['id'];
  type ColumnId = 'index' | 'name' | OptionalColumn;
  type SortColumn = 'name' | 'firstJoin' | 'lastSeen' | 'minutes';

  let isBusy = $state(false);
  let liveStatusSearch = $state('');
  let expectationFilterActive = $state(true);
  let expectationExpanded = $state(!$filterDefaults.allClosed);
  // Status filter is hidden (no chip UI) — controlled by summary bar presets
  let statusFilterActive = $state(false);
  let selectedStatusTags = $state<AttendanceTag[]>([...DEFAULT_STATUS_TAG_SELECTION]);
  let groupFilterActive = $state(true);
  let selectedExpectationScopes = $state<string[]>([...DEFAULT_EXPECTATION_SELECTION]);
  let groupExpanded = $state(!$filterDefaults.allClosed);
  let selectedGroups = $state<string[]>([]);
  let expectationChipOrder = $state<string[]>([...DEFAULT_EXPECTATION_ORDER]);
  let groupChipOrder = $state<string[]>([]);
  let filterSectionOrder = $state<string[]>([...DEFAULT_FILTER_SECTION_ORDER]);
  let sortColumn = $state<SortColumn>('name');
  let sortAscending = $state(true);
  let showFilters = $state(!$filterDefaults.allClosed);
  let isFlashing = $state(false);
  let tableElement: HTMLTableElement | null = $state(null);
  let hiddenColumns = $state(readHiddenColumns());
  let columnPickerOpen = $state(false);
  let columnPicker = $state<HTMLDivElement>();
  let columnPickerButton = $state<HTMLButtonElement>();
  const columnPickerId = $props.id();
  let indexWidth = $state(0);
  let columnWidths = $state<Partial<Record<ColumnId, number>>>({});
  let resizingColumn: ColumnId | null = null;
  let resizeStartX = 0;
  let resizeStartWidth = 0;
  let resizeScale = 1;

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
  let isRosterMode = $derived(session?.mode === 'roster');
  let meetingMode = $derived.by(() => (session?.mode ?? 'generic'));
  let availableColumns = $derived(optionalColumns.filter(({ id }) => id !== 'group' || isRosterMode));
  let visibleColumns = $derived([
    { id: 'index' as const, label: '#' },
    { id: 'name' as const, label: isRosterMode ? t('姓名', 'Name') : t('Zoom 名称', 'Zoom Name') },
    ...availableColumns.filter(({ id }) => !hiddenColumns.includes(id))
      .map(({ id, zh, en }) => ({ id, label: t(zh, en) })),
  ]);
  let sortColumnInfo = $derived(optionalColumns.find(({ id }) => id === sortColumn));
  let sortArrow = $derived(sortAscending ? '↑' : '↓');

  function isSortColumn(id: ColumnId): id is SortColumn {
    return id === 'name' || id === 'firstJoin' || id === 'lastSeen' || id === 'minutes';
  }

  function toggleSort(column: SortColumn) {
    sortAscending = sortColumn === column ? !sortAscending : column !== 'minutes';
    sortColumn = column;
  }

  function readHiddenColumns(): OptionalColumn[] {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(LIVE_COLUMNS_STORAGE_KEY) ?? '[]');
      return Array.isArray(saved) ? optionalColumns.map(({ id }) => id).filter((id) => saved.includes(id)) : [];
    } catch {
      return [];
    }
  }

  function setColumnVisible(id: OptionalColumn, visible: boolean) {
    hiddenColumns = visible ? hiddenColumns.filter((column) => column !== id) : [...hiddenColumns, id];
    // A hidden column can't show its sort arrow, so fall back to the default Name sort.
    if (!visible && (id as string) === sortColumn) {
      sortColumn = 'name';
      sortAscending = true;
    }
    try {
      localStorage.setItem(LIVE_COLUMNS_STORAGE_KEY, JSON.stringify(hiddenColumns));
    } catch {
      // The picker still works for this mount if storage is unavailable.
    }
  }

  function closeColumnPickerOnOutsideClick(event: MouseEvent) {
    if (columnPickerOpen && columnPicker && !event.composedPath().includes(columnPicker)) {
      columnPickerOpen = false;
    }
  }

  function closeColumnPickerOnEscape(event: KeyboardEvent) {
    if (columnPickerOpen && event.key === 'Escape') {
      columnPickerOpen = false;
      columnPickerButton?.focus();
    }
  }

  function trackIndexWidth(node: HTMLElement) {
    indexWidth = node.offsetWidth;
    const observer = new ResizeObserver(([entry]) => {
      indexWidth = entry.borderBoxSize?.[0]?.inlineSize ?? node.offsetWidth;
    });
    observer.observe(node, { box: 'border-box' });
    return () => observer.disconnect();
  }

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

  function isIgnoredRow(row: { matchStatus: string }) {
    return row.matchStatus === 'unmatched' || row.matchStatus === 'guest';
  }

  const ignoredRows = $derived(isRosterMode ? (session?.derivedRows ?? []).filter(isIgnoredRow) : []);

  let ignoredPresentCount = $derived.by(() => {
    return (session?.derivedRows ?? []).filter((row) => {
      return row.isCurrentlyPresent && ['unmatched', 'guest'].includes(row.matchStatus);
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
        : t('分组筛选', 'Groups'),
      visible: id === 'expectation'
        ? isRosterMode && hasUnexpectedRosterParticipants
        : isRosterMode,
    }))
  );

  let filterSectionStackKey = $derived.by(
    () => filterSections.filter((section) => section.visible).map((section) => section.id).join('|')
  );

  let allGroups = $derived.by(() => {
    const groups = new Set(($rosterGroups ?? []).map((group) => group.code));
    for (const person of $rosterPeople ?? []) {
      groups.add(normalizeGroup(person.group));
    }
    for (const row of matchedRows) groups.add(normalizeGroup(row.group));
    return Array.from(groups).sort(compareGroupCodes);
  });

  let previousGroupCodes = new Set<string>();
  let previousSortRulesKey = '[]';
  let hasManualGroupOrder = false;

  function setManualGroupOrder(order: string[]) {
    groupChipOrder = order;
    hasManualGroupOrder = true;
  }

  $effect(() => {
    const groupsChanged = allGroups.length !== previousGroupCodes.size ||
      allGroups.some((group) => !previousGroupCodes.has(group));
    const sortRules = currentProfile?.groupSortOrder ?? [];
    const sortRulesKey = JSON.stringify(sortRules);
    const sortRulesChanged = sortRulesKey !== previousSortRulesKey;
    if (!groupsChanged && !sortRulesChanged) return;

    if (sortRulesChanged) {
      hasManualGroupOrder = false;
      previousSortRulesKey = sortRulesKey;
    }
    const currentGroupCodes = new Set(allGroups);
    const profileOrder = sortRules.length ? sortGroupsByProfilePatterns(allGroups, sortRules) : [...allGroups];
    groupChipOrder = hasManualGroupOrder
      ? [
          ...untrack(() => groupChipOrder.filter((group) => currentGroupCodes.has(group))),
          ...profileOrder.filter((group) => !previousGroupCodes.has(group)),
        ]
      : profileOrder;

    if (groupsChanged) {
      const added = allGroups.filter((group) => !previousGroupCodes.has(group));
      selectedGroups = [...untrack(() => selectedGroups).filter((group) => currentGroupCodes.has(group)), ...added];
      previousGroupCodes = currentGroupCodes;
    }
  });

  let sortedRows = $derived.by(() => {
    const rows = [...matchedRows, ...ignoredRows];
    const direction = sortAscending ? 1 : -1;
    const DEFAULT_STATUS_ORDER = ['present', 'late', 'returnedAfterLongAbsence', 'leftEarly', 'missing'];
    return rows.sort((left, right) => {
      const ignoredOrder = Number(isIgnoredRow(left)) - Number(isIgnoredRow(right));
      if (ignoredOrder) return ignoredOrder;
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

        if (sectionId === 'group' && isRosterMode && groupFilterActive) {
          const leftGroup = normalizeGroup(left.group);
          const rightGroup = normalizeGroup(right.group);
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

      if (sortColumn === 'name') {
        // Default view keeps the status grouping (present, late, returned, left early, absent).
        const leftStatusIndex = DEFAULT_STATUS_ORDER.indexOf(left.currentStatus);
        const rightStatusIndex = DEFAULT_STATUS_ORDER.indexOf(right.currentStatus);
        if (leftStatusIndex !== rightStatusIndex) {
          return (leftStatusIndex === -1 ? 999 : leftStatusIndex) - (rightStatusIndex === -1 ? 999 : rightStatusIndex);
        }
      } else if (sortColumn === 'minutes') {
        const leftMinutes = Number(left.totalPresenceMinutes);
        const rightMinutes = Number(right.totalPresenceMinutes);
        const leftMissing = !Number.isFinite(leftMinutes);
        const rightMissing = !Number.isFinite(rightMinutes);
        if (leftMissing !== rightMissing) return leftMissing ? 1 : -1;
        if (!leftMissing && leftMinutes !== rightMinutes) return (leftMinutes - rightMinutes) * direction;
      } else if (sortColumn === 'firstJoin' || sortColumn === 'lastSeen') {
        const field = sortColumn === 'firstJoin' ? 'firstJoinAt' : 'lastSeenAt';
        const leftTime = Date.parse(left[field] ?? '');
        const rightTime = Date.parse(right[field] ?? '');
        const leftMissing = Number.isNaN(leftTime);
        const rightMissing = Number.isNaN(rightTime);
        if (leftMissing !== rightMissing) return leftMissing ? 1 : -1;
        if (!leftMissing && leftTime !== rightTime) return (leftTime - rightTime) * direction;
      }

      const leftPinyin = left.pinyin || buildPinyin(left.canonicalName || left.zoomName);
      const rightPinyin = right.pinyin || buildPinyin(right.canonicalName || right.zoomName);
      const compare = leftPinyin.localeCompare(rightPinyin, 'zh-CN');
      return sortColumn === 'name' ? compare * direction : compare;
    });
  });

  let filteredRows = $derived.by(() => {
    const normalizedSearch = liveStatusSearch.trim().toLowerCase();
    return sortedRows.filter((row) => {
      const ignored = isIgnoredRow(row);
      if (isRosterMode && !ignored && hasUnexpectedRosterParticipants && expectationFilterActive) {
        if (selectedExpectationScopes.length === 0 || !selectedExpectationScopes.includes(getExpectationId(row))) {
          return false;
        }
      }

      if (statusFilterActive) {
        const rowTags = deriveAttendanceTags(row, meetingMode, {
          includeIdentityTags: false,
          includeIgnoredAggregate: true,
        });
        if (selectedStatusTags.length === 0 || !rowTags.some((tag) => selectedStatusTags.includes(tag))) {
          return false;
        }
      }

      if (isRosterMode && !ignored && groupFilterActive) {
        const rowGroup = normalizeGroup(row.group);
        if (selectedGroups.length === 0 || !selectedGroups.includes(rowGroup)) {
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
        canonicalPinyin.includes(normalizedSearch) ||
        (isRosterMode && groupMatchesSearch(row.group, normalizedSearch, $rosterGroups ?? []))
      );
    });
  });

  $effect(() => {
    if (!session) {
      return;
    }

    log.debug('[AttendanceStatusSubview.svelte] table rows recalculated', {
      sessionId: session.sessionId,
      originSessionKey: session.originSessionKey,
      mode: session.mode,
      matchedRowCount: matchedRows.length,
      filteredRowCount: filteredRows.length,
      ignoredPresentCount,
      selectedStatusTags,
      statusFilterActive,
      selectedGroups,
      groupFilterActive,
      selectedExpectationScopes,
      expectationFilterActive,
      rowsWithPresence: (session.derivedRows ?? []).map((row) => ({
        entityId: row.entityId,
        sessionParticipantId: row.sessionParticipantId,
        participantUUID: row.participantUUID,
        zoomName: row.zoomName,
        canonicalName: row.canonicalName,
        matchStatus: row.matchStatus,
        currentStatus: row.currentStatus,
        isCurrentlyPresent: row.isCurrentlyPresent,
        firstJoinAt: row.firstJoinAt,
        lastSeenAt: row.lastSeenAt,
        totalPresenceMinutes: row.totalPresenceMinutes,
        absenceCount: row.absenceCount,
        currentLocation: row.currentLocation,
      })),
      displayedRows: filteredRows.map((row) => ({
        entityId: row.entityId,
        zoomName: row.zoomName,
        canonicalName: row.canonicalName,
        currentStatus: row.currentStatus,
        derivedTags: deriveAttendanceTags(row, meetingMode, {
          includeIdentityTags: false,
          includeIgnoredAggregate: false,
        }),
        matchStatus: row.matchStatus,
        isCurrentlyPresent: row.isCurrentlyPresent,
        totalPresenceMinutes: row.totalPresenceMinutes,
        absenceCount: row.absenceCount,
      })),
    });
  });

  $effect.pre(() => {
    appActions.update((actions) => ({
      ...actions,
      setFilterPreset: (status: string) => {
        // Reset other chip filters to initial state (select all, keep ordering)
        selectedExpectationScopes = [...DEFAULT_EXPECTATION_SELECTION];
        selectedGroups = [...groupChipOrder];
        expectationFilterActive = false;
        groupFilterActive = false;

        const presetTags = getPresetTags(status as SummaryStatKey);
        if (presetTags.length > 0) {
          selectedStatusTags = [...presetTags];
          statusFilterActive = true;
          return;
        }

        selectedStatusTags = [...DEFAULT_STATUS_TAG_SELECTION];
        statusFilterActive = false;
      },
    }));

    return () => {
      appActions.update((actions) => ({
        ...actions,
        setFilterPreset: undefined,
      }));
    };
  });

  function startColumnResize(column: ColumnId, event: MouseEvent) {
    const header = (event.currentTarget as HTMLElement).closest('th')!;
    resizingColumn = column;
    resizeStartX = event.clientX;
    resizeStartWidth = header.offsetWidth;
    resizeScale = header.getBoundingClientRect().width / resizeStartWidth || 1;
    document.addEventListener('mousemove', handleColumnResize);
    document.addEventListener('mouseup', stopColumnResize);
    event.preventDefault();
    event.stopPropagation();
  }

  function handleColumnResize(event: MouseEvent) {
    if (!resizingColumn) {
      return;
    }
    const deltaX = (event.clientX - resizeStartX) / resizeScale;
    const newWidth = resizingColumn === 'index'
      ? Math.max(MIN_INDEX_COLUMN_WIDTH, resizeStartWidth + deltaX)
      : Math.max(MIN_TABLE_COLUMN_WIDTH, resizeStartWidth + deltaX);
    columnWidths[resizingColumn] = Math.round(newWidth);
  }

  function stopColumnResize() {
    resizingColumn = null;
    document.removeEventListener('mousemove', handleColumnResize);
    document.removeEventListener('mouseup', stopColumnResize);
  }

  onDestroy(() => {
    if (resizingColumn) stopColumnResize();
  });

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
    // Reset hidden status filter (show all)
    statusFilterActive = false;
    selectedStatusTags = [...DEFAULT_STATUS_TAG_SELECTION];
    // Reset visible chip filters
    groupFilterActive = true;
    groupExpanded = true;
    selectedGroups = [...allGroups];
    groupChipOrder = [...allGroups];
    hasManualGroupOrder = false;
    expectationFilterActive = true;
    expectationExpanded = true;
    selectedExpectationScopes = [...DEFAULT_EXPECTATION_SELECTION];
    expectationChipOrder = [...DEFAULT_EXPECTATION_ORDER];
    filterSectionOrder = [...DEFAULT_FILTER_SECTION_ORDER];
    sortColumn = 'name';
    sortAscending = true;
  }

  function expandAllFilters() {
    groupExpanded = true;
    expectationExpanded = true;
  }

  function collapseAllFilters() {
    groupExpanded = false;
    expectationExpanded = false;
  }

  let useCompactStatusTags = $derived((columnWidths.status ?? Infinity) < 120);

  function getDisplayStatusTags(row: (typeof filteredRows)[number]): AttendanceTag[] {
    const tags = sortAttendanceTagsByPriority(deriveAttendanceTags(row, meetingMode, {
      includeIdentityTags: false,
      includeIgnoredAggregate: false,
    }).filter((tag) => (meetingMode === 'generic' ? tag !== 'missing' && tag !== 'ignored' : true)));

    if (tags.length === 0) {
      return [];
    }

    const hasFullPresent = tags.includes('full_present');
    const collapsed = hasFullPresent ? tags.filter((tag) => tag !== 'seen') : tags;
    if (!useCompactStatusTags) {
      return collapsed;
    }

    return collapsed.slice(0, 2);
  }

  function getHiddenStatusTagCount(row: (typeof filteredRows)[number]) {
    const tags = sortAttendanceTagsByPriority(deriveAttendanceTags(row, meetingMode, {
      includeIdentityTags: false,
      includeIgnoredAggregate: false,
    }).filter((tag) => (meetingMode === 'generic' ? tag !== 'missing' && tag !== 'ignored' : true)));
    const normalized = tags.includes('full_present') ? tags.filter((tag) => tag !== 'seen') : tags;
    if (!useCompactStatusTags) {
      return 0;
    }
    return Math.max(0, normalized.length - 2);
  }

  function getStatusTagLabel(tag: AttendanceTag, compact = false) {
    const info = tagInfoById.get(tag);
    if (!info) {
      return tag;
    }
    return compact ? t(info.zhCompact, info.enCompact) : t(info.zh, info.en);
  }

  function getStatusTagColor(tag: AttendanceTag) {
    const info = tagInfoById.get(tag);
    return info?.colorVar ?? '--haven-text-muted';
  }

  function getStatusTagTooltip(row: (typeof filteredRows)[number]) {
    const tags = sortAttendanceTagsByPriority(deriveAttendanceTags(row, meetingMode, {
      includeIdentityTags: false,
      includeIgnoredAggregate: false,
    }).filter((tag) => (meetingMode === 'generic' ? tag !== 'missing' && tag !== 'ignored' : true)));
    const normalized = tags.includes('full_present') ? tags.filter((tag) => tag !== 'seen') : tags;
    return normalized.map((tag) => getStatusTagLabel(tag, false)).join('、');
  }
</script>

<svelte:window onclickcapture={closeColumnPickerOnOutsideClick} onkeydowncapture={closeColumnPickerOnEscape} />

{#if session}
  <section class="status-shell">
    {#if simultaneousDuplicates.length > 0}
      <div class="duplicate-warning">
        <strong>{t('⚠ 重复姓名：', '⚠ Duplicate names:')}</strong>
        <span>{simultaneousDuplicates.map((duplicate) => `${duplicate.name} (${duplicate.count}${t('人', ' people')})`).join('、')}</span>
        <span class="duplicate-warning-note">{t('检测到同名参与者，考勤匹配可能不准确。', 'Duplicate names detected. Attendance matching may be inaccurate.')}</span>
      </div>
    {/if}

    <div class="result-bar">
      <span class="result-count" aria-live="polite">
        {t('当前显示', 'Showing')} <strong>{filteredRows.length}</strong> / {matchedRows.length + ignoredRows.length} {t('人', 'participants')}{ignoredPresentCount > 0 ? ` (${ignoredPresentCount} ${t('不计入', 'ignored')})` : ''}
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
      <div class="column-picker" bind:this={columnPicker}>
        <button
          type="button"
          class="column-picker-btn"
          bind:this={columnPickerButton}
          aria-expanded={columnPickerOpen}
          aria-controls={columnPickerOpen ? columnPickerId : undefined}
          onclick={() => { columnPickerOpen = !columnPickerOpen; }}
        >{t('列', 'Columns')}</button>
        {#if columnPickerOpen}
          <div class="column-options" id={columnPickerId} role="group" aria-label={t('显示列', 'Visible columns')}>
            {#each availableColumns as { id, zh, en } (id)}
              <label>
                <input type="checkbox" checked={!hiddenColumns.includes(id)} onchange={(event) => setColumnVisible(id, event.currentTarget.checked)} />
                {t(zh, en)}
              </label>
            {/each}
          </div>
        {/if}
      </div>
    </div>

    <div class="filter-panel" class:expanded={showFilters}>
      <div
        class="filter-section-bar"
        onclick={() => { showFilters = !showFilters; }}
        role="button"
        aria-expanded={showFilters}
        tabindex="0"
        onkeydown={(event: KeyboardEvent) => {
          if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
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
            <button type="button" class="filter-section-btn" aria-label={t('全部重置', 'Reset All')} onclick={resetAllFilters}>↺</button>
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
                placeholder={isRosterMode ? t('姓名/拼音/分组…', 'Name / pinyin / group…') : t('姓名/拼音…', 'Name / pinyin…')}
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
            <Tooltip content={t('切换排序方向', 'Toggle sort direction')}>
              <button type="button" class="sort-dir-btn" onclick={() => toggleSort(sortColumn)}>
                {sortColumnInfo ? `${t(sortColumnInfo.zh, sortColumnInfo.en)} ${sortArrow}` : sortAscending ? 'A→Z' : 'Z→A'}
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
                      expectationExpanded = !$filterDefaults.allClosed;
                      selectedExpectationScopes = [...DEFAULT_EXPECTATION_SELECTION];
                      expectationChipOrder = [...DEFAULT_EXPECTATION_ORDER];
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
                      label: id === GROUP_UNGROUPED
                        ? t('未分组', 'Ungrouped')
                        : id,
                      count: matchedRows.filter((row) => normalizeGroup(row.group) === id).length,
                      tooltip: groupName(id, $rosterGroups ?? []),
                      type: 'group' as const,
                    }))}
                    selected={selectedGroups}
                    isExpanded={isSortingSections ? false : groupExpanded}
                    showReset={true}
                    isActive={groupFilterActive}
                    onSelectedChange={(selected) => { selectedGroups = selected; }}
                    onReorder={setManualGroupOrder}
                    onSelectAll={() => { selectedGroups = [...allGroups]; }}
                    onInvertOrder={() => setManualGroupOrder([...groupChipOrder].reverse())}
                    onIsActiveChange={(active) => { groupFilterActive = active; }}
                    onToggleExpand={() => { groupExpanded = !groupExpanded; }}
                    onReset={() => {
                      groupFilterActive = true;
                      groupExpanded = !$filterDefaults.allClosed;
                      selectedGroups = [...allGroups];
                      groupChipOrder = [...allGroups];
                      hasManualGroupOrder = false;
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
      <table bind:this={tableElement} class:flash={isFlashing} style:--index-width={`${indexWidth}px`}>
        <thead>
          <tr>
            {#each visibleColumns as { id, label } (id)}
              <th
                scope="col"
                aria-sort={id === sortColumn ? (sortAscending ? 'ascending' : 'descending') : undefined}
                class="th-resizable"
                class:sticky-index={id === 'index'}
                class:sticky-name={id === 'name'}
                style:--column-width={columnWidths[id] === undefined ? undefined : `${columnWidths[id]}px`}
                {@attach id === 'index' ? trackIndexWidth : undefined}
              >
                {#if isSortColumn(id)}
                  <button type="button" class="sort-header" onclick={() => toggleSort(id)}>
                    <span class="cell-content" data-tooltip={label}>{label}</span>
                    <span class="sort-indicator" class:sort-indicator-active={id === sortColumn} aria-hidden="true">{id === sortColumn ? sortArrow : '↕'}</span>
                  </button>
                {:else}
                  <span class="cell-content" data-tooltip={label}>{label}</span>
                {/if}
                <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
                <div class="th-resize-handle" onmousedown={(event) => startColumnResize(id, event)} role="separator" aria-label={t('调整列宽', 'Resize column')}></div>
              </th>
            {/each}
          </tr>
        </thead>
        <tbody>
          {#each filteredRows as row, index}
            <tr class={`status-${row.currentStatus}`}>
              {#each visibleColumns as { id } (id)}
                <td
                  class:sticky-index={id === 'index'}
                  class:sticky-name={id === 'name'}
                  style:--column-width={columnWidths[id] === undefined ? undefined : `${columnWidths[id]}px`}
                >
                  {#if id === 'index'}
                    <span class="cell-content" data-tooltip={(index + 1).toString()}>{index + 1}</span>
                  {:else if id === 'name'}
                    {#if isRosterMode}
                      {@const ignored = isIgnoredRow(row)}
                      {@const name = ignored ? row.zoomName : row.canonicalName ?? row.zoomName}
                      {@const outsideProfile = !ignored && !row.isExpected}
                      {@const nameInfo = `${name}${!ignored && row.canonicalName && row.canonicalName !== row.zoomName ? ` (${row.zoomName})` : ''}${row.sharedName ? ' · ' + t('疑似重名或共用账号名', 'Possible Duplicate or Shared Name') : ''}`}
                      {@const tooltipContent = outsideProfile ? `${nameInfo}\n${t('⚠️ 范围外参会者：此成员已匹配到花名册，但其分组不在当前考勤配置的包含范围内。', '⚠️ Unexpected participant: matched to the roster, but their group is outside the current attendance profile.')}` : nameInfo}
                      {#if ignored}
                        <span class="cell-content name-with-match" data-tooltip={tooltipContent}>
                          <strong>{name}</strong>
                          <StatusBadge compact label={getMatchStatusLabel(row.matchStatus, $uiLanguage)} variant={getMatchStatusVariant(row.matchStatus)} />
                        </span>
                      {:else}
                      <span class="cell-content" data-tooltip={tooltipContent}>
                        {#if outsideProfile}
                          <span role="img" aria-label={t('范围外参会者', 'Unexpected roster participant')}>⚠️</span>
                        {/if}
                        <strong>{name}</strong>
                        {#if row.canonicalName && row.canonicalName !== row.zoomName}
                          ({row.zoomName})
                        {/if}
                        {#if row.sharedName}
                          <span class="row-note">{t('疑似重名或共用账号名', 'Possible Duplicate or Shared Name')}</span>
                        {/if}
                      </span>
                      {/if}
                    {:else}
                      {@const name = formatDuplicateAwareZoomName({ zoomName: row.zoomName, participantUUID: row.participantUUID, duplicateCount: duplicateCounts.get(row.zoomName) ?? 0, zoomNames: row.zoomNames })}
                      <span class="cell-content" data-tooltip={name}><strong>{name}</strong></span>
                    {/if}
                  {:else if id === 'status'}
                    <span class="cell-content status-chip-list" data-tooltip={getStatusTagTooltip(row)}>
                      {#each getDisplayStatusTags(row) as tag}
                        <span class="status-chip-tag" style={`color: var(${getStatusTagColor(tag)}); background: color-mix(in srgb, var(${getStatusTagColor(tag)}) 12%, var(--haven-bg)); border-color: color-mix(in srgb, var(${getStatusTagColor(tag)}) 22%, var(--haven-bg));`}>
                          {getStatusTagLabel(tag, useCompactStatusTags)}
                        </span>
                      {/each}
                      {#if getHiddenStatusTagCount(row) > 0}
                        <span class="status-chip-overflow">+{getHiddenStatusTagCount(row)}</span>
                      {/if}
                    </span>
                  {:else if id === 'location'}
                    {@const locationLabel = getParticipantLocationLabel(row.currentLocation, $uiLanguage)}
                    <span class="cell-content" class:waiting-room-pill={row.currentLocation === 'waiting-room'} data-tooltip={locationLabel}>{locationLabel}</span>
                  {:else if id === 'group'}
                    <span class="cell-content"><GroupLabel code={row.group} groups={$rosterGroups ?? []} /></span>
                  {:else if id === 'firstJoin' || id === 'lastSeen'}
                    {@const timestamp = id === 'firstJoin' ? row.firstJoinAt : row.lastSeenAt}
                    {@const time = timestamp ? DateTime.fromISO(timestamp).toFormat('HH:mm:ss') : ''}
                    <span class="cell-content" data-tooltip={time}>{time}</span>
                  {:else}
                    <span class="cell-content" data-tooltip={String(row.totalPresenceMinutes ?? '')}>{row.totalPresenceMinutes ?? ''}</span>
                  {/if}
                </td>
              {/each}
            </tr>
          {:else}
            <tr>
              <td class="empty-row" colspan={visibleColumns.length}>{t('没有参与者可显示', 'No participants to display')}</td>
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

  .duplicate-warning-note {
    display: block;
    width: 100%;
    font-weight: normal;
    opacity: 0.85;
  }

  .result-bar {
    display: flex;
    flex-wrap: wrap;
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

  .result-refresh-btn,
  .column-picker-btn {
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

  .column-picker {
    position: relative;
    margin-inline-start: auto;
  }

  .column-picker-btn {
    width: auto;
    padding-inline: 8px;
    border-radius: var(--haven-radius-sm);
    font-size: 12px;
  }

  .column-options {
    position: absolute;
    z-index: 4;
    top: calc(100% + 4px);
    right: 0;
    min-width: max-content;
    padding: 4px;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius);
    background: var(--haven-bg);
    box-shadow: var(--haven-shadow-md);
    font-size: 13px;
  }

  .column-options label {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 4px 8px;
    border-radius: var(--haven-radius-sm);
    cursor: pointer;
  }

  .column-options label:hover,
  .column-options label:focus-within {
    background: var(--haven-primary-wash);
  }

  .column-options input {
    margin: 0;
    accent-color: var(--haven-primary);
  }

  .result-refresh-btn:hover:not(:disabled),
  .column-picker-btn:hover,
  .column-picker-btn[aria-expanded='true'] {
    border-color: var(--haven-primary);
    color: var(--haven-primary);
  }

  .result-refresh-btn:focus-visible,
  .column-picker-btn:focus-visible,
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

  .sort-dir-btn {
    white-space: nowrap;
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
    min-width: 0;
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
    width: max-content;
    min-width: 100%;
    border-spacing: 0;
    background: var(--haven-bg);
    color: var(--haven-text);
    font-size: 14px;
  }

  th,
  td {
    --cell-padding: 6px;
    width: var(--column-width, auto);
    padding: 6px var(--cell-padding);
    border-right: 1px solid var(--haven-border);
    border-bottom: 1px solid var(--haven-border);
    vertical-align: top;
    white-space: nowrap;
  }

  th {
    position: relative;
    background: var(--haven-surface);
    font-size: 12px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.3px;
    color: var(--haven-text-secondary);
  }

  .sticky-index,
  .sticky-name {
    position: sticky;
    z-index: 1;
  }

  .sticky-index {
    left: 0;
  }

  .sticky-name {
    left: var(--index-width);
    box-shadow: 2px 0 0 var(--haven-border);
  }

  th.sticky-index,
  th.sticky-name {
    z-index: 2;
  }

  .empty-row {
    color: var(--haven-text-muted);
    text-align: center;
  }

  .cell-content {
    display: inline-block;
    max-width: calc(var(--column-width) - 2 * var(--cell-padding) - 1px);
    overflow: hidden;
    text-overflow: ellipsis;
    vertical-align: top;
  }

  /* Keep the sticky name narrow enough that the scrolling headers stay reachable in Zoom's side panel. */
  td.sticky-name .cell-content,
  th.sticky-name .cell-content {
    max-width: calc(var(--column-width, min(240px, 45vw)) - 2 * var(--cell-padding) - 1px);
  }

  .status-chip-list {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    overflow: hidden;
  }

  .name-with-match {
    display: inline-flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 4px;
  }

  .name-with-match strong {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .status-chip-tag {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: 1px solid transparent;
    border-radius: var(--haven-radius-pill);
    padding: 1px 6px;
    font-size: 11px;
    font-weight: 600;
    line-height: 1.3;
    flex-shrink: 0;
  }

  .status-chip-overflow {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 1px 6px;
    border-radius: var(--haven-radius-pill);
    border: 1px dashed var(--haven-border);
    color: var(--haven-text-muted);
    font-size: 11px;
    font-weight: 600;
    background: var(--haven-surface);
    flex-shrink: 0;
  }

  .waiting-room-pill {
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
    margin-inline-start: 4px;
    color: var(--haven-warning);
    font-size: 12px;
  }

  tbody tr {
    background-color: var(--row-bg, var(--haven-bg));
  }

  tbody tr:hover {
    background-color: color-mix(in srgb, var(--row-bg, var(--haven-bg)) 70%, var(--haven-primary-tint));
  }

  td.sticky-index,
  td.sticky-name {
    background-color: inherit;
  }

  tr.status-missing td {
    color: var(--haven-text-muted);
    font-style: italic;
  }

  tr.status-late {
    --row-bg: color-mix(in srgb, var(--haven-warning-bg) 50%, var(--haven-bg));
  }

  tr.status-leftEarly {
    --row-bg: color-mix(in srgb, var(--haven-danger-bg) 50%, var(--haven-bg));
  }

  tr.status-returnedAfterLongAbsence {
    --row-bg: color-mix(in srgb, var(--haven-info-bg) 50%, var(--haven-bg));
  }

  tr.status-guest,
  tr.status-unmatched {
    --row-bg: var(--haven-surface);
  }

  .th-resizable {
    user-select: none;
  }

  .th-resizable > span {
    user-select: text;
  }

  .sort-header {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    max-width: calc(var(--column-width) - 2 * var(--cell-padding) - 5px);
    margin-inline-end: 4px;
    padding: 0;
    border: 0;
    background: transparent;
    color: inherit;
    font: inherit;
    letter-spacing: inherit;
    text-transform: inherit;
    vertical-align: top;
    cursor: pointer;
  }

  .sort-header:hover {
    color: var(--haven-primary);
  }

  .sort-indicator {
    flex: none;
    color: var(--haven-text-muted);
  }

  .sort-indicator-active {
    color: var(--haven-primary);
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
    background: var(--haven-primary-tint);
    border-right-color: var(--haven-primary);
  }

  @keyframes flash-highlight {
    0% {
      background-color: var(--haven-warning-bg);
    }
    100% {
      background-color: var(--row-bg, var(--haven-bg));
    }
  }

  table.flash tbody tr {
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
