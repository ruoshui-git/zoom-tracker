<script lang="ts">
  import { pickText, uiLanguage } from '../../lib/i18n-core';

  type FormActionsProps = {
    showDelete?: boolean;
    deleteDisabled?: boolean;
    deleteLabel?: string;
    deleteLabelEn?: string;
    cancelLabel?: string;
    cancelLabelEn?: string;
    saveLabel?: string;
    saveLabelEn?: string;
    isBusy?: boolean;
    onDelete?: () => void;
    onCancel: () => void;
    onSave: () => void;
  };

  let {
    showDelete = false,
    deleteDisabled = false,
    deleteLabel = '删除',
    deleteLabelEn = 'Delete',
    cancelLabel = '取消',
    cancelLabelEn = 'Cancel',
    saveLabel = '保存',
    saveLabelEn = 'Save',
    isBusy = false,
    onDelete,
    onCancel,
    onSave,
  }: FormActionsProps = $props();

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }
</script>

<div class="form-actions">
  <div class="form-actions-right">
    <button
      type="button"
      class="btn-primary"
      onclick={onSave}
      disabled={isBusy}
    >
      {t(saveLabel, saveLabelEn)}
    </button>
    <button
      type="button"
      class="btn-cancel"
      onclick={onCancel}
      disabled={isBusy}
    >
      {t(cancelLabel, cancelLabelEn)}
    </button>
  </div>
  <div class="form-actions-left">
    {#if showDelete && onDelete}
      <button
        type="button"
        class="btn-delete"
        onclick={onDelete}
        disabled={isBusy || deleteDisabled}
      >
        {t(deleteLabel, deleteLabelEn)}
      </button>
    {/if}
  </div>
</div>

<style>
  .form-actions {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.75rem;
    padding-top: 1rem;
    margin-top: 1rem;
    border-top: 1px solid var(--haven-border);
  }

  .form-actions-left {
    display: flex;
    gap: 0.5rem;
    order: 1;
  }

  .form-actions-right {
    display: flex;
    gap: 0.5rem;
    margin-left: auto;
    order: 2;
  }

  .btn-delete,
  .btn-cancel,
  .btn-primary {
    padding: 8px 18px;
    border-radius: var(--haven-radius);
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    transition: background var(--haven-transition), border-color var(--haven-transition),
      color var(--haven-transition), opacity var(--haven-transition);
  }

  .btn-delete {
    border: 1.5px solid var(--haven-danger);
    background: var(--haven-bg);
    color: var(--haven-danger);
  }

  .btn-delete:hover:not(:disabled) {
    background: var(--haven-danger);
    color: var(--haven-bg);
  }

  .btn-cancel {
    border: 1.5px solid var(--haven-border);
    background: var(--haven-bg);
    color: var(--haven-text-secondary);
  }

  .btn-cancel:hover:not(:disabled) {
    background: var(--haven-surface);
    border-color: var(--haven-text-muted);
    color: var(--haven-text);
  }

  .btn-primary {
    border: 1.5px solid var(--haven-primary);
    background: var(--haven-primary);
    color: var(--haven-bg);
  }

  .btn-primary:hover:not(:disabled) {
    background: var(--haven-primary-hover);
    border-color: var(--haven-primary-hover);
  }

  .btn-delete:disabled,
  .btn-cancel:disabled,
  .btn-primary:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
</style>
