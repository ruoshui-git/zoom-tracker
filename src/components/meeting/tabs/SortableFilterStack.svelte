<script lang="ts">
  import type { Snippet } from 'svelte';
  import { DragDropProvider, DragOverlay, PointerSensor } from '@dnd-kit/svelte';
  import { createSortable } from '@dnd-kit/svelte/sortable';
  import { move } from '@dnd-kit/helpers';

  type FilterSection = {
    id: string;
    label: string;
    visible: boolean;
  };

  type SortableSectionSnippetArgs = {
    handleAttach: any;
    isDragging: boolean;
    isSortingSections: boolean;
    sectionId: string;
  };

  type SortableFilterStackProps = {
    sections: FilterSection[];
    onSectionReorder: (newOrder: string[]) => void;
    expectation?: Snippet<[SortableSectionSnippetArgs]>;
    status?: Snippet<[SortableSectionSnippetArgs]>;
    group?: Snippet<[SortableSectionSnippetArgs]>;
  };

  let {
    sections,
    onSectionReorder,
    expectation,
    status,
    group,
  }: SortableFilterStackProps = $props();

  let isSortingSections = $state(false);
  let activeSectionId = $state<string | null>(null);
  let activeSectionWidth = $state(0);

  const sensors = [
    PointerSensor.configure({
      activatorElements(source) {
        return source.handle ? [source.handle] : [];
      },
    }),
  ];

  let visibleSections = $derived.by(() => sections.filter((section) => section.visible));

  function resetDragState() {
    isSortingSections = false;
    activeSectionId = null;
    activeSectionWidth = 0;
  }

  function handleDragStart(event: any) {
    isSortingSections = true;
    const source = event?.operation?.source ?? event?.source;
    activeSectionId = source?.id ?? null;
    const sourceElement = source?.element as HTMLElement | undefined;
    activeSectionWidth = sourceElement ? sourceElement.getBoundingClientRect().width : 0;
  }

  function handleDragEnd(event: any) {
    if (event.canceled) {
      resetDragState();
      return;
    }

    const newVisibleSections = move(visibleSections, event);
    const visibleSectionIds = new Set(visibleSections.map((section) => section.id));
    const reorderedVisibleIds = newVisibleSections.map((section) => section.id);

    let reorderedIndex = 0;
    const mergedOrder = sections.map((section) => {
      if (!visibleSectionIds.has(section.id)) {
        return section.id;
      }
      const nextId = reorderedVisibleIds[reorderedIndex];
      reorderedIndex += 1;
      return nextId;
    });

    onSectionReorder(mergedOrder);
    resetDragState();
  }
</script>

<div class="sortable-filter-stack">
  <DragDropProvider {sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
    {#each visibleSections as section, index (section.id)}
      {@const sortableSection = createSortable({
        id: section.id,
        get index() {
          return index;
        },
        type: 'filter-section',
        accept: 'filter-section',
      })}
      <div
        class="section-wrapper"
        data-dragging={sortableSection.isDragging ? 'true' : undefined}
        data-over={isSortingSections && !sortableSection.isDragging && sortableSection.isDropTarget ? 'true' : undefined}
        {@attach sortableSection.attach}
      >
        {#if section.id === 'expectation' && expectation}
          {@render expectation({
            handleAttach: sortableSection.attachHandle,
            isDragging: sortableSection.isDragging,
            isSortingSections,
            sectionId: section.id,
          })}
        {:else if section.id === 'group' && group}
          {@render group({
            handleAttach: sortableSection.attachHandle,
            isDragging: sortableSection.isDragging,
            isSortingSections,
            sectionId: section.id,
          })}
        {:else if status}
          {@render status({
            handleAttach: sortableSection.attachHandle,
            isDragging: sortableSection.isDragging,
            isSortingSections,
            sectionId: section.id,
          })}
        {/if}
      </div>
    {/each}

    <DragOverlay>
      {#snippet children(source: any)}
        {@const overlaySection = visibleSections.find((section) => section.id === source.id)}
        <div
          class="section-overlay-card"
          style={activeSectionWidth > 0 ? `width: ${Math.round(activeSectionWidth)}px;` : undefined}
        >
          <span class="section-overlay-handle" aria-hidden="true">⋮⋮</span>
          <span class="section-overlay-expand" aria-hidden="true">▶</span>
          <span class="section-overlay-title">{overlaySection?.label ?? source.id}</span>
        </div>
      {/snippet}
    </DragOverlay>
  </DragDropProvider>
</div>

<style>
  .sortable-filter-stack {
    background: var(--haven-bg);
  }

  .sortable-filter-stack :global(.chip-filter.compact) {
    gap: 0;
  }

  .sortable-filter-stack :global(.chip-filter.compact .chip-header) {
    border-left: none;
    border-right: none;
    border-top: none;
    border-radius: 0;
    border-bottom: 1px solid var(--haven-border);
  }

  .section-wrapper:last-child :global(.chip-filter.compact .chip-header) {
    border-bottom: none;
  }

  .section-wrapper[data-dragging='true'] {
    opacity: 0.35;
  }

  .section-wrapper {
    position: relative;
  }

  .section-wrapper[data-over='true']::before {
    content: '';
    position: absolute;
    left: 0;
    right: 0;
    top: 0;
    height: 2px;
    background: var(--haven-primary);
    pointer-events: none;
    z-index: 2;
  }

  .section-wrapper[data-over='true'] :global(.chip-filter.compact .chip-header) {
    background: var(--haven-primary-wash);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--haven-primary) 30%, transparent);
  }

  .section-overlay-card {
    display: flex;
    align-items: center;
    gap: 6px;
    min-height: 30px;
    padding: 5px 8px;
    border: 1px solid var(--haven-border);
    border-radius: 0;
    background: var(--haven-surface);
    color: var(--haven-text);
    font-size: 12px;
    font-weight: 600;
    box-shadow: var(--haven-shadow-sm);
  }

  .section-overlay-handle {
    font-size: 11px;
    letter-spacing: -1px;
    color: var(--haven-text-muted);
    line-height: 1;
    flex-shrink: 0;
  }

  .section-overlay-expand {
    width: 10px;
    text-align: center;
    font-size: 9px;
    color: var(--haven-text-muted);
    flex-shrink: 0;
  }

  .section-overlay-title {
    color: var(--haven-text);
    font-size: 12px;
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
