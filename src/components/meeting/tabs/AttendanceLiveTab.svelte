<script lang="ts">
  import { DateTime } from 'luxon';
  import {
    activeSessionQuery,
    aliasMappingsQuery,
    exportSessionArtifacts,
    meetingProfilesQuery,
    rosterPeopleQuery,
  } from '../../../lib/repository';
  import { pickText, uiLanguage } from '../../../lib/i18n';
  import { toast } from '../../../stores/toast';
  import {
    getLiveStatusLabel,
    getParticipantLocationLabel,
    getSessionModeLabel,
  } from '../../../lib/session-labels';
  import { buildPinyin } from '../../../lib/name-utils';
  import { sortGroupsByProfilePatterns } from '../../../lib/profile-patterns';
  import ChipFilter from '../../common/ChipFilter.svelte';
  import SlideOverPanel from '../../common/SlideOverPanel.svelte';
  import SessionReconciliationPanel from '../../common/SessionReconciliationPanel.svelte';
  import TableTooltip from '../../common/TableTooltip.svelte';
  import MeetingSettingsPanel from '../MeetingSettingsPanel.svelte';
  import {
    changeProfileAction,
    changeModeAction,
    clearSessionReconciliationAction,
    createProvisionalPersonAndMatchAction,
    formatDuplicateAwareZoomName,
    getCurrentProfileForSession,
    markSessionParticipantAsGuestAction,
    matchSessionParticipantAction,
    refreshLatestRosterAction,
    splitSessionParticipantAction,
  } from '../meeting-runtime';
  import Tooltip from '../../common/Tooltip.svelte';

  const activeSession = activeSessionQuery;
  const aliasMappings = aliasMappingsQuery;
  const meetingProfiles = meetingProfilesQuery;
  const rosterPeople = rosterPeopleQuery;

  const statusColors: Record<string, string> = {
    present: '',
    late: 'color-mix(in srgb, var(--haven-warning-bg) 50%, white)',
    returnedAfterLongAbsence: 'color-mix(in srgb, var(--haven-info-bg) 50%, white)',
    leftEarly: 'color-mix(in srgb, var(--haven-danger-bg) 50%, white)',
    waitingRoom: 'color-mix(in srgb, var(--haven-warning-bg) 50%, white)',
    missing: '',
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

  let isBusy = $state(false);
  let liveStatusSearch = $state('');
  let expectationFilterActive = $state(true);
  let expectationExpanded = $state(true);
  let statusFilterActive = $state(true);
  let groupFilterActive = $state(true);
  let selectedExpectationScopes = $state<string[]>([
    ...DEFAULT_EXPECTATION_SELECTION,
  ]);
  let statusExpanded = $state(true);
  let groupExpanded = $state(true);
  let selectedStatuses = $state<string[]>([...DEFAULT_STATUS_SELECTION]);
  let selectedGroups = $state<string[]>([]);
  let expectationChipOrder = $state<string[]>([...DEFAULT_EXPECTATION_ORDER]);
  let statusChipOrder = $state<string[]>([
    ...DEFAULT_STATUS_ORDER,
  ]);
  let groupChipOrder = $state<string[]>([]);
  let pinyinSortAscending = $state(true);

  // Column widths for resizable columns
  let columnWidths = $state<Record<string, string>>({
    index: '2.5ch',
    name: '8ch',
    status: '10ch',
    location: '10ch',
    group: '12ch',
    firstJoin: '10ch',
    lastSeen: '12ch',
    minutes: '8ch',
  });
  const MIN_INDEX_COLUMN_WIDTH=20;  // min 20px for index column
  const MIN_TABLE_COLUMN_WIDTH=60;  // min 60px for other columns


  // Column resize state
  let resizingColumn = $state<string | null>(null);
  let resizeStartX = 0;
  let resizeStartWidth = 0;

  // Table reference for scroll-to functionality
  let tableElement: HTMLTableElement | null = $state(null);
  let isFlashing = $state(false);

  // Reconciliation panel state
  let isReconciliationPanelOpen = $state(false);

  // Filter visibility toggle
  let showFilters = $state(true);

  // Settings panel state
  let showSettingsPanel = $state(false);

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
  let startTime = $derived(
    session ? DateTime.fromISO(session.startedAt) : undefined
  );
  let endTime = $derived(
    session?.endedAt ? DateTime.fromISO(session.endedAt) : undefined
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
      counts.set(
        participant.screenName,
        (counts.get(participant.screenName) ?? 0) + 1
      );
    }

    const duplicates: { name: string; count: number }[] = [];
    for (const [name, count] of counts.entries()) {
      if (count > 1) {
        duplicates.push({ name, count });
      }
    }

    return duplicates.sort((left, right) =>
      left.name.localeCompare(right.name, 'zh-CN')
    );
  });

  let summary = $derived.by(() => ({
    total: session?.derivedRows.length ?? 0,
    present:
      session?.derivedRows.filter((row) =>
        ['present', 'late'].includes(row.currentStatus)
      ).length ?? 0,
    absent:
      session?.derivedRows.filter((row) =>
        ['missing', 'leftEarly'].includes(row.currentStatus)
      ).length ?? 0,
    unresolved: isRosterMode
      ? (session?.derivedRows.filter((row) =>
          ['unmatched'].includes(row.matchStatus)
        ).length ?? 0)
      : 0,
  }));

  // Start column resize
  function startColumnResize(column: string, event: MouseEvent) {
    resizingColumn = column;
    resizeStartX = event.clientX;
    const currentWidth = columnWidths[column];
    // Parse current width (could be in ch or px)
    if (currentWidth?.endsWith('ch')) {
      // Approximate: 1ch ≈ 8px for Chinese characters
      resizeStartWidth = Math.round(parseFloat(currentWidth) * 8);
    } else {
      resizeStartWidth = parseInt(currentWidth) || 96;
    }

    document.addEventListener('mousemove', handleColumnResize);
    document.addEventListener('mouseup', stopColumnResize);
    event.preventDefault();
    event.stopPropagation();
  }

  function handleColumnResize(event: MouseEvent) {
    if (!resizingColumn) return;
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

  // Scroll to table with visual feedback
  function scrollToTable() {
    tableElement?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    isFlashing = true;
    setTimeout(() => {
      isFlashing = false;
    }, 1500);
  }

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

  $effect(() => {
    if (isRosterMode && allGroups.length > 0 && selectedGroups.length === 0) {
      selectedGroups = [...allGroups];
    }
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

  let hasUnexpectedRosterParticipants = $derived.by(() => {
    if (!isRosterMode) {
      return false;
    }
    return matchedRows.some((row) => !row.isExpected);
  });

  let sortedRows = $derived.by(() => {
    const rows = [...matchedRows];
    return rows.sort((left, right) => {
      if (isRosterMode && hasUnexpectedRosterParticipants && expectationFilterActive) {
        const leftExpectationId = getExpectationId(left);
        const rightExpectationId = getExpectationId(right);
        const leftExpectationIndex = expectationChipOrder.indexOf(leftExpectationId);
        const rightExpectationIndex = expectationChipOrder.indexOf(rightExpectationId);
        const leftExpectationSelected = selectedExpectationScopes.includes(
          leftExpectationId
        );
        const rightExpectationSelected = selectedExpectationScopes.includes(
          rightExpectationId
        );

        if (leftExpectationSelected && !rightExpectationSelected) return -1;
        if (!leftExpectationSelected && rightExpectationSelected) return 1;
        if (leftExpectationIndex !== rightExpectationIndex) {
          return leftExpectationIndex - rightExpectationIndex;
        }
      }

      if (statusFilterActive) {
        const leftStatusIndex = statusChipOrder.indexOf(left.currentStatus);
        const rightStatusIndex = statusChipOrder.indexOf(right.currentStatus);
        const leftStatusSelected = selectedStatuses.includes(
          left.currentStatus
        );
        const rightStatusSelected = selectedStatuses.includes(
          right.currentStatus
        );

        if (leftStatusSelected && !rightStatusSelected) return -1;
        if (!leftStatusSelected && rightStatusSelected) return 1;
        if (leftStatusIndex !== rightStatusIndex) {
          return leftStatusIndex - rightStatusIndex;
        }
      }

      if (isRosterMode && groupFilterActive) {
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

      const leftPinyin =
        left.pinyin || buildPinyin(left.canonicalName || left.zoomName);
      const rightPinyin =
        right.pinyin || buildPinyin(right.canonicalName || right.zoomName);
      const compare = leftPinyin.localeCompare(rightPinyin, 'zh-CN');
      return pinyinSortAscending ? compare : -compare;
    });
  });

  let filteredRows = $derived.by(() => {
    const normalizedSearch = liveStatusSearch.trim().toLowerCase();
    return sortedRows.filter((row) => {
      if (isRosterMode && hasUnexpectedRosterParticipants && expectationFilterActive) {
        if (selectedExpectationScopes.length === 0) {
          return false;
        }
        if (!selectedExpectationScopes.includes(getExpectationId(row))) {
          return false;
        }
      }

      if (statusFilterActive) {
        if (selectedStatuses.length === 0) {
          return false;
        }
        if (!selectedStatuses.includes(row.currentStatus)) {
          return false;
        }
      }

      if (isRosterMode && groupFilterActive) {
        if (selectedGroups.length === 0) {
          return false;
        }
        if (!selectedGroups.includes(row.group || '')) {
          return false;
        }
      }

      if (normalizedSearch) {
        const zoomNameLower = row.zoomName.toLowerCase();
        const canonicalNameLower = (row.canonicalName ?? '').toLowerCase();
        const pinyin = buildPinyin(row.zoomName).toLowerCase();
        const pinyinCanonical = row.canonicalName
          ? buildPinyin(row.canonicalName).toLowerCase()
          : '';
        if (
          !zoomNameLower.includes(normalizedSearch) &&
          !canonicalNameLower.includes(normalizedSearch) &&
          !pinyin.includes(normalizedSearch) &&
          !pinyinCanonical.includes(normalizedSearch)
        ) {
          return false;
        }
      }

      return true;
    });
  });

  async function runBusy(action: () => Promise<void>) {
    isBusy = true;
    try {
      await action();
    } catch (error) {
      console.error(error);
      toast.error(
        `${t('操作失败：', 'Operation failed: ')}${
          error instanceof Error ? error.message : String(error)
        }`
      );
    } finally {
      isBusy = false;
    }
  }

  async function handleExport() {
    if (!session?.id) {
      return;
    }

    try {
      await exportSessionArtifacts(Number(session.id));
      toast.success(
        t(
          '导出文件已上传，并尝试打开 Zoom 下载页。若没有弹出，可到页面上方的导出中心托盘重新打开。',
          'Export files were uploaded and the Zoom download page was opened. If nothing popped up, reopen it from the export tray at the top.'
        )
      );
    } catch (error) {
      console.error(error);
      toast.error(
        `${t('导出失败：', 'Export failed: ')}${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }
  }
</script>

{#if session}
  <section class="dashboard-shell">
    <div class="dashboard-summary">
      <div class="header-row">
        <div>
          <h2>{t('自动考勤', 'Automatic Attendance')}</h2>
          <p>{t('开始：', 'Start: ')}{startTime?.toFormat('yyyy-LL-dd HH:mm:ss')}</p>
          <p>{t('会议记录号：', 'Session ID: ')}{session.sessionId}</p>
          {#if currentProfile}
            <p>
              {t('当前会议配置：', 'Current profile: ')}{currentProfile.name}
            </p>
          {/if}
          <p class="attendance-settings-display">
            <span class="setting-item">
              <span class="setting-label">{t('迟到阈值', 'Late threshold')}:</span>
              <span class="setting-value">{session.lateThresholdMinutes} {t('分钟', 'min')}</span>
              {#if session.lateThresholdMinutes >= 0}
                <span class="setting-time">
                  ({t('会议开始后', 'After meeting start')} {startTime?.plus({ minutes: session.lateThresholdMinutes }).toFormat('HH:mm') ?? '--:--'})
                </span>
              {:else}
                <span class="setting-time">
                  ({t('会议开始前', 'Before meeting start')} {startTime?.minus({ minutes: Math.abs(session.lateThresholdMinutes) }).toFormat('HH:mm') ?? '--:--'})
                </span>
              {/if}
            </span>
            <span class="setting-separator">·</span>
            <span class="setting-item">
              <span class="setting-label">{t('返回窗口', 'Return window')}:</span>
              <span class="setting-value">{session.returnWindowMinutes} {t('分钟', 'min')}</span>
            </span>
          </p>
        </div>
        <div class="header-actions">
          {#if ($meetingProfiles?.length ?? 0) > 1}
            <label class="profile-select">
              <span>{t('会议配置', 'Meeting Profile')}</span>
              <select
                value={session.selectedProfileId ?? ''}
                onchange={(event) =>
                  runBusy(() =>
                    changeProfileAction(
                      (event.currentTarget as HTMLSelectElement).value
                    )
                  )}
                disabled={isBusy}
              >
                <!-- <option value="">{t('默认配置', 'Default Profile')}</option> -->
                {#each $meetingProfiles ?? [] as profile}
                  <option value={profile.id}>{profile.name}</option>
                {/each}
              </select>
            </label>
          {/if}
          <div class="mode-switcher">
            <button
              type="button"
              class:active={session.mode === 'generic'}
              onclick={() => runBusy(() => changeModeAction('generic'))}
              disabled={isBusy}
            >
              {t('通用模式', 'Generic Mode')}
            </button>
            <button
              type="button"
              class:active={session.mode === 'roster'}
              onclick={() => runBusy(() => changeModeAction('roster'))}
              disabled={isBusy || ($rosterPeople?.length ?? 0) === 0}
            >
              {t('花名册模式', 'Roster Mode')}
            </button>
          </div>
          <button
            type="button"
            class="settings-btn"
            onclick={() => { showSettingsPanel = true; }}
            disabled={isBusy}
            title={t('会议设置', 'Meeting Settings')}
          >
            ⚙️
          </button>
        </div>
      </div>
  </div>
    {#if simultaneousDuplicates.length > 0}
      <div class="duplicate-warning">
        <strong>{t('重复姓名提醒：', 'Duplicate Name Warning: ')}</strong>
        <span>
          {simultaneousDuplicates
            .map((duplicate) => `${duplicate.name} (${duplicate.count}人)`)
            .join('、')}
        </span>
      </div>
    {/if}

    <section class="subpanel">
      <!-- <div class="generic-summary">
        <div>
          <h3>{t('当前状态表', 'Current Status Table')}</h3>
          <span>
            {t('会议号：', 'Meeting ID: ')}
            {session.meetingId ?? t('未知', 'Unknown')} ·
            {t('标题：', 'Topic: ')}
            {session.meetingTopic ?? t('未知', 'Unknown')}
          </span>
        </div>
      </div> -->

      <div class="result-bar">
        <Tooltip content={t('筛选/排序', 'Filter/Sort')}>
          <button
            class="toggle-filters-btn"
            onclick={() => {
              showFilters = !showFilters;
            }}
          >
            {showFilters ? '🔽' : '🔼'}
          </button>
        </Tooltip>
        <button
          type="button"
          class="secondary-button"
          onclick={() => runBusy(refreshLatestRosterAction)}
          disabled={isBusy}
        >
          {t('刷新当前名单', 'Refresh Current Roster')}
        </button>
        <span class="result-count">
          {t('显示', 'Showing')}
          <strong>{filteredRows.length}</strong>
          / {matchedRows.length}
          {t('人', 'participants')}
        </span>
        {#if isRosterMode && summary.unresolved > 0}
          <button
            class="unmatched-link"
            onclick={() => {
              isReconciliationPanelOpen = true;
            }}
          >
            {t('隐藏未匹配', 'Hidden Unmatched')}:
            <strong>{summary.unresolved}</strong>
          </button>
        {/if}
      </div>
      {#if showFilters}
        {#if isRosterMode && hasUnexpectedRosterParticipants}
          <div class="chip-filter-section">
            {#key expectationChipOrder}
              <ChipFilter
                compact={true}
                title={t('范围筛选', 'Roster Scope Filter')}
                chips={expectationChipOrder.map((id) => ({
                  id,
                  label: getExpectationLabel(id),
                  count: matchedRows.filter((row) => getExpectationId(row) === id)
                    .length,
                  type: 'expectation' as const,
                }))}
                selected={selectedExpectationScopes}
                isExpanded={expectationExpanded}
                showReset={true}
                isActive={expectationFilterActive}
                hideEmptyChips={true}
                onSelectedChange={(selected) => {
                  selectedExpectationScopes = selected;
                }}
                onReorder={(newOrder) => {
                  expectationChipOrder = newOrder;
                }}
                onSelectAll={() => {
                  selectedExpectationScopes = [...DEFAULT_EXPECTATION_SELECTION];
                }}
                onInvertOrder={() => {
                  expectationChipOrder = [...expectationChipOrder].reverse();
                }}
                onIsActiveChange={(active) => {
                  expectationFilterActive = active;
                }}
                onToggleExpand={() => {
                  expectationExpanded = !expectationExpanded;
                }}
                onReset={() => {
                  expectationFilterActive = true;
                  expectationExpanded = true;
                  selectedExpectationScopes = [...DEFAULT_EXPECTATION_SELECTION];
                  expectationChipOrder = [...DEFAULT_EXPECTATION_ORDER];
                }}
              />
            {/key}
          </div>
        {/if}

        <div class="chip-filter-section">
          {#key statusChipOrder}
            <ChipFilter
              compact={true}
              title={t('状态筛选', 'Status Filter')}
              chips={statusChipOrder.map((id) => ({
                id,
                label: getLiveStatusLabel(id, $uiLanguage),
                count: matchedRows.filter((row) => row.currentStatus === id)
                  .length,
                color: statusColors[id],
                type: 'status' as const,
              }))}
              selected={selectedStatuses}
              isExpanded={statusExpanded}
              showReset={true}
              isActive={statusFilterActive}
              hideEmptyChips={true}
              onSelectedChange={(selected) => {
                selectedStatuses = selected;
              }}
              onReorder={(newOrder) => {
                statusChipOrder = newOrder;
              }}
              onSelectAll={() => {
                selectedStatuses = [...DEFAULT_STATUS_SELECTION];
              }}
              onInvertOrder={() => {
                statusChipOrder = [...statusChipOrder].reverse();
              }}
              onIsActiveChange={(active) => {
                statusFilterActive = active;
              }}
              onToggleExpand={() => {
                statusExpanded = !statusExpanded;
              }}
              onReset={() => {
                statusFilterActive = true;
                statusExpanded = true;
                selectedStatuses = [...DEFAULT_STATUS_SELECTION];
                statusChipOrder = [...DEFAULT_STATUS_ORDER];
              }}
            />
          {/key}
        </div>

        {#if isRosterMode}
          <div class="chip-filter-section">
            {#key groupChipOrder}
              <ChipFilter
                compact={true}
                title={t('分组筛选', 'Group Filter')}
                chips={groupChipOrder.map((id) => ({
                  id,
                  label: id || t('未分组', 'Ungrouped'),
                  count: matchedRows.filter((row) => (row.group || '') === id)
                    .length,
                  type: 'group' as const,
                }))}
                selected={selectedGroups}
                isExpanded={groupExpanded}
                showReset={true}
                isActive={groupFilterActive}
                hideEmptyChips={true}
                onSelectedChange={(selected) => {
                  selectedGroups = selected;
                }}
                onReorder={(newOrder) => {
                  groupChipOrder = newOrder;
                }}
                onSelectAll={() => {
                  selectedGroups = [...allGroups];
                }}
                onInvertOrder={() => {
                  groupChipOrder = [...groupChipOrder].reverse();
                }}
                onIsActiveChange={(active) => {
                  groupFilterActive = active;
                }}
                onToggleExpand={() => {
                  groupExpanded = !groupExpanded;
                }}
                onReset={() => {
                  groupFilterActive = true;
                  groupExpanded = true;
                  selectedGroups = [...allGroups];
                  groupChipOrder = [...allGroups];
                }}
              />
            {/key}
          </div>
        {/if}

        <div class="table-filters">
          <input
            type="text"
            class="search-input"
            placeholder={t('搜索姓名/拼音...', 'Search by name/pinyin...')}
            bind:value={liveStatusSearch}
          />
          <button
            type="button"
            class="sort-direction-btn"
            onclick={() => {
              pinyinSortAscending = !pinyinSortAscending;
            }}
          >
            {pinyinSortAscending ? 'A→Z' : 'Z→A'}
          </button>
          <button
            type="button"
            class="clear-filters"
            onclick={() => {
              liveStatusSearch = '';
            }}
          >
            {t('清除搜索', 'Clear Search')}
          </button>
        </div>
      {/if}

      <div class="table-wrap">
        <table bind:this={tableElement} class:flash={isFlashing}>
          <thead>
            <tr>
              <th
                scope="col"
                style="width: {columnWidths['index']}"
                class="th-resizable"
              >
                <span>{t('序号', '#')}</span>
                <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
                <div
                  class="th-resize-handle"
                  onmousedown={(e) => startColumnResize('index', e)}
                  role="separator"
                  aria-label={t('调整列宽', 'Resize column')}
                ></div>
              </th>
              <th
                scope="col"
                style="width: {columnWidths['name']}"
                class="th-resizable"
              >
                <span
                  >{isRosterMode
                    ? t('姓名', 'Name')
                    : t('Zoom 名称', 'Zoom Name')}</span
                >
                <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
                <div
                  class="th-resize-handle"
                  onmousedown={(e) => startColumnResize('name', e)}
                  role="separator"
                  aria-label={t('调整列宽', 'Resize column')}
                ></div>
              </th>
              <th
                scope="col"
                style="width: {columnWidths['status']}"
                class="th-resizable"
              >
                <span>{t('状态', 'Status')}</span>
                <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
                <div
                  class="th-resize-handle"
                  onmousedown={(e) => startColumnResize('status', e)}
                  role="separator"
                  aria-label={t('调整列宽', 'Resize column')}
                ></div>
              </th>
              <th
                scope="col"
                style="width: {columnWidths['location']}"
                class="th-resizable"
              >
                <span>{t('位置', 'Location')}</span>
                <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
                <div
                  class="th-resize-handle"
                  onmousedown={(e) => startColumnResize('location', e)}
                  role="separator"
                  aria-label={t('调整列宽', 'Resize column')}
                ></div>
              </th>
              {#if isRosterMode}
                <th
                  scope="col"
                  style="width: {columnWidths['group']}"
                  class="th-resizable"
                >
                  <span>{t('组别', 'Group')}</span>
                  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
                  <div
                    class="th-resize-handle"
                    onmousedown={(e) => startColumnResize('group', e)}
                    role="separator"
                    aria-label={t('调整列宽', 'Resize column')}
                  ></div>
                </th>
              {/if}
              <th
                scope="col"
                style="width: {columnWidths['firstJoin']}"
                class="th-resizable"
              >
                <span>{t('首次进入', 'First Join')}</span>
                <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
                <div
                  class="th-resize-handle"
                  onmousedown={(e) => startColumnResize('firstJoin', e)}
                  role="separator"
                  aria-label={t('调整列宽', 'Resize column')}
                ></div>
              </th>
              <th
                scope="col"
                style="width: {columnWidths['lastSeen']}"
                class="th-resizable"
              >
                <span>{t('最后进入/退出', 'Last Entry/Exit')}</span>
                <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
                <div
                  class="th-resize-handle"
                  onmousedown={(e) => startColumnResize('lastSeen', e)}
                  role="separator"
                  aria-label={t('调整列宽', 'Resize column')}
                ></div>
              </th>
              <th
                scope="col"
                style="width: {columnWidths['minutes']}"
                class="th-resizable"
              >
                <span>{t('在线分钟', 'Minutes Present')}</span>
                <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
                <div
                  class="th-resize-handle"
                  onmousedown={(e) => startColumnResize('minutes', e)}
                  role="separator"
                  aria-label={t('调整列宽', 'Resize column')}
                ></div>
              </th>
            </tr>
          </thead>
          <tbody>
            {#each filteredRows as row, index}
              <tr
                class={`status-${row.currentStatus}`}
              >
                <td>
                  <span class="cell-content" data-tooltip={(index + 1).toString()}>
                    {index + 1}
                  </span>
                </td>
                <td>
                  {#if isRosterMode}
                    {@const nameInfo = `${row.canonicalName ?? t('未匹配', 'Unmatched')}${row.canonicalName && row.canonicalName !== row.zoomName ? ` (${row.zoomName})` : ''}${row.sharedName ? ' · ' + t('疑似共用账号名', 'Possible Shared Account Name') : ''}`}
                    {@const tooltipContent = !row.isExpected ? `${nameInfo}\n${t('⚠️ 范围外参会者：此成员已匹配到花名册，但其分组不在当前会议配置的包含范围内。', '⚠️ Unexpected participant: matched to the roster, but their group is outside the current meeting profile.')}` : nameInfo}
                    <span class="cell-content name-cell-content" data-tooltip={tooltipContent}>
                      {#if !row.isExpected}
                        <span
                          class="unexpected-indicator"
                          role="img"
                          aria-label={t(
                            '范围外参会者',
                            'Unexpected roster participant'
                          )}
                        >
                          ⚠️
                        </span>
                      {/if}
                      <strong>{row.canonicalName ?? t('未匹配', 'Unmatched')}</strong>
                      {#if row.canonicalName && row.canonicalName !== row.zoomName}
                        ({row.zoomName})
                      {/if}
                      {#if row.sharedName}
                        <div class="row-note">
                          {t('疑似共用账号名', 'Possible Shared Account Name')}
                        </div>
                      {/if}
                    </span>
                  {:else}
                    <span
                      class="cell-content"
                      data-tooltip={formatDuplicateAwareZoomName({
                        zoomName: row.zoomName,
                        participantUUID: row.participantUUID,
                        duplicateCount: duplicateCounts.get(row.zoomName) ?? 0,
                        zoomNames: row.zoomNames,
                      })}
                    >
                      <strong>
                        {formatDuplicateAwareZoomName({
                          zoomName: row.zoomName,
                          participantUUID: row.participantUUID,
                          duplicateCount:
                            duplicateCounts.get(row.zoomName) ?? 0,
                          zoomNames: row.zoomNames,
                        })}
                      </strong>
                    </span>
                  {/if}
                </td>
                <td>
                  <span
                    class="cell-content status-chip"
                    data-tooltip={getLiveStatusLabel(
                      row.currentStatus,
                      $uiLanguage
                    )}
                  >
                    <span class="status-dot" style="background:{statusDotColors[row.currentStatus] ?? 'var(--haven-text-muted)'}"></span>
                    {getLiveStatusLabel(row.currentStatus, $uiLanguage)}
                  </span>
                </td>
                <td>
                  <span
                    class="cell-content waiting-room-highlight"
                    class:is-waiting-room={row.currentLocation ===
                      'waiting-room'}
                    data-tooltip={getParticipantLocationLabel(
                      row.currentLocation,
                      $uiLanguage
                    )}
                  >
                    {getParticipantLocationLabel(
                      row.currentLocation,
                      $uiLanguage
                    )}
                  </span>
                </td>
                {#if isRosterMode}
                  <td>
                    <span class="cell-content" data-tooltip={row.group ?? ''}>
                      {row.group ?? ''}
                    </span>
                  </td>
                {/if}
                <td>
                  <span
                    class="cell-content"
                    data-tooltip={row.firstJoinAt
                      ? DateTime.fromISO(row.firstJoinAt).toFormat('HH:mm:ss')
                      : ''}
                  >
                    {row.firstJoinAt
                      ? DateTime.fromISO(row.firstJoinAt).toFormat('HH:mm:ss')
                      : ''}
                  </span>
                </td>
                <td>
                  <span
                    class="cell-content"
                    data-tooltip={row.lastSeenAt
                      ? DateTime.fromISO(row.lastSeenAt).toFormat('HH:mm:ss')
                      : ''}
                  >
                    {row.lastSeenAt
                      ? DateTime.fromISO(row.lastSeenAt).toFormat('HH:mm:ss')
                      : ''}
                  </span>
                </td>
                <td>
                  <span
                    class="cell-content"
                    data-tooltip={row.totalPresenceMinutes.toString()}
                  >
                    {row.totalPresenceMinutes}
                  </span>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
        <TableTooltip targetTable={tableElement} />
      </div>
    </section>

    <SlideOverPanel
      isOpen={isReconciliationPanelOpen}
      title={t('姓名对照', 'Name Reconciliation')}
      onClose={() => {
        isReconciliationPanelOpen = false;
      }}
    >
      <SessionReconciliationPanel
        {session}
        rosterPeople={$rosterPeople ?? []}
        aliasMappings={$aliasMappings ?? []}
        {isBusy}
        onMatch={(sessionParticipantId, personId) =>
          runBusy(() => matchSessionParticipantAction(sessionParticipantId, personId))}
        onMarkGuest={(sessionParticipantId) =>
          runBusy(() => markSessionParticipantAsGuestAction(sessionParticipantId))}
        onCreateProvisional={(sessionParticipantId, canonicalName) =>
          runBusy(() =>
            createProvisionalPersonAndMatchAction(sessionParticipantId, canonicalName)
          )}
        onClearDecision={(sessionParticipantId) =>
          runBusy(() => clearSessionReconciliationAction(sessionParticipantId))}
        onSplit={(sessionParticipantId, personIds) =>
          runBusy(() => splitSessionParticipantAction(sessionParticipantId, personIds))}
      />
    </SlideOverPanel>

    <SlideOverPanel
      isOpen={showSettingsPanel}
      title={t('会议设置', 'Meeting Settings')}
      onClose={() => { showSettingsPanel = false; }}
    >
      <MeetingSettingsPanel
        {session}
        onClose={() => { showSettingsPanel = false; }}
      />
    </SlideOverPanel>
  </section>
{:else}
  <div class="empty-state">
    <p>
      {t(
        '当前还没有正在进行的会议记录。',
        'There is no active meeting record yet.'
      )}
    </p>
  </div>
{/if}

<style>
  .dashboard-shell {
    padding: 8px;
    background: var(--haven-bg);
    color: var(--haven-text);
    text-align: left;
  }

  .dashboard-summary {
    padding-bottom: 8px;
    border-bottom: 1px solid var(--haven-border);
  }

  .header-row {
    display: flex;
    gap: 0.5rem;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: flex-start;
  }

  .header-row p,
  .header-row h2 {
    margin: 0;
  }

  .header-row h2 {
    font-size: 16px;
    font-weight: 600;
    color: var(--haven-text);
  }

  .header-row p {
    font-size: 13px;
    color: var(--haven-text-muted);
  }

  .attendance-settings-display {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
    margin-top: 4px;
    padding: 4px 8px;
    background: var(--haven-surface);
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-sm);
    font-size: 12px;
  }

  .setting-item {
    display: flex;
    align-items: center;
    gap: 0.25rem;
  }

  .setting-label {
    color: var(--haven-text-muted);
    font-weight: 500;
  }

  .setting-value {
    color: var(--haven-primary);
    font-weight: 600;
  }

  .setting-time {
    color: var(--haven-text-muted);
    font-size: 11px;
  }

  .setting-separator {
    color: var(--haven-border);
  }

  .header-actions {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    align-items: flex-end;
  }

  .profile-select {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    min-width: 12rem;
    font-size: 14px;
  }

  .profile-select select {
    min-height: 2rem;
    padding: 4px 8px;
    border: 1.5px solid var(--haven-border);
    border-radius: var(--haven-radius-sm);
    background: var(--haven-bg);
    color: var(--haven-text);
    font-size: 14px;
  }

  .profile-select select:focus {
    border-color: var(--haven-primary);
    box-shadow: 0 0 0 3px rgba(30, 58, 95, 0.12);
    outline: none;
  }

  .mode-switcher {
    display: flex;
    gap: 0.35rem;
    flex-wrap: wrap;
    justify-content: flex-end;
  }

  .mode-switcher button.active {
    background: var(--haven-primary);
    color: var(--haven-bg);
    border-color: var(--haven-primary);
  }

  .settings-btn {
    padding: 4px 8px;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-sm);
    background: var(--haven-bg);
    color: var(--haven-text-secondary);
    font-size: 14px;
    cursor: pointer;
    transition: all var(--haven-transition);
  }

  .settings-btn:hover:not(:disabled) {
    background: var(--haven-surface);
    border-color: var(--haven-primary);
  }

  .settings-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .export-button {
    align-self: flex-end;
  }

  .secondary-button,
  .danger-button {
    align-self: flex-end;
  }

  .secondary-button {
    border: 1px solid var(--haven-border);
    background: var(--haven-bg);
    color: var(--haven-text);
  }

  .danger-button {
    border: 1px solid var(--haven-danger);
    background: var(--haven-bg);
    color: var(--haven-danger);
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
    animation: flash-highlight 1.5s ease-out;
  }

  .duplicate-warning {
    padding: 8px 12px;
    margin: 8px 0;
    border-radius: var(--haven-radius);
    background: var(--haven-danger-bg);
    border: 1px solid var(--haven-danger-border);
    color: var(--haven-danger);
    display: flex;
    gap: 0.5rem;
    align-items: flex-start;
    flex-wrap: wrap;
    font-size: 13px;
  }

  .subpanel {
    color: var(--haven-text);
    margin-top: 8px;
  }

  .table-wrap {
    overflow-x: auto;
    margin-top: 6px;
  }

  /* Compact attendance table density */
  table {
    width: 100%;
    border-collapse: collapse;
    background: var(--haven-bg);
    color: var(--haven-text);
    table-layout: fixed;
    font-size: 14px;
  }

  th,
  td {
    border: 1px solid var(--haven-border);
    padding: 6px 6px;
    vertical-align: top;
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

  td {
    white-space: nowrap;
    overflow: hidden;
    position: relative;
    max-width: 0;
  }

  .cell-content {
    display: inline-block;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 100%;
    vertical-align: top;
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

  .name-cell-content {
    display: inline-flex;
    align-items: flex-start;
    gap: 0.25rem;
  }

  .unexpected-indicator {
    flex: 0 0 auto;
    cursor: help;
    line-height: 1.2;
  }

  /* Status row backgrounds — subtle tints */
  tr.status-present {
    background-color: var(--haven-bg);
  }

  tr.status-missing {
    background-color: var(--haven-bg);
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

  /* Resizable column headers */
  .th-resizable {
    position: relative;
    user-select: none;
  }

  .th-resizable > span {
    user-select: text;
    cursor: text;
  }

  .th-resize-handle {
    position: absolute;
    right: 0;
    top: 0;
    bottom: 0;
    width: 8px;
    cursor: col-resize;
    z-index: 1;
    transition: background-color var(--haven-transition);
    border-right: 2px solid transparent;
  }

  .th-resize-handle:hover {
    background: rgba(30, 58, 95, 0.15);
    border-right-color: var(--haven-primary);
  }

  .th-resize-handle:active {
    background: rgba(30, 58, 95, 0.25);
    border-right-color: var(--haven-primary);
  }

  /* Waiting Room location highlight */
  .waiting-room-highlight.is-waiting-room {
    background-color: color-mix(in srgb, var(--haven-warning-bg) 50%, white);
    border-radius: 3px;
    padding: 2px 4px;
    margin: -2px -4px;
  }

  /* Unmatched link button */
  .unmatched-link {
    margin-left: 0.75rem;
    padding: 2px 8px;
    border: 1px solid var(--haven-primary);
    background: var(--haven-bg);
    color: var(--haven-primary);
    border-radius: var(--haven-radius-sm);
    font-size: 13px;
    cursor: pointer;
    transition: all var(--haven-transition);
  }

  .unmatched-link:hover {
    background: var(--haven-primary);
    color: var(--haven-bg);
  }

  .unmatched-link strong {
    margin-left: 0.25rem;
  }

  /* Toggle filters button */
  .toggle-filters-btn {
    padding: 2px 6px;
    border: 1px solid var(--haven-border);
    background: var(--haven-surface);
    color: var(--haven-text);
    border-radius: var(--haven-radius-sm);
    font-size: 13px;
    cursor: pointer;
    transition: all var(--haven-transition);
    margin-right: 0.5rem;
  }

  .toggle-filters-btn:hover {
    background: var(--haven-primary-wash);
    border-color: var(--haven-primary);
  }

  .row-note {
    margin-top: 2px;
    color: var(--haven-warning);
    font-size: 12px;
  }

  .table-filters,
  .chip-filter-section {
    display: flex;
    gap: 0.5rem;
    flex-wrap: wrap;
    margin: 6px 0;
    padding: 6px 8px;
    background: var(--haven-bg);
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius);
    color: var(--haven-text);
    align-items: center;
  }

  .chip-filter-section {
    display: block;
  }

  .result-bar {
    display: flex;
    justify-content: flex-start;
    align-items: center;
    margin: 6px 0;
    padding: 4px 8px;
    background: var(--haven-surface);
    border-radius: var(--haven-radius-sm);
  }

  .result-count {
    font-size: 13px;
    color: var(--haven-text);
    font-weight: 500;
    margin-left: 0.75rem;
  }

  .result-count strong {
    font-size: 14px;
    color: var(--haven-primary);
    margin: 0 0.2rem;
  }

  .sort-direction-btn,
  .clear-filters,
  button {
    padding: 4px 8px;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-sm);
    background: var(--haven-surface);
    color: var(--haven-text);
    font-size: 13px;
    cursor: pointer;
    transition: all var(--haven-transition);
  }

  button:hover:not(:disabled) {
    border-color: var(--haven-primary);
    color: var(--haven-primary);
  }

  button:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .search-input {
    flex: 1;
    min-width: 120px;
    padding: 4px 8px;
    border: 1.5px solid var(--haven-border);
    border-radius: var(--haven-radius-sm);
    font-size: 14px;
    color: var(--haven-text);
    background: var(--haven-bg);
  }

  .search-input:focus {
    border-color: var(--haven-primary);
    box-shadow: 0 0 0 3px rgba(30, 58, 95, 0.12);
    outline: none;
  }

  .empty-state {
    padding: 12px;
    margin-top: 8px;
    border-radius: var(--haven-radius);
    border: 1px dashed var(--haven-border);
    background: var(--haven-bg);
    color: var(--haven-text-muted);
    font-size: 14px;
  }
</style>
