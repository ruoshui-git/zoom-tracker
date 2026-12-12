<script module lang="ts">
  import type { Snippet } from 'svelte';

  export interface TooltipProps {
    content: string;
    delay?: number;
    position?: 'cursor' | 'bottom' | 'top';
    descriptionId?: string;
    children: Snippet;
  }
</script>

<script lang="ts">
  import { onMount, getContext } from 'svelte';
  import { tick } from 'svelte';
  import { pickText, uiLanguage } from '../../lib/i18n-core';

  const getTooltipScale = getContext<(() => number) | undefined>('meetingTooltipScale');
  let tooltipScale = $derived(getTooltipScale ? getTooltipScale() : 1);

  let {
    content,
    delay = 500,
    position = 'cursor',
    descriptionId,
    children,
  }: TooltipProps = $props();

  let tooltipX = $state(0);
  let tooltipY = $state(0);
  let showTooltip = $state(false);
  let tooltipTimeoutId: ReturnType<typeof setTimeout> | null = null;
  let tooltipElement: HTMLDivElement | null = $state(null);
  const VIEWPORT_PADDING = 8;
  const CURSOR_OFFSET_X = 12;
  const CURSOR_OFFSET_Y = 14;
  let anchorX = $state(0);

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
  let anchorY = $state(0);

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  function clampTooltipPosition(x: number, y: number) {
    if (!tooltipElement) {
      return {
        x: Math.max(VIEWPORT_PADDING, x),
        y: Math.max(VIEWPORT_PADDING, y),
      };
    }

    const rect = tooltipElement.getBoundingClientRect();
    const maxY = Math.max(
      VIEWPORT_PADDING,
      window.innerHeight - rect.height - VIEWPORT_PADDING
    );
    const clampedY = Math.max(VIEWPORT_PADDING, Math.min(y, maxY));

    if (position === 'cursor') {
      const maxX = Math.max(
        VIEWPORT_PADDING,
        window.innerWidth - rect.width - VIEWPORT_PADDING
      );
      return {
        x: Math.max(VIEWPORT_PADDING, Math.min(x, maxX)),
        y: clampedY,
      };
    }

    const halfWidth = rect.width / 2;
    const minCenterX = VIEWPORT_PADDING + halfWidth;
    const maxCenterX = Math.max(
      minCenterX,
      window.innerWidth - VIEWPORT_PADDING - halfWidth
    );

    return {
      x: Math.max(minCenterX, Math.min(x, maxCenterX)),
      y: clampedY,
    };
  }

  async function setTooltipPositionFromAnchor(x: number, y: number) {
    anchorX = x;
    anchorY = y;
    if (!showTooltip) {
      return;
    }

    await tick();
    let desiredX = anchorX;
    let desiredY = anchorY;

    if (position === 'cursor' && tooltipElement) {
      const rect = tooltipElement.getBoundingClientRect();
      desiredX = anchorX + CURSOR_OFFSET_X;
      desiredY = anchorY + CURSOR_OFFSET_Y;

      // Flip horizontally near right edge to avoid covering the cursor.
      if (desiredX + rect.width + VIEWPORT_PADDING > window.innerWidth) {
        desiredX = anchorX - rect.width - CURSOR_OFFSET_X;
      }

      // Flip vertically near bottom edge to keep tooltip visible.
      if (desiredY + rect.height + VIEWPORT_PADDING > window.innerHeight) {
        desiredY = anchorY - rect.height - CURSOR_OFFSET_Y;
      }
    }

    const clamped = clampTooltipPosition(desiredX, desiredY);
    tooltipX = clamped.x;
    tooltipY = clamped.y;
  }

  function showTooltipDelayed(x: number, y: number) {
    if (!content) return;
    if (tooltipTimeoutId) {
      clearTimeout(tooltipTimeoutId);
    }

    tooltipTimeoutId = setTimeout(async () => {
      showTooltip = true;
      tooltipTimeoutId = null;
      await setTooltipPositionFromAnchor(x, y);
    }, delay);
  }

  function hideTooltip() {
    if (tooltipTimeoutId) {
      clearTimeout(tooltipTimeoutId);
      tooltipTimeoutId = null;
    }
    showTooltip = false;
  }

  function handleMouseEnter(event: MouseEvent) {
    if (position === 'cursor') {
      showTooltipDelayed(event.clientX, event.clientY);
    } else {
      const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
      if (position === 'bottom') {
        showTooltipDelayed(rect.left + rect.width / 2, rect.bottom + 8);
      } else if (position === 'top') {
        showTooltipDelayed(rect.left + rect.width / 2, rect.top - 8);
      }
    }
  }

  function handleMouseLeave(event: MouseEvent) {
    if (!descriptionId || !(event.currentTarget as HTMLElement).contains(document.activeElement)) {
      hideTooltip();
    }
  }

  function handleMouseMove(event: MouseEvent) {
    if (showTooltip && position === 'cursor') {
      void setTooltipPositionFromAnchor(event.clientX, event.clientY);
    }
  }

  function handleFocusIn(event: FocusEvent) {
    const rect = (event.target as HTMLElement).getBoundingClientRect();
    showTooltipDelayed(
      rect.left + rect.width / 2,
      position === 'top' ? rect.top - 8 : rect.bottom + 8
    );
  }

  function handleWindowResize() {
    if (!showTooltip) {
      return;
    }
    void setTooltipPositionFromAnchor(anchorX, anchorY);
  }

  $effect(() => {
    if (!showTooltip) {
      return;
    }

    if (!content) {
      hideTooltip();
      return;
    }
    position;
    void setTooltipPositionFromAnchor(anchorX, anchorY);
  });

  onMount(() => {
    window.addEventListener('resize', handleWindowResize);
    return () => {
      window.removeEventListener('resize', handleWindowResize);
      if (tooltipTimeoutId) clearTimeout(tooltipTimeoutId);
    };
  });
</script>

<div
  class="tooltip-wrapper"
  role="presentation"
  onmouseenter={handleMouseEnter}
  onmouseleave={handleMouseLeave}
  onmousemove={handleMouseMove}
  onfocusin={handleFocusIn}
  onfocusout={hideTooltip}
>
  {@render children()}
  {#if showTooltip || (descriptionId && content)}
    <div 
      bind:this={tooltipElement}
      use:portalToBody
      class="tooltip-content" 
      role="tooltip"
      id={descriptionId}
      hidden={!showTooltip}
      class:cursor={position === 'cursor'}
      style={`left: ${tooltipX}px; top: ${tooltipY}px; --ts: ${tooltipScale};`}
    >
      {content}
    </div>
  {/if}
</div>

<style>
  .tooltip-wrapper {
    position: static; /* Don't create positioning context */
    display: contents; /* Don't create extra box */
  }

  .tooltip-content {
    position: fixed;
    z-index: 9999;
    padding: calc(6px * var(--ts, 1)) calc(10px * var(--ts, 1));
    background: var(--haven-text);
    color: var(--haven-bg);
    font-size: calc(13px * var(--ts, 1));
    border-radius: calc(6px * var(--ts, 1));
    pointer-events: none;
    white-space: normal;
    line-height: 1.4;
    box-shadow: var(--haven-shadow-sm);
    max-width: min(420px, calc(100vw - 16px));
    overflow-wrap: anywhere;
  }

  @media (max-width: 820px) {
    .tooltip-content {
      max-width: min(280px, calc(100vw - 16px));
    }
  }
  
  .tooltip-content:not(.cursor) {
    /* For bottom/top positions, center horizontally */
    transform: translateX(-50%);
  }
</style>
