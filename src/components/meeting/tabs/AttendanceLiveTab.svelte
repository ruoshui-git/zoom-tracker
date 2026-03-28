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
    present: '#e8f5e9',
    late: '#c8e6c9',
    returnedAfterLongAbsence: '#c8e6c9',
    leftEarly: '#ffe0b2',
    waitingRoom: '#fff9c4',
    missing: '#ffcdd2',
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

      <div class="summary-grid">
        {#each [{ label: t('总人数', 'Total People'), value: summary.total, class: '' }, { label: t('当前在会', 'Currently Present'), value: summary.present, class: 'good' }, { label: isRosterMode ? t('缺席 + 早退', 'Absent + Left Early') : t('早退', 'Left Early'), value: summary.absent, class: 'warn' }] as card}
          <!-- svelte-ignore a11y_no_noninteractive_element_to_interactive_role -->
          <article
            class="summary-card {card.class} clickable"
            onclick={scrollToTable}
            role="button"
            tabindex="0"
            onkeydown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                scrollToTable();
              }
            }}
          >
            <strong>{card.label}</strong>
            <span>{card.value}</span>
          </article>
        {/each}
        {#if isRosterMode}
          <!-- svelte-ignore a11y_no_noninteractive_element_to_interactive_role -->
          <article
            class="summary-card alert clickable"
            onclick={() => {
              isReconciliationPanelOpen = true;
            }}
            role="button"
            tabindex="0"
            onkeydown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                isReconciliationPanelOpen = true;
              }
            }}
          >
            <strong>{t('待处理', 'To Process')}</strong>
            <span>{summary.unresolved}</span>
          </article>
        {/if}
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
                style={`background-color: ${statusColors[row.currentStatus] || 'white'};`}
              >
                <td>
                  <span class="cell-content" data-tooltip={(index + 1).toString()}>
                    {index + 1}
                  </span>
                </td>
                <td>
                  {#if isRosterMode}
                    {@const tooltipContent = `${row.canonicalName ?? t('未匹配', 'Unmatched')}${row.canonicalName && row.canonicalName !== row.zoomName ? ` (${row.zoomName})` : ''}${row.sharedName ? ' · ' + t('疑似共用账号名', 'Possible Shared Account Name') : ''}`}
                    <span class="cell-content name-cell-content" data-tooltip={tooltipContent}>
                      {#if !row.isExpected}
                        <Tooltip
                          content={t(
                            '范围外参会者：此成员已匹配到花名册，但其分组不在当前会议配置的包含范围内。',
                            "Unexpected participant: matched to the roster, but their group is outside the current meeting profile."
                          )}
                        >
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
                        </Tooltip>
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
                    class="cell-content"
                    data-tooltip={getLiveStatusLabel(
                      row.currentStatus,
                      $uiLanguage
                    )}
                  >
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
    margin-top: 1rem;
    border: 1px solid #d1d9e6;
    padding: 1rem;
    border-radius: 18px;
    background: #fffdf7;
    color: #1f2937;
    text-align: left;
  }

  .dashboard-summary {
    padding-bottom: 1rem;
    border-bottom: 1px solid #d1d9e6;
  }

  .header-row {
    display: flex;
    gap: 0.75rem;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: flex-start;
  }

  .header-row p,
  .header-row h2 {
    margin: 0;
  }

  .attendance-settings-display {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
    margin-top: 0.5rem;
    padding: 0.5rem 0.75rem;
    background: #f9fafb;
    border: 1px solid #e5e7eb;
    border-radius: 8px;
    font-size: 0.85rem;
  }

  .setting-item {
    display: flex;
    align-items: center;
    gap: 0.35rem;
  }

  .setting-label {
    color: #6b7280;
    font-weight: 500;
  }

  .setting-value {
    color: #0b5cab;
    font-weight: 600;
  }

  .setting-time {
    color: #9ca3af;
    font-size: 0.8rem;
  }

  .setting-separator {
    color: #d1d5db;
  }

  .header-actions {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    align-items: flex-end;
  }

  .profile-select {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    min-width: 13rem;
    font-size: 0.9rem;
  }

  .profile-select select {
    min-height: 2.4rem;
    padding: 0.35rem 0.6rem;
    border: 1px solid #cbd5e1;
    border-radius: 10px;
    background: #ffffff;
    color: #1f2937;
  }

  .mode-switcher {
    display: flex;
    gap: 0.5rem;
    flex-wrap: wrap;
    justify-content: flex-end;
  }

  .mode-switcher button.active {
    background: #0b5cab;
    color: #ffffff;
  }

  .settings-btn {
    padding: 0.5rem 0.75rem;
    border: 1px solid #d1d5db;
    border-radius: 6px;
    background: #ffffff;
    color: #374151;
    font-size: 1rem;
    cursor: pointer;
    transition: all 0.2s ease;
  }

  .settings-btn:hover:not(:disabled) {
    background: #f3f4f6;
    border-color: #9ca3af;
  }

  .settings-btn:disabled {
    opacity: 0.6;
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
    border: 1px solid #cbd5e1;
    background: #ffffff;
    color: #1f2937;
  }

  .danger-button {
    border: 1px solid #b42318;
    background: #ffffff;
    color: #b42318;
  }

  .summary-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(108px, 1fr));
    gap: 0.55rem;
    margin: 0.8rem 0 0;
  }

  .summary-card 
  /* ,.subpanel */ {
    border-radius: 14px;
    border: 1px solid #e6dcc8;
    background: #ffffff;
    color: #1f2937;
  }

  .summary-card {
    padding: 0.6rem 0.7rem;
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
  }

  .summary-card strong {
    font-size: 0.83rem;
    line-height: 1.2;
    color: #475467;
  }

  .summary-card span {
    font-size: 1.15rem;
    line-height: 1.1;
    font-weight: 700;
  }

  .summary-card.good {
    background: #effaf3;
    border-color: #b7e1c2;
  }

  .summary-card.warn {
    background: #fff9eb;
    border-color: #edd39c;
  }

  .summary-card.alert {
    background: #fff4f4;
    border-color: #f3b2a8;
  }

  .summary-card.clickable {
    cursor: pointer;
    transition:
      transform 0.15s ease,
      box-shadow 0.15s ease;
  }

  .summary-card.clickable:hover {
    transform: translateY(-2px);
    box-shadow: 0 4px 8px rgba(0, 0, 0, 0.12);
  }

  @keyframes flash-highlight {
    0% {
      background-color: #fef3c7;
    }
    100% {
      background-color: #ffffff;
    }
  }

  table.flash {
    animation: flash-highlight 1.5s ease-out;
  }

  .duplicate-warning {
    padding: 0.75rem 1rem;
    margin: 0.75rem 0;
    border-radius: 12px;
    background: #fff4f4;
    border: 1px solid #f3b2a8;
    color: #b42318;
    display: flex;
    gap: 0.5rem;
    align-items: flex-start;
    flex-wrap: wrap;
  }

  .subpanel {
    /* padding: 0.5rem; */
    margin-top: 1rem;
    /* border-radius: 14px; */
    /* border: 1px solid #e6dcc8; */
    /* background: #ffffff; */
    color: #1f2937;
  }

  .table-wrap {
    overflow-x: auto;
    margin-top: 0.75rem;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    background: #ffffff;
    color: #1f2937;
    table-layout: fixed; /* Fixed layout to respect column widths */
  }

  th,
  td {
    border: 1px solid #e5e7eb;
    padding: 0.55rem;
    vertical-align: top;
  }

  th {
    background: #f8fafc;
    white-space: normal; /* Headers can wrap */
  }

  td {
    white-space: nowrap; /* Cells do not wrap */
    overflow: hidden; /* Clip content with ellipsis */
    position: relative;
    max-width: 0; /* Allow cell to respect column width */
  }

  .cell-content {
    display: inline-block;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 100%;
    vertical-align: top;
  }

  .name-cell-content {
    display: inline-flex;
    align-items: flex-start;
    gap: 0.35rem;
  }

  .unexpected-indicator {
    flex: 0 0 auto;
    cursor: help;
    line-height: 1.2;
  }

  /* Resizable column headers */
  .th-resizable {
    position: relative;
    user-select: none;
  }

  /* Allow text selection on header content */
  .th-resizable > span,
  .th-resizable > strong {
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
    transition: background-color 0.15s;
    border-right: 2px solid transparent;
  }

  .th-resize-handle:hover {
    background: rgba(11, 92, 171, 0.2);
    border-right-color: #0b5cab;
  }

  .th-resize-handle:active {
    background: rgba(11, 92, 171, 0.3);
    border-right-color: #0b5cab;
  }

  /* Waiting Room location highlight */
  .waiting-room-highlight.is-waiting-room {
    background-color: #fff9c4;
    border-radius: 4px;
    padding: 0.25rem 0.55rem;
    margin: -0.25rem -0.55rem;
  }

  /* Unmatched link button */
  .unmatched-link {
    margin-left: 1rem;
    padding: 0.3rem 0.6rem;
    border: 1px solid #0b5cab;
    background: #ffffff;
    color: #0b5cab;
    border-radius: 6px;
    font-size: 0.85rem;
    cursor: pointer;
    transition: all 0.15s ease;
  }

  .unmatched-link:hover {
    background: #0b5cab;
    color: #ffffff;
  }

  .unmatched-link strong {
    margin-left: 0.25rem;
  }

  /* Toggle filters button */
  .toggle-filters-btn {
    padding: 0.3rem 0.5rem;
    border: 1px solid #d0d7de;
    background: #f6f8fa;
    color: #24292f;
    border-radius: 6px;
    font-size: 0.85rem;
    cursor: pointer;
    transition: all 0.15s ease;
    margin-right: 0.75rem;
  }

  .toggle-filters-btn:hover {
    background: #eaeef2;
    border-color: #0969da;
  }

  .row-note {
    margin-top: 0.2rem;
    color: #9a3412;
    font-size: 0.84rem;
  }

  .table-filters,
  .chip-filter-section {
    display: flex;
    gap: 0.5rem;
    flex-wrap: wrap;
    margin: 0.75rem 0;
    padding: 0.75rem;
    background: #ffffff;
    border: 1px solid #e5e7eb;
    border-radius: 10px;
    color: #1f2937;
    align-items: center;
  }

  .chip-filter-section {
    display: block;
  }

  .result-bar {
    display: flex;
    justify-content: flex-start;
    align-items: center;
    margin: 0.5rem 0;
    padding: 0.5rem 0.75rem;
    background: #f6f8fa;
    border-radius: 8px;
  }

  .result-count {
    font-size: 1rem;
    color: #24292f;
    font-weight: 500;
    margin-left: 1rem;
  }

  .result-count strong {
    font-size: 1.1rem;
    color: #0969da;
    margin: 0 0.25rem;
  }

  .sort-direction-btn,
  .clear-filters,
  button {
    padding: 0.4rem 0.8rem;
    border: 1px solid #d0d7de;
    border-radius: 6px;
    background: #f6f8fa;
    color: #1f2937;
    font-size: 0.9rem;
    cursor: pointer;
  }

  button:disabled {
    opacity: 0.6;
    cursor: not-allowed;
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

  .empty-state {
    padding: 1rem;
    margin-top: 1rem;
    border-radius: 12px;
    border: 1px dashed #d6dfeb;
    background: #ffffff;
    color: #475467;
  }
</style>
