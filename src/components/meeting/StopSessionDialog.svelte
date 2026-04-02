<script lang="ts">
  import { pickText, uiLanguage } from '../../lib/i18n-core';
  import type { SessionRecord } from '../../lib/models';

  interface Props {
    isOpen: boolean;
    isLoading?: boolean;
    session?: SessionRecord;
    onConfirm: () => Promise<void>;
    onCancel: () => void;
  }

  let { isOpen = false, isLoading = false, session, onConfirm, onCancel }: Props =
    $props();

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  // Calculate session duration
  let durationMinutes = $derived.by(() => {
    if (!session?.startedAt) return 0;
    const start = new Date(session.startedAt).getTime();
    const end = Date.now();
    return Math.round((end - start) / 60000);
  });

  // Count events
  let eventCount = $derived.by(() => {
    if (!session) return 0;
    return (session.movementEvents?.length ?? 0) + (session.manualSnapshots?.length ?? 0);
  });

  let participantCount = $derived.by(() => {
    return session?.sessionParticipants?.length ?? 0;
  });

  async function handleConfirm() {
    try {
      await onConfirm();
    } catch (error) {
      console.error('Failed to stop session:', error);
      throw error;
    }
  }
</script>

{#if isOpen}
  <div class="stop-dialog-overlay" role="presentation" onmousedown={onCancel}>
    <div class="stop-dialog" role="alertdialog" aria-labelledby="stop-dialog-title" tabindex="-1" onmousedown={(e) => e.stopPropagation()}>
      <div class="stop-dialog-header">
        <h2 id="stop-dialog-title" class="stop-dialog-title">{t('停止当前考勤记录？', 'Stop Attendance Record?')}</h2>
      </div>

      <div class="stop-dialog-content">
        <p class="stop-dialog-message">
          {t(
            '停止后，当前记录将被保存并自动同步到设置端。',
            'Your recording will be saved and synced to the settings panel.'
          )}
        </p>

        {#if session}
          <div class="stop-dialog-summary">
            <div class="summary-row">
              <span class="summary-label">{t('时长', 'Duration')}</span>
              <span class="summary-value">{durationMinutes} {t('分钟', 'min')}</span>
            </div>
            <div class="summary-row">
              <span class="summary-label">{t('进出记录', 'Entry/Exit Events')}</span>
              <span class="summary-value">{eventCount}</span>
            </div>
            <div class="summary-row">
              <span class="summary-label">{t('参与者', 'Participants')}</span>
              <span class="summary-value">{participantCount}</span>
            </div>
          </div>
        {/if}

        <p class="stop-dialog-note">
          {t(
            '随时可点击开始按钮新建考勤记录。',
            'You can start a new attendance record anytime by clicking the start button.'
          )}
        </p>
      </div>

      <div class="stop-dialog-actions">
        <button
          type="button"
          class="stop-dialog-btn stop-dialog-btn-cancel"
          onclick={onCancel}
          disabled={isLoading}
        >
          {t('取消', 'Cancel')}
        </button>
        <button
          type="button"
          class="stop-dialog-btn stop-dialog-btn-danger"
          onclick={handleConfirm}
          disabled={isLoading}
        >
          {isLoading ? t('停止中…', 'Stopping...') : t('停止', 'Stop')}
        </button>
      </div>
    </div>
  </div>
{/if}

<style>
  .stop-dialog-overlay {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(26, 26, 46, 0.4);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 1000;
  }

  .stop-dialog {
    background: var(--haven-bg);
    border-radius: var(--haven-radius-lg);
    box-shadow: var(--haven-shadow-lg);
    max-width: 360px;
    width: 90%;
    padding: 24px;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .stop-dialog-header {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .stop-dialog-title {
    font-size: 18px;
    font-weight: 600;
    color: var(--haven-text);
    margin: 0;
    padding: 0;
  }

  .stop-dialog-content {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .stop-dialog-message {
    font-size: 14px;
    color: var(--haven-text-secondary);
    margin: 0;
    line-height: 1.5;
  }

  .stop-dialog-summary {
    background: var(--haven-bg);
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius);
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .summary-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 13px;
  }

  .summary-label {
    color: var(--haven-text-muted);
    font-weight: 500;
  }

  .summary-value {
    color: var(--haven-text);
    font-weight: 600;
  }

  .stop-dialog-note {
    font-size: 12px;
    color: var(--haven-text-muted);
    margin: 0;
    line-height: 1.4;
    font-style: italic;
  }

  .stop-dialog-actions {
    display: flex;
    gap: 8px;
    justify-content: flex-end;
  }

  .stop-dialog-btn {
    font-family: inherit;
    font-size: 14px;
    font-weight: 500;
    padding: 10px 20px;
    border-radius: var(--haven-radius);
    border: 1.5px solid;
    cursor: pointer;
    transition: all var(--haven-transition);
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 32px;
  }

  .stop-dialog-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
    pointer-events: none;
  }

  .stop-dialog-btn-cancel {
    background: var(--haven-bg);
    color: var(--haven-text-secondary);
    border-color: var(--haven-border);
  }

  .stop-dialog-btn-cancel:hover:not(:disabled) {
    background: var(--haven-surface);
  }

  .stop-dialog-btn-danger {
    background: var(--haven-danger);
    color: white;
    border-color: var(--haven-danger);
  }

  .stop-dialog-btn-danger:hover:not(:disabled) {
    background: #a31818;
  }

  .stop-dialog-btn:focus-visible {
    outline: 2px solid var(--haven-primary);
    outline-offset: 2px;
  }
</style>
