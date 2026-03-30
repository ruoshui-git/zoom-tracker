<script lang="ts">
  import { onMount, tick, getContext } from 'svelte';

  type TableTooltipProps = {
    targetTable: HTMLTableElement | null;
  };

  let { targetTable }: TableTooltipProps = $props();

  let showTooltip = $state(false);
  let tooltipX = $state(0);
  let tooltipY = $state(0);
  let tooltipContent = $state('');
  let tooltipTimeoutId: ReturnType<typeof setTimeout> | null = null;
  let tooltipElement: HTMLDivElement | null = $state(null);
  let anchorX = $state(0);
  let anchorY = $state(0);

  const TOOLTIP_DELAY = 500;
  const VIEWPORT_PADDING = 8;
  const CURSOR_OFFSET_X = 12;
  const CURSOR_OFFSET_Y = 14;

  const getTooltipScale = getContext<(() => number) | undefined>('meetingTooltipScale');
  let tooltipScale = $derived(getTooltipScale ? getTooltipScale() : 1);

  function portalToBody(node: HTMLElement) {
    if (typeof document === 'undefined') {
      return {};
    }
    document.body.appendChild(node);
    return {
      destroy() {
        node.remove();
      },
    };
  }

  function clampTooltipPosition(x: number, y: number) {
    if (!tooltipElement) {
      return {
        x: Math.max(VIEWPORT_PADDING, x),
        y: Math.max(VIEWPORT_PADDING, y),
      };
    }

    const rect = tooltipElement.getBoundingClientRect();
    const maxX = Math.max(
      VIEWPORT_PADDING,
      window.innerWidth - rect.width - VIEWPORT_PADDING
    );
    const maxY = Math.max(
      VIEWPORT_PADDING,
      window.innerHeight - rect.height - VIEWPORT_PADDING
    );

    return {
      x: Math.max(VIEWPORT_PADDING, Math.min(x, maxX)),
      y: Math.max(VIEWPORT_PADDING, Math.min(y, maxY)),
    };
  }

  async function setTooltipPositionFromAnchor(x: number, y: number) {
    anchorX = x;
    anchorY = y;
    if (!showTooltip) {
      return;
    }

    await tick();
    let desiredX = anchorX + CURSOR_OFFSET_X;
    let desiredY = anchorY + CURSOR_OFFSET_Y;

    if (tooltipElement) {
      const rect = tooltipElement.getBoundingClientRect();

      if (desiredX + rect.width + VIEWPORT_PADDING > window.innerWidth) {
        desiredX = anchorX - rect.width - CURSOR_OFFSET_X;
      }

      if (desiredY + rect.height + VIEWPORT_PADDING > window.innerHeight) {
        desiredY = anchorY - rect.height - CURSOR_OFFSET_Y;
      }
    }

    const clamped = clampTooltipPosition(desiredX, desiredY);
    tooltipX = clamped.x;
    tooltipY = clamped.y;
  }

  function showTooltipDelayed(content: string, x: number, y: number) {
    if (tooltipTimeoutId) {
      clearTimeout(tooltipTimeoutId);
    }

    tooltipTimeoutId = setTimeout(async () => {
      tooltipContent = content;
      showTooltip = true;
      tooltipTimeoutId = null;
      await setTooltipPositionFromAnchor(x, y);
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
      void setTooltipPositionFromAnchor(event.clientX, event.clientY);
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
    const handleWindowResize = () => {
      if (!showTooltip) {
        return;
      }
      void setTooltipPositionFromAnchor(anchorX, anchorY);
    };

    window.addEventListener('resize', handleWindowResize);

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
      window.removeEventListener('resize', handleWindowResize);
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

  $effect(() => {
    if (!showTooltip) {
      return;
    }

    tooltipContent;
    void setTooltipPositionFromAnchor(anchorX, anchorY);
  });
</script>


{#if showTooltip}
  <div 
    bind:this={tooltipElement}
    use:portalToBody
    class="table-tooltip"
    style="left: {tooltipX}px; top: {tooltipY}px; --ts: {tooltipScale};"
  >
    {tooltipContent}
  </div>
{/if}

<style>
  .table-tooltip {
    position: fixed;
    z-index: 9999;
    padding: calc(6px * var(--ts, 1)) calc(10px * var(--ts, 1));
    background: var(--haven-text);
    color: var(--haven-bg);
    font-size: calc(13px * var(--ts, 1));
    border-radius: calc(6px * var(--ts, 1));
    pointer-events: none;
    white-space: pre-wrap;
    box-shadow: var(--haven-shadow-sm);
    max-width: min(520px, calc(100vw - 16px));
    word-break: break-word;
    overflow-wrap: anywhere;
  }

  @media (max-width: 820px) {
    .table-tooltip {
      max-width: min(300px, calc(100vw - 16px));
    }
  }
</style>
