<script lang="ts">
  import { DateTime } from 'luxon';
  import type { NameChangeEvent, SessionRecord } from '../../../lib/models';
  import { pickText, uiLanguage } from '../../../lib/i18n-core';
  import { buildPinyin } from '../../../lib/name-utils';

  let { session }: { session: SessionRecord } = $props();

  let renameLogSearch = $state('');
  let showRenameLogFilters = $state(false);
  let renameSortDesc = $state(true);

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  function getRenameSortIndicator() {
    return renameSortDesc ? '↓' : '↑';
  }

  let filteredRenames = $derived.by(() => {
    const normalizedSearch = renameLogSearch.trim().toLowerCase();

    return (session?.nameChangeEvents ?? [])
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
  });

  function formatEventTime(timestamp: string) {
    return DateTime.fromISO(timestamp).toFormat('HH:mm:ss');
  }
</script>

<section class="log-section">
  <div class="section-heading-row">
    <div>
      <div class="heading-with-badge">
        <h3>{t('改名记录', 'Name Changes')}</h3>
        <span class="section-badge">{session?.nameChangeEvents.length ?? 0} {t('条记录', 'records')}</span>
      </div>
      <p>{t('记录会议中参与者的 Zoom 名称变化。', 'Track Zoom display name changes during the meeting.')}</p>
    </div>
  </div>

  {#if filteredRenames.length > 0 || renameLogSearch}
    <div class="filter-card">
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
        <div class="filter-name-search">
          <label for="rename-filter-name" class="filter-name-label">{t('搜索', 'Search')}</label>
          <div class="filter-name-input-wrap">
            <input
              id="rename-filter-name"
              type="text"
              class="filter-name-input"
              placeholder={t('搜索旧名、新名或拼音…', 'Old/new name or pinyin…')}
              bind:value={renameLogSearch}
            />
            {#if renameLogSearch}
              <button class="filter-name-clear" onclick={() => (renameLogSearch = '')} aria-label={t('清除', 'Clear')}>✕</button>
            {/if}
          </div>
        </div>
      {/if}
    </div>
  {/if}

  {#if filteredRenames.length > 0}
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th scope="col" class="col-time sortable-time" onclick={() => renameSortDesc = !renameSortDesc}>
              <span class="sort-label">
                <span>{t('时间', 'Time')}</span>
                <span class="sort-indicator sort-indicator-active">{getRenameSortIndicator()}</span>
              </span>
            </th>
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

<style>
  .log-section {
    display: flex;
    flex-direction: column;
    gap: 10px;
    color: var(--haven-text);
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

  .heading-with-badge h3 {
    margin: 0;
    font-size: 18px;
    font-weight: 600;
    color: var(--haven-text);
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

  .filter-card {
    display: flex;
    flex-direction: column;
    gap: 0;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius);
    background: var(--haven-surface);
    overflow: hidden;
  }

  .filter-section-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    min-height: 34px;
    padding: 6px 12px;
    background: var(--haven-surface);
    cursor: pointer;
    transition: background var(--haven-transition);
  }

  .filter-section-bar:hover {
    background: var(--haven-primary-tint);
  }

  .filter-section-bar:focus-visible {
    outline: 2px solid var(--haven-primary);
    outline-offset: 2px;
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

  .filter-name-search {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 12px;
    border-top: 1px solid var(--haven-border);
    background: var(--haven-bg);
  }

  .filter-name-label {
    font-size: 13px;
    font-weight: 600;
    color: var(--haven-text-secondary);
    white-space: nowrap;
  }

  .filter-name-input-wrap {
    position: relative;
    flex: 1;
  }

  .filter-name-input {
    width: 100%;
    padding: 5px 28px 5px 8px;
    border: 1.5px solid var(--haven-border);
    border-radius: var(--haven-radius-sm);
    background: var(--haven-bg);
    color: var(--haven-text);
    font-size: 13px;
  }

  .filter-name-input:focus {
    border-color: var(--haven-primary);
    box-shadow: 0 0 0 2px color-mix(in srgb, var(--haven-primary) 16%, transparent);
    outline: none;
  }

  .filter-name-clear {
    position: absolute;
    right: 4px;
    top: 50%;
    transform: translateY(-50%);
    border: none;
    background: none;
    color: var(--haven-text-muted);
    cursor: pointer;
    font-size: 13px;
    padding: 2px 4px;
  }

  .filter-name-clear:hover {
    color: var(--haven-text);
  }

  .table-wrap {
    overflow: auto;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    background: var(--haven-bg);
  }

  table {
    width: 100%;
    min-width: 0;
    border-collapse: collapse;
    table-layout: fixed;
    background: var(--haven-bg);
    color: var(--haven-text);
  }

  th,
  td {
    padding: 8px 12px;
    border-bottom: 1px solid var(--haven-border);
    text-align: left;
    vertical-align: top;
    font-size: 13px;
  }

  th {
    background: color-mix(in srgb, var(--haven-surface) 86%, var(--haven-bg));
    color: var(--haven-text-secondary);
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  tbody tr:last-child td {
    border-bottom: none;
  }

  .col-time {
    width: 100px;
  }

  .sortable-time {
    cursor: pointer;
    user-select: none;
  }

  .sortable-time:hover {
    color: var(--haven-primary);
  }

  .sort-label {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }

  .sort-indicator {
    font-size: 11px;
  }

  .sort-indicator-active {
    color: var(--haven-primary);
  }

  .col-arrow {
    width: 40px;
    text-align: center;
  }

  .event-time {
    font-family: monospace;
    font-size: 12px;
    color: var(--haven-text-muted);
    white-space: nowrap;
  }

  .rename-name {
    font-size: 13px;
    font-weight: 600;
    color: var(--haven-text);
    word-break: break-word;
  }

  .rename-arrow {
    text-align: center;
    font-size: 16px;
    color: var(--haven-text-secondary);
  }

  .empty-message {
    padding: 14px;
    border: 1px dashed var(--haven-border);
    border-radius: var(--haven-radius-lg);
    background: var(--haven-surface);
    color: var(--haven-text-muted);
    font-size: 13px;
  }
</style>
