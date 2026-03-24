<script module lang="ts">
  export interface Column<T> {
    key: string;
    title: string;
    width?: string;
    sortable?: boolean;
    filterable?: boolean;
    filterPlaceholder?: string;
    render?: (item: T, index: number) => any;
    cellClass?: string;
    headerClass?: string;
  }

  export interface DataTableProps<T> {
    items: T[];
    columns: Column<T>[];
    itemIdKey?: string;
    maxHeight?: string;
    minHeight?: string;
    compact?: boolean;
    clickableRows?: boolean;
    bulkMode?: boolean;
    selectedIds?: Set<string | number>;
    loading?: boolean;
    emptyMessage?: string;
    showActions?: boolean;
    actionsLabel?: string;
    showAddButton?: boolean;
    onAdd?: () => void;
    addButtonText?: string;
  }
</script>

<script lang="ts">
  import { pickText, uiLanguage } from '../../lib/i18n';

  type Props<T> = DataTableProps<T> & {
    onRowClick?: (item: T, event: MouseEvent) => void;
    onBulkSelect?: (item: T, checked: boolean) => void;
    onSelectAll?: (checked: boolean) => void;
    onFilterChange?: (columnKey: string, value: string) => void;
    actions?: (item: T) => any;
  };

  let {
    items = [],
    columns = [],
    itemIdKey = 'id',
    maxHeight = '24rem',
    minHeight,
    compact = false,
    clickableRows = false,
    bulkMode = false,
    selectedIds = new Set(),
    loading = false,
    emptyMessage,
    showActions = false,
    actionsLabel,
    showAddButton = false,
    onAdd,
    addButtonText,
    onRowClick,
    onBulkSelect,
    onSelectAll,
    onFilterChange,
    actions,
  }: Props<any> = $props();

  let filters = $state<Record<string, string>>({});
  let isAllSelected = $derived.by(() => {
    if (!bulkMode || items.length === 0) return false;
    const itemIds = items.map((item: any) => item[itemIdKey]);
    return itemIds.every((id: string | number) => selectedIds?.has(id));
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

  function handleFilterChange(columnKey: string, value: string) {
    filters[columnKey] = value;
    onFilterChange?.(columnKey, value);
  }

  function handleSelectAll(checked: boolean) {
    onSelectAll?.(checked);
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
</script>

<div class="data-table-container" style="--table-max-height: {maxHeight}; --table-min-height: {minHeight}">
  {#if loading}
    <div class="table-loading">
      <div class="loading-spinner"></div>
      <span>{t('加载中...', 'Loading...')}</span>
    </div>
  {:else}
    <div class="table-wrapper">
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
                {actionsLabel || t('操作', 'Actions')}
              </th>
            {/if}
          </tr>
          {#if columns.some((c) => c.filterable)}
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
                      value={filters[column.key] || ''}
                      placeholder={column.filterPlaceholder || t('筛选', 'Filter')}
                      oninput={(e) =>
                        handleFilterChange(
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
    max-height: var(--table-max-height, 24rem);
    min-height: var(--table-min-height, auto);
    overflow-y: auto;
    overflow-x: hidden;
    border: 1px solid #d6dfeb;
    border-radius: 12px;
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
    text-align: left;
    vertical-align: top;
  }

  th {
    position: sticky;
    top: 0;
    background: #f8fbff;
    z-index: 1;
    font-weight: 600;
    color: #374151;
  }

  .sticky-header {
    z-index: 2;
  }

  .filter-row th {
    top: 52px;
    background: #ffffff;
    padding: 0.5rem 0.75rem;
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
