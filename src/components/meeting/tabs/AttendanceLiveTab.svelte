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
  import {
    getLiveStatusLabel,
    getParticipantLocationLabel,
    getSessionModeLabel,
  } from '../../../lib/session-labels';
  import { buildPinyin } from '../../../lib/name-utils';
  import ChipFilter from '../../common/ChipFilter.svelte';
  import SessionReconciliationPanel from '../../common/SessionReconciliationPanel.svelte';
  import {
    changeProfileAction,
    changeModeAction,
    clearSessionReconciliationAction,
    createProvisionalPersonAndMatchAction,
    endCurrentSessionAction,
    formatDuplicateAwareZoomName,
    getCurrentProfileForSession,
    markSessionZoomNameAsGuestAction,
    matchSessionZoomNameAction,
    refreshLatestRosterAction,
    splitSessionZoomNameAction,
  } from '../meeting-runtime';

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

  let exportMessage = $state('');
  let isBusy = $state(false);
  let liveStatusSearch = $state('');
  let statusFilterActive = $state(true);
  let groupFilterActive = $state(true);
  let statusExpanded = $state(true);
  let groupExpanded = $state(true);
  let selectedStatuses = $state<string[]>([
    'present',
    'late',
    'missing',
    'leftEarly',
    'returnedAfterLongAbsence',
  ]);
  let selectedGroups = $state<string[]>([]);
  let statusChipOrder = $state<string[]>([
    'present',
    'late',
    'returnedAfterLongAbsence',
    'leftEarly',
    'missing',
  ]);
  let groupChipOrder = $state<string[]>([]);
  let pinyinSortAscending = $state(true);

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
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
      session?.derivedRows.filter((row) => row.currentStatus === 'present')
        .length ?? 0,
    attention:
      session?.derivedRows.filter((row) =>
        isRosterMode
          ? [
              'missing',
              'late',
              'leftEarly',
              'returnedAfterLongAbsence',
              'unmatched',
            ].includes(row.currentStatus)
          : ['leftEarly', 'returnedAfterLongAbsence'].includes(
              row.currentStatus
            )
      ).length ?? 0,
    unresolved: isRosterMode
      ? session?.derivedRows.filter((row) =>
          ['unmatched', 'ambiguous'].includes(row.matchStatus)
        ).length ?? 0
      : 0,
  }));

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
    if (currentProfile?.groupSortOrder?.length) {
      const definedGroups = currentProfile.groupSortOrder;
      const undefinedGroups = allGroups.filter(
        (group) => !definedGroups.includes(group)
      );
      groupChipOrder = [...definedGroups, ...undefinedGroups];
    } else if (allGroups.length > 0 && groupChipOrder.length === 0) {
      groupChipOrder = [...allGroups];
    }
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
      if (['unmatched', 'guest', 'ambiguous'].includes(row.matchStatus)) {
        return false;
      }
      return true;
    });
  });

  let sortedRows = $derived.by(() => {
    const rows = [...matchedRows];
    return rows.sort((left, right) => {
      if (statusFilterActive) {
        const leftStatusIndex = statusChipOrder.indexOf(left.currentStatus);
        const rightStatusIndex = statusChipOrder.indexOf(right.currentStatus);
        const leftStatusSelected = selectedStatuses.includes(left.currentStatus);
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
</script>

{#if session}
  <section class="dashboard-shell">
    <div class="dashboard-summary">
      <div class="header-row">
        <div>
          <h2>{t('自动考勤', 'Automatic Attendance')}</h2>
          <p>{t('会议记录号：', 'Session ID: ')}{session.sessionId}</p>
          <p>
            {getSessionModeLabel(session.mode, $uiLanguage)} ·
            {startTime?.toFormat('yyyy-LL-dd HH:mm:ss')}
            {#if endTime}
              {t('至', 'to')} {endTime.toFormat('yyyy-LL-dd HH:mm:ss')}
            {/if}
          </p>
          {#if currentProfile}
            <p>{t('当前会议配置：', 'Current profile: ')}{currentProfile.name}</p>
          {/if}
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
                <option value="">{t('默认配置', 'Default Profile')}</option>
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
            class="secondary-button"
            onclick={() => runBusy(refreshLatestRosterAction)}
            disabled={isBusy}
          >
            {t('刷新当前名单', 'Refresh Current Roster')}
          </button>
          <button type="button" class="export-button" onclick={handleExport}>
            {t('导出 JSON / CSV', 'Export JSON / CSV')}
          </button>
          <button
            type="button"
            class="danger-button"
            onclick={() => runBusy(endCurrentSessionAction)}
            disabled={isBusy}
          >
            {t('结束当前会议记录', 'End Current Session')}
          </button>
        </div>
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
          <strong>
            {isRosterMode
              ? t('需注意', 'Needs Attention')
              : t('离开 / 返回', 'Left / Returned')}
          </strong>
          <span>{summary.attention}</span>
        </article>
        {#if isRosterMode}
          <article class="summary-card alert">
            <strong>{t('待处理', 'To Process')}</strong>
            <span>{summary.unresolved}</span>
          </article>
        {/if}
      </div>
    </div>

    {#if exportMessage}
      <p class="status-message">{exportMessage}</p>
    {/if}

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
      <div class="generic-summary">
        <div>
          <h3>{t('当前状态表', 'Current Status Table')}</h3>
          <span>
            {t('会议号：', 'Meeting ID: ')}
            {session.meetingId ?? t('未知', 'Unknown')} ·
            {t('标题：', 'Topic: ')}
            {session.meetingTopic ?? t('未知', 'Unknown')}
          </span>
        </div>
      </div>

      <div class="chip-filter-section">
        {#key statusChipOrder}
          <ChipFilter
            title={t('状态筛选', 'Status Filter')}
            chips={statusChipOrder.map((id) => ({
              id,
              label: getLiveStatusLabel(id, $uiLanguage),
              count: matchedRows.filter((row) => row.currentStatus === id).length,
              color: statusColors[id],
              type: 'status' as const,
            }))}
            selected={selectedStatuses}
            isExpanded={statusExpanded}
            showReset={true}
            isActive={statusFilterActive}
            onSelectedChange={(selected) => {
              selectedStatuses = selected;
            }}
            onReorder={(newOrder) => {
              statusChipOrder = newOrder;
            }}
            onSelectAll={() => {
              selectedStatuses = [
                'present',
                'late',
                'missing',
                'leftEarly',
                'returnedAfterLongAbsence',
              ];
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
              selectedStatuses = [
                'present',
                'late',
                'missing',
                'leftEarly',
                'returnedAfterLongAbsence',
              ];
              statusChipOrder = [
                'present',
                'late',
                'returnedAfterLongAbsence',
                'leftEarly',
                'missing',
              ];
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

      <div class="result-bar">
        <span class="result-count">
          {t('显示', 'Showing')}
          <strong>{filteredRows.length}</strong>
          / {matchedRows.length} {t('人', 'participants')}
        </span>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">
                {isRosterMode ? t('姓名', 'Name') : t('Zoom 名称', 'Zoom Name')}
              </th>
              <th scope="col">{t('状态', 'Status')}</th>
              <th scope="col">{t('位置', 'Location')}</th>
              {#if isRosterMode}
                <th scope="col">{t('组别', 'Group')}</th>
              {/if}
              <th scope="col">{t('首次进入', 'First Join')}</th>
              <th scope="col">{t('最后进入/退出', 'Last Entry/Exit')}</th>
              <th scope="col">{t('在线分钟', 'Minutes Present')}</th>
            </tr>
          </thead>
          <tbody>
            {#each filteredRows as row}
              <tr
                class={`status-${row.currentStatus}`}
                style={`background-color: ${statusColors[row.currentStatus] || 'white'};`}
              >
                <td>
                  {#if isRosterMode}
                    <strong>{row.canonicalName ?? t('未匹配', 'Unmatched')}</strong>
                    {#if row.sharedName}
                      <div class="row-note">
                        {t('疑似共用账号名', 'Possible Shared Account Name')}
                      </div>
                    {/if}
                  {:else}
                    <strong>
                      {formatDuplicateAwareZoomName({
                        zoomName: row.zoomName,
                        participantUUID: row.participantUUID,
                        duplicateCount: duplicateCounts.get(row.zoomName) ?? 0,
                        zoomNames: row.zoomNames,
                      })}
                    </strong>
                  {/if}
                </td>
                <td>{getLiveStatusLabel(row.currentStatus, $uiLanguage)}</td>
                <td>{getParticipantLocationLabel(row.currentLocation, $uiLanguage)}</td>
                {#if isRosterMode}
                  <td>{row.group ?? ''}</td>
                {/if}
                <td>
                  {row.firstJoinAt
                    ? DateTime.fromISO(row.firstJoinAt).toFormat('HH:mm:ss')
                    : ''}
                </td>
                <td>
                  {row.lastSeenAt
                    ? DateTime.fromISO(row.lastSeenAt).toFormat('HH:mm:ss')
                    : ''}
                </td>
                <td>{row.totalPresenceMinutes}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </section>

    {#if isRosterMode}
      <SessionReconciliationPanel
        session={session}
        rosterPeople={$rosterPeople ?? []}
        aliasMappings={$aliasMappings ?? []}
        {isBusy}
        onMatch={(zoomName, personId) =>
          runBusy(() => matchSessionZoomNameAction(zoomName, personId))}
        onMarkGuest={(zoomName) =>
          runBusy(() => markSessionZoomNameAsGuestAction(zoomName))}
        onCreateProvisional={(zoomName, canonicalName) =>
          runBusy(() =>
            createProvisionalPersonAndMatchAction(zoomName, canonicalName)
          )}
        onClearDecision={(zoomName) =>
          runBusy(() => clearSessionReconciliationAction(zoomName))}
        onSplit={(zoomName, personIds) =>
          runBusy(() => splitSessionZoomNameAction(zoomName, personIds))}
      />
    {/if}
  </section>
{:else}
  <div class="empty-state">
    <p>{t('当前还没有正在进行的会议记录。', 'There is no active meeting record yet.')}</p>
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

  .header-row,
  .generic-summary {
    display: flex;
    gap: 0.75rem;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: flex-start;
  }

  .header-row h2,
  .header-row p,
  .generic-summary h3,
  .generic-summary span {
    margin: 0;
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

  .status-message {
    margin-top: 0.75rem;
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

  .subpanel {
    padding: 1rem;
    margin-top: 1rem;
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
