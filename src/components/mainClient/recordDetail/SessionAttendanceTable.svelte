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
    getMatchStatusLabel,
    getMatchStatusVariant,
  } from '../../../lib/session-labels';
  import StatusBadge from '../../common/StatusBadge.svelte';
  import ChipFilter from '../../common/ChipFilter.svelte';
  import { pickText, uiLanguage } from '../../../lib/i18n';
  import { normalizeName } from '../../../lib/name-utils';

  type FilterPreset = 'here' | 'late' | 'leftEarly' | 'returned' | 'missing' | 'ignored' | 'total' | null;
  type SortKey = 'name' | 'score' | 'firstJoin' | 'minutes';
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
    const seenZooms = row.zoomNames.length ? row.zoomNames.join(' / ') : row.zoomName || '';
    if (!row.canonicalName || row.canonicalName === row.zoomName) {
      return '';
    }
    return seenZooms || row.zoomName || '';
  }
</script>

<section class="session-attendance-table">
  <!-- Mode toggle row -->
  <div class="toolbar">
    <div class="mode-toggle">
      <button type="button" class:active={mode === 'generic'} onclick={() => toggleMode('generic')}>
        {t('通用视图', 'Generic View')}
      </button>
      <button type="button" class:active={mode === 'roster'} onclick={() => toggleMode('roster')}>
        {t('花名册视图', 'Roster View')}
      </button>
    </div>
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
            {tagChips.length} {t('标签', 'tags')} · {selectedTags.length} {t('启用', 'active')}
            {#if mode === 'roster'} · {groupChips.length} {t('组', 'groups')}{/if}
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
            placeholder={t('输入姓名、拼音或 Zoom 名称…', 'Name, pinyin, or Zoom name…')}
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
          isExpanded
          showReset
          sortable={false}
          compact={false}
          showReorderActions={false}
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
            sortable={false}
            compact={false}
            showReorderActions={false}
            isActive={isGroupSectionActive}
            onIsActiveChange={(value) => (isGroupSectionActive = value)}
            onSelectedChange={(values) => (selectedGroups = values)}
            onReset={() => (selectedGroups = groupChips.map((chip) => chip.id))}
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
          <th class="sortable" onclick={() => toggleSort('name')}>
            {t('姓名', 'Name')} {getSortArrow('name')}
          </th>
          {#if mode === 'roster'}
            <th>{t('Zoom 名称', 'Zoom Name')}</th>
          {/if}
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
              {#if row.canonicalName && formatZoomName(row)}
                <span class="zoom-name-badge">{formatZoomName(row)}</span>
              {/if}
            </td>
            {#if mode === 'roster'}
              <td>{formatZoomName(row) || '—'}</td>
            {/if}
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
            <td colspan={mode === 'roster' ? 9 : 7} class="empty-row">{t('无匹配结果。', 'No matching rows.')}</td>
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

  .mode-toggle {
    display: flex;
    gap: 6px;
  }

  .mode-toggle button {
    border: 1.5px solid var(--haven-border);
    background: var(--haven-bg);
    color: var(--haven-text-secondary);
    padding: 10px 20px;
    border-radius: var(--haven-radius);
    font-size: var(--haven-font-body-sm);
    font-weight: 500;
    cursor: pointer;
    transition: all var(--haven-transition);
  }

  .mode-toggle button.active {
    background: var(--haven-primary);
    border-color: var(--haven-primary);
    color: #fff;
    font-weight: 600;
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
    max-height: 500px;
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
    display: inline-flex;
    margin-top: 6px;
    padding: 2px 8px;
    border-radius: var(--haven-radius-pill);
    border: 1px solid var(--haven-border);
    background: var(--haven-primary-wash);
    color: var(--haven-text-secondary);
    font-size: var(--haven-font-caption);
    font-weight: 500;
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
</style>
