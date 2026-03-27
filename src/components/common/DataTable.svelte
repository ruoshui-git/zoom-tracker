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
      return `<input type="checkbox" ${value ? 'checked' : ''} disabled class="boolean-checkbox" />`;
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
    padding: 3rem;
    color: #667085;
    gap: 1rem;
  }

  .loading-spinner {
    width: 2rem;
    height: 2rem;
    border: 3px solid #e5e7eb;
    border-top-color: #0b5cab;
    border-radius: 50%;
    animation: spin 1s linear infinite;
  }

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }

  .table-wrapper {
    /* max-height: var(--table-max-height, 24rem); */
    min-height: var(--table-min-height, auto);
    overflow-y: auto;
    overflow-x: hidden;
    border: 1px solid #d6dfeb;
    border-radius: 12px;
    background: #ffffff;
  }

  .table-toolbar {
    position: sticky;
    top: 0;
    z-index: 10;
    background: #ffffff;
    padding: 0.75rem 1rem;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    border-bottom: 1px solid #e5e7eb;
    margin: -1px -1px 0 -1px;
    border-radius: 12px 12px 0 0;
  }

  .table-toolbar-main {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 1rem;
  }

  .table-header-content {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    flex: 1;
    min-width: 0;
  }

  :global(.table-header-content h2) {
    margin: 0;
    font-size: 1.5rem;
    font-weight: 600;
    color: #1f2937;
  }

  :global(.table-header-content .dirty-indicator) {
    font-size: 0.85rem;
    font-weight: 400;
    color: #667085;
  }

  .table-toolbar-right {
    display: flex;
    justify-content: flex-end;
    align-items: center;
    gap: 0.75rem;
    flex-shrink: 0;
  }

  .table-toolbar-separator {
    height: 1px;
    background: #e5e7eb;
    margin: 0 -1rem;
  }

  .table-toolbar-filters {
    padding-top: 0.75rem;
  }

  .count-badge {
    padding: 0.35rem 0.75rem;
    border-radius: 999px;
    background: #f3f4f6;
    color: #667085;
    font-size: 0.85rem;
    font-weight: 500;
  }

  .btn-bulk-toggle {
    padding: 0.4rem 0.9rem;
    border-radius: 999px;
    border: 1px solid #0b5cab;
    background: #0b5cab;
    color: #ffffff;
    font-size: 0.85rem;
    cursor: pointer;
    transition: all 0.2s ease;
    flex-shrink: 0;
  }

  .btn-bulk-toggle:hover {
    background: #0a4a8a;
    border-color: #0a4a8a;
  }

  .btn-import {
    padding: 0.4rem 0.9rem;
    border-radius: 6px;
    border: 1px solid #0b5cab;
    background: #ffffff;
    color: #0b5cab;
    font-size: 0.85rem;
    cursor: pointer;
    transition: all 0.2s ease;
    flex-shrink: 0;
  }

  .btn-import:hover {
    background: #0b5cab;
    color: #ffffff;
  }

  .btn-export {
    padding: 0.4rem 0.9rem;
    border-radius: 6px;
    border: 1px solid #146c2e;
    background: #ffffff;
    color: #146c2e;
    font-size: 0.85rem;
    cursor: pointer;
    transition: all 0.2s ease;
    flex-shrink: 0;
  }

  .btn-export:hover:not(:disabled) {
    background: #146c2e;
    color: #ffffff;
  }

  .btn-export:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .bulk-action-bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 1rem;
    flex-wrap: wrap;
  }

  .bulk-actions-left,
  .bulk-actions-right {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  .btn-exit-bulk {
    padding: 0.4rem 0.8rem;
    border-radius: 6px;
    border: 1px solid #cbd5e1;
    background: #ffffff;
    color: #1f2937;
    font-size: 0.85rem;
    cursor: pointer;
    transition: all 0.2s ease;
  }

  .btn-exit-bulk:hover {
    background: #f3f4f6;
    border-color: #9ca3af;
  }

  .selection-count {
    color: #667085;
    font-size: 0.85rem;
    font-weight: 500;
  }

  .btn-bulk-action {
    padding: 0.4rem 0.8rem;
    border-radius: 6px;
    font-size: 0.85rem;
    cursor: pointer;
    transition: all 0.2s ease;
    border: 1px solid transparent;
  }

  .btn-bulk-action.variant-default {
    background: #ffffff;
    color: #1f2937;
    border: 1px solid #cbd5e1;
  }

  .btn-bulk-action.variant-default:hover:not(:disabled) {
    background: #f3f4f6;
    border-color: #9ca3af;
  }

  .btn-bulk-action.variant-primary {
    background: #0b5cab;
    color: #ffffff;
    border: 1px solid #0b5cab;
  }

  .btn-bulk-action.variant-primary:hover:not(:disabled) {
    background: #0a4a8a;
    border-color: #0a4a8a;
  }

  .btn-bulk-action.variant-danger {
    background: #dc2626;
    color: #ffffff;
    border: 1px solid #dc2626;
  }

  .btn-bulk-action.variant-danger:hover:not(:disabled) {
    background: #b91c1c;
    border-color: #b91c1c;
  }

  .btn-bulk-action:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .data-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.9375rem;
  }

  .data-table.compact {
    font-size: 0.875rem;
  }

  .data-table.compact th,
  .data-table.compact td {
    padding: 0.625rem 0.875rem;
  }

  th,
  td {
    padding: 0.875rem 1rem;
    border-bottom: 1px solid #e5e7eb;
    border-right: 1px solid #e5e7eb;
    text-align: left;
    vertical-align: top;
  }

  th:last-child,
  td:last-child {
    border-right: none;
  }

  th {
    position: sticky;
    top: 0;
    background: #f8fbff;
    z-index: 3;
    font-weight: 600;
    color: #374151;
  }

  .sticky-header {
    z-index: 3;
  }

  .filter-row th {
    top: 52px;
    background: #ffffff;
    padding: 0.5rem 0.75rem;
    border-bottom: 1px solid #e5e7eb;
    z-index: 2;
  }

  .filter-input {
    width: calc(100% - 0.5rem);
    min-width: 70px;
    padding: 0.375rem 0.5rem;
    font-size: 0.8125rem;
    border: 1px solid #d1d5db;
    border-radius: 4px;
    background: #ffffff;
    color: #1f2937;
    box-sizing: border-box;
  }

  .filter-input:focus {
    outline: none;
    border-color: #0b5cab;
    box-shadow: 0 0 0 2px rgba(11, 92, 171, 0.15);
  }

  .checkbox-column {
    width: 2.5rem;
    text-align: center;
  }

  .checkbox-cell {
    text-align: center;
  }

  input[type="checkbox"] {
    width: 1rem;
    height: 1rem;
    cursor: pointer;
  }

  .data-row {
    transition: all 0.15s ease;
  }

  .data-row.clickable:hover {
    background: #eef4ff;
    box-shadow: inset 2px 0 0 #0b5cab;
    cursor: pointer;
  }

  .data-row.selected {
    background: #e8f1ff;
  }

  .data-row.selected:hover {
    background: #d0e2ff;
    box-shadow: inset 2px 0 0 #0b5cab;
  }

  .empty-cell {
    text-align: center;
    color: #667085;
    padding: 2rem;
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
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  .boolean-checkbox {
    width: 1.25rem;
    height: 1.25rem;
    cursor: not-allowed;
    accent-color: #146c2e;
  }

  .table-footer {
    margin-top: 1rem;
    display: flex;
    justify-content: flex-end;
    align-items: center;
  }

  .add-text-button {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.5rem 1rem;
    background: #146c2e;
    color: #ffffff;
    border: none;
    border-radius: 8px;
    font-size: 0.9375rem;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.2s ease;
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  }

  .add-icon {
    font-size: 1.25rem;
    font-weight: 700;
    line-height: 1;
  }

  .add-text-button:hover:not(:disabled) {
    background: #0f5a24;
    transform: translateY(-2px);
    box-shadow: 0 4px 8px rgba(0, 0, 0, 0.15);
  }

  .add-text-button:active {
    transform: translateY(0);
  }
</style>
