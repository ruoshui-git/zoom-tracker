<script lang="ts">
  import { pickText, uiLanguage } from '../../lib/i18n';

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
    background: rgba(0, 0, 0, 0.5);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 9999;
  }

  .dialog-content {
    background: #ffffff;
    border-radius: 12px;
    padding: 1.5rem;
    max-width: 28rem;
    width: 90%;
    box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04);
  }

  .dialog-title {
    margin: 0 0 0.75rem;
    font-size: 1.125rem;
    font-weight: 600;
    color: #1f2937;
  }

  .dialog-message {
    margin: 0 0 1.5rem;
    color: #475467;
    line-height: 1.5;
  }

  .dialog-actions {
    display: flex;
    gap: 0.75rem;
    justify-content: flex-end;
  }

  .btn-cancel {
    padding: 0.5rem 1rem;
    border-radius: 6px;
    border: 1px solid #cbd5e1;
    background: #ffffff;
    color: #1f2937;
    font-size: 0.875rem;
    cursor: pointer;
    transition: all 0.2s ease;
  }

  .btn-cancel:hover {
    background: #f3f4f6;
    border-color: #9ca3af;
  }

  .btn-confirm {
    padding: 0.5rem 1rem;
    border-radius: 6px;
    border: 1px solid #0b5cab;
    background: #0b5cab;
    color: #ffffff;
    font-size: 0.875rem;
    cursor: pointer;
    transition: all 0.2s ease;
  }

  .btn-confirm:hover {
    background: #0a4a8a;
    border-color: #0a4a8a;
  }

  .btn-destructive {
    border-color: #dc2626;
    background: #dc2626;
  }

  .btn-destructive:hover {
    background: #b91c1c;
    border-color: #b91c1c;
  }
</style>
