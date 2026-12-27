<script lang="ts">
  import { DateTime } from 'luxon';
  import { untrack } from 'svelte';
  import type { SessionRecord, AttendanceRow } from '../../../lib/models';
  import {
    computeAttendanceScore,
    derivePostSessionTags,
    getSessionDurationMinutes,
    POST_SESSION_TAGS,
  } from '../../../lib/attendance-score';
  import {
    getMatchStatusLabel,
    getMatchStatusVariant,
  } from '../../../lib/session-labels';
  import StatusBadge from '../../common/StatusBadge.svelte';
  import Tooltip from '../../common/Tooltip.svelte';
  import ChipFilter from '../../common/ChipFilter.svelte';
  import GroupLabel from '../../common/GroupLabel.svelte';
  import { rosterGroupsQuery } from '../../../lib/repository';
  import { compareGroupCodes, groupIdentity, groupMatchesSearch, groupName } from '../../../lib/roster-groups';
  import { pickText, uiLanguage } from '../../../lib/i18n-core';
  import { normalizeName } from '../../../lib/name-utils';
  import type { SummaryStatKey } from '../../../lib/status-summary-config';

  type FilterPreset = SummaryStatKey | null;
  type SortKey = 'name' | 'score' | 'firstJoin' | 'minutes';
  type SortDir = 'asc' | 'desc';
  type GenericAttendanceRow = {
    canonicalName: string;
    zoomName: string;
    zoomNames: string[];
    pinyin: string;
    group: string;
    currentStatus: AttendanceRow['currentStatus'];
    totalPresenceMinutes: number;
    firstJoinAt: string;
    absenceCount: number;
    matchStatus: 'not-applicable';
    postSessionTags: string[];
    isCurrentlyPresent: boolean;
    scorePercentage: number;
    scoreColorVar: string;
  };

  interface Props {
    session: SessionRecord;
    filterPreset?: FilterPreset;
    mode?: 'generic' | 'roster';
  }

  let { session, filterPreset = null, mode: modeProp = undefined }: Props = $props();
  const groups = rosterGroupsQuery;

  let mode = $state<'generic' | 'roster'>('generic');
  $effect(() => {
    mode = modeProp ?? session.mode ?? 'generic';
  });

  let selectedTags = $state<string[]>(POST_SESSION_TAGS.map((tag) => tag.id));
  let selectedGroups = $state<string[]>([]);
  let searchTerm = $state('');
  let isTagSectionActive = $state(true);
  let isGroupSectionActive = $state(true);
  let isTagSectionExpanded = $state(true);
  let isGroupSectionExpanded = $state(true);
  let sortKey = $state<SortKey>('name');
  let sortDir = $state<SortDir>('asc');
  let isFiltersExpanded = $state(false);

  const genericDerivedRowsByParticipant = $derived.by(() => {
    const rowsByParticipant = new Map<string, AttendanceRow>();
    for (const row of session.derivedRows ?? []) {
      if (!row.sessionParticipantId || rowsByParticipant.has(row.sessionParticipantId)) {
        continue;
      }
      rowsByParticipant.set(row.sessionParticipantId, row);
    }
    return rowsByParticipant;
  });

  // Derived rows for generic mode: use raw Zoom names while preserving session-derived timings/status.
  const genericRows = $derived.by(() => {
    return session.sessionParticipants
      .filter((p) => p.firstSeenAt || p.lastSeenAt)
      .map((p) => {
        const derivedRow = genericDerivedRowsByParticipant.get(p.sessionParticipantId);
        const firstJoin = p.firstSeenAt || '';
        const zoomNames = p.screenNames || [];
        const zoomName = zoomNames.length > 0 ? zoomNames[zoomNames.length - 1] : p.currentScreenName || '';

        if (derivedRow) {
          const score = computeAttendanceScore(derivedRow.totalPresenceMinutes, getSessionDurationMinutes(session));
          const scoreColorVar =
            derivedRow.currentStatus === 'returnedAfterLongAbsence'
              ? '--haven-info'
              : derivedRow.currentStatus === 'late'
                ? '--haven-warning'
                : derivedRow.currentStatus === 'present'
                  ? '--haven-success'
                  : '--haven-danger';
          return {
            canonicalName: zoomName,
            zoomName,
            zoomNames,
            pinyin: '',
            group: '',
            currentStatus: derivedRow.currentStatus,
            totalPresenceMinutes: derivedRow.totalPresenceMinutes,
            firstJoinAt: derivedRow.firstJoinAt || firstJoin,
            absenceCount: derivedRow.absenceCount,
            matchStatus: 'not-applicable' as const,
            postSessionTags: derivePostSessionTags(derivedRow, mode),
            isCurrentlyPresent: derivedRow.isCurrentlyPresent,
            scorePercentage: score.percentage,
            scoreColorVar,
          } satisfies GenericAttendanceRow;
        }

        const currentlyInMeeting = p.currentLocation === 'meeting';
        const hasBeenSeen = Boolean(firstJoin || p.lastSeenAt);
        const currentStatus = !hasBeenSeen
          ? 'missing'
          : currentlyInMeeting
            ? 'present'
            : 'leftEarly';
        const scoreColorVar = currentlyInMeeting ? '--haven-success' : '--haven-danger';
        return {
          canonicalName: zoomName,
          zoomName,
          zoomNames,
          pinyin: '',
          group: '',
          currentStatus,
          totalPresenceMinutes: 0,
          firstJoinAt: firstJoin,
          absenceCount: currentStatus === 'leftEarly' ? 1 : 0,
          matchStatus: 'not-applicable' as const,
          postSessionTags: currentlyInMeeting ? ['seen'] : currentStatus === 'leftEarly' ? ['seen', 'left_early'] : [],
          isCurrentlyPresent: currentlyInMeeting,
          scorePercentage: 0,
          scoreColorVar,
        } satisfies GenericAttendanceRow;
      });
  });

  const tagPresetMap: Record<Exclude<FilterPreset, 'total' | null>, string[]> = {
    seen: ['seen'],
    fullPresent: ['full_present'],
    late: ['late'],
    leftEarly: ['left_early'],
    returned: ['returned'],
    absent: ['missing'],
    ignored: ['guest', 'unmatched'],
  };

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  $effect(() => {
    if (filterPreset === 'total') {
      selectedTags = POST_SESSION_TAGS.map((tag) => tag.id);
      return;
    }

    if (filterPreset && filterPreset !== null && tagPresetMap[filterPreset]) {
      selectedTags = tagPresetMap[filterPreset];
    }
  });

  let allRows = $derived.by(() => {
    if (mode === 'generic') {
      return genericRows;
    }
    return session.derivedRows.map((row) => ({
      ...row,
      postSessionTags: derivePostSessionTags(row, mode),
    }));
  });

  const availableGroups = $derived(mode === 'roster' ? [...new Set([
    ...($groups ?? []).map((group) => group.code),
    ...allRows.map((row) => groupIdentity(row.group)),
  ])].sort(compareGroupCodes) : []);
  let previousGroups: string[] = [];
  let previousSession: string | undefined;
  $effect(() => {
    const currentSession = session.sessionId;
    const available = availableGroups;
    if (currentSession !== previousSession) {
      selectedGroups = available;
    } else {
      selectedGroups = [
        ...untrack(() => selectedGroups).filter((code) => available.includes(code)),
        ...available.filter((code) => !previousGroups.includes(code)),
      ];
    }
    previousSession = currentSession;
    previousGroups = available;
  });

  const filteredRows = $derived.by(() => {
    const q = normalizeName(searchTerm.trim());

    return allRows
      .filter((row) => {
        if (mode === 'generic' && row.currentStatus === 'missing') {
          return false;
        }

        if (isTagSectionActive && selectedTags.length > 0) {
          const hasTag = row.postSessionTags.some((tag) => selectedTags.includes(tag));
          if (!hasTag) return false;
        }

        if (mode === 'roster' && isGroupSectionActive) {
          if (!selectedGroups.includes(groupIdentity(row.group))) {
            return false;
          }
        }

        if (searchTerm.trim()) {
          const candidates = [row.canonicalName, row.zoomName, row.pinyin, ...(row.zoomNames ?? [])]
            .filter((value): value is string => typeof value === 'string' && value.trim().length > 0)
            .map((value) => normalizeName(value));
          const groupMatches = mode === 'roster' && groupMatchesSearch(row.group, searchTerm, $groups ?? []);
          if (!(q && candidates.some((candidate) => candidate.includes(q))) && !groupMatches) {
            return false;
          }
        }

        return true;
      })
      .sort((a, b) => {
        const direction = sortDir === 'asc' ? 1 : -1;

        if (sortKey === 'name') {
          const sortLabelA = a.pinyin || normalizeName(a.canonicalName ?? a.zoomName ?? '');
          const sortLabelB = b.pinyin || normalizeName(b.canonicalName ?? b.zoomName ?? '');
          const nameA = sortLabelA.localeCompare(sortLabelB, 'zh-CN');
          return direction * nameA;
        }

        if (sortKey === 'score') {
          const scoreA = getScoreInfo(a).percentage;
          const scoreB = getScoreInfo(b).percentage;
          return direction * (scoreA - scoreB);
        }

        if (sortKey === 'firstJoin') {
          const timeA = a.firstJoinAt ? DateTime.fromISO(a.firstJoinAt).toMillis() : 0;
          const timeB = b.firstJoinAt ? DateTime.fromISO(b.firstJoinAt).toMillis() : 0;
          return direction * (timeA - timeB);
        }

        if (sortKey === 'minutes') {
          return direction * (a.totalPresenceMinutes - b.totalPresenceMinutes);
        }

        return 0;
      });
  });

  const resultCount = $derived.by(() => filteredRows.length);
  const totalCount = $derived.by(() => allRows.filter((row) => (mode === 'generic' ? row.currentStatus !== 'missing' : true)).length);

  function toggleMode(selectedMode: 'generic' | 'roster') {
    mode = selectedMode;
  }

  // Compute display name per row depending on mode
  function getDisplayName(row: AttendanceRow | GenericAttendanceRow) {
    if (mode === 'generic') {
      // For generic rows, use the most recent zoom name
      const g = row as GenericAttendanceRow;
      return g.zoomNames.length > 0 ? g.zoomNames[g.zoomNames.length - 1] : g.zoomName;
    }
    if (row.matchStatus === 'unmatched' || row.matchStatus === 'guest') return row.zoomName;
    return row.canonicalName || row.zoomName || '';
  }

  // Zoom name badge: only show when different from primary display name
  function getZoomBadge(row: AttendanceRow | GenericAttendanceRow) {
    if (mode === 'generic') {
      return '';
    }
    const r = row as AttendanceRow;
    if (r.matchStatus === 'unmatched' || r.matchStatus === 'guest') return '';
    const zoomName = r.zoomName || '';
    const canonical = r.canonicalName || '';
    if (!zoomName || normalizeName(zoomName) === normalizeName(canonical)) {
      return '';
    }
    const zoomNames = r.zoomNames || [];
    return zoomNames.length > 1 ? zoomNames.join(' / ') : zoomName;
  }

  // Determine colspan for generic mode table header
  const genericColspan = $derived(mode === 'generic' ? 6 : 9);

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      sortDir = sortDir === 'asc' ? 'desc' : 'asc';
      return;
    }
    sortKey = key;
    sortDir = 'asc';
  }

  function getSortIndicator(key: SortKey) {
    if (sortKey !== key) return '↕';
    return sortDir === 'asc' ? '↑' : '↓';
  }

  function getSortArrow(key: SortKey) {
    if (sortKey !== key) return '';
    return sortDir === 'asc' ? '▲' : '▼';
  }

  // Compute score display: returns { label, labelEn, percentage, colorVar }
  type ScoreInfo = { label: string; labelEn: string; percentage: number; colorVar: string };
  function getScoreInfo(row: AttendanceRow | typeof genericRows[number]): ScoreInfo {
    if (mode === 'generic') {
      const g = row as typeof genericRows[number];
      const colorVar = g.scoreColorVar;
      const isSeen = g.postSessionTags.includes('seen');
      return {
        label: isSeen ? '到过' : '未到',
        labelEn: isSeen ? 'Seen' : 'Not Seen',
        percentage: g.scorePercentage,
        colorVar,
      };
    }
    const r = row as AttendanceRow;
    return computeAttendanceScore(r.totalPresenceMinutes, getSessionDurationMinutes(session));
  }

  function getScoreStyle(row: AttendanceRow | typeof genericRows[number]) {
    const score = getScoreInfo(row);
    const bgVar = `${score.colorVar}-bg`;
    return `background-color: var(${bgVar}); color: var(${score.colorVar});`;
  }

  const groupChips = $derived(availableGroups.map((group) => ({
      id: group,
      label: group || t('未分组', 'Ungrouped'),
      count: allRows.filter((row) => groupIdentity(row.group) === group).length,
      tooltip: groupName(group, $groups ?? []),
      type: 'group' as const,
    })));

  const tagChips = $derived.by(() => {
    return POST_SESSION_TAGS.map((tag) => ({
      id: tag.id,
      label: t(tag.zh, tag.en),
      color: `var(${tag.colorVar})`,
      count: allRows.filter((row) => row.postSessionTags.includes(tag.id)).length,
      type: 'status' as const,
    }));
  });
</script>

<section class="session-attendance-table">
  <div class="toolbar">
    <div class="result-bar">
      <span>{t('显示', 'Showing')} {resultCount} / {totalCount} {t('人', 'people')}</span>
    </div>
  </div>

  <!-- FilterStack: single bordered collapsible container -->
  <div class="filter-collapse-panel">
    <div class="filter-section-bar" role="button" tabindex="0"
      aria-expanded={isFiltersExpanded}
      onclick={() => (isFiltersExpanded = !isFiltersExpanded)}
      onkeydown={(event: KeyboardEvent) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); isFiltersExpanded = !isFiltersExpanded; } }}
    >
      <span class="filter-toggle-btn">
        <span class="filter-toggle-icon">{isFiltersExpanded ? '▼' : '▶'}</span>
        <span>{t('筛选', 'Filters')}</span>
        {#if !isFiltersExpanded}
          <span class="filter-section-summary">
            {selectedTags.length}/{tagChips.length} {t('标签', 'tags')}
            {#if mode === 'roster'} · {selectedGroups.length}/{groupChips.length} {t('组', 'groups')}{/if}
          </span>
        {/if}
      </span>
      <span class="filter-section-actions">
        <button type="button" class="filter-action-btn" onclick={(e) => { e.stopPropagation(); searchTerm = ''; selectedTags = POST_SESSION_TAGS.map((tag) => tag.id); if (mode === 'roster') selectedGroups = groupChips.map((c) => c.id); }}>
          {t('全部清除', 'Clear all')}
        </button>
      </span>
    </div>

    {#if isFiltersExpanded}
      <!-- Name search row -->
      <div class="filter-name-search">
        <label for="attendance-filter-name" class="filter-name-label">{t('搜索', 'Search')}</label>
        <div class="filter-name-input-wrap">
          <input
            id="attendance-filter-name"
            type="text"
            class="filter-name-input"
            placeholder={mode === 'roster'
              ? t('姓名、拼音、Zoom 名称或分组…', 'Name, pinyin, Zoom name, or group…')
              : t('输入姓名、拼音或 Zoom 名称…', 'Name, pinyin, or Zoom name…')}
            value={searchTerm}
            oninput={(event: Event) => (searchTerm = (event.target as HTMLInputElement).value)}
          />
          {#if searchTerm}
            <button class="filter-name-clear" onclick={() => (searchTerm = '')} aria-label={t('清除', 'Clear')}>✕</button>
          {/if}
        </div>
      </div>

      <!-- Chip filter groups -->
      <div class="filter-groups-container">
        <ChipFilter
          chips={tagChips}
          selected={selectedTags}
          title={t('标签', 'Tags')}
          isExpanded={isTagSectionExpanded}
          showReset
          sortable={false}
          size="comfortable"
          compact={false}
          showReorderActions={false}
          isActive={isTagSectionActive}
          onIsActiveChange={(value) => (isTagSectionActive = value)}
          onSelectedChange={(values) => (selectedTags = values)}
          onReset={() => (selectedTags = POST_SESSION_TAGS.map((tag) => tag.id))}
          onToggleExpand={() => (isTagSectionExpanded = !isTagSectionExpanded)}
          onReorder={() => undefined}
        />
        {#if mode === 'roster'}
          <ChipFilter
            chips={groupChips}
            selected={selectedGroups}
            title={t('组别', 'Groups')}
            isExpanded={isGroupSectionExpanded}
            showReset
            sortable={false}
            size="comfortable"
            compact={false}
            showReorderActions={false}
            isActive={isGroupSectionActive}
            onIsActiveChange={(value) => (isGroupSectionActive = value)}
            onSelectedChange={(values) => (selectedGroups = values)}
            onReset={() => (selectedGroups = groupChips.map((chip) => chip.id))}
            onToggleExpand={() => (isGroupSectionExpanded = !isGroupSectionExpanded)}
            onReorder={() => undefined}
          />
        {/if}
      </div>
    {/if}
  </div>

  <div class="table-wrap">
    <table>
      <thead>
        <tr>
          <th>{t('#', '#')}</th>
          {#if mode === 'roster'}
          <th class="sortable" onclick={() => toggleSort('name')}>
            <span class="sort-label">
              <span>{t('姓名', 'Name')}</span>
              <span class="sort-indicator" class:sort-indicator-active={sortKey === 'name'}>{getSortIndicator('name')}</span>
            </span>
              <Tooltip content={t('Zoom 用户名显示在徽章中', 'Zoom display name shown in badge')}>
                <span class="column-hint">ℹ</span>
              </Tooltip>
            </th>
          {:else}
          <th class="sortable" onclick={() => toggleSort('name')}>
            <span class="sort-label">
              <span>{t('Zoom名称', 'Name')}</span>
              <span class="sort-indicator" class:sort-indicator-active={sortKey === 'name'}>{getSortIndicator('name')}</span>
            </span>
          </th>
            {/if}
          {#if mode === 'roster'}
            <th class="sortable" onclick={() => toggleSort('score')}>
              <span class="sort-label">
                <Tooltip content={t('出席时长占会议总时长的百分比', 'Percentage of meeting duration the participant was present')}>
                  <span>{t('出勤率', 'Score')}</span>
                </Tooltip>
                <span class="sort-indicator" class:sort-indicator-active={sortKey === 'score'}>{getSortIndicator('score')}</span>
              </span>
            </th>
            <th>{t('标签', 'Tags')}</th>
            <th>{t('分组', 'Group')}</th>
            <th>{t('姓名匹配', 'Name Match')}</th>
          {:else}
            <th class="sortable" onclick={() => toggleSort('score')}>
              <span class="sort-label">
                <Tooltip content={t('出席时长占会议总时长的百分比', 'Percentage of meeting duration the participant was present')}>
                  <span>{t('出勤率', 'Score')}</span>
                </Tooltip>
                <span class="sort-indicator" class:sort-indicator-active={sortKey === 'score'}>{getSortIndicator('score')}</span>
              </span>
            </th>
            <th>{t('状态', 'Status')}</th>
          {/if}
          <th class="sortable" onclick={() => toggleSort('firstJoin')}>
            <span class="sort-label">
              <span>{t('首次加入', 'First Join')}</span>
              <span class="sort-indicator" class:sort-indicator-active={sortKey === 'firstJoin'}>{getSortIndicator('firstJoin')}</span>
            </span>
          </th>
          <th class="sortable" onclick={() => toggleSort('minutes')}>
            <span class="sort-label">
              <span>{t('总时长', 'Total')}</span>
              <span class="sort-indicator" class:sort-indicator-active={sortKey === 'minutes'}>{getSortIndicator('minutes')}</span>
            </span>
          </th>
        </tr>
      </thead>
      <tbody>
        {#each filteredRows as row, index}
          <tr class={(row.currentStatus === 'missing' ? 'missing-row' : '') + (row.matchStatus === 'guest' || row.matchStatus === 'unmatched' ? ' italic-row' : '')}>
            <td>{index + 1}</td>
            <td>
              <div class="name-cell-primary">
                {getDisplayName(row)}
                {#if row.matchStatus === 'unmatched' || row.matchStatus === 'guest'}
                  <StatusBadge compact label={getMatchStatusLabel(row.matchStatus, $uiLanguage)} variant={getMatchStatusVariant(row.matchStatus)} />
                {/if}
              </div>
              {#if getZoomBadge(row)}
                <span class="zoom-name-badge">{getZoomBadge(row)}</span>
              {/if}
            </td>
            {#if mode === 'roster'}
              <td>
                <Tooltip content={`${getScoreInfo(row).label} (${getScoreInfo(row).labelEn})`}>
                  <div
                    class="score-pill"
                    style={getScoreStyle(row)}
                  >
                    {getScoreInfo(row).percentage}%
                  </div>
                </Tooltip>
              </td>
              <td>
                {#each row.postSessionTags as tag}
                  {#each POST_SESSION_TAGS.filter((t) => t.id === tag) as info}
                    <StatusBadge
                      label={t(info.zh, info.en)}
                      colorVar={info.colorVar}
                    />
                  {/each}
                {/each}
              </td>
              <td><GroupLabel code={row.group} groups={$groups ?? []} /></td>
              <td>
                <StatusBadge
                  label={getMatchStatusLabel(row.matchStatus, $uiLanguage)}
                  variant={getMatchStatusVariant(row.matchStatus)}
                />
              </td>
            {:else}
              <td>
                <Tooltip content={`${getScoreInfo(row).label} (${getScoreInfo(row).labelEn})`}>
                  <div
                    class="score-pill"
                    style={getScoreStyle(row)}
                  >
                    {getScoreInfo(row).percentage}%
                  </div>
                </Tooltip>
              </td>
              <td>
                {#each row.postSessionTags as tag}
                  {#each POST_SESSION_TAGS.filter((t) => t.id === tag) as info}
                    <StatusBadge
                      label={t(info.zh, info.en)}
                      colorVar={info.colorVar}
                    />
                  {/each}
                {/each}
              </td>
            {/if}
            <td>{row.firstJoinAt ? DateTime.fromISO(row.firstJoinAt).toFormat('HH:mm:ss') : ''}</td>
            <td>{row.totalPresenceMinutes} {t('分钟', 'min')}</td>
          </tr>
        {/each}
        {#if filteredRows.length === 0}
          <tr>
            <td colspan={genericColspan} class="empty-row">{t('无匹配结果。', 'No matching rows.')}</td>
          </tr>
        {/if}
      </tbody>
    </table>
  </div>
</section>

<style>
  .session-attendance-table {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-bottom: 16px;
  }

  .toolbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
  }

  /* === Segmented button group (mode selector) — main-client size === */
  .mode-segment-group {
    display: inline-flex;
    border: 1.5px solid var(--haven-border);
    border-radius: var(--haven-radius);
    overflow: hidden;
  }

  .mode-segment-btn {
    font-size: 15px;
    font-weight: 500;
    padding: 8px 20px;
    border: none;
    background: var(--haven-bg);
    color: var(--haven-text-secondary);
    cursor: pointer;
    transition: all var(--haven-transition);
  }

  .mode-segment-btn:not(:last-child) {
    border-right: 1.5px solid var(--haven-border);
  }

  .mode-segment-btn.mode-segment-active {
    background: var(--haven-primary-tint);
    color: var(--haven-primary);
    font-weight: 600;
  }

  .mode-segment-btn:hover:not(:disabled) {
    background: var(--haven-primary-wash);
  }

  .result-bar {
    font-size: var(--haven-font-body-sm);
    color: var(--haven-text-secondary);
  }

  /* === FilterStack (matches OpusDesignDemo pattern) === */
  .filter-collapse-panel {
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius);
    background: var(--haven-bg);
    overflow: hidden;
  }

  .filter-section-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 10px 14px;
    background: var(--haven-surface);
    border-bottom: 1px solid transparent;
    cursor: pointer;
    transition: background var(--haven-transition);
  }

  .filter-collapse-panel:has(.filter-name-search) .filter-section-bar,
  .filter-collapse-panel:has(.filter-groups-container) .filter-section-bar {
    border-bottom-color: var(--haven-border);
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

  .filter-section-summary {
    font-weight: 400;
    font-size: var(--haven-font-caption);
    color: var(--haven-text-muted);
    margin-left: 8px;
  }

  .filter-section-actions {
    display: flex;
    gap: 4px;
  }

  .filter-action-btn {
    background: none;
    border: none;
    font-size: var(--haven-font-caption);
    color: var(--haven-primary);
    cursor: pointer;
    padding: 4px 8px;
    border-radius: var(--haven-radius-sm);
    font-weight: 500;
    transition: background var(--haven-transition);
  }

  .filter-action-btn:hover {
    background: var(--haven-primary-tint);
  }

  .filter-name-search {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 14px;
    border-bottom: 1px solid var(--haven-border);
    background: var(--haven-bg);
  }

  .filter-name-label {
    font-size: var(--haven-font-caption);
    font-weight: 500;
    color: var(--haven-text-secondary);
    white-space: nowrap;
  }

  .filter-name-input-wrap {
    position: relative;
    flex: 1;
  }

  .filter-name-input {
    width: 100%;
    padding: 7px 28px 7px 12px;
    border: 1.5px solid var(--haven-border);
    border-radius: var(--haven-radius-sm);
    font-size: var(--haven-font-body-sm);
    color: var(--haven-text);
    background: var(--haven-bg);
    outline: none;
    transition: border-color var(--haven-transition);
  }

  .filter-name-input:focus {
    border-color: var(--haven-primary);
    box-shadow: 0 0 0 3px rgba(30, 58, 95, 0.12);
  }

  .filter-name-input::placeholder {
    color: var(--haven-text-muted);
  }

  .filter-name-clear {
    position: absolute;
    right: 6px;
    top: 50%;
    transform: translateY(-50%);
    background: none;
    border: none;
    cursor: pointer;
    font-size: 12px;
    color: var(--haven-text-muted);
    padding: 2px 4px;
    border-radius: 3px;
    line-height: 1;
  }

  .filter-name-clear:hover {
    color: var(--haven-danger);
    background: rgba(185, 28, 28, 0.08);
  }

  .filter-groups-container {
    display: flex;
    flex-direction: column;
    gap: 0;
  }

  /* === Data Table (Design Guide compliant) === */
  .table-wrap {
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    box-shadow: var(--haven-shadow-sm);
    overflow: auto;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    min-width: 960px;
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
    cursor: default;
  }

  th.sortable {
    cursor: pointer;
    user-select: none;
  }

  th.sortable:hover {
    color: var(--haven-primary);
  }

  .sort-label {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  .sort-indicator {
    font-size: 12px;
    color: var(--haven-text-muted);
  }

  .sort-indicator-active {
    color: var(--haven-primary);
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

  tr.missing-row td {
    background: var(--haven-surface);
  }

  tr.italic-row td {
    font-style: italic;
  }

  .zoom-name-badge {
    display: block;
    margin-top: 4px;
    padding: 2px 8px;
    border-radius: var(--haven-radius);
    border: 1px solid var(--haven-border);
    background: var(--haven-surface);
    color: var(--haven-text-muted);
    font-size: 13px;
    font-weight: 400;
    text-align: center;
    width: fit-content;
  }

  .name-cell-primary {
    display: flex;
    align-items: center;
    gap: 4px;
    font-weight: 500;
    color: var(--haven-text);
  }

  .score-pill {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 4px 10px;
    border-radius: var(--haven-radius-pill);
    font-size: var(--haven-font-body-sm);
    font-weight: 600;
  }

  .empty-row {
    text-align: center;
    padding: 24px 16px;
    color: var(--haven-text-muted);
    font-size: var(--haven-font-body-sm);
  }

  .column-hint {
    margin-left: 6px;
    font-size: 12px;
    opacity: 0.6;
  }
</style>
