<script module lang="ts">
  import type { Snippet } from 'svelte';

  export interface TooltipProps {
    content: string;
    delay?: number;
    position?: 'cursor' | 'bottom' | 'top';
    children: Snippet;
  }
</script>

<script lang="ts">
  import { pickText, uiLanguage } from '../../lib/i18n';

  let {
    content,
    delay = 500,
    position = 'cursor',
    children,
  }: TooltipProps = $props();

  let tooltipX = $state(0);
  let tooltipY = $state(0);
  let showTooltip = $state(false);
  let tooltipTimeoutId: ReturnType<typeof setTimeout> | null = null;

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  function showTooltipDelayed(x: number, y: number) {
    if (tooltipTimeoutId) {
      clearTimeout(tooltipTimeoutId);
    }

    tooltipTimeoutId = setTimeout(() => {
      tooltipX = x;
      tooltipY = y;
      showTooltip = true;
      tooltipTimeoutId = null;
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
      showTooltipDelayed(event.clientX + 10, event.clientY + 10);
    } else {
      const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
      if (position === 'bottom') {
        showTooltipDelayed(rect.left + rect.width / 2, rect.bottom + 8);
      } else if (position === 'top') {
        showTooltipDelayed(rect.left + rect.width / 2, rect.top - 8);
      }
    }
  }

  function handleMouseLeave() {
    hideTooltip();
  }

  function handleMouseMove(event: MouseEvent) {
    if (showTooltip && position === 'cursor') {
      tooltipX = event.clientX + 10;
      tooltipY = event.clientY + 10;
    }
  }
</script>

<div
  class="tooltip-wrapper"
  role="presentation"
  onmouseenter={handleMouseEnter}
  onmouseleave={handleMouseLeave}
  onmousemove={handleMouseMove}
>
  {@render children()}
  {#if showTooltip}
    <div 
      class="tooltip-content" 
      class:cursor={position === 'cursor'}
      style={position === 'cursor' ? `left: ${tooltipX}px; top: ${tooltipY}px;` : ''}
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
    padding: 6px 10px;
    background: var(--haven-text);
    color: var(--haven-bg);
    font-size: 13px;
    border-radius: var(--haven-radius-sm);
    pointer-events: none;
    white-space: nowrap;
    box-shadow: var(--haven-shadow-sm);
  }
  
  .tooltip-content:not(.cursor) {
    /* For bottom/top positions, center horizontally */
    transform: translateX(-50%);
  }
</style>
