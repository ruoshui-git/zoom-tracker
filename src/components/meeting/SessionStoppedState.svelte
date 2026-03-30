<script lang="ts">
  import { pickText, uiLanguage } from '../../lib/i18n';

  interface Props {
    isLoading?: boolean;
    onStartSession: () => Promise<void>;
  }

  let { isLoading = false, onStartSession }: Props = $props();

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  let isBusy = $state(false);

  async function handleStartClick() {
    isBusy = true;
    try {
      await onStartSession();
    } catch (error) {
      console.error('Failed to start session:', error);
      isBusy = false;
    }
  }
</script>

<div class="session-stopped-container">
  <div class="session-stopped-content">
    <h2 class="session-stopped-title">{t('考勤记录已停止', 'Attendance Session Stopped')}</h2>
    <p class="session-stopped-text">
      {t(
        '数据已保存并自动同步到设置面板。',
        'Your data has been saved and synced to the settings panel.'
      )}
    </p>
    <p class="session-stopped-text">
      {t(
        '点击下方按钮开始新的考勤记录。',
        'Click below to start a new attendance session.'
      )}
    </p>
    <button
      type="button"
      class="session-stopped-btn"
      onclick={handleStartClick}
      disabled={isBusy || isLoading}
    >
      {isBusy || isLoading ? t('启动中…', 'Starting...') : t('开始考勤', 'Start Attendance Session')}
    </button>
  </div>
</div>

<style>
  .session-stopped-container {
    display: flex;
    align-items: center;
    justify-content: center;
    flex: 1;
    padding: 20px 16px;
  }

  .session-stopped-content {
    max-width: 320px;
    text-align: center;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .session-stopped-title {
    font-size: 18px;
    font-weight: 600;
    color: var(--haven-text);
    margin: 0;
    padding: 0;
  }

  .session-stopped-text {
    font-size: 14px;
    line-height: 1.5;
    color: var(--haven-text-secondary);
    margin: 0;
    padding: 0;
  }

  .session-stopped-btn {
    font-family: inherit;
    font-size: 15px;
    font-weight: 600;
    padding: 12px 28px;
    border-radius: var(--haven-radius);
    border: none;
    background: var(--haven-success);
    color: white;
    cursor: pointer;
    transition: all var(--haven-transition);
    min-height: 40px;
    margin-top: 8px;
  }

  .session-stopped-btn:hover:not(:disabled) {
    background: #0f6d35;
  }

  .session-stopped-btn:focus-visible {
    outline: 2px solid var(--haven-primary);
    outline-offset: 2px;
  }

  .session-stopped-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
    pointer-events: none;
  }
</style>
