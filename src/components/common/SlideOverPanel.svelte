<script lang="ts">
  import type { Snippet } from 'svelte';
  import { slide, fade } from 'svelte/transition';
  import { cubicOut } from 'svelte/easing';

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
    in:fade={{ duration: 200 }}
    out:fade={{ duration: 200 }}
  >
    <div 
      class="slide-over-panel" 
      style="--panel-width: {panelWidth}px"
      in:slide={{ duration: 400, easing: cubicOut }}
      out:slide={{ duration: 300, easing: cubicOut }}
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
    background: rgba(0, 0, 0, 0.5);
    z-index: var(--panel-z-index, 1000);
    display: flex;
    justify-content: flex-end;
  }

  .slide-over-panel {
    position: relative;
    width: var(--panel-width, 450px);
    height: 100%;
    background: #ffffff;
    box-shadow: -4px 0 12px rgba(0, 0, 0, 0.15);
    display: flex;
    flex-direction: column;
    z-index: calc(var(--panel-z-index, 1000) + 1);
  }

  .panel-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 1rem 1.25rem;
    border-bottom: 1px solid #e5e7eb;
    flex-shrink: 0;
  }

  .panel-header h2 {
    margin: 0;
    font-size: 1.125rem;
    font-weight: 600;
    color: #1f2937;
  }

  .close-button > svg {
    overflow: visible;
  }

  .close-button {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 2.25rem;
    height: 2.25rem;
    border: 1px solid #d1d5db;
    border-radius: 9999px;
    background: #f9fafb;
    color: #374151;
    cursor: pointer;
    transition: all 0.15s ease;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
  }

  .close-button:hover {
    background: #f3f4f6;
    border-color: #9ca3af;
    color: #111827;
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  }

  .close-button:active {
    background: #e5e7eb;
    transform: scale(0.95);
  }

  .panel-content {
    flex: 1;
    overflow-y: auto;
    padding: 1.25rem;
  }

  .resize-handle {
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    width: 12px;
    cursor: col-resize;
    z-index: 10;
    transition: background-color 0.15s;
    border-right: 2px solid transparent;
  }

  .resize-handle:hover {
    background: rgba(11, 92, 171, 0.15);
    border-right-color: #0b5cab;
  }

  .resize-handle:active {
    background: rgba(11, 92, 171, 0.25);
    border-right-color: #0b5cab;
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
