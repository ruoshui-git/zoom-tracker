<script module lang="ts">
  import type { Snippet } from 'svelte';

  export interface Column<T> {
    key: string;
    title: string;
    width?: string;
    sortable?: boolean;
    filterable?: boolean;
    filterPlaceholder?: string;
    filterPlaceholderEn?: string;
    render?: (item: T, index: number) => any;
    cellClass?: string;
    headerClass?: string;
  }

  export interface BulkActionConfig {
    primaryActions?: Array<{
      label: string;
      labelEn: string;
      onClick: (selectedIds: Array<string | number>) => void;
      disabled?: (selectedIds: Array<string | number>) => boolean;
      variant?: 'default' | 'primary' | 'danger';
    }>;

    showExitBulkModeButton?: boolean;
    exitBulkModeLabel?: string;
    exitBulkModeLabelEn?: string;

    showSelectionCount?: boolean;
    countFormatter?: (count: number) => string;
  }

  export interface ImportActionConfig {
    label: string;
    labelEn: string;
    onClick: () => void;
  }

  export interface ExportActionConfig {
    label: string;
    labelEn: string;
    onClick: () => void;
    disabled?: () => boolean;
  }

  export interface ExportSelectedActionConfig {
    label: string;
    labelEn: string;
    onClick: (selectedIds: Array<string | number>) => void;
    disabled?: (selectedIds: Array<string | number>) => boolean;
  }

  export interface DataTableProps<T> {
    items: T[];
    columns: Column<T>[];
    itemIdKey?: string;
    minHeight?: string;
    compact?: boolean;
    clickableRows?: boolean;
    bulkMode?: boolean;
    selectedIds?: Set<string | number>;
    loading?: boolean;
    emptyMessage?: string;
    showActions?: boolean;
    actions?: (item: T) => any;
    showAddButton?: boolean;
    onAdd?: () => void;
    addButtonText?: string;

    // Bulk actions
    bulkActions?: BulkActionConfig;
    showBulkModeToggle?: boolean;
    bulkModeToggleLabel?: string;
    bulkModeToggleLabelEn?: string;
    onBulkModeToggle?: () => void;

    // Import action
    importAction?: ImportActionConfig;

    // Export actions
    exportAction?: ExportActionConfig;
    exportSelectedAction?: ExportSelectedActionConfig;

    // Filtering
    showFilterRow?: boolean;

    // Count display
    showCountBadge?: boolean;
    totalCount?: number;
    countLabel?: string;
    countLabelEn?: string;

    // Header snippet
    header?: Snippet;

    // Snippets (Svelte 5)
    filters?: Snippet;
  }
</script>

<script lang="ts">
  import { pickText, uiLanguage } from '../../lib/i18n';

  type Props<T> = DataTableProps<T> & {
    onRowClick?: (item: T, event: MouseEvent) => void;
    onBulkSelect?: (item: T, checked: boolean) => void;
    onSelectAll?: (checked: boolean) => void;
    onFilterChange?: (columnKey: string, value: string) => void;
  };

  let {
    items = [],
    columns = [],
    itemIdKey = 'id',
    minHeight,
    compact = false,
    clickableRows = false,
    bulkMode = false,
    selectedIds = new Set(),
    loading = false,
    emptyMessage,
    showActions = false,
    actions,
    showAddButton = false,
    onAdd,
    addButtonText,
    bulkActions,
    showBulkModeToggle = false,
    bulkModeToggleLabel,
    bulkModeToggleLabelEn,
    onBulkModeToggle,
    importAction,
    exportAction,
    exportSelectedAction,
    showFilterRow = false,
    showCountBadge = false,
    totalCount,
    countLabel,
    countLabelEn,
    header,
    filters,
    onRowClick,
    onBulkSelect,
    onSelectAll,
    onFilterChange,
  }: Props<any> = $props();

  let columnFilters = $state<Record<string, string>>({});

  let isAllSelected = $derived.by(() => {
    if (!bulkMode || items.length === 0) return false;
    const itemIds = items.map((item: any) => item[itemIdKey]);
    return itemIds.every((id: string | number) => selectedIds?.has(id));
  });

  let selectedCount = $derived(selectedIds?.size ?? 0);
  let displayCount = $derived(totalCount ?? items.length);

  let showExitBulkModeButton = $derived.by(() => {
    if (!bulkMode) return false;
    return bulkActions?.showExitBulkModeButton ?? true;
  });

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  function getItemId(item: any): string | number {
    return item[itemIdKey];
  }

  function getCellValue(item: any, column: Column<any>): any {
    return item[column.key];
  }

  function renderBooleanAsCheckbox(value: any): any {
    if (typeof value === 'boolean') {
      return `<span class="boolean-dot ${value ? 'boolean-dot-true' : 'boolean-dot-false'}" aria-label="${value ? 'true' : 'false'}"></span>`;
    }
    return value;
  }

  function handleColumnFilterChange(columnKey: string, value: string) {
    columnFilters[columnKey] = value;
    onFilterChange?.(columnKey, value);
  }

  function handleSelectAll(checked: boolean) {
    onSelectAll?.(checked);
  }

  function handleExitBulkMode() {
    // Deselect all and notify parent
    onSelectAll?.(false);
  }

  function handleRowClick(item: any, event: MouseEvent) {
    if (bulkMode) {
      const id = getItemId(item);
      const currentlySelected = selectedIds?.has(id);
      onBulkSelect?.(item, !currentlySelected);
    } else if (clickableRows) {
      onRowClick?.(item, event);
    }
  }

  function handleCheckboxClick(item: any, event: Event) {
    event.stopPropagation();
    const checked = (event.currentTarget as HTMLInputElement).checked;
    onBulkSelect?.(item, checked);
  }

  function renderColumn(column: any, item: any, index: number): any {
    if (typeof column.render === 'function') {
      return column.render(item, index);
    }
    return null;
  }

  function renderActions(actionsFn: any, item: any): any {
    if (typeof actionsFn === 'function') {
      return actionsFn(item);
    }
    return null;
  }

  function formatSelectionCount(count: number): string {
    if (bulkActions?.countFormatter) {
      return bulkActions.countFormatter(count);
    }
    return `${count} ${t('项已选择', 'selected')}`;
  }

  function getActionVariantClass(variant?: string): string {
    switch (variant) {
      case 'primary':
        return 'variant-primary';
      case 'danger':
        return 'variant-danger';
      default:
        return 'variant-default';
    }
  }
</script>

<div class="data-table-container" style="--table-min-height: {minHeight}">
  {#if loading}
    <div class="table-loading">
      <div class="loading-spinner"></div>
      <span>{t('加载中...', 'Loading...')}</span>
    </div>
  {:else}
    <div class="table-wrapper">
      {#if header || filters || bulkMode || showCountBadge || showBulkModeToggle || importAction}
        <div class="table-toolbar">
          <div class="table-toolbar-main">
            {#if header}
              <div class="table-header-content">
                {@render header()}
              </div>
            {/if}

            <div class="table-toolbar-right">
              {#if importAction}
                <button
                  type="button"
                  class="btn-import"
                  onclick={importAction.onClick}
                >
                  {t(importAction.label, importAction.labelEn)}
                </button>
              {/if}

              {#if exportAction}
                <button
                  type="button"
                  class="btn-export"
                  onclick={exportAction.onClick}
                  disabled={exportAction.disabled?.() ?? false}
                >
                  {t(exportAction.label, exportAction.labelEn)}
                </button>
              {/if}

              {#if showCountBadge}
                <span class="count-badge">
                  {totalCount && totalCount !== items.length
                    ? `${items.length} / ${totalCount} ${t(countLabel || '条记录', countLabelEn || 'records')}`
                    : `${items.length} ${t(countLabel || '条记录', countLabelEn || 'records')}`
                  }
                </span>
              {/if}

              {#if showBulkModeToggle && !bulkMode}
                <button
                  type="button"
                  class="btn-bulk-toggle"
                  onclick={onBulkModeToggle}
                >
                  {bulkModeToggleLabel || t('批量管理', 'Bulk Select')}
                </button>
              {/if}
            </div>
          </div>

          {#if filters}
            <div class="table-toolbar-separator"></div>
            <div class="table-toolbar-filters">
              {@render filters()}
            </div>
          {/if}

          {#if bulkMode && bulkActions}
            <div class="bulk-action-bar">
              <div class="bulk-actions-left">
                {#if showExitBulkModeButton}
                  <button
                    type="button"
                    class="btn-exit-bulk"
                    onclick={handleExitBulkMode}
                  >
                    {bulkActions.exitBulkModeLabel || t('退出批量模式', 'Exit Bulk Mode')}
                  </button>
                {/if}

                {#if bulkActions.showSelectionCount !== false && selectedCount > 0}
                  <span class="selection-count">{formatSelectionCount(selectedCount)}</span>
                {/if}
              </div>

              <div class="bulk-actions-right">
                {#if exportSelectedAction}
                  <button
                    type="button"
                    class="btn-bulk-action variant-primary"
                    onclick={() => {
                      const ids = Array.from(selectedIds);
                      exportSelectedAction.onClick(ids);
                    }}
                    disabled={exportSelectedAction.disabled ? exportSelectedAction.disabled(Array.from(selectedIds)) : selectedCount === 0}
                  >
                    {t(exportSelectedAction.label, exportSelectedAction.labelEn)}
                  </button>
                {/if}

                {#each bulkActions.primaryActions || [] as action}
                  <button
                    type="button"
                      class="btn-bulk-action {getActionVariantClass(action.variant)}"
                      onclick={() => {
                        const ids = Array.from(selectedIds);
                        action.onClick(ids);
                      }}
                      disabled={action.disabled ? action.disabled(Array.from(selectedIds)) : false}
                    >
                      {t(action.label, action.labelEn)}
                    </button>
                  {/each}
                </div>
              </div>
            {/if}
          </div>
        {/if}

        <div class="table-scroll">
          <table class="data-table" class:compact>
            <thead>
              <tr>
                {#if bulkMode}
                  <th class="checkbox-column sticky-header" scope="col">
                    <input
                      type="checkbox"
                      aria-label={t('全选', 'Select All')}
                      checked={isAllSelected}
                      onchange={(e) => handleSelectAll((e.currentTarget as HTMLInputElement).checked)}
                      onclick={(e) => e.stopPropagation()}
                    />
                  </th>
                {/if}
                {#each columns as column}
                  <th
                    scope="col"
                    class="sticky-header {column.headerClass || ''}"
                    style={column.width ? `width: ${column.width}` : ''}
                  >
                    {column.title}
                  </th>
                {/each}
                {#if showActions}
                  <th scope="col" class="sticky-header action-column">
                    {t('操作', 'Actions')}
                  </th>
                {/if}
              </tr>
              {#if showFilterRow && columns.some((c) => c.filterable)}
                <tr class="filter-row">
                  {#if bulkMode}
                    <th></th>
                  {/if}
                  {#each columns as column}
                    <th>
                      {#if column.filterable}
                        <input
                          type="text"
                          class="filter-input"
                          value={columnFilters[column.key] || ''}
                          placeholder={column.filterPlaceholder || t('筛选', 'Filter')}
                          oninput={(e) =>
                            handleColumnFilterChange(
                              column.key,
                              (e.currentTarget as HTMLInputElement).value
                            )}
                          onclick={(e) => e.stopPropagation()}
                        />
                      {/if}
                    </th>
                  {/each}
                  {#if showActions}
                    <th></th>
                  {/if}
                </tr>
              {/if}
            </thead>
            <tbody>
              {#if items.length > 0}
                {#each items as item, index}
                  {@const itemId = getItemId(item)}
                  <tr
                    class="data-row"
                    class:selected={selectedIds?.has(itemId)}
                    class:clickable={clickableRows || bulkMode}
                    onclick={(e) => handleRowClick(item, e)}
                  >
                    {#if bulkMode}
                      <td class="checkbox-cell">
                        <input
                          type="checkbox"
                          checked={selectedIds?.has(itemId)}
                          aria-label={t('选择', 'Select')}
                          onchange={(e) => handleCheckboxClick(item, e)}
                          onclick={(e) => e.stopPropagation()}
                        />
                      </td>
                    {/if}
                    {#each columns as column}
                      <td class={column.cellClass || ''}>
                        {#if column.render}
                          {@const rendered = renderColumn(column, item, index)}
                          {#if typeof rendered === 'string'}
                            {@html rendered}
                          {:else}
                            {@const withCheckbox = renderBooleanAsCheckbox(rendered)}
                            {#if typeof withCheckbox === 'string'}
                              {@html withCheckbox}
                            {:else}
                              {withCheckbox}
                            {/if}
                          {/if}
                        {:else}
                          {@const value = getCellValue(item, column)}
                          {@const withCheckbox = renderBooleanAsCheckbox(value)}
                          {#if typeof withCheckbox === 'string'}
                            {@html withCheckbox}
                          {:else}
                            {withCheckbox}
                          {/if}
                        {/if}
                      </td>
                    {/each}
                    {#if showActions}
                      <td class="action-cell">
                        {#if actions}
                          {@const renderedActions = renderActions(actions, item)}
                          {#if typeof renderedActions === 'string'}
                            {@html renderedActions}
                          {:else}
                            {renderedActions}
                          {/if}
                        {/if}
                      </td>
                    {/if}
                  </tr>
                {/each}
              {:else}
                <tr>
                  <td
                    class="empty-cell"
                    colspan={bulkMode ? (showActions ? columns.length + 2 : columns.length + 1) : (showActions ? columns.length + 1 : columns.length)}
                  >
                    {emptyMessage || t('暂无数据', 'No data')}
                  </td>
                </tr>
              {/if}
            </tbody>
          </table>
        </div>
    </div>
  {/if}
  {#if showAddButton}
    <div class="table-footer">
      <button
        type="button"
        class="add-text-button"
        onclick={onAdd}
        title={addButtonText || t('添加', 'Add')}
      >
        <span class="add-icon">+</span>
        <span class="add-label">{addButtonText || t('添加', 'Add')}</span>
      </button>
    </div>
  {/if}
</div>

<style>
  .data-table-container {
    width: 100%;
    overflow: hidden;
  }

  .table-loading {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 40px;
    color: var(--haven-text-muted);
    gap: 16px;
    font-size: var(--haven-font-body-sm);
    text-align: center;
  }

  .loading-spinner {
    width: 32px;
    height: 32px;
    border: 3px solid var(--haven-border);
    border-top-color: var(--haven-primary);
    border-radius: 50%;
    animation: spin 1s linear infinite;
  }

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }

  .table-wrapper {
    min-height: var(--table-min-height, auto);
    overflow: hidden;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    background: var(--haven-bg);
    box-shadow: var(--haven-shadow-sm);
  }

  .table-scroll {
    overflow-x: auto;
    overflow-y: auto;
  }

  .table-toolbar {
    position: sticky;
    top: 0;
    z-index: 10;
    background: var(--haven-bg);
    padding: 12px 16px;
    display: flex;
    flex-direction: column;
    gap: 12px;
    border-bottom: 1px solid var(--haven-border);
  }

  .table-toolbar-main {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 16px;
    flex-wrap: wrap;
  }

  .table-header-content {
    display: flex;
    flex-direction: column;
    gap: 4px;
    flex: 1;
    min-width: 0;
  }

  :global(.table-header-content h2) {
    margin: 0;
    font-size: 20px;
    font-weight: 600;
    color: var(--haven-text);
  }

  :global(.table-header-content .dirty-indicator) {
    font-size: var(--haven-font-caption);
    font-weight: 400;
    color: var(--haven-text-muted);
  }

  .table-toolbar-right {
    display: flex;
    justify-content: flex-end;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
    flex-wrap: wrap;
  }

  .table-toolbar-separator {
    height: 1px;
    background: var(--haven-border);
    margin: 0 -16px;
  }

  .table-toolbar-filters {
    padding-top: 12px;
  }

  .count-badge {
    display: inline-flex;
    align-items: center;
    padding: 5px 14px;
    border-radius: var(--haven-radius-pill);
    background: var(--haven-surface);
    color: var(--haven-text-secondary);
    font-size: 14px;
    font-weight: 600;
  }

  .btn-bulk-toggle {
    padding: 7px 14px;
    border-radius: var(--haven-radius-pill);
    border: 1px solid var(--haven-primary);
    background: var(--haven-primary);
    color: var(--haven-bg);
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    transition: background var(--haven-transition), border-color var(--haven-transition), opacity var(--haven-transition);
    flex-shrink: 0;
  }

  .btn-bulk-toggle:hover {
    background: var(--haven-primary-hover);
    border-color: var(--haven-primary-hover);
  }

  .btn-import,
  .btn-export,
  .btn-exit-bulk,
  .btn-bulk-action {
    padding: 7px 14px;
    border-radius: var(--haven-radius);
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    transition: background var(--haven-transition), border-color var(--haven-transition), color var(--haven-transition), opacity var(--haven-transition);
    flex-shrink: 0;
  }

  .btn-import {
    border: 1.5px solid var(--haven-border);
    background: var(--haven-bg);
    color: var(--haven-text-secondary);
  }

  .btn-import:hover {
    background: var(--haven-surface);
    border-color: var(--haven-text-muted);
  }

  .btn-export {
    border: 1.5px solid var(--haven-success);
    background: var(--haven-bg);
    color: var(--haven-success);
  }

  .btn-export:hover:not(:disabled) {
    background: var(--haven-success);
    color: var(--haven-bg);
  }

  .btn-export:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .bulk-action-bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 16px;
    flex-wrap: wrap;
    padding: 8px 16px;
    background: var(--haven-primary);
    color: var(--haven-bg);
    border-radius: var(--haven-radius);
  }

  .bulk-actions-left,
  .bulk-actions-right {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .btn-exit-bulk {
    border: 1px solid rgba(255, 255, 255, 0.4);
    background: transparent;
    color: var(--haven-bg);
  }

  .btn-exit-bulk:hover {
    background: rgba(255, 255, 255, 0.12);
  }

  .selection-count {
    display: inline-flex;
    align-items: center;
    padding: 4px 12px;
    border-radius: var(--haven-radius-pill);
    background: var(--haven-bg);
    color: var(--haven-primary);
    font-size: 14px;
    font-weight: 600;
  }

  .btn-bulk-action.variant-default {
    background: var(--haven-bg);
    color: var(--haven-primary);
    border: 1px solid var(--haven-bg);
  }

  .btn-bulk-action.variant-default:hover:not(:disabled) {
    background: var(--haven-primary-wash);
    border-color: var(--haven-bg);
  }

  .btn-bulk-action.variant-primary {
    background: var(--haven-bg);
    color: var(--haven-primary);
    border: 1px solid var(--haven-bg);
  }

  .btn-bulk-action.variant-primary:hover:not(:disabled) {
    background: var(--haven-primary-wash);
    border-color: var(--haven-bg);
  }

  .btn-bulk-action.variant-danger {
    background: transparent;
    color: var(--haven-bg);
    border: 1px solid rgba(255, 255, 255, 0.6);
  }

  .btn-bulk-action.variant-danger:hover:not(:disabled) {
    background: rgba(255, 255, 255, 0.12);
    border-color: rgba(255, 255, 255, 0.8);
  }

  .btn-bulk-action:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .data-table {
    width: 100%;
    border-collapse: collapse;
    font-size: var(--haven-font-body-sm);
    background: var(--haven-bg);
  }

  .data-table.compact {
    font-size: 14px;
  }

  .data-table.compact th,
  .data-table.compact td {
    padding: 10px 12px;
  }

  th,
  td {
    padding: 14px 16px;
    border-bottom: 1px solid var(--haven-border);
    text-align: left;
    vertical-align: middle;
  }

  th {
    position: sticky;
    top: 0;
    background: var(--haven-surface);
    z-index: 3;
    font-weight: 600;
    font-size: 14px;
    color: var(--haven-text-secondary);
    text-transform: uppercase;
    letter-spacing: 0.03em;
    border-bottom: 2px solid var(--haven-border);
    white-space: nowrap;
  }

  td {
    color: var(--haven-text);
  }

  .sticky-header {
    z-index: 3;
  }

  .filter-row th {
    top: 47px;
    background: var(--haven-bg);
    padding: 8px 16px;
    border-bottom: 2px solid var(--haven-border);
    z-index: 2;
    text-transform: none;
    letter-spacing: normal;
  }

  .filter-input {
    width: 100%;
    min-width: 70px;
    padding: 5px 8px;
    font-size: 13px;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-sm);
    background: var(--haven-bg);
    color: var(--haven-text);
    box-sizing: border-box;
    transition: border-color var(--haven-transition), box-shadow var(--haven-transition);
  }

  .filter-input::placeholder {
    font-size: 12px;
    color: var(--haven-text-muted);
  }

  .filter-input:focus {
    outline: none;
    border-color: var(--haven-primary);
    box-shadow: 0 0 0 2px rgba(30, 58, 95, 0.12);
  }

  .checkbox-column {
    width: 48px;
    text-align: center;
  }

  .checkbox-cell {
    text-align: center;
  }

  input[type="checkbox"] {
    width: 18px;
    height: 18px;
    accent-color: var(--haven-primary);
    cursor: pointer;
  }

  .data-row {
    background: var(--haven-bg);
    transition: background var(--haven-transition);
  }

  .data-row.clickable:hover {
    background: var(--haven-primary-wash);
    cursor: pointer;
  }

  .data-row.selected {
    background: var(--haven-primary-tint);
  }

  .data-row.selected:hover {
    background: var(--haven-primary-tint);
  }

  .empty-cell {
    text-align: center;
    color: var(--haven-text-muted);
    padding: 40px;
    font-size: var(--haven-font-body-sm);
  }

  tbody tr:last-child td {
    border-bottom: none;
  }

  .action-column {
    width: auto;
    min-width: 120px;
  }

  .action-cell {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    align-items: center;
  }

  .boolean-dot {
    display: block;
    width: 10px;
    height: 10px;
    margin: 0 auto;
    border-radius: 50%;
  }

  .boolean-dot-true {
    background: var(--haven-success);
  }

  .boolean-dot-false {
    background: var(--haven-border);
  }

  .boolean-checkbox {
    display: none;
  }

  .table-footer {
    margin-top: 16px;
    display: flex;
    justify-content: flex-end;
    align-items: center;
  }

  .add-text-button {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 6px 14px;
    background: var(--haven-success);
    color: var(--haven-bg);
    border: none;
    border-radius: var(--haven-radius-pill);
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    transition: background var(--haven-transition), opacity var(--haven-transition);
  }

  .add-icon {
    font-size: 16px;
    font-weight: 700;
    line-height: 1;
  }

  .add-label {
    line-height: 1;
  }

  .add-text-button:hover:not(:disabled) {
    opacity: 0.92;
  }

  .add-text-button:disabled,
  .btn-bulk-toggle:disabled,
  .btn-import:disabled,
  .btn-exit-bulk:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
</style>
