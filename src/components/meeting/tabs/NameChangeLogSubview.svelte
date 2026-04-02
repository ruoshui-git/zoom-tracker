<script lang="ts">
  import { DateTime } from 'luxon';
  import type { NameChangeEvent } from '../../../lib/models';
  import { activeSessionQuery } from '../../../lib/repository';
  import { pickText, uiLanguage } from '../../../lib/i18n-core';
  import { filterDefaults } from '../../../lib/filter-defaults-store';
  import { buildPinyin } from '../../../lib/name-utils';

  const activeSession = activeSessionQuery;

  let renameLogSearch = $state('');
  let showRenameLogFilters = $state(!$filterDefaults.allClosed);

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  let session = $derived($activeSession);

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
        right.timestamp.localeCompare(left.timestamp)
      );
  });

  function formatEventTime(timestamp: string) {
    return DateTime.fromISO(timestamp).toFormat('HH:mm:ss');
  }
</script>

{#if session}
  <section class="log-section">
    <div class="section-heading-row">
      <div>
        <div class="heading-with-badge">
          <h3>{t('改名记录', 'Name Changes')}</h3>
          <span class="section-badge">{session.nameChangeEvents.length} {t('条记录', 'records')}</span>
        </div>
        <p>{t('记录参与者在会议中的 Zoom 名称变化。', 'Track Zoom display name changes during the meeting.')}</p>
      </div>
    </div>

    <div class="filter-card" class:expanded={showRenameLogFilters}>
      <div
        class="filter-section-bar"
        onclick={() => { showRenameLogFilters = !showRenameLogFilters; }}
        role="button"
        aria-expanded={showRenameLogFilters}
        tabindex="0"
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
        <div class="filter-panel-body">
          <div class="search-row">
            <input
              type="text"
              class="search-input"
              placeholder={t('搜索旧名、新名或拼音...', 'Search old/new name or pinyin...')}
              bind:value={renameLogSearch}
            />
          </div>
        </div>
      {/if}
    </div>

    {#if filteredRenames.length > 0}
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col" class="col-time">{t('时间', 'Time')}</th>
              <th scope="col">{t('旧名称', 'Previous Name')}</th>
              <th scope="col" class="col-arrow">&rarr;</th>
              <th scope="col">{t('新名称', 'New Name')}</th>
            </tr>
          </thead>
          <tbody>
            {#each filteredRenames as event}
              <tr>
                <td class="event-time">{formatEventTime(event.timestamp)}</td>
                <td class="rename-name">{event.previousScreenName}</td>
                <td class="rename-arrow">&rarr;</td>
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
          : t('暂无改名记录。', 'No rename events recorded yet.')}
      </p>
    {/if}
  </section>
{:else}
  <div class="empty-state">
    <p>{t('当前还没有正在进行的考勤记录。', 'There is no active attendance record yet.')}</p>
  </div>
{/if}

<style>
  .log-section {
    display: flex;
    flex-direction: column;
    gap: 10px;
    color: var(--haven-text);
    padding: 8px;
  }

  .section-heading-row {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
    text-align: left;
  }

  .section-heading-row h3,
  .section-heading-row p {
    margin: 0;
  }

  .section-heading-row h3 {
    font-size: 15px;
    font-weight: 600;
    color: var(--haven-text);
    margin-bottom: 2px;
  }

  .heading-with-badge {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 4px;
  }

  .heading-with-badge h3 {
    margin: 0;
  }

  .section-heading-row p {
    margin-top: 4px;
    font-size: 13px;
    line-height: 1.5;
    color: var(--haven-text-muted);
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
    min-height: 30px;
    padding: 5px 8px;
    background: var(--haven-surface);
    cursor: pointer;
    transition: background var(--haven-transition), border-color var(--haven-transition);
  }

  .filter-card.expanded .filter-section-bar {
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

  .filter-section-bar:focus-visible {
    outline: 2px solid var(--haven-primary);
    outline-offset: 2px;
  }

  .filter-panel-body {
    background: var(--haven-bg);
    padding: 0;
  }

  .search-row {
    display: flex;
    align-items: center;
    justify-content: flex-start;
    gap: 8px;
    flex-wrap: wrap;
    padding: 6px 8px;
  }

  .search-input {
    width: 100%;
    min-height: 32px;
    padding: 4px 8px;
    border: 1.5px solid var(--haven-border);
    border-radius: var(--haven-radius-sm);
    background: var(--haven-bg);
    color: var(--haven-text);
    font-size: 13px;
  }

  .search-input:focus {
    border-color: var(--haven-primary);
    box-shadow: 0 0 0 2px color-mix(in srgb, var(--haven-primary) 16%, transparent);
    outline: none;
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
    padding: 8px 10px;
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
    width: 92px;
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

  .empty-message,
  .empty-state {
    padding: 14px;
    border: 1px dashed var(--haven-border);
    border-radius: var(--haven-radius-lg);
    background: var(--haven-surface);
    color: var(--haven-text-muted);
    font-size: 13px;
  }
</style>
