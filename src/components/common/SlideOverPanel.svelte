<script lang="ts">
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
    initialWidth = 900,
    minWidth = 450,
    maxWidth = 1200,
    zIndex = 1000,
    onClose,
    children,
  }: SlideOverPanelProps = $props();

  let panelWidth = $state(700);
  let isResizing = $state(false);
  let resizeStartX = 0;
  let resizeStartWidth = 0;
  let justFinishedResizing = $state(false);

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

  // Sync panelWidth with initialWidth prop
  $effect(() => {
    panelWidth = initialWidth;
  });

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
    const newWidth = Math.max(minWidth, Math.min(maxWidth, resizeStartWidth + deltaX));
    panelWidth = newWidth;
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
        {#if title}
          <h2>{title}</h2>
        {/if}
        {#if onClose}
          <button type="button" class="close-button" onclick={onClose} aria-label="Close">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
              <path
                fill-rule="evenodd"
                d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                clip-rule="evenodd"
              />
            </svg>
          </button>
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
    max-width: 100vw;
    height: 100vh;
    background: var(--haven-bg);
    border-left: 1px solid var(--haven-border);
    box-shadow: -4px 0 16px rgba(26, 26, 46, 0.1);
    display: flex;
    flex-direction: column;
    z-index: calc(var(--panel-z-index, 1000) + 1);
  }

  .panel-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 20px 24px;
    border-bottom: 1px solid var(--haven-border);
    background: var(--haven-surface);
    flex-shrink: 0;
  }

  .panel-header h2 {
    margin: 0;
    font-size: 20px;
    font-weight: 600;
    color: var(--haven-text);
  }

  .close-button > svg {
    overflow: visible;
  }

  .close-button {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-pill);
    background: var(--haven-surface);
    color: var(--haven-text-muted);
    cursor: pointer;
    transition:
      color var(--haven-transition),
      background-color var(--haven-transition),
      border-color var(--haven-transition),
      box-shadow var(--haven-transition);
    box-shadow: var(--haven-shadow-sm);
    flex-shrink: 0;
  }

  .close-button:hover {
    background: var(--haven-border);
    color: var(--haven-text);
  }

  .close-button:focus-visible,
  .resize-handle:focus-visible {
    outline: 2px solid var(--haven-primary);
    outline-offset: 2px;
  }

  .panel-content {
    flex: 1;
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
