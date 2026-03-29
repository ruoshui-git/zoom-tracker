<script lang="ts">
  import { onMount, onDestroy } from 'svelte';

  type TableTooltipProps = {
    targetTable: HTMLTableElement | null;
  };

  let { targetTable }: TableTooltipProps = $props();

  let showTooltip = $state(false);
  let tooltipX = $state(0);
  let tooltipY = $state(0);
  let tooltipContent = $state('');
  let tooltipTimeoutId: ReturnType<typeof setTimeout> | null = null;

  const TOOLTIP_DELAY = 500;

  function showTooltipDelayed(content: string, x: number, y: number) {
    if (tooltipTimeoutId) {
      clearTimeout(tooltipTimeoutId);
    }

    tooltipTimeoutId = setTimeout(() => {
      tooltipContent = content;
      tooltipX = x + 10;
      tooltipY = y + 10;
      showTooltip = true;
      tooltipTimeoutId = null;
    }, TOOLTIP_DELAY);
  }

  function hideTooltip() {
    if (tooltipTimeoutId) {
      clearTimeout(tooltipTimeoutId);
      tooltipTimeoutId = null;
    }
    showTooltip = false;
  }

  function handleMouseEnter(event: MouseEvent) {
    const target = event.target as HTMLElement;
    const cellContent = target.closest('.cell-content') as HTMLElement | null;
    
    if (cellContent && cellContent.hasAttribute('data-tooltip')) {
      const content = cellContent.getAttribute('data-tooltip') || '';
      showTooltipDelayed(content, event.clientX, event.clientY);
    }
  }

  function handleMouseMove(event: MouseEvent) {
    if (showTooltip) {
      tooltipX = event.clientX + 10;
      tooltipY = event.clientY + 10;
    }
  }

  function handleMouseLeave(event: MouseEvent) {
    const related = event.relatedTarget as HTMLElement | null;
    const cellContent = related?.closest('.cell-content') as HTMLElement | null;
    
    if (!cellContent) {
      hideTooltip();
    }
  }

  onMount(() => {
    if (targetTable) {
      targetTable.addEventListener('mouseenter', handleMouseEnter, true);
      targetTable.addEventListener('mousemove', handleMouseMove, true);
      targetTable.addEventListener('mouseleave', handleMouseLeave, true);
    }

    return () => {
      if (targetTable) {
        targetTable.removeEventListener('mouseenter', handleMouseEnter, true);
        targetTable.removeEventListener('mousemove', handleMouseMove, true);
        targetTable.removeEventListener('mouseleave', handleMouseLeave, true);
      }
      if (tooltipTimeoutId) {
        clearTimeout(tooltipTimeoutId);
      }
    };
  });

  $effect(() => {
    // Re-attach listeners if table changes
    if (targetTable) {
      targetTable.addEventListener('mouseenter', handleMouseEnter, true);
      targetTable.addEventListener('mousemove', handleMouseMove, true);
      targetTable.addEventListener('mouseleave', handleMouseLeave, true);
    }
  });
</script>

{#if showTooltip}
  <div 
    class="table-tooltip"
    style="left: {tooltipX}px; top: {tooltipY}px;"
  >
    {tooltipContent}
  </div>
{/if}

<style>
  .table-tooltip {
    position: fixed;
    z-index: 9999;
    padding: 6px 10px;
    background: var(--haven-text);
    color: var(--haven-bg);
    font-size: 13px;
    border-radius: var(--haven-radius-sm);
    pointer-events: none;
    white-space: nowrap;
    box-shadow: var(--haven-shadow-sm);
    max-width: 400px;
    overflow: hidden;
    text-overflow: ellipsis;
  }
</style>
