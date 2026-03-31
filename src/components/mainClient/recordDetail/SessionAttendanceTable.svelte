<script lang="ts">
  import { DateTime } from 'luxon';
  import type { SessionRecord, AttendanceRow } from '../../../lib/models';
  import {
    computeAttendanceScore,
    derivePostSessionTags,
    getSessionDurationMinutes,
    POST_SESSION_TAGS,
  } from '../../../lib/attendance-score';
  import {
    getLiveStatusLabel,
    getLiveStatusVariant,
    getMatchStatusLabel,
    getMatchStatusVariant,
  } from '../../../lib/session-labels';
  import StatusBadge from '../../common/StatusBadge.svelte';
  import ChipFilter from '../../common/ChipFilter.svelte';
  import { pickText, uiLanguage } from '../../../lib/i18n';
  import { normalizeName } from '../../../lib/name-utils';

  type FilterPreset = 'here' | 'late' | 'leftEarly' | 'returned' | 'missing' | 'ignored' | 'total' | null;
  type SortKey = 'name' | 'status' | 'score' | 'firstJoin' | 'minutes';
  type SortDir = 'asc' | 'desc';

  interface Props {
    session: SessionRecord;
    filterPreset?: FilterPreset;
  }

  let { session, filterPreset = null }: Props = $props();

  let mode = $state<'generic' | 'roster'>('generic');
  $effect(() => {
    mode = session.mode ?? 'generic';
  });

  let selectedTags = $state<string[]>(POST_SESSION_TAGS.map((tag) => tag.id));
  let selectedGroups = $state<string[]>([]);
  let searchTerm = $state('');
  let isTagSectionActive = $state(true);
  let isGroupSectionActive = $state(true);
  let sortKey = $state<SortKey>('name');
  let sortDir = $state<SortDir>('asc');
  let isFiltersExpanded = $state(true);

  const tagPresetMap: Record<Exclude<FilterPreset, 'total' | null>, string[]> = {
    here: ['present_full', 'late', 'returned'],
    late: ['late'],
    leftEarly: ['left_early'],
    returned: ['returned'],
    missing: ['missing'],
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
    return session.derivedRows.map((row) => ({
      ...row,
      postSessionTags: derivePostSessionTags(row),
    }));
  });

  $effect(() => {
    if (mode !== 'roster') {
      selectedGroups = [];
      return;
    }

    const groups = Array.from(
      new Set(
        allRows
          .map((row) => row.group ?? '')
          .filter((group) => group && group.trim().length > 0)
      )
    ).sort((left, right) => left.localeCompare(right, 'zh-CN'));

    if (selectedGroups.length === 0 && groups.length > 0) {
      selectedGroups = groups;
    }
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

        if (mode === 'roster' && isGroupSectionActive && selectedGroups.length > 0) {
          if (!selectedGroups.includes(row.group ?? '')) {
            return false;
          }
        }

        if (q) {
          const candidates = [row.canonicalName, row.zoomName, row.pinyin, ...(row.zoomNames ?? [])]
            .filter((value): value is string => typeof value === 'string' && value.trim().length > 0)
            .map((value) => normalizeName(value));
          if (!candidates.some((candidate) => candidate.includes(q))) {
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

        if (sortKey === 'status') {
          const statusOrder: Record<string, number> = {
            present: 1,
            late: 2,
            returnedAfterLongAbsence: 3,
            leftEarly: 4,
            missing: 5,
            guest: 6,
            unmatched: 7,
          };
          const statusA = statusOrder[a.currentStatus] ?? 99;
          const statusB = statusOrder[b.currentStatus] ?? 99;
          return direction * (statusA - statusB);
        }

        if (sortKey === 'score') {
          const duration = getSessionDurationMinutes(session);
          const scoreA = computeAttendanceScore(a.totalPresenceMinutes, duration).percentage;
          const scoreB = computeAttendanceScore(b.totalPresenceMinutes, duration).percentage;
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

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      sortDir = sortDir === 'asc' ? 'desc' : 'asc';
      return;
    }
    sortKey = key;
    sortDir = 'asc';
  }

  function getSortArrow(key: SortKey) {
    if (sortKey !== key) return '';
    return sortDir === 'asc' ? '▲' : '▼';
  }

  function getAttendanceScore(row: AttendanceRow) {
    return computeAttendanceScore(row.totalPresenceMinutes, getSessionDurationMinutes(session));
  }

  function getScoreStyle(row: AttendanceRow) {
    const score = getAttendanceScore(row);
    const bgVar = `${score.colorVar}-bg`;
    return `background-color: var(${bgVar}); color: var(${score.colorVar});`;
  }

  const groupChips = $derived.by(() => {
    if (mode !== 'roster') {
      return [];
    }
    const groups = Array.from(
      new Set(
        allRows
          .map((row) => row.group ?? '')
          .filter((group) => group && group.trim().length > 0)
      )
    ).sort((left, right) => left.localeCompare(right, 'zh-CN'));
    return groups.map((group) => ({
      id: group,
      label: group,
      count: allRows.filter((row) => row.group === group).length,
      type: 'group' as const,
    }));
  });

  const tagChips = $derived.by(() => {
    return POST_SESSION_TAGS.map((tag) => ({
      id: tag.id,
      label: t(tag.zh, tag.en),
      color: `var(${tag.colorVar})`,
      count: allRows.filter((row) => row.postSessionTags.includes(tag.id)).length,
      type: 'status' as const,
    }));
  });

  function formatZoomName(row: AttendanceRow) {
    if (!row.canonicalName || row.canonicalName === row.zoomName) {
      return row.zoomNames.join(' / ') || row.zoomName || '';
    }
    const seenZooms = row.zoomNames.length ? row.zoomNames.join(' / ') : row.zoomName || '';
    return seenZooms || row.zoomName;
  }
</script>

<section class="session-attendance-table">
  <div class="toolbar">
    <div class="mode-toggle">
      <button type="button" class:active={mode === 'generic'} onclick={() => toggleMode('generic')}>
        {t('通用视图', 'Generic View')}
      </button>
      <button type="button" class:active={mode === 'roster'} onclick={() => toggleMode('roster')}>
        {t('花名册视图', 'Roster View')}
      </button>
    </div>

    <div class="extras">
      <input
        type="text"
        placeholder={t('搜索姓名、拼音、Zoom 名称', 'Search name / pinyin / Zoom name')}
        value={searchTerm}
        oninput={(event: Event) => (searchTerm = (event.target as HTMLInputElement).value)}
      />
      <button
        type="button"
        class="filter-toggle"
        onclick={() => (isFiltersExpanded = !isFiltersExpanded)}
      >
        {isFiltersExpanded ? t('隐藏筛选', 'Hide Filters') : t('显示筛选', 'Show Filters')}
      </button>
    </div>
  </div>

  {#if isFiltersExpanded}
    <div class="filter-panels">
      <ChipFilter
        chips={tagChips}
        selected={selectedTags}
        title={t('标签', 'Tags')}
        isExpanded
        showReset
        isActive={isTagSectionActive}
        onIsActiveChange={(value) => (isTagSectionActive = value)}
        onSelectedChange={(values) => (selectedTags = values)}
        onReset={() => (selectedTags = POST_SESSION_TAGS.map((tag) => tag.id))}
        onReorder={() => undefined}
      />
      {#if mode === 'roster'}
        <ChipFilter
          chips={groupChips}
          selected={selectedGroups}
          title={t('组别', 'Groups')}
          isExpanded
          showReset
          isActive={isGroupSectionActive}
          onIsActiveChange={(value) => (isGroupSectionActive = value)}
          onSelectedChange={(values) => (selectedGroups = values)}
          onReset={() => (selectedGroups = groupChips.map((chip) => chip.id))}
          onReorder={() => undefined}
        />
      {/if}
    </div>
  {/if}

  <div class="result-bar">
    <span>{t('显示', 'Showing')} {resultCount} / {totalCount} {t('人', 'people')}</span>
  </div>

  <div class="table-wrap">
    <table>
      <thead>
        <tr>
          <th>{t('#', '#')}</th>
          <th class="sortable" onclick={() => toggleSort('name')}>
            {t('姓名', 'Name')} {getSortArrow('name')}
          </th>
          {#if mode === 'roster'}
            <th>{t('Zoom 名称', 'Zoom Name')}</th>
          {/if}
          <th class="sortable" onclick={() => toggleSort('status')}>
            {t('状态', 'Status')} {getSortArrow('status')}
          </th>
          <th class="sortable" onclick={() => toggleSort('score')}>
            {t('出勤率', 'Score')} {getSortArrow('score')}
          </th>
          <th>{t('标签', 'Tags')}</th>
          {#if mode === 'roster'}
            <th>{t('组别', 'Group')}</th>
            <th>{t('匹配', 'Match')}</th>
          {/if}
          <th class="sortable" onclick={() => toggleSort('firstJoin')}>
            {t('首次加入', 'First Join')} {getSortArrow('firstJoin')}
          </th>
          <th class="sortable" onclick={() => toggleSort('minutes')}>
            {t('到场时间', 'Minutes')} {getSortArrow('minutes')}
          </th>
          <th>{t('离开次数', 'Abs. Count')}</th>
        </tr>
      </thead>
      <tbody>
        {#each filteredRows as row, index}
          <tr class={(row.currentStatus === 'missing' ? 'missing-row' : '') + (row.matchStatus === 'guest' || row.matchStatus === 'unmatched' ? ' italic-row' : '')}>
            <td>{index + 1}</td>
            <td>
              <div>{row.canonicalName || row.zoomName}</div>
              {#if row.canonicalName && row.zoomName && row.zoomName !== row.canonicalName}
                <div class="subtext">{row.zoomName}</div>
              {/if}
            </td>
            {#if mode === 'roster'}
              <td>{formatZoomName(row)}</td>
            {/if}
            <td>
              <StatusBadge
                label={getLiveStatusLabel(row.currentStatus, $uiLanguage)}
                variant={getLiveStatusVariant(row.currentStatus)}
                compact
              />
            </td>
            <td>
              <div
                class="score-pill"
                style={getScoreStyle(row)}
                title={`${getAttendanceScore(row).label} (${getAttendanceScore(row).labelEn})`}
              >
                {getAttendanceScore(row).percentage}%
              </div>
            </td>
            <td>
              {#each row.postSessionTags as tag}
                {#each POST_SESSION_TAGS.filter((t) => t.id === tag) as info}
                  <StatusBadge
                    label={t(info.zh, info.en)}
                    variant={info.id === 'missing'
                      ? 'muted'
                      : info.id === 'present_full'
                      ? 'success'
                      : info.id === 'late'
                      ? 'warning'
                      : info.id === 'left_early'
                      ? 'danger'
                      : info.id === 'returned'
                      ? 'info'
                      : 'neutral'}
                    compact
                  />
                {/each}
              {/each}
            </td>
            {#if mode === 'roster'}
              <td>{row.group ?? ''}</td>
              <td>
                <StatusBadge
                  label={getMatchStatusLabel(row.matchStatus, $uiLanguage)}
                  variant={getMatchStatusVariant(row.matchStatus)}
                  compact
                />
              </td>
            {/if}
            <td>{row.firstJoinAt ? DateTime.fromISO(row.firstJoinAt).toFormat('HH:mm:ss') : ''}</td>
            <td>{row.totalPresenceMinutes} {t('分钟', 'min')}</td>
            <td>{row.absenceCount > 0 ? row.absenceCount : '—'}</td>
          </tr>
        {/each}
        {#if filteredRows.length === 0}
          <tr>
            <td colspan={mode === 'roster' ? 11 : 8} class="empty-row">{t('无匹配结果。', 'No matching rows.')}</td>
          </tr>
        {/if}
      </tbody>
    </table>
  </div>
</section>

<style>
  .session-attendance-table {
    border: 1px solid var(--haven-border);
    border-radius: 8px;
    background: var(--haven-surface);
    padding: 12px;
    margin-bottom: 16px;
  }

  .toolbar {
    display: flex;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 8px;
  }

  .mode-toggle {
    display: flex;
    gap: 6px;
  }

  .mode-toggle button {
    border: 1px solid var(--haven-border);
    background: var(--haven-bg);
    color: var(--haven-text);
    padding: 6px 10px;
    border-radius: 6px;
    cursor: pointer;
    transition: all 0.15s ease;
  }

  .mode-toggle button.active {
    background: var(--haven-primary);
    border-color: var(--haven-primary);
    color: #fff;
  }

  .extras {
    display: flex;
    gap: 8px;
    align-items: center;
  }

  .extras input {
    border: 1px solid var(--haven-border);
    border-radius: 6px;
    padding: 6px 8px;
    min-width: 220px;
  }

  .filter-toggle {
    border: 1px solid var(--haven-border);
    background: var(--haven-bg);
    padding: 6px 10px;
    border-radius: 6px;
    cursor: pointer;
  }

  .filter-panels {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-bottom: 8px;
  }

  .result-bar {
    margin: 6px 0;
    font-size: 0.92rem;
    color: var(--haven-text-secondary);
  }

  .table-wrap {
    max-height: 430px;
    overflow: auto;
    border-radius: 8px;
    border: 1px solid var(--haven-border);
  }

  table {
    width: 100%;
    border-collapse: collapse;
    min-width: 960px;
  }

  th,
  td {
    padding: 8px 10px;
    text-align: left;
    border-bottom: 1px solid var(--haven-border);
  }

  th {
    background: var(--haven-surface);
    position: sticky;
    top: 0;
    z-index: 2;
    font-weight: 600;
    cursor: default;
  }

  th.sortable {
    cursor: pointer;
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

  .subtext {
    font-size: 0.8rem;
    color: var(--haven-text-secondary);
  }

  .score-pill {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 2px 8px;
    border-radius: 999px;
    font-size: 0.85rem;
    font-weight: 600;
  }

  .empty-row {
    text-align: center;
    padding: 16px;
    color: var(--haven-text-muted);
  }
</style>
