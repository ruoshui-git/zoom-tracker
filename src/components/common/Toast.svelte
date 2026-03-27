<script module lang="ts">
  export type ToastType = 'success' | 'error' | 'info' | 'warning';

  export interface ToastMessage {
    id: string;
    type: ToastType;
    message: string;
    duration?: number;
  }
</script>

<script lang="ts">
  import { fade, slide } from 'svelte/transition';
  import { pickText, uiLanguage } from '../../lib/i18n';
  import { toast } from '../../stores/toast';

  let { toasts = [], onDismiss }: { toasts: ToastMessage[]; onDismiss: (id: string) => void } = $props();

  // Track pause state and progress for each toast
  let pausedToasts = $state<Set<string>>(new Set());
  let progressValues = $state<Map<string, number>>(new Map());
  let progressInterval: ReturnType<typeof setInterval> | null = null;

  // Update progress every 50ms for smooth animation
  function startProgressUpdates() {
    if (progressInterval) return;
    
    progressInterval = setInterval(() => {
      const newProgress = new Map<string, number>();
      toasts.forEach((t) => {
        if (t.duration && t.duration > 0) {
          newProgress.set(t.id, toast.getProgress(t.id));
        }
      });
      progressValues = newProgress;
    }, 50);
  }

  function stopProgressUpdates() {
    if (progressInterval) {
      clearInterval(progressInterval);
      progressInterval = null;
    }
  }

  // Start/stop progress updates based on toasts
  $effect(() => {
    if (toasts.length > 0) {
      startProgressUpdates();
    } else {
      stopProgressUpdates();
    }

    return () => {
      // Don't stop on every re-render, only when component unmounts
    };
  });

  // Cleanup on unmount
  $effect(() => {
    return () => {
      stopProgressUpdates();
    };
  });

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  function getTypeStyles(type: ToastType): string {
    switch (type) {
      case 'success':
        return 'toast-success';
      case 'error':
        return 'toast-error';
      case 'warning':
        return 'toast-warning';
      default:
        return 'toast-info';
    }
  }

  function getTypeIcon(type: ToastType): string {
    switch (type) {
      case 'success':
        return '✓';
      case 'error':
        return '✕';
      case 'warning':
        return '⚠';
      default:
        return 'ℹ';
    }
  }

  function handleMouseEnter(id: string) {
    pausedToasts.add(id);
    toast.pause(id);
  }

  function handleMouseLeave(id: string) {
    pausedToasts.delete(id);
    toast.resume(id);
  }
</script>

<div class="toast-container">
  {#each toasts as toast (toast.id)}
    <div
      class="toast {getTypeStyles(toast.type)}"
      class:paused={pausedToasts.has(toast.id)}
      in:slide={{ duration: 200, axis: 'y' }}
      out:fade={{ duration: 200 }}
      onmouseenter={() => handleMouseEnter(toast.id)}
      onmouseleave={() => handleMouseLeave(toast.id)}
      role="alert"
      aria-live="polite"
    >
      <span class="toast-icon">{getTypeIcon(toast.type)}</span>
      <span class="toast-message">{toast.message}</span>
      <button
        type="button"
        class="toast-dismiss"
        onclick={() => onDismiss(toast.id)}
        aria-label={t('关闭', 'Close')}
        title={t('关闭', 'Close')}
      >
        ✕
      </button>
      {#if toast.duration && toast.duration > 0}
        <div class="toast-progress">
          <div 
            class="toast-progress-bar" 
            style="width: {progressValues.get(toast.id) ?? 100}%"
            class:paused={pausedToasts.has(toast.id)}
          ></div>
        </div>
      {/if}
    </div>
  {/each}
</div>

<style>
  .toast-container {
    position: fixed;
    top: 1rem;
    right: 1rem;
    z-index: 9999;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    max-width: 24rem;
    pointer-events: none;
  }

  .toast {
    display: flex;
    align-items: flex-start;
    gap: 0.75rem;
    padding: 0.875rem 1rem;
    border-radius: 8px;
    background: #ffffff;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15), 0 2px 4px rgba(0, 0, 0, 0.1);
    border-left: 4px solid;
    pointer-events: auto;
    animation: slideIn 0.2s ease-out;
    position: relative;
  }

  @keyframes slideIn {
    from {
      transform: translateX(100%);
      opacity: 0;
    }
    to {
      transform: translateX(0);
      opacity: 1;
    }
  }

  .toast-success {
    border-left-color: #059669;
  }

  .toast-success .toast-icon {
    color: #059669;
  }

  .toast-error {
    border-left-color: #dc2626;
  }

  .toast-error .toast-icon {
    color: #dc2626;
  }

  .toast-warning {
    border-left-color: #f59e0b;
  }

  .toast-warning .toast-icon {
    color: #f59e0b;
  }

  .toast-info {
    border-left-color: #0b5cab;
  }

  .toast-info .toast-icon {
    color: #0b5cab;
  }

  .toast-icon {
    flex-shrink: 0;
    width: 1.25rem;
    height: 1.25rem;
    font-size: 1rem;
    font-weight: 700;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .toast-message {
    flex: 1;
    color: #1f2937;
    font-size: 0.875rem;
    line-height: 1.4;
  }

  .toast-dismiss {
    flex-shrink: 0;
    width: 1.25rem;
    height: 1.25rem;
    border: none;
    background: transparent;
    color: #9ca3af;
    cursor: pointer;
    font-size: 1rem;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 4px;
    transition: all 0.15s ease;
  }

  .toast-dismiss:hover {
    background: #f3f4f6;
    color: #6b7280;
  }

  .toast-progress {
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    height: 3px;
    background: rgba(0, 0, 0, 0.1);
    border-radius: 0 0 8px 8px;
    overflow: hidden;
  }

  .toast-progress-bar {
    height: 100%;
    background: currentColor;
    opacity: 0.3;
    width: 100%;
    transition: width 0.05s linear;
  }

  .toast-progress-bar.paused {
    transition: none;
  }
</style>
