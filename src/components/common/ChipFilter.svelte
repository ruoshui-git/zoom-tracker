<script module lang="ts">
  export type ChipType = 'status' | 'group' | 'expectation';

  export interface Chip {
    id: string;
    label: string;
    count?: number;
    color?: string; // For status chips
    type: ChipType;
  }
</script>

<script lang="ts">
  import { pickText, uiLanguage } from '../../lib/i18n';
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

  // Handle drag end - reorder chips
  function handleDragEnd(event: any) {
    if (event.canceled) return;

    const newChips = move(chips, event);
    onReorder(newChips.map((c) => c.id));
  }
</script>

<div class="chip-filter" class:compact>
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
    <button
      type="button"
      class="expand-btn"
      onclick={(e) => {
        e.stopPropagation();
        onToggleExpand?.();
      }}
      aria-expanded={isExpanded}
    >
      <span class="expand-icon">{isExpanded ? '▼' : '▶'}</span>
      <span class="chip-title">{title}</span>
      <span class="count-badge" class:count-warning={isActive && selected.length === 0}>{selected.length}/{chips.length}</span>
    </button>
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <div class="chip-actions" onclick={(e) => e.stopPropagation()} role="group">
      <Tooltip content={isActive ? t('点击绕过筛选', 'Click to bypass filter') : t('点击启用筛选', 'Click to enable filter')}>
        <label class="toggle-switch">
          <input type="checkbox" checked={isActive} onchange={toggleIsActive} />
          <span class="toggle-slider"></span>
          <span class="toggle-label">{t('启用', 'On')}</span>
        </label>
      </Tooltip>
      {#if onSelectAll}
        <Tooltip content={t('全选', 'Select All')}>
          <button
            type="button"
            class="action-btn"
            onclick={(e) => {
              e.stopPropagation();
              onSelectAll?.();
            }}
          >
            ✓
          </button>
        </Tooltip>
      {/if}
      {#if onInvertOrder}
        <Tooltip content={t('反转顺序', 'Invert Order')}>
          <button
            type="button"
            class="action-btn"
            onclick={(e) => {
              e.stopPropagation();
              onInvertOrder?.();
            }}
          >
            ↕️
          </button>
        </Tooltip>
      {/if}
      {#if showReset && onReset}
        <Tooltip content={t('重置筛选', 'Reset Filter')}>
          <button
            type="button"
            class="action-btn reset-btn"
            onclick={(e) => {
              e.stopPropagation();
              onReset?.();
            }}
          >
            🔄
          </button>
        </Tooltip>
      {/if}
    </div>
  </div>

  {#if isExpanded}
    <DragDropProvider onDragEnd={handleDragEnd}>
      <div class="chip-list" role="group" class:bypassed={!isActive}>
        {#each visibleChips as chip, index}
          {@const sortable = createSortable({
            id: chip.id,
            get index() {
              return index;
            },
            disabled: !isActive,
          })}
          <Tooltip content={t('拖动排序', 'Drag to reorder')} position="cursor">
            <div
              {@attach sortable.attach}
              class="chip {isSelected(chip.id)
                ? 'selected'
                : ''} {sortable.isDragging ? 'dragging-shadow' : ''} {!isActive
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
  {/if}

  {#if !isActive}
    <p class="bypass-note">
      {t(
        '⚠️ 筛选已绕过，将显示全部项目',
        '⚠️ Filter bypassed, showing all items'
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
    gap: 8px;
    padding: 4px 0 8px;
  }

  .chip-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
    cursor: pointer;
    padding: 10px 14px;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius);
    background: var(--haven-surface);
    transition: background var(--haven-transition), border-color var(--haven-transition),
      box-shadow var(--haven-transition);
  }

  .chip-header:hover {
    background: var(--haven-primary-tint);
  }

  .chip-header:focus-visible {
    outline: 2px solid var(--haven-primary);
    outline-offset: 2px;
    border-radius: var(--haven-radius);
  }

  .expand-btn {
    display: flex;
    align-items: center;
    gap: 8px;
    flex: 1 1 auto;
    min-width: 0;
    padding: 0;
    border: none;
    background: transparent;
    cursor: pointer;
    font-weight: 600;
    font-size: 15px;
    color: var(--haven-text);
    text-align: left;
    transition: color var(--haven-transition);
  }

  .expand-btn:hover {
    color: var(--haven-primary);
  }

  .expand-btn:focus-visible {
    outline: none;
  }

  .expand-icon {
    flex-shrink: 0;
    font-size: 12px;
    color: var(--haven-text-muted);
    transition: color var(--haven-transition);
  }

  .chip-title {
    font-weight: 600;
    font-size: 15px;
    color: inherit;
  }

  .count-badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 20px;
    padding: 1px 7px;
    border-radius: var(--haven-radius-pill);
    background: var(--haven-primary-tint);
    color: var(--haven-primary);
    font-size: 12px;
    font-weight: 600;
    line-height: 1.3;
    flex-shrink: 0;
  }

  .count-badge.count-warning {
    background: var(--haven-warning-bg);
    color: var(--haven-warning);
  }

  .chip-actions {
    display: flex;
    gap: 8px;
    align-items: center;
    flex-wrap: wrap;
  }

  .toggle-switch {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 5px 10px;
    border: 1.5px solid var(--haven-border);
    border-radius: var(--haven-radius-pill);
    background: var(--haven-bg);
    cursor: pointer;
    user-select: none;
    transition: border-color var(--haven-transition), background var(--haven-transition),
      color var(--haven-transition), opacity var(--haven-transition);
  }

  .toggle-switch input {
    display: none;
  }

  .toggle-slider {
    position: relative;
    display: inline-block;
    width: 38px;
    height: 22px;
    flex-shrink: 0;
    border: 1.5px solid var(--haven-border);
    border-radius: 22px;
    background: var(--haven-surface);
    transition: background var(--haven-transition), border-color var(--haven-transition),
      box-shadow var(--haven-transition);
  }

  .toggle-slider::before {
    content: '';
    position: absolute;
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: var(--haven-text-muted);
    top: 2px;
    left: 2px;
    transition: transform var(--haven-transition), background var(--haven-transition);
  }

  .toggle-switch input:checked + .toggle-slider {
    border-color: var(--haven-primary);
    background: var(--haven-primary-tint);
  }

  .toggle-switch input:checked + .toggle-slider::before {
    transform: translateX(16px);
    background: var(--haven-primary);
  }

  .toggle-switch:focus-within {
    outline: 2px solid var(--haven-primary);
    outline-offset: 2px;
  }

  .toggle-label {
    font-size: 13px;
    font-weight: 500;
    color: var(--haven-text-muted);
    transition: color var(--haven-transition);
  }

  .toggle-switch:has(input:checked) {
    border-color: var(--haven-primary);
    background: var(--haven-primary-tint);
  }

  .toggle-switch:has(input:checked) .toggle-label {
    color: var(--haven-primary);
  }

  .action-btn {
    padding: 7px 14px;
    font-size: 13px;
    font-weight: 500;
    border: 1.5px solid var(--haven-border);
    border-radius: var(--haven-radius);
    background: var(--haven-bg);
    color: var(--haven-text-secondary);
    cursor: pointer;
    transition: background var(--haven-transition), border-color var(--haven-transition),
      color var(--haven-transition), box-shadow var(--haven-transition);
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

  .reset-btn {
    min-width: 40px;
    padding-inline: 10px;
    font-size: 15px;
  }

  .chip-list {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
    padding-top: 2px;
  }

  .chip-list.bypassed {
    opacity: 0.6;
    pointer-events: none;
  }

  .chip {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 8px 18px;
    border: 1.5px solid var(--haven-border);
    border-radius: var(--haven-radius-pill);
    background: var(--haven-surface);
    color: var(--haven-text);
    font-size: 15px;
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
    font-size: 12px;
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
    width: 8px;
    height: 8px;
    border-radius: 50%;
    flex-shrink: 0;
  }

  .chip-label {
    white-space: nowrap;
  }

  .chip-count {
    font-size: 14px;
    color: var(--haven-text-muted);
    font-weight: 400;
  }

  .bypass-note {
    margin: 0;
    padding: 8px 12px;
    border: 1px solid color-mix(in srgb, var(--haven-warning) 40%, transparent);
    border-radius: var(--haven-radius);
    background: var(--haven-warning-bg);
    color: var(--haven-text-secondary);
    font-size: 13px;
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

  /* Compact mode: via prop or narrow viewport */
  .compact,
  :global(.chip-filter-auto-compact) {
    gap: 6px;
  }

  .compact .chip-header,
  :global(.chip-filter-auto-compact) .chip-header {
    gap: 8px;
    padding: 6px 10px;
  }

  .compact .expand-btn,
  .compact .chip-title,
  :global(.chip-filter-auto-compact) .expand-btn,
  :global(.chip-filter-auto-compact) .chip-title {
    font-size: 13px;
  }

  .compact .count-badge,
  :global(.chip-filter-auto-compact) .count-badge {
    font-size: 11px;
    padding: 0px 5px;
    min-width: 18px;
  }

  .compact .chip-actions,
  :global(.chip-filter-auto-compact) .chip-actions {
    gap: 4px;
  }

  .compact .toggle-switch,
  :global(.chip-filter-auto-compact) .toggle-switch {
    gap: 5px;
    padding: 3px 7px;
  }

  .compact .toggle-slider,
  :global(.chip-filter-auto-compact) .toggle-slider {
    width: 34px;
    height: 20px;
  }

  .compact .toggle-slider::before,
  :global(.chip-filter-auto-compact) .toggle-slider::before {
    width: 12px;
    height: 12px;
  }

  .compact .toggle-switch input:checked + .toggle-slider::before,
  :global(.chip-filter-auto-compact) .toggle-switch input:checked + .toggle-slider::before {
    transform: translateX(14px);
  }

  .compact .toggle-label,
  .compact .action-btn,
  :global(.chip-filter-auto-compact) .toggle-label,
  :global(.chip-filter-auto-compact) .action-btn {
    font-size: 12px;
  }

  .compact .action-btn,
  :global(.chip-filter-auto-compact) .action-btn {
    padding: 4px 8px;
  }

  .compact .chip-list,
  :global(.chip-filter-auto-compact) .chip-list {
    gap: 6px;
  }

  .compact .chip,
  :global(.chip-filter-auto-compact) .chip {
    gap: 6px;
    padding: 5px 12px;
    font-size: 13px;
  }

  .compact .drag-handle,
  :global(.chip-filter-auto-compact) .drag-handle {
    font-size: 11px;
  }

  .compact .chip-count,
  :global(.chip-filter-auto-compact) .chip-count {
    font-size: 12px;
  }

  @media (max-width: 480px) {
    .chip-filter {
      gap: 6px;
    }

    .chip-header {
      gap: 8px;
      padding: 6px 10px;
    }

    .expand-btn,
    .chip-title {
      font-size: 13px;
    }

    .count-badge {
      font-size: 11px;
      padding: 0px 5px;
      min-width: 18px;
    }

    .chip-actions {
      gap: 4px;
    }

    .toggle-switch {
      gap: 5px;
      padding: 3px 7px;
    }

    .toggle-slider {
      width: 34px;
      height: 20px;
    }

    .toggle-slider::before {
      width: 12px;
      height: 12px;
    }

    .toggle-switch input:checked + .toggle-slider::before {
      transform: translateX(14px);
    }

    .toggle-label,
    .action-btn {
      font-size: 12px;
    }

    .action-btn {
      padding: 4px 8px;
    }

    .chip-list {
      gap: 6px;
    }

    .chip {
      gap: 6px;
      padding: 5px 12px;
      font-size: 13px;
    }

    .drag-handle {
      font-size: 11px;
    }

    .chip-count {
      font-size: 12px;
    }
  }
</style>
