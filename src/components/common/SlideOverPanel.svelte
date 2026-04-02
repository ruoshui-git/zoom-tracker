<script lang="ts">
  import { getContext } from 'svelte';
  import { pickText, uiLanguage } from '../../lib/i18n-core';
  import type { Snippet } from 'svelte';
  import type { TransitionConfig } from 'svelte/transition';

  type SlideOverPanelProps = {
    isOpen: boolean;
    title?: string;
    initialWidth?: number;
    minWidth?: number;
    maxWidth?: number;
    zIndex?: number;
    onClose?: () => void;
    children: Snippet;
  };

  let {
    isOpen,
    title = '',
    initialWidth = 1100,
    minWidth = 450,
    maxWidth = 1200,
    zIndex = 1000,
    onClose,
    children,
  }: SlideOverPanelProps = $props();

  const getUiScale = getContext<(() => number) | undefined>('uiScale');
  const scale = getUiScale ? Math.max(getUiScale(), 0.01) : 1;

  // svelte-ignore state_referenced_locally
  let panelWidth = $state(Math.round(initialWidth / scale));
  let isResizing = $state(false);
  let resizeStartX = 0;
  let resizeStartWidth = 0;
  let justFinishedResizing = $state(false);

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  function createCubicBezierEasing(x1: number, y1: number, x2: number, y2: number) {
    const cx = 3 * x1;
    const bx = 3 * (x2 - x1) - cx;
    const ax = 1 - cx - bx;
    const cy = 3 * y1;
    const by = 3 * (y2 - y1) - cy;
    const ay = 1 - cy - by;

    function sampleCurveX(t: number) {
      return ((ax * t + bx) * t + cx) * t;
    }

    function sampleCurveY(t: number) {
      return ((ay * t + by) * t + cy) * t;
    }

    function sampleDerivativeX(t: number) {
      return (3 * ax * t + 2 * bx) * t + cx;
    }

    return (t: number) => {
      let currentT = t;

      for (let iteration = 0; iteration < 8; iteration += 1) {
        const x = sampleCurveX(currentT) - t;
        const derivative = sampleDerivativeX(currentT);
        if (Math.abs(x) < 1e-6) {
          return sampleCurveY(currentT);
        }
        if (Math.abs(derivative) < 1e-6) {
          break;
        }
        currentT -= x / derivative;
      }

      let lowerBound = 0;
      let upperBound = 1;
      currentT = t;

      while (lowerBound < upperBound) {
        const x = sampleCurveX(currentT);
        if (Math.abs(x - t) < 1e-6) {
          return sampleCurveY(currentT);
        }
        if (t > x) {
          lowerBound = currentT;
        } else {
          upperBound = currentT;
        }
        currentT = (upperBound - lowerBound) * 0.5 + lowerBound;
        if (Math.abs(upperBound - lowerBound) < 1e-6) {
          break;
        }
      }

      return sampleCurveY(currentT);
    };
  }

  const slideOverEasing = createCubicBezierEasing(0.32, 0.72, 0, 1);
  const easeEasing = createCubicBezierEasing(0.25, 0.1, 0.25, 1);

  function slideOverTransition(_node: Element): TransitionConfig {
    return {
      duration: 250,
      easing: slideOverEasing,
      css: (t) => `transform: translateX(${(1 - t) * 100}%);`,
    };
  }

  function backdropTransition(_node: Element): TransitionConfig {
    return {
      duration: 200,
      easing: easeEasing,
      css: (t) => `opacity: ${t * 0.5};`,
    };
  }

  function handleResizeStart(event: MouseEvent) {
    isResizing = true;
    resizeStartX = event.clientX;
    resizeStartWidth = panelWidth;
    document.addEventListener('mousemove', handleResize);
    document.addEventListener('mouseup', handleResizeEnd);
    event.preventDefault();
    event.stopPropagation();
  }

  function handleResize(event: MouseEvent) {
    if (!isResizing) return;
    const deltaX = resizeStartX - event.clientX;
    const newWidth = clampPanelWidth(resizeStartWidth + deltaX);
    panelWidth = newWidth;
  }

  function clampPanelWidth(candidateWidth: number): number {
    const scale = getUiScale ? Math.max(getUiScale(), 0.01) : 1;
    const viewportBound = Math.max(320, Math.floor((window.innerWidth - 16) / scale));
    const upperBound = Math.min(maxWidth, viewportBound);
    const lowerBound = Math.min(minWidth, upperBound);
    return Math.max(lowerBound, Math.min(upperBound, candidateWidth));
  }

  function handleResizeEnd() {
    isResizing = false;
    justFinishedResizing = true;
    // Prevent backdrop click from closing panel immediately after resize
    setTimeout(() => {
      justFinishedResizing = false;
    }, 100);
    document.removeEventListener('mousemove', handleResize);
    document.removeEventListener('mouseup', handleResizeEnd);
  }

  function handleBackdropClick(event: MouseEvent) {
    if (isResizing || justFinishedResizing) return;
    // Only close if clicking directly on backdrop (not panel content)
    // and not during text selection
    if (event.target === event.currentTarget && onClose) {
      // Don't close if text is being selected
      const selection = window.getSelection();
      if (selection && selection.toString().length > 0) {
        return;
      }
      onClose();
    }
  }

  function handleBackdropKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape' && onClose) {
      onClose();
    }
  }

  function handleResizeHandleKeydown(event: KeyboardEvent) {
    if (!isResizing && onClose) {
      const step = event.shiftKey ? 50 : 10;
      if (event.key === 'ArrowLeft') {
        panelWidth = Math.max(minWidth, panelWidth - step);
        event.preventDefault();
      } else if (event.key === 'ArrowRight') {
        panelWidth = Math.min(maxWidth, panelWidth + step);
        event.preventDefault();
      }
    }
  }

  function handleEscapeKey(event: KeyboardEvent) {
    if (event.key === 'Escape' && onClose) {
      onClose();
    }
  }

  $effect(() => {
    if (isOpen) {
      document.addEventListener('keydown', handleEscapeKey);
      document.body.style.overflow = 'hidden';
      panelWidth = clampPanelWidth(panelWidth);

      const handleViewportResize = () => {
        panelWidth = clampPanelWidth(panelWidth);
      };
      window.addEventListener('resize', handleViewportResize);

      return () => {
        document.removeEventListener('keydown', handleEscapeKey);
        document.body.style.overflow = '';
        window.removeEventListener('resize', handleViewportResize);
      };
    } else {
      document.removeEventListener('keydown', handleEscapeKey);
      document.body.style.overflow = '';
    }

    return () => {
      document.removeEventListener('keydown', handleEscapeKey);
      document.body.style.overflow = '';
    };
  });
</script>

{#if isOpen}
  <div
    class="slide-over-backdrop"
    onclick={handleBackdropClick}
    onkeydown={handleBackdropKeydown}
    role="dialog"
    aria-modal="true"
    aria-label={title || 'Panel'}
    tabindex="-1"
    style="--panel-z-index: {zIndex}"
    transition:backdropTransition
  >
    <div 
      class="slide-over-panel" 
      style="--panel-width: {panelWidth}px"
      transition:slideOverTransition
    >
      <div class="panel-header">
        {#if onClose}
          <button type="button" class="back-button" onclick={onClose} aria-label={t('返回', 'Back')}>
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M15 10H5" />
              <path d="M10 15l-5-5 5-5" />
            </svg>
          </button>
        {/if}
        {#if title}
          <h2>{title}</h2>
        {/if}
      </div>

      <div class="panel-content">
        {@render children()}
      </div>

      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
      <div 
        class="resize-handle" 
        onmousedown={handleResizeStart} 
        onkeydown={handleResizeHandleKeydown}
        role="separator" 
        aria-orientation="vertical" 
        tabindex="0"
        aria-label="Resize panel"
      >
        <span class="sr-only">Resize panel</span>
      </div>
    </div>
  </div>
{/if}

<style>
  .slide-over-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(26, 26, 46, 0.5);
    z-index: var(--panel-z-index, 1000);
    display: flex;
    justify-content: flex-end;
  }

  .slide-over-panel {
    position: fixed;
    top: 0;
    right: 0;
    width: var(--panel-width, 450px);
    max-width: calc((100vw - 8px) / var(--client-scale, 1));
    height: calc(100vh / var(--client-scale, 1));
    min-height: 0;
    background: var(--haven-bg);
    border-left: 1px solid var(--haven-border);
    box-shadow: -4px 0 16px rgba(26, 26, 46, 0.1);
    display: flex;
    flex-direction: column;
    z-index: calc(var(--panel-z-index, 1000) + 1);
  }

  .panel-header {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 20px 28px;
    border-bottom: 1px solid var(--haven-border);
    flex-shrink: 0;
  }

  .panel-header h2 {
    margin: 0;
    font-size: 20px;
    font-weight: 600;
    color: var(--haven-text);
    flex: 1;
  }

  .back-button {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    border: none;
    background: transparent;
    color: var(--haven-text-secondary);
    cursor: pointer;
    border-radius: var(--haven-radius);
    transition: background var(--haven-transition), color var(--haven-transition);
    flex-shrink: 0;
  }

  .back-button:hover {
    background: var(--haven-surface);
    color: var(--haven-text);
  }

  .back-button:focus-visible,
  .resize-handle:focus-visible {
    outline: 2px solid var(--haven-primary);
    outline-offset: 2px;
  }

  .panel-content {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 20px 24px;
  }

  .resize-handle {
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    width: 12px;
    cursor: col-resize;
    z-index: 10;
    background: transparent;
    transition: border-right-color var(--haven-transition);
    border-right: 2px solid transparent;
  }

  .resize-handle:hover {
    border-right-color: var(--haven-primary);
  }

  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }
</style>
