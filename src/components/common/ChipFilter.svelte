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

<div class="chip-filter">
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
    </button>
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <div class="chip-actions" onclick={(e) => e.stopPropagation()} role="group">
      <label
        class="toggle-switch"
        title={isActive
          ? t('点击绕过筛选', 'Click to bypass filter')
          : t('点击启用筛选', 'Click to enable filter')}
      >
        <input type="checkbox" checked={isActive} onchange={toggleIsActive} />
        <span class="toggle-slider"></span>
        <span class="toggle-label">{t('启用筛选', 'Enable Filter')}</span>
      </label>
      {#if onSelectAll}
        <button
          type="button"
          class="action-btn"
          onclick={(e) => {
            e.stopPropagation();
            onSelectAll?.();
          }}
          title={t('全选', 'Select All')}
        >
          {t('全选', 'Select All')}
        </button>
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
    gap: 0.5rem;
    padding: 0.5rem 0;
  }

  .chip-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
    cursor: pointer;
  }

  .chip-header:hover {
    background-color: #f6f8fa;
  }

  .chip-header:focus {
    outline: 2px solid #0969da;
    outline-offset: 2px;
    border-radius: 6px;
  }

  .expand-btn {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.25rem 0.5rem;
    border: none;
    background: transparent;
    cursor: pointer;
    font-weight: 600;
    font-size: 0.95rem;
    color: #24292f;
    transition: all 0.15s ease;
  }

  .expand-btn:hover {
    color: #0969da;
  }

  .expand-icon {
    font-size: 0.75rem;
    transition: transform 0.15s ease;
  }

  .chip-title {
    font-weight: 600;
    font-size: 0.95rem;
  }

  .chip-actions {
    display: flex;
    gap: 0.5rem;
    align-items: center;
  }

  .toggle-switch {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    cursor: pointer;
    user-select: none;
  }

  .toggle-switch input {
    display: none;
  }

  .toggle-slider {
    position: relative;
    display: inline-block;
    width: 40px;
    height: 22px;
    background-color: #e1e4e8;
    border-radius: 22px;
    transition: all 0.2s ease;
  }

  .toggle-slider::before {
    content: '';
    position: absolute;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background-color: #ffffff;
    top: 2px;
    left: 2px;
    transition: all 0.2s ease;
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
  }

  .toggle-switch input:checked + .toggle-slider {
    background-color: #0969da;
  }

  .toggle-switch input:checked + .toggle-slider::before {
    transform: translateX(18px);
  }

  .toggle-switch input:focus + .toggle-slider {
    box-shadow: 0 0 0 2px #ddf4ff;
  }

  .toggle-label {
    font-size: 0.85rem;
    font-weight: 500;
    color: #24292f;
  }

  .action-btn {
    padding: 0.25rem 0.6rem;
    font-size: 0.85rem;
    border: 1px solid #d0d7de;
    border-radius: 6px;
    background: #f6f8fa;
    color: #24292f;
    cursor: pointer;
    transition: all 0.15s ease;
  }

  .action-btn:hover {
    background: #eef1f4;
    border-color: #a3a9b0;
  }

  .action-btn:active {
    background: #d0d7de;
  }

  .reset-btn {
    font-size: 1rem;
    padding: 0.25rem 0.5rem;
  }

  .chip-list {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    align-items: center;
    padding-top: 0.5rem;
  }

  .chip-list.bypassed {
    opacity: 0.6;
    pointer-events: none;
  }

  .chip {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.35rem 0.6rem;
    border: 2px solid #e1e4e8;
    border-radius: 20px;
    background: #ffffff;
    color: #24292f;
    font-size: 0.9rem;
    cursor: grab;
    transition: all 0.15s ease;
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
  }

  .chip.dragging-shadow {
    /* opacity: 0.5; */
    color: #a3a9b0;
    border: none;
    /* background: #a3a9b0;
    border-color: #a3a9b0; */
  }
  :global(.chip.dragging-shadow span) {
    visibility: hidden;
  }

  .chip.disabled {
    opacity: 0.5;
    cursor: not-allowed;
    pointer-events: none;
  }

  .chip:hover {
    border-color: #a3a9b0;
    background: #f6f8fa;
  }

  .chip.selected {
    border-color: #0969da;
    background: #ddf4ff;
    color: #0969da;
    font-weight: 600;
  }

  .drag-handle {
    color: #8b949e;
    font-size: 0.75rem;
    cursor: grab;
    padding: 0 0.1rem;
    line-height: 1;
  }

  .drag-handle:active {
    cursor: grabbing;
  }

  .chip.selected .drag-handle {
    color: #0969da;
  }

  .color-indicator {
    width: 12px;
    height: 12px;
    border-radius: 2px;
    flex-shrink: 0;
    border: 1px solid rgba(0, 0, 0, 0.1);
  }

  .chip-label {
    white-space: nowrap;
  }

  .chip-count {
    font-size: 0.8rem;
    color: #57606a;
    font-weight: normal;
    margin-left: 0.1rem;
  }

  .chip.selected .chip-count {
    color: #0969da;
  }

  .bypass-note {
    margin: 0;
    padding: 0.5rem 0.75rem;
    background: #fff9eb;
    border: 1px solid #edd39c;
    border-radius: 6px;
    color: #9a3412;
    font-size: 0.85rem;
  }
</style>
