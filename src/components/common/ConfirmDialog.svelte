<script lang="ts">
  import { pickText, uiLanguage } from '../../lib/i18n-core';

  type ConfirmDialogProps = {
    isOpen: boolean;
    title: string;
    message: string;
    confirmText?: string;
    cancelText?: string;
    isDestructive?: boolean;
    onConfirm: () => void;
    onCancel: () => void;
  };

  let {
    isOpen = false,
    title,
    message,
    confirmText = '确认',
    cancelText = '取消',
    isDestructive = false,
    onConfirm,
    onCancel,
  }: ConfirmDialogProps = $props();

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  function handleBackdropClick(event: MouseEvent) {
    if (event.target === event.currentTarget) {
      onCancel();
    }
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      onCancel();
    }
  }
</script>

{#if isOpen}
  <div class="dialog-backdrop" onclick={handleBackdropClick} onkeydown={handleKeyDown} role="dialog" aria-modal="true" tabindex="-1">
    <div class="dialog-content">
      <h3 class="dialog-title">{title}</h3>
      <p class="dialog-message">{message}</p>
      <div class="dialog-actions">
        <button type="button" class="btn-cancel" onclick={onCancel}>
          {cancelText}
        </button>
        <button 
          type="button" 
          class="btn-confirm" 
          class:btn-destructive={isDestructive}
          onclick={onConfirm}
        >
          {confirmText}
        </button>
      </div>
    </div>
  </div>
{/if}

<style>
  .dialog-backdrop {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(26, 26, 46, 0.5);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 9999;
  }

  .dialog-content {
    background: var(--haven-bg);
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    padding: 24px;
    max-width: 420px;
    width: 90%;
    box-shadow: var(--haven-shadow-lg);
  }

  .dialog-title {
    margin: 0 0 12px;
    font-size: 20px;
    font-weight: 600;
    color: var(--haven-text);
  }

  .dialog-message {
    white-space: pre-line;
    max-height: 48vh;
    overflow-y: auto;
    margin: 0 0 24px;
    font-size: 16px;
    color: var(--haven-text-secondary);
    line-height: 1.6;
  }

  .dialog-actions {
    display: flex;
    gap: 12px;
    justify-content: flex-end;
  }

  .btn-cancel {
    padding: 8px 20px;
    border-radius: var(--haven-radius);
    border: 1.5px solid var(--haven-border);
    background: var(--haven-bg);
    color: var(--haven-text);
    font-size: 16px;
    font-weight: 600;
    cursor: pointer;
    transition: background var(--haven-transition);
  }

  .btn-cancel:hover {
    background: var(--haven-surface);
  }

  .btn-confirm {
    padding: 8px 20px;
    border-radius: var(--haven-radius);
    border: none;
    background: var(--haven-primary);
    color: var(--haven-bg);
    font-size: 16px;
    font-weight: 600;
    cursor: pointer;
    transition: background var(--haven-transition);
  }

  .btn-confirm:hover {
    background: var(--haven-primary-hover);
  }

  .btn-destructive {
    background: var(--haven-danger);
  }

  .btn-destructive:hover {
    background: var(--haven-danger);
  }

  .btn-cancel:disabled,
  .btn-confirm:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
</style>
