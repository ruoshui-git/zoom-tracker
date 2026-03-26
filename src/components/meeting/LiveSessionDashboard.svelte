<script lang="ts">
  import { DateTime } from 'luxon';
  import type {
    AliasMapping,
    AttendanceRow,
    MatchStatus,
    MeetingProfile,
    RosterPerson,
    SessionEvent,
    SessionRecord,
    SnapshotParticipant,
  } from '../../lib/models';
  import { pickText, uiLanguage } from '../../lib/i18n';
  import { exportSessionArtifacts } from '../../lib/repository';
  import {
    getLiveStatusLabel,
    getMatchStatusLabel,
    getParticipantLocationLabel,
    getSessionModeLabel,
  } from '../../lib/session-labels';
  import { buildPinyin } from '../../lib/name-utils';
  import { eventTypeLabels } from '../../lib/event-type-labels';
  import ChipFilter, { type ChipType, type Chip } from '../common/ChipFilter.svelte';

  type LiveSessionDashboardProps = {
    session: SessionRecord;
    rosterPeople: RosterPerson[];
    aliasMappings: AliasMapping[];
    currentProfile?: MeetingProfile;
    isBusy?: boolean;
    onTakeManualSnapshot: () => Promise<void>;
    onMatch: (zoomName: string, personId: number) => Promise<void>;
    onMarkGuest: (zoomName: string) => Promise<void>;
    onCreateProvisional: (zoomName: string, canonicalName: string) => Promise<void>;
    onClearDecision: (zoomName: string) => Promise<void>;
    onSplit: (zoomName: string, personIds: number[]) => Promise<void>;
  };

  const statusPriority: Record<string, number> = {
    missing: 0,
    late: 1,
    leftEarly: 2,
    returnedAfterLongAbsence: 3,
    present: 4,
  };

  const statusColors: Record<string, string> = {
    present: '#e8f5e9',
    late: '#c8e6c9',
    returnedAfterLongAbsence: '#c8e6c9',
    leftEarly: '#ffe0b2',
    waitingRoom: '#fff9c4',
    missing: '#ffcdd2',
  };

  let {
    session,
    rosterPeople,
    aliasMappings,
    currentProfile,
    isBusy = false,
    onTakeManualSnapshot,
    onMatch,
    onMarkGuest,
    onCreateProvisional,
    onClearDecision,
    onSplit,
  }: LiveSessionDashboardProps = $props();

  let exportMessage = $state('');
  let isDashboardOpen = $state(true);
  let isLiveStatusOpen = $state(true);
  let isSnapshotsOpen = $state(false);
  let isEventLogOpen = $state(false);
  let expandedSnapshotId = $state<string | null>(null);
  let previousSnapshotCount = $state(0);
  let previousLatestSnapshotId = $state<string | null>(null);

  // Event log search/filter state
  let eventLogSearch = $state('');
  let eventLogFilter = $state<SessionEvent['type'] | 'all'>('all');

  // Live status table filter state
  let liveStatusSearch = $state('');

  // Chip filter state
  let statusFilterActive = $state(true);
  let groupFilterActive = $state(true);
  let statusExpanded = $state(true);
  let groupExpanded = $state(true);
  let selectedStatuses = $state<string[]>(['present', 'late', 'missing', 'leftEarly', 'returnedAfterLongAbsence']);
  let selectedGroups = $state<string[]>([]);
  let statusChipOrder = $state<string[]>(['present', 'late', 'returnedAfterLongAbsence', 'leftEarly', 'missing']);
  let groupChipOrder = $state<string[]>([]);
  let pinyinSortAscending = $state(true);

  let startTime = $derived(DateTime.fromISO(session.startedAt));
  let endTime = $derived(
    session.endedAt ? DateTime.fromISO(session.endedAt) : undefined
  );
  let isRosterMode = $derived.by(() => session.mode === 'roster' && rosterPeople.length > 0);
  let sortedSnapshots = $derived.by(() =>
    [...session.manualSnapshots].sort((left, right) =>
      right.timestamp.localeCompare(left.timestamp)
    )
  );

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  let duplicateCounts = $derived.by(() => {
    const counts = new Map<string, number>();
    for (const row of session.derivedRows) {
      counts.set(row.zoomName, (counts.get(row.zoomName) ?? 0) + 1);
    }
    return counts;
  });

  // Detect simultaneous duplicate names in the current live roster
  let simultaneousDuplicates = $derived.by(() => {
    const counts = new Map<string, number>();
    for (const participant of session.latestRoster) {
      counts.set(participant.screenName, (counts.get(participant.screenName) ?? 0) + 1);
    }
    const duplicates: { name: string; count: number }[] = [];
    for (const [name, count] of counts.entries()) {
      if (count > 1) {
        duplicates.push({ name, count });
      }
    }
    return duplicates.sort((left, right) => left.name.localeCompare(right.name, 'zh-CN'));
  });

  let filteredEvents = $derived.by(() => {
    const normalizedSearch = eventLogSearch.trim().toLowerCase();
    return session.rawEvents
      .filter((event) => {
        // Filter by type
        if (eventLogFilter !== 'all' && event.type !== eventLogFilter) {
          return false;
        }
        // Filter by search text (name/pinyin)
        if (normalizedSearch) {
          const nameLower = event.participant.screenName.toLowerCase();
          const pinyin = buildPinyin(event.participant.screenName).toLowerCase();
          if (!nameLower.includes(normalizedSearch) && !pinyin.includes(normalizedSearch)) {
            return false;
          }
        }
        return true;
      })
      .sort((left, right) => right.timestamp.localeCompare(left.timestamp));
  });

  let summary = $derived.by(() => ({
    total: session.derivedRows.length,
    present: session.derivedRows.filter((row) => row.currentStatus === 'present').length,
    attention: session.derivedRows.filter((row) =>
      isRosterMode
        ? ['missing', 'late', 'leftEarly', 'returnedAfterLongAbsence', 'unmatched'].includes(
            row.currentStatus
          )
        : ['leftEarly', 'returnedAfterLongAbsence'].includes(row.currentStatus)
    ).length,
    unresolved: isRosterMode
      ? session.derivedRows.filter((row) =>
          ['unmatched', 'ambiguous'].includes(row.matchStatus)
        ).length
      : 0,
    snapshots: session.manualSnapshots.length,
  }));

  // Get all unique groups from roster people
  let allGroups = $derived.by(() => {
    const groups = new Set<string>();
    for (const person of rosterPeople) {
      if (person.group) {
        groups.add(person.group);
      }
    }
    return Array.from(groups).sort((a, b) => a.localeCompare(b, 'zh-CN'));
  });

  // Initialize group chip order from profile or alphabetically
  $effect(() => {
    if (currentProfile?.groupSortOrder && currentProfile.groupSortOrder.length > 0) {
      // Use profile's defined order first, then undefined groups alphabetically
      const definedGroups = currentProfile.groupSortOrder;
      const undefinedGroups = allGroups.filter(g => !definedGroups.includes(g));
      groupChipOrder = [...definedGroups, ...undefinedGroups];
    } else if (allGroups.length > 0 && groupChipOrder.length === 0) {
      groupChipOrder = [...allGroups];
    }
  });

  // Auto-select all groups when entering roster mode or groups change
  $effect(() => {
    if (isRosterMode && allGroups.length > 0) {
      // If no groups are selected (bypass state), auto-select all
      if (selectedGroups.length === 0) {
        selectedGroups = [...allGroups];
      }
    }
  });

  // Filter rows: only matched rows (exclude unmatched, guest, ambiguous)
  let matchedRows = $derived.by(() => {
    return session.derivedRows.filter(row => {
      // Only show matched rows in roster mode
      if (isRosterMode && !row.canonicalName) {
        return false;
      }
      // Exclude unmatched, guest, ambiguous
      if (['unmatched', 'guest', 'ambiguous'].includes(row.matchStatus)) {
        return false;
      }
      return true;
    });
  });

  // Sort rows: Status > Group > Name (fixed priority)
  let sortedRows = $derived.by(() => {
    const rows = [...matchedRows];

    return rows.sort((left, right) => {
      // Level 1: Status sort (only if filter is active)
      if (statusFilterActive) {
        const leftStatusIndex = statusChipOrder.indexOf(left.currentStatus);
        const rightStatusIndex = statusChipOrder.indexOf(right.currentStatus);
        const leftStatusSelected = selectedStatuses.includes(left.currentStatus);
        const rightStatusSelected = selectedStatuses.includes(right.currentStatus);

        // Selected statuses come first
        if (leftStatusSelected && !rightStatusSelected) return -1;
        if (!leftStatusSelected && rightStatusSelected) return 1;

        // Within selected/unselected, use chip order
        if (leftStatusSelected && rightStatusSelected) {
          if (leftStatusIndex !== rightStatusIndex) {
            return leftStatusIndex - rightStatusIndex;
          }
        } else if (!leftStatusSelected && !rightStatusSelected) {
          if (leftStatusIndex !== rightStatusIndex) {
            return leftStatusIndex - rightStatusIndex;
          }
        }
      }

      // Level 2: Group sort (only if filter is active and roster mode)
      if (isRosterMode && groupFilterActive) {
        const leftGroup = left.group || '';
        const rightGroup = right.group || '';
        const leftGroupIndex = groupChipOrder.indexOf(leftGroup);
        const rightGroupIndex = groupChipOrder.indexOf(rightGroup);
        const leftGroupSelected = selectedGroups.includes(leftGroup);
        const rightGroupSelected = selectedGroups.includes(rightGroup);

        // Selected groups come first
        if (leftGroupSelected && !rightGroupSelected) return -1;
        if (!leftGroupSelected && rightGroupSelected) return 1;

        // Within selected/unselected, use chip order
        if (leftGroupSelected && rightGroupSelected) {
          if (leftGroupIndex !== rightGroupIndex) {
            return leftGroupIndex - rightGroupIndex;
          }
        } else if (!leftGroupSelected && !rightGroupSelected) {
          if (leftGroupIndex !== rightGroupIndex) {
            return leftGroupIndex - rightGroupIndex;
          }
        }
      }

      // Level 3: Name (pinyin) - always applies as tertiary sort
      const leftPinyin = left.pinyin || buildPinyin(left.canonicalName || left.zoomName);
      const rightPinyin = right.pinyin || buildPinyin(right.canonicalName || right.zoomName);
      const compare = leftPinyin.localeCompare(rightPinyin, 'zh-CN');
      return pinyinSortAscending ? compare : -compare;
    });
  });

  // Filter rows based on chip selection (deselect = filter out)
  let filteredRows = $derived.by(() => {
    const normalizedSearch = liveStatusSearch.trim().toLowerCase();
    return sortedRows.filter((row) => {
      // 1. Status filter (if active)
      if (statusFilterActive) {
        if (selectedStatuses.length === 0) {
          return false; // No selection = show nothing
        }
        if (!selectedStatuses.includes(row.currentStatus)) {
          return false; // Deselected = filter out
        }
      }
      // else: bypass = show all statuses

      // 2. Group filter (if active and roster mode)
      if (isRosterMode && groupFilterActive) {
        if (selectedGroups.length === 0) {
          return false; // No selection = show nothing
        }
        if (!selectedGroups.includes(row.group || '')) {
          return false; // Deselected = filter out
        }
      }
      // else: bypass = show all groups

      // 3. Search filter
      if (normalizedSearch) {
        const zoomNameLower = row.zoomName.toLowerCase();
        const canonicalNameLower = (row.canonicalName ?? '').toLowerCase();
        const pinyin = buildPinyin(row.zoomName).toLowerCase();
        const pinyinCanonical = row.canonicalName ? buildPinyin(row.canonicalName).toLowerCase() : '';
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

  function getShortParticipantSuffix(participantUUID?: string) {
    if (!participantUUID) {
      return '';
    }

    const compact = participantUUID.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    return compact.slice(-4) || participantUUID.slice(-4).toLowerCase();
  }

  function formatZoomName(row: AttendanceRow) {
    const duplicateCount = duplicateCounts.get(row.zoomName) ?? 0;
    if (duplicateCount > 1 && row.participantUUID) {
      return `${row.zoomName} · ${getShortParticipantSuffix(row.participantUUID)}`;
    }
    return row.zoomNames.join(' / ') || row.zoomName;
  }

  function formatSnapshotParticipant(participant: SnapshotParticipant) {
    return participant.matchedCanonicalName
      ? `${participant.matchedCanonicalName} / ${participant.screenName}`
      : participant.screenName;
  }

  function getSnapshotMatchLabel(participant: SnapshotParticipant) {
    return getMatchStatusLabel(participant.matchStatus as MatchStatus, $uiLanguage);
  }

  function formatSnapshotTime(value: string) {
    return DateTime.fromISO(value).toFormat('yyyy-LL-dd HH:mm:ss');
  }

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

  async function handleExport() {
    try {
      await exportSessionArtifacts(Number(session.id));
      exportMessage = t(
        '导出文件已上传，并尝试打开 Zoom 下载页。若没有弹出，可到页面上方的导出中心托盘重新打开。',
        'Export files were uploaded and the Zoom download page was opened. If nothing popped up, reopen it from the export tray at the top.'
      );
    } catch (error) {
      console.error(error);
      exportMessage = `${t('导出失败：', 'Export failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
    }
  }

  async function handleTakeManualSnapshot() {
    try {
      await onTakeManualSnapshot();
    } catch (error) {
      console.error(error);
    }
  }

  function handleSnapshotToggle(snapshotId: string, isOpen: boolean) {
    expandedSnapshotId = isOpen ? snapshotId : expandedSnapshotId === snapshotId ? null : expandedSnapshotId;
  }

  $effect(() => {
    const latestSnapshotId = session.manualSnapshots.at(-1)?.id ?? null;
    const snapshotCount = session.manualSnapshots.length;

    if (
      snapshotCount > previousSnapshotCount ||
      (latestSnapshotId && latestSnapshotId !== previousLatestSnapshotId)
    ) {
      isSnapshotsOpen = true;
      expandedSnapshotId = latestSnapshotId;
    }

    previousSnapshotCount = snapshotCount;
    previousLatestSnapshotId = latestSnapshotId;
  });
</script>

<details class="dashboard-shell" bind:open={isDashboardOpen}>
  <summary class="dashboard-summary">
    <div class="header-row">
      <div>
        <h2>{t('考勤面板', 'Attendance Panel')}</h2>
        <p>{t('会议编号：', 'Meeting ID: ')}{session.sessionId}</p>
        <p>
          {getSessionModeLabel(session.mode, $uiLanguage)} · {startTime.toFormat('yyyy-LL-dd HH:mm:ss')}
          {#if endTime}
            {t('至', 'to')} {endTime.toFormat('yyyy-LL-dd HH:mm:ss')}
          {/if}
        </p>
      </div>
      <button type="button" onclick={handleExport}>{t('导出 JSON / CSV', 'Export JSON / CSV')}</button>
    </div>
    
  <div class="summary-grid">
    <article class="summary-card">
      <strong>{t('总人数', 'Total People')}</strong>
      <span>{summary.total}</span>
    </article>
    <article class="summary-card good">
      <strong>{t('当前在会', 'Currently Present')}</strong>
      <span>{summary.present}</span>
    </article>
    <article class="summary-card warn">
      <strong>{isRosterMode ? t('需注意', 'Needs Attention') : t('离开 / 返回', 'Left / Returned')}</strong>
      <span>{summary.attention}</span>
    </article>
    {#if isRosterMode}
      <article class="summary-card alert">
        <strong>{t('待处理', 'To Process')}</strong>
        <span>{summary.unresolved}</span>
      </article>
    {/if}
    <article class="summary-card">
      <strong>{t('手动考勤记录', 'Manual Attendance Records')}</strong>
      <span>{summary.snapshots}</span>
    </article>
  </div>
  </summary>

  {#if exportMessage}
    <p class="status-message">{exportMessage}</p>
  {/if}

  {#if simultaneousDuplicates.length > 0}
    <div class="duplicate-warning">
      <strong>⚠️ {t('会议中有重名用户：', 'Duplicate Name Warning: ')}</strong>
      <span>
        {simultaneousDuplicates.map(d => `${d.name} (${d.count}人)`).join('、')}
      </span>
    </div>
  {/if}

  <details class="subpanel" bind:open={isLiveStatusOpen}>
    <summary class="generic-summary">
      <div>
        <h3>{t('当前状态', 'Current Status')}</h3>
        <span>
          {t('会议号：', 'Meeting ID: ')}{session.meetingId ?? t('未知', 'Unknown')} ·
          {t('标题：', 'Topic: ')}{session.meetingTopic ?? t('未知', 'Unknown')}
        </span>
      </div>
      <button
        type="button"
        class="summary-action"
        onclick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          void handleTakeManualSnapshot();
        }}
        disabled={isBusy}
      >
        {t('手动考勤', 'Capture Manual Attendance')}
      </button>
    </summary>

    <div class="chip-filter-section">
      {#key statusChipOrder} 
        <ChipFilter
          title={t('状态筛选', 'Status Filter')}
          chips={statusChipOrder.map(id => ({
            id,
            label: getLiveStatusLabel(id, $uiLanguage),
            count: matchedRows.filter(r => r.currentStatus === id).length,
            color: statusColors[id],
            type: 'status' as const
          }))}
          selected={selectedStatuses}
          isExpanded={statusExpanded}
          showReset={true}
          isActive={statusFilterActive}
          onSelectedChange={(selected) => { selectedStatuses = selected; }}
          onReorder={(newOrder) => { statusChipOrder = newOrder; }}
          onSelectAll={() => { selectedStatuses = ['present', 'late', 'missing', 'leftEarly', 'returnedAfterLongAbsence']; }}
          onInvertOrder={() => { statusChipOrder = [...statusChipOrder].reverse(); }}
          onIsActiveChange={(active) => { statusFilterActive = active; }}
          onToggleExpand={() => { statusExpanded = !statusExpanded; }}
          onReset={() => {
            statusFilterActive = true;
            statusExpanded = true;
            selectedStatuses = ['present', 'late', 'missing', 'leftEarly', 'returnedAfterLongAbsence'];
            statusChipOrder = ['present', 'late', 'returnedAfterLongAbsence', 'leftEarly', 'missing'];
          }}
        />
      {/key}
    </div>

    {#if isRosterMode}
      <div class="chip-filter-section">
        {#key groupChipOrder}
          <ChipFilter
            title={t('分组筛选', 'Group Filter')}
            chips={groupChipOrder.map(id => ({
              id,
              label: id || t('未分组', 'Ungrouped'),
              count: matchedRows.filter(r => (r.group || '') === id).length,
              type: 'group' as const
            }))}
            selected={selectedGroups}
            isExpanded={groupExpanded}
            showReset={true}
            isActive={groupFilterActive}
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
      </div>
    {/if}

    <div class="table-filters">
      <input
        type="text"
        class="search-input"
        placeholder={t('搜索姓名/拼音...', 'Search by name/pinyin...')}
        bind:value={liveStatusSearch}
      />
      <button type="button" class="sort-direction-btn" onclick={() => { pinyinSortAscending = !pinyinSortAscending; }} title={pinyinSortAscending ? t('点击改为降序', 'Click for descending') : t('点击改为升序', 'Click for ascending')}>
        {pinyinSortAscending ? 'A→Z' : 'Z→A'}
      </button>
      <button type="button" class="clear-filters" onclick={() => { liveStatusSearch = ''; }}>
        {t('清除搜索', 'Clear Search')}
      </button>
    </div>

    <div class="result-bar">
      <span class="result-count">
        {t('显示', 'Showing')} <strong>{filteredRows.length}</strong> / {matchedRows.length} {t('人', 'participants')}
      </span>
    </div>

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            {#if isRosterMode}
              <th scope="col">{t('姓名', 'Name')}</th>
            {:else}
              <th scope="col">{t('Zoom 名称', 'Zoom Name')}</th>
            {/if}
            <th scope="col">{t('状态', 'Status')}</th>
            {#if isRosterMode}
              <th scope="col">{t('位置', 'Location')}</th>
              <th scope="col">{t('组别', 'Group')}</th>
            {:else}
              <th scope="col">{t('位置', 'Location')}</th>
            {/if}
            <th scope="col">{t('首次进入', 'First Join')}</th>
            <th scope="col">{t('最后进入/退出', 'Last Entry/Exit')}</th>
            <th scope="col">{t('在线分钟', 'Minutes Present')}</th>
          </tr>
        </thead>
        <tbody>
          {#each filteredRows as row}
            <tr class={`status-${row.currentStatus}`} style="background-color: {statusColors[row.currentStatus] || 'white'};">
              {#if isRosterMode}
                <td>
                  <strong>{row.canonicalName ?? t('未匹配', 'Unmatched')}</strong>
                  {#if row.sharedName}
                    <div class="row-note">{t('疑似共用账号名', 'Possible Shared Account Name')}</div>
                  {/if}
                </td>
              {:else}
                <td>
                  <strong>{formatZoomName(row)}</strong>
                </td>
              {/if}
              <td>{getLiveStatusLabel(row.currentStatus, $uiLanguage)}</td>
              <td>{getParticipantLocationLabel(row.currentLocation, $uiLanguage)}</td>
              {#if isRosterMode}
                <td>{row.group ?? ''}</td>
              {/if}
              <td>
                {row.firstJoinAt ? DateTime.fromISO(row.firstJoinAt).toFormat('HH:mm:ss') : ''}
              </td>
              <td>
                {row.lastSeenAt ? DateTime.fromISO(row.lastSeenAt).toFormat('HH:mm:ss') : ''}
              </td>
              <td>{row.totalPresenceMinutes}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </details>

  <details class="subpanel" bind:open={isSnapshotsOpen}>
    <summary class="generic-summary">
      <div>
        <h3>{t('手动考勤记录', 'Manual Attendance Records')}</h3>
        <span>{session.manualSnapshots.length} {t('次', 'items')}</span>
      </div>
    </summary>

    {#if sortedSnapshots.length > 0}
      <div class="snapshot-list">
        {#each sortedSnapshots as snapshot}
          <details
            class="snapshot-item"
            open={expandedSnapshotId === snapshot.id}
            ontoggle={(event) =>
              handleSnapshotToggle(snapshot.id, (event.currentTarget as HTMLDetailsElement).open)}
          >
            <summary class="snapshot-summary">
              <div>
                <strong>{formatSnapshotTime(snapshot.timestamp)}</strong>
                <span>{t('共', 'Total')} {snapshot.participants.length} {t('人', 'participants')}</span>
              </div>
            </summary>

            <div class="snapshot-table-shell">
              <div class="snapshot-table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">{t('姓名', 'Name')}</th>
                      <th scope="col">{t('位置', 'Location')}</th>
                      <th scope="col">{t('匹配状态', 'Match Status')}</th>
                      <th scope="col">{t('参与者 ID', 'Participant ID')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {#each snapshot.participants as participant}
                      <tr>
                        <td>{formatSnapshotParticipant(participant)}</td>
                        <td>{getParticipantLocationLabel(participant.location, $uiLanguage)}</td>
                        <td>{getSnapshotMatchLabel(participant)}</td>
                        <td>{participant.participantUUID}</td>
                      </tr>
                    {/each}
                  </tbody>
                </table>
              </div>
            </div>
          </details>
        {/each}
      </div>
    {:else}
      <p>{t('暂无手动考勤记录。', 'No manual attendance records yet.')}</p>
    {/if}
  </details>

  <details class="subpanel" bind:open={isEventLogOpen}>
    <summary class="generic-summary">
      <div>
        <h3>{t('进出记录', 'Entry/Exit Log')}</h3>
        <span>
          {session.rawEvents.length} {t('条记录', 'records')}
          {#if filteredEvents.length !== session.rawEvents.length}
            （{filteredEvents.length} {t('筛选后', 'filtered')}）
          {/if}
        </span>
      </div>
    </summary>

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
  </details>
</details>

<style>
  .dashboard-shell {
    margin-top: 1rem;
    border: 1px solid #d1d9e6;
    padding: 10px;
    border-radius: 18px;
    background: #fffdf7;
    color: #1f2937;
    text-align: left;
    overflow: hidden;
  }

  .dashboard-shell summary {
    cursor: pointer;
    list-style: none;
  }

  .dashboard-shell summary::-webkit-details-marker {
    display: none;
  }

  .dashboard-shell > summary::after {
    content: '▸';
    color: #667085;
    font-size: 1.5rem;
    line-height: 1;
    position: absolute;
    right: 1rem;
    top: 1rem;
    transition: transform 0.2s ease;
  }

  .dashboard-shell[open] > summary::after {
    transform: rotate(90deg);
  }

  .dashboard-summary {
    padding: 1rem 2.5rem 1rem 1rem;
    position: relative;
  }

  .dashboard-shell[open] .dashboard-summary {
    border-bottom: 1px solid #d1d9e6;
  }

  .header-row,
  .subpanel-header,
  .generic-summary {
    display: flex;
    gap: 0.75rem;
    flex-wrap: wrap;
  }

  .header-row,
  .subpanel-header,
  .generic-summary {
    justify-content: space-between;
    align-items: flex-start;
  }

  .header-row h2,
  .header-row p,
  .generic-summary h3,
  .generic-summary span {
    margin: 0;
  }

  .summary-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(108px, 1fr));
    gap: 0.55rem;
    margin: 0.8rem 0 1rem;
  }

  .summary-card,
  .subpanel {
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
    min-height: 0;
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

  .subpanel {
    padding: 1rem;
    margin-top: 1rem;
  }

  .subpanel summary {
    cursor: pointer;
    list-style: none;
  }

  .subpanel summary::-webkit-details-marker {
    display: none;
  }

  .subpanel > summary::after,
  .snapshot-item > summary::after {
    content: '▸';
    color: #667085;
    font-size: 1.5rem;
    transition: transform 0.16s ease;
  }

  .subpanel[open] > summary::after,
  .snapshot-item[open] > summary::after {
    transform: rotate(90deg);
  }

  .status-message {
    color: #0b5cab;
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

  .summary-action {
    flex-shrink: 0;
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
  }

  th,
  td {
    border: 1px solid #e5e7eb;
    padding: 0.55rem;
    vertical-align: top;
  }

  th {
    background: #f8fafc;
  }

  .status-present {
    background: #f7fff9;
  }

  .status-missing,
  .status-unmatched {
    background: #fff7f7;
  }

  .status-late,
  .status-leftEarly,
  .status-returnedAfterLongAbsence {
    background: #fffaf0;
  }

  .row-note {
    margin-top: 0.2rem;
    color: #9a3412;
    font-size: 0.84rem;
  }

  .snapshot-list {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
    margin: 0.75rem 0 0;
  }

  .snapshot-item {
    border-radius: 12px;
    background: #ffffff;
    border: 1px solid #e6dcc8;
    color: #1f2937;
  }

  .snapshot-summary {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 1rem;
    padding: 0.75rem;
  }

  .snapshot-summary div {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
  }

  .snapshot-summary strong,
  .snapshot-summary span {
    margin: 0;
  }

  .snapshot-table-shell {
    padding: 0 0.75rem 0.75rem;
  }

  .snapshot-table-wrap {
    max-height: 16rem;
    overflow: auto;
    border: 1px solid #e5e7eb;
    border-radius: 10px;
  }

  .event-log-controls {
    display: flex;
    gap: 0.5rem;
    flex-wrap: wrap;
    margin: 0.75rem 0;
    padding: 0.75rem;
    background: #ffffff;
    border: 1px solid #e5e7eb;
    border-radius: 10px;
    color: #1f2937;
  }

  .table-filters {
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
    margin: 0.75rem 0;
    padding: 0.75rem;
    background: #ffffff;
    border: 1px solid #e5e7eb;
    border-radius: 10px;
  }

  .result-bar {
    display: flex;
    justify-content: flex-end;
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
  }

  .result-count strong {
    font-size: 1.1rem;
    color: #0969da;
    margin: 0 0.25rem;
  }

  .table-filters {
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

  .sort-direction-btn {
    padding: 0.4rem 0.6rem;
    font-size: 0.85rem;
    border: 1px solid #d0d7de;
    border-radius: 6px;
    background: #f6f8fa;
    color: #24292f;
    cursor: pointer;
    transition: all 0.15s ease;
    white-space: nowrap;
  }

  .sort-direction-btn:hover {
    background: #eef1f4;
    border-color: #a3a9b0;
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

  .search-input::placeholder {
    color: #667085;
  }

  .filter-select {
    padding: 0.4rem 0.6rem;
    border: 1px solid #d0d7de;
    border-radius: 6px;
    font-size: 0.9rem;
    background: #ffffff;
    color: #1f2937;
  }

  .clear-filters {
    padding: 0.4rem 0.8rem;
    border: 1px solid #d0d7de;
    border-radius: 6px;
    background: #f6f8fa;
    color: #1f2937;
    font-size: 0.9rem;
    cursor: pointer;
  }

  .event-log-list {
    margin-top: 0.75rem;
  }

  .event-list-scrollable {
    max-height: 20rem;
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
    grid-template-columns: 60px 1fr auto auto;
    gap: 0.5rem;
    align-items: center;
    padding: 0.5rem 0.75rem;
    border-bottom: 1px solid #f0f0f0;
    font-size: 0.9rem;
    /* overflow: hidden; */
  }

  .event-item:last-child {
    border-bottom: none;
  }

  .event-time {
    color: #667085;
    font-family: monospace;
    /* overflow: hidden;
    text-overflow: ellipsis; */
  }

  .event-name {
    font-weight: 500;
    /* overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap; */
  }

  .event-type {
    color: #475467;
    /* white-space: nowrap; */
  }

  .event-location {
    color: #667085;
    font-size: 0.85rem;
    /* white-space: nowrap; */
  }

  .empty-message {
    padding: 1.5rem;
    text-align: center;
    color: #667085;
  }
</style>
