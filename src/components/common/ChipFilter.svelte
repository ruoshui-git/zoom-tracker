<script module lang="ts">
  export type ChipType = 'status' | 'group' | 'expectation';

  export interface Chip {
    id: string;
    label: string;
    count?: number;
    color?: string; // For status chips
    tooltip?: string;
    type: ChipType;
  }
</script>

<script lang="ts">
  import type { Snippet } from 'svelte';
  import { pickText, uiLanguage } from '../../lib/i18n-core';
  import { DragDropProvider, DragOverlay } from '@dnd-kit/svelte';
  import { createSortable } from '@dnd-kit/svelte/sortable';
  import { move } from '@dnd-kit/helpers';
  import Tooltip from './Tooltip.svelte';

  type ChipFilterProps = {
    chips: Chip[];
    selected: string[];
    title: string;
    isExpanded?: boolean;
    showReset?: boolean;
    isActive?: boolean;
    hideEmptyChips?: boolean;
    compact?: boolean;
    size?: 'default' | 'comfortable';
    sortable?: boolean;
    sectionHandle?: Snippet;
    showActiveToggle?: boolean;
    showReorderActions?: boolean;
    onSelectAll?: () => void;
    onDeselectAll?: () => void;
    onInvertOrder?: () => void;
    onReset?: () => void;
    onSelectedChange: (selected: string[]) => void;
    onReorder: (newOrder: string[]) => void;
    onToggleExpand?: () => void;
    onIsActiveChange?: (active: boolean) => void;
  };

  let {
    chips,
    selected,
    title,
    isExpanded = true,
    showReset = false,
    isActive = true,
    hideEmptyChips = false,
    compact = false,
    size = 'default',
    sortable = true,
    sectionHandle,
    showActiveToggle = true,
    showReorderActions = true,
    onSelectAll,
    onDeselectAll,
    onInvertOrder,
    onReset,
    onSelectedChange,
    onReorder,
    onToggleExpand,
    onIsActiveChange,
  }: ChipFilterProps = $props();

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  function isSelected(chipId: string) {
    return selected.includes(chipId);
  }

  function toggleSelection(chipId: string) {
    if (isSelected(chipId)) {
      onSelectedChange(selected.filter((id) => id !== chipId));
    } else {
      onSelectedChange([...selected, chipId]);
    }
  }

  function toggleIsActive() {
    if (onIsActiveChange) {
      onIsActiveChange(!isActive);
    }
  }

  function handleHeaderClick() {
    if (onToggleExpand) {
      onToggleExpand();
    }
  }

  // Filter out chips with count 0 if hideEmptyChips is enabled
  let visibleChips = $derived.by(() => {
    if (!hideEmptyChips) {
      return chips;
    }
    return chips.filter((chip) => (chip.count ?? 0) > 0);
  });

  let visibleChipsSelectedCount = $derived.by(() => hideEmptyChips ? visibleChips.filter((chip) => isSelected(chip.id)).length : selected.length);

  // Handle drag end - reorder chips
  function handleDragEnd(event: any) {
    if (!sortable) return;
    if (event.canceled) return;

    const newChips = move(chips, event);
    onReorder(newChips.map((c) => c.id));
  }
</script>

<div class="chip-filter" class:compact class:chip-filter-comfortable={size === 'comfortable'}>
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <div
    class="chip-header"
    onclick={handleHeaderClick}
    onkeydown={(event: KeyboardEvent) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        handleHeaderClick();
      }
    }}
    role="button"
    aria-expanded={isExpanded}
    tabindex="0"
  >
    {#if sortable}
      {#if sectionHandle}
        {@render sectionHandle()}
      {:else}
        <span class="header-drag-handle" aria-hidden="true">⋮⋮</span>
      {/if}
    {/if}
    <span class="expand-icon">{isExpanded ? '▼' : '▶'}</span>
    <span class="chip-title">{title}</span>
    <span class="count-badge" class:count-warning={isActive && visibleChipsSelectedCount === 0}>
      {visibleChipsSelectedCount}/{visibleChips.length}
    </span>
    <span class="header-spacer"></span>
    <div class="chip-actions" onclick={(e) => e.stopPropagation()} role="group">
      {#if showActiveToggle && onIsActiveChange}
        <Tooltip content={isActive ? t('停用筛选', 'Disable filter') : t('启用筛选', 'Enable filter')}>
          <button
            type="button"
            class="action-btn active-toggle-btn"
            class:is-active={isActive}
            onclick={(e) => {
              e.stopPropagation();
              toggleIsActive();
            }}
          >
            {isActive ? t('开', 'On') : t('关', 'Off')}
          </button>
        </Tooltip>
      {/if}
      {#if sortable && showReorderActions && onInvertOrder}
        <Tooltip content={t('反转顺序', 'Reverse Order')}>
          <button
            type="button"
            class="action-btn"
            onclick={(e) => {
              e.stopPropagation();
              onInvertOrder?.();
            }}
          >
            ⇄
          </button>
        </Tooltip>
      {/if}
      {#if showReset && onReset}
        <Tooltip content={t('重置', 'Reset')}>
          <button
            type="button"
            class="action-btn"
            onclick={(e) => {
              e.stopPropagation();
              onReset?.();
            }}
          >
            ↺
          </button>
        </Tooltip>
      {/if}
    </div>
  </div>

  {#if isExpanded}
    {#if sortable}
      <DragDropProvider onDragEnd={handleDragEnd}>
        <div class="chip-list" role="group" class:bypassed={!isActive}>
          {#each visibleChips as chip, index}
            {@const sortableItem = createSortable({
              id: chip.id,
              get index() {
                return index;
              },
              disabled: !isActive,
            })}
            <Tooltip content={chip.type === 'group' ? chip.tooltip ?? '' : t('拖动排序', 'Drag to reorder')} position="cursor">
              <div
                {@attach sortableItem.attach}
                class="chip {isSelected(chip.id)
                  ? 'selected'
                  : ''} {sortableItem.isDragging ? 'dragging-shadow' : ''} {!isActive
                  ? 'disabled'
                  : ''}"
                role="checkbox"
                aria-checked={isSelected(chip.id)}
                tabindex={isActive ? 0 : -1}
                onclick={() => isActive && toggleSelection(chip.id)}
                onkeydown={(event: KeyboardEvent) => {
                  if (!isActive) return;
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    toggleSelection(chip.id);
                  }
                }}
              >
                <span class="drag-handle" role="button" tabindex="0">⋮⋮</span>
                {#if chip.color}
                  <span
                    class="color-indicator"
                    style="background-color: {chip.color}"
                  ></span>
                {/if}
                <span class="chip-label">{chip.label}</span>
                {#if chip.count !== undefined}
                  <span class="chip-count">({chip.count})</span>
                {/if}
              </div>
            </Tooltip>
          {/each}
          <DragOverlay>
            {#snippet children(source: any)}
              {@const localChip = chips.find((c) => c.id === source.id)}
              <div class="chip selected dragging">
                <span class="drag-handle" role="button" tabindex="0">⋮⋮</span>
                {#if localChip?.color}
                  <span
                    class="color-indicator"
                    style="background-color: {localChip.color}"
                  ></span>
                {/if}
                <span class="chip-label">{localChip?.label}</span>
                {#if localChip?.count !== undefined}
                  <span class="chip-count">({localChip?.count})</span>
                {/if}
              </div>
            {/snippet}
          </DragOverlay>
        </div>
      </DragDropProvider>
    {:else}
      <div class="chip-list" role="group" class:bypassed={!isActive}>
        {#each visibleChips as chip}
          <Tooltip content={chip.tooltip ?? ''}>
          <div
            class="chip {isSelected(chip.id) ? 'selected' : ''} {!isActive ? 'disabled' : ''}"
            role="checkbox"
            aria-checked={isSelected(chip.id)}
            tabindex={isActive ? 0 : -1}
            onclick={() => isActive && toggleSelection(chip.id)}
            onkeydown={(event: KeyboardEvent) => {
              if (!isActive) return;
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                toggleSelection(chip.id);
              }
            }}
          >
            {#if chip.color}
              <span class="color-indicator" style="background-color: {chip.color}"></span>
            {/if}
            <span class="chip-label">{chip.label}</span>
            {#if chip.count !== undefined}
              <span class="chip-count">({chip.count})</span>
            {/if}
          </div>
          </Tooltip>
        {/each}
      </div>
    {/if}
  {/if}

  {#if !isActive}
    <p class="bypass-note">
      {t(
        '⚠️ 筛选已停用，将显示全部项目',
        '⚠️ Filter disabled, showing all items'
      )}
    </p>
  {:else if selected.length === 0}
    <p class="bypass-note">
      {t(
        '⚠️ 未选择任何筛选，将不显示任何项目',
        '⚠️ No filters selected, showing no items'
      )}
    </p>
  {/if}
</div>

<style>
  .chip-filter {
    display: flex;
    flex-direction: column;
    gap: 0;
  }

  /* ── Header ── */
  .chip-header {
    display: flex;
    align-items: center;
    gap: 6px;
    cursor: pointer;
    padding: 8px 12px;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius);
    background: var(--haven-surface);
    user-select: none;
    transition: background var(--haven-transition), border-color var(--haven-transition);
  }

  .chip-header:hover {
    background: var(--haven-primary-tint);
    border-color: color-mix(in srgb, var(--haven-primary) 40%, var(--haven-border));
  }

  .chip-header:focus-visible {
    outline: 2px solid var(--haven-primary);
    outline-offset: 2px;
    border-radius: var(--haven-radius);
  }

  :global(.header-drag-handle) {
    font-size: 11px;
    letter-spacing: -1px;
    color: var(--haven-text-muted);
    cursor: grab;
    line-height: 1;
    flex-shrink: 0;
    padding: 0 1px;
    transition: color var(--haven-transition);
  }

  :global(.header-drag-handle):active {
    cursor: grabbing;
  }

  .chip-header:hover :global(.header-drag-handle) {
    color: var(--haven-primary);
  }

  .expand-icon {
    font-size: 9px;
    color: var(--haven-text-muted);
    width: 10px;
    text-align: center;
    flex-shrink: 0;
    transition: color var(--haven-transition);
    pointer-events: none;
  }

  .chip-title {
    font-weight: 600;
    font-size: 14px;
    color: var(--haven-text);
    flex-shrink: 0;
    transition: color var(--haven-transition);
    pointer-events: none;
  }

  .chip-header:hover .chip-title,
  .chip-header:hover .expand-icon {
    color: var(--haven-primary);
  }

  .count-badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 32px;
    padding: 1px 5px;
    border-radius: var(--haven-radius-pill);
    background: var(--haven-primary-tint);
    color: var(--haven-primary);
    font-size: 11px;
    font-weight: 600;
    line-height: 1.4;
    flex-shrink: 0;
    pointer-events: none;
  }

  .count-badge.count-warning {
    background: var(--haven-warning-bg);
    color: var(--haven-warning);
  }

  .header-spacer {
    flex: 1;
    min-width: 4px;
  }

  /* ── Header Action Buttons ── */
  .chip-actions {
    display: flex;
    gap: 3px;
    align-items: center;
    flex-shrink: 0;
  }

  .action-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 26px;
    height: 22px;
    padding: 0 5px;
    font-size: 13px;
    font-weight: 500;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-sm);
    background: var(--haven-bg);
    color: var(--haven-text-secondary);
    cursor: pointer;
    line-height: 1;
    transition: background var(--haven-transition), border-color var(--haven-transition),
      color var(--haven-transition);
  }

  .action-btn:hover {
    background: var(--haven-primary-wash);
    border-color: var(--haven-primary);
    color: var(--haven-primary);
  }

  .action-btn:active {
    background: var(--haven-primary-tint);
  }

  .action-btn:focus-visible {
    outline: 2px solid var(--haven-primary);
    outline-offset: 2px;
  }

  /* Active/bypass toggle button */
  .active-toggle-btn {
    font-size: 11px;
    font-weight: 700;
    min-width: 28px;
    letter-spacing: 0.2px;
  }

  .active-toggle-btn.is-active {
    background: var(--haven-primary-tint);
    border-color: var(--haven-primary);
    color: var(--haven-primary);
  }

  .active-toggle-btn:not(.is-active) {
    background: var(--haven-surface);
    color: var(--haven-text-muted);
    border-color: var(--haven-border);
  }

  /* ── Chip body ── */
  .chip-list {
    display: flex;
    flex-wrap: wrap;
    gap: 7px;
    align-items: center;
    padding: 6px 10px 8px;
  }

  .chip-list.bypassed {
    opacity: 0.6;
    pointer-events: none;
  }

  .chip {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 5px 12px;
    border: 1.5px solid var(--haven-border);
    border-radius: var(--haven-radius-pill);
    background: var(--haven-surface);
    color: var(--haven-text);
    font-size: 13px;
    font-weight: 500;
    line-height: 1;
    cursor: pointer;
    transition: all var(--haven-transition);
    user-select: none;
    touch-action: none;
    position: relative;
    z-index: 1;
  }

  .chip.dragging {
    border-style: dashed;
    opacity: 0.8;
    z-index: 1000;
    cursor: grabbing;
    box-shadow: var(--haven-shadow-md);
  }

  .chip.dragging-shadow {
    border-style: dashed;
    border-color: var(--haven-border);
    background: var(--haven-primary-wash);
    opacity: 0.35;
    box-shadow: none;
  }

  :global(.chip.dragging-shadow span) {
    visibility: hidden;
  }

  .chip.disabled {
    opacity: 1;
    cursor: not-allowed;
    pointer-events: none;
  }

  .chip:hover:not(.selected) {
    background: var(--haven-primary-wash);
    border-color: color-mix(in srgb, var(--haven-primary) 40%, var(--haven-border));
  }

  .chip:focus-visible {
    outline: 2px solid var(--haven-primary);
    outline-offset: 2px;
  }

  .chip.selected {
    border-color: var(--haven-primary);
    background: var(--haven-primary-tint);
    color: var(--haven-primary);
    font-weight: 600;
  }

  .drag-handle {
    color: color-mix(in srgb, var(--haven-text-muted) 50%, transparent);
    opacity: 0.7;
    font-size: 11px;
    cursor: grab;
    line-height: 1;
    flex-shrink: 0;
    transition: color var(--haven-transition), opacity var(--haven-transition);
  }

  .drag-handle:active {
    cursor: grabbing;
  }

  .chip:hover .drag-handle,
  .chip:focus-visible .drag-handle,
  .chip.selected .drag-handle {
    opacity: 1;
    color: var(--haven-primary);
  }

  .color-indicator {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    flex-shrink: 0;
  }

  .chip-label {
    white-space: nowrap;
  }

  .chip-count {
    font-size: 12px;
    color: var(--haven-text-muted);
    font-weight: 400;
  }

  /* ── Bypass / empty notes ── */
  .bypass-note {
    margin: 4px 0 0;
    padding: 6px 10px;
    border: 1px solid color-mix(in srgb, var(--haven-warning) 40%, transparent);
    border-radius: var(--haven-radius-sm);
    background: var(--haven-warning-bg);
    color: var(--haven-text-secondary);
    font-size: 12px;
    line-height: 1.5;
  }

  .chip-list.bypassed .chip,
  .chip.disabled {
    background: var(--haven-surface);
    border-color: var(--haven-border);
    color: var(--haven-text-muted);
    font-weight: 500;
  }

  .chip-list.bypassed .drag-handle,
  .chip.disabled .drag-handle {
    opacity: 0;
  }

  .chip-list.bypassed .color-indicator,
  .chip.disabled .color-indicator {
    opacity: 0.6;
  }

  /* ── Comfortable size (main client) ── */
  .chip-filter-comfortable .chip-header {
    padding: 10px 14px;
    gap: 8px;
  }

  .chip-filter-comfortable .chip-title {
    font-size: 16px;
    font-weight: 600;
  }

  .chip-filter-comfortable .count-badge {
    font-size: 13px;
    padding: 2px 7px;
    min-width: 36px;
  }

  .chip-filter-comfortable .chip-actions {
    gap: 5px;
  }

  .chip-filter-comfortable .action-btn {
    min-width: 30px;
    height: 26px;
    padding: 0 8px;
    font-size: 14px;
  }

  .chip-filter-comfortable .active-toggle-btn {
    min-width: 34px;
    font-size: 13px;
    font-weight: 600;
  }

  .chip-filter-comfortable .chip-list {
    gap: 10px;
    padding: 8px 12px 10px;
  }

  .chip-filter-comfortable .chip {
    gap: 8px;
    padding: 7px 16px;
    font-size: 15px;
    font-weight: 500;
  }

  .chip-filter-comfortable .drag-handle {
    font-size: 12px;
  }

  .chip-filter-comfortable .chip-count {
    font-size: 13px;
  }

  .chip-filter-comfortable .bypass-note {
    font-size: 13px;
    padding: 6px 12px;
  }

  /* ── Compact mode (prop + auto narrow) ── */
  .compact .chip-header,
  :global(.chip-filter-auto-compact) .chip-header {
    padding: 5px 8px;
    gap: 5px;
  }

  .compact .chip-title,
  :global(.chip-filter-auto-compact) .chip-title {
    font-size: 12px;
  }

  .compact .count-badge,
  :global(.chip-filter-auto-compact) .count-badge {
    font-size: 10px;
    padding: 0 4px;
    min-width: 26px;
  }

  .compact .chip-actions,
  :global(.chip-filter-auto-compact) .chip-actions {
    gap: 2px;
  }

  .compact .action-btn,
  :global(.chip-filter-auto-compact) .action-btn {
    min-width: 22px;
    height: 20px;
    padding: 0 4px;
    font-size: 11px;
  }

  .compact .active-toggle-btn,
  :global(.chip-filter-auto-compact) .active-toggle-btn {
    min-width: 24px;
    font-size: 10px;
  }

  .compact .chip-list,
  :global(.chip-filter-auto-compact) .chip-list {
    gap: 5px;
    padding: 5px 8px 7px;
  }

  .compact .chip,
  :global(.chip-filter-auto-compact) .chip {
    gap: 5px;
    padding: 4px 10px;
    font-size: 12px;
  }

  .compact .drag-handle,
  :global(.chip-filter-auto-compact) .drag-handle {
    font-size: 10px;
  }

  .compact .chip-count,
  :global(.chip-filter-auto-compact) .chip-count {
    font-size: 11px;
  }

  .compact .bypass-note,
  :global(.chip-filter-auto-compact) .bypass-note {
    font-size: 11px;
    padding: 4px 8px;
  }

  @media (max-width: 480px) {
    .chip-header {
      padding: 5px 8px;
      gap: 5px;
    }

    .chip-title {
      font-size: 12px;
    }

    .count-badge {
      font-size: 10px;
      padding: 0 4px;
      min-width: 26px;
    }

    .chip-actions {
      gap: 2px;
    }

    .action-btn {
      min-width: 22px;
      height: 20px;
      padding: 0 4px;
      font-size: 11px;
    }

    .active-toggle-btn {
      min-width: 24px;
      font-size: 10px;
    }

    .chip-list {
      gap: 5px;
      padding: 5px 8px 7px;
    }

    .chip {
      gap: 5px;
      padding: 4px 10px;
      font-size: 12px;
    }

    .drag-handle {
      font-size: 10px;
    }

    .chip-count {
      font-size: 11px;
    }

    .bypass-note {
      font-size: 11px;
      padding: 4px 8px;
    }
  }
</style>
