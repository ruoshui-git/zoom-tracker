<script lang="ts">
  import { pickText, uiLanguage } from '../../lib/i18n';
  import Tooltip from './Tooltip.svelte';

  interface Props {
    syncStatus: { state: string; errorCode?: string };
    isSyncing: boolean;
    onSync?: () => Promise<void>;
  }

  let { syncStatus, isSyncing, onSync }: Props = $props();

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  async function handleSync(): Promise<void> {
    if (onSync) {
      await onSync();
    }
  }

  function getButtonLabel(): string {
    if (syncStatus.state === 'sending' || isSyncing) {
      return t('同步中…', 'Syncing…');
    }
    if (syncStatus.state === 'sent') {
      return t('同步完成', 'Sync Complete');
    }
    if (syncStatus.state === 'error') {
      return syncStatus.errorCode === 'post_message_failed'
        ? t('同步失败，请重试', 'Sync failed. Try again.')
        : t('未连接，无法同步', 'Not connected. Unable to sync.');
    }
    return t('同步数据', 'Sync Data');
  }

  function getIcon(): string {
    if (syncStatus.state === 'sending' || isSyncing) {
      return '⇅';
    }
    if (syncStatus.state === 'sent') {
      return '✓';
    }
    if (syncStatus.state === 'error') {
      return '⚠';
    }
    return '⇅';
  }

  function getButtonClass(): string {
    let classes = 'sync-button';
    if (syncStatus.state === 'sending' || isSyncing) {
      classes += ' sync-button-sending';
    } else if (syncStatus.state === 'sent') {
      classes += ' sync-button-sent';
    } else if (syncStatus.state === 'error') {
      classes += ' sync-button-error';
    }
    return classes;
  }
</script>

<Tooltip content={getButtonLabel()}>
  <button
    type="button"
    class={getButtonClass()}
    aria-label={getButtonLabel()}
    onclick={handleSync}
    disabled={isSyncing || syncStatus.state === 'sending'}
  >
    <span class="sync-icon">{getIcon()}</span>
  </button>
</Tooltip>

<style>
  .sync-button {
    width: 28px;
    height: 28px;
    border: none;
    border-radius: 50%;
    background: var(--haven-surface);
    color: var(--haven-text-secondary);
    font-size: 16px;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: all var(--haven-transition);
    flex-shrink: 0;
  }

  .sync-button:hover:not(:disabled) {
    background: var(--haven-primary-wash);
    color: var(--haven-primary);
  }

  .sync-button:focus-visible {
    outline: 2px solid var(--haven-primary);
    outline-offset: 2px;
  }

  .sync-button:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  /* Sending state - rotate animation */
  .sync-button-sending .sync-icon {
    display: inline-block;
    animation: rotate-smooth 1.5s linear infinite;
  }

  /* Sent state - success feedback */
  .sync-button-sent {
    background: var(--haven-success);
    color: white;
    transition: all var(--haven-transition);
  }

  .sync-button-sent:hover:not(:disabled) {
    background: var(--haven-success);
    opacity: 0.9;
  }

  /* Error state - error feedback */
  .sync-button-error {
    background: var(--haven-danger);
    color: white;
    transition: all var(--haven-transition);
  }

  .sync-button-error:hover:not(:disabled) {
    background: var(--haven-danger);
    opacity: 0.9;
  }

  .sync-icon {
    display: inline-block;
    line-height: 1;
  }

  @keyframes rotate-smooth {
    from {
      transform: rotate(0deg);
    }
    to {
      transform: rotate(360deg);
    }
  }
</style>
