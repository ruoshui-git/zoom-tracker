<script lang="ts">
  import { onMount } from 'svelte';
  import { push } from 'svelte-spa-router';
  import {
    exportTrayAttentionCount,
    exportTrayExpanded,
    exportTrayItemCount,
    showExportTray,
    collapseExportTray,
  } from '../../lib/export-queue';
  import { pickText, toggleUiLanguage, uiLanguage } from '../../lib/i18n';
  import { cleanupOrphanedActiveSessions } from '../../lib/repository';
  import {
    appActions,
    effectiveConnection,
    isSyncing,
    syncStatus,
  } from '../../stores/app-state';
  import MainClientRouter from './MainClientRouter.svelte';
  import Tooltip from '../common/Tooltip.svelte';

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  function toggleExportTrayFromHeader() {
    if ($exportTrayExpanded) {
      collapseExportTray();
      return;
    }

    showExportTray({ expanded: true });
  }

  let syncButtonTitle = $derived.by(() => {
    if ($syncStatus.state === 'sending' || $isSyncing) {
      return t('同步中…', 'Syncing…');
    }
    if ($syncStatus.state === 'sent') {
      return t('同步完成', 'Sync Complete');
    }
    if ($syncStatus.state === 'error') {
      return $syncStatus.errorCode === 'post_message_failed'
        ? t('同步失败，请重试', 'Sync failed. Try again.')
        : t('未连接，无法同步', 'Not connected. Unable to sync.');
    }
    return t('同步数据', 'Sync Data');
  });

  let exportTrayButtonTitle = $derived.by(() => {
    if ($exportTrayItemCount === 0) {
      return t('下载中心', 'Download Center');
    }

    return $exportTrayExpanded
      ? t('收起下载中心', 'Collapse download center')
      : t('展开下载中心', 'Expand download center');
  });

  let exportTrayBadgeLabel = $derived(
    $exportTrayAttentionCount > 9
      ? '9+'
      : String($exportTrayAttentionCount)
  );

  let connectionTooltip = $derived.by(() => {
    if ($effectiveConnection) {
      return t(
        '已连接到会议端。可以同步配置和会议数据。',
        'Connected to Meeting panel. Config and session data can sync.'
      );
    }
    return t(
      '未连接到会议端。请在 Zoom 会议中打开本应用。',
      'Not connected to Meeting panel. Open this app in a Zoom meeting.'
    );
  });

  // On mount, clean up any orphaned active sessions from previous crashes
  onMount(() => {
    void cleanupOrphanedActiveSessions();
  });

</script>

<section class="client-shell">
  <header class="client-toolbar">
    <div class="client-toolbar-copy">
      <h1>
        <button
          type="button"
          class="client-title-link"
          onclick={() => push('/client/')}
        >{t('Zoom 考勤追踪', 'Zoom Attendance Tracker')}</button>
      </h1>
    </div>

    <div class="client-toolbar-actions">
      <Tooltip content={exportTrayButtonTitle}>
        <button
          type="button"
          class="toolbar-icon-button toolbar-export-button"
          class:toolbar-export-button-active={$exportTrayItemCount > 0}
          aria-label={exportTrayButtonTitle}
          aria-pressed={$exportTrayExpanded}
          onclick={toggleExportTrayFromHeader}
        >
          <span aria-hidden="true">↓</span>
          {#if $exportTrayAttentionCount > 0}
            <span class="toolbar-export-badge">{exportTrayBadgeLabel}</span>
          {/if}
        </button>
      </Tooltip>

      <Tooltip content={connectionTooltip}>
        <span
          class="connection-pill"
          class:connection-pill-connected={$effectiveConnection}
          aria-label={$effectiveConnection
            ? t('已连接', 'Connected')
            : t('未连接', 'Disconnected')}
        >
          <span class="connection-dot"></span>
          <span class="connection-label">
            {$effectiveConnection
              ? t('已连接', 'Connected')
              : t('未连接', 'Disconnected')}
          </span>
        </span>
      </Tooltip>

      {#if $effectiveConnection}
        <Tooltip content={syncButtonTitle}>
          <button
            type="button"
            class="toolbar-icon-button"
            aria-label={syncButtonTitle}
            onclick={() => $appActions.triggerSync?.()}
            disabled={$isSyncing}
          >
            ⇅
          </button>
        </Tooltip>
      {/if}

      <Tooltip content={t('切换语言', 'Switch language')}>
        <button
          type="button"
          class="toolbar-icon-button toolbar-language-button"
          aria-label={t('切换语言', 'Switch language')}
          onclick={toggleUiLanguage}
        >
          {$uiLanguage === 'en' ? '中' : 'EN'}
        </button>
      </Tooltip>
    </div>
  </header>

  <div class="router-shell">
    <MainClientRouter />
  </div>
</section>

<style>
  .client-shell {
    width: 100%;
    box-sizing: border-box;
    text-align: left;
    min-width: 0;
    color: var(--haven-text);
    background: var(--haven-bg);
  }

  .client-toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding: 0.25rem 0 1rem;
    position: sticky;
    top: 0;
    z-index: 100;
    background: var(--haven-bg);
  }

  .client-toolbar-copy h1 {
    margin: 0;
    font-size: 24px;
    line-height: 1.2;
    font-weight: 700;
    color: var(--haven-text);
  }

  .client-title-link {
    all: unset;
    font: inherit;
    color: inherit;
    cursor: pointer;
    transition: color var(--haven-transition);
  }
  .client-title-link:hover {
    color: var(--haven-primary);
  }

  .client-toolbar-actions {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  .connection-pill {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    min-height: 2rem;
    padding: 0.35rem 0.75rem;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-pill);
    background: var(--haven-surface);
    color: var(--haven-text-muted);
    font-size: 14px;
    font-weight: 600;
  }

  .connection-pill-connected {
    color: var(--haven-success);
  }

  .connection-dot {
    width: 0.5rem;
    height: 0.5rem;
    border-radius: 50%;
    background: currentColor;
    flex-shrink: 0;
  }

  .connection-label {
    line-height: 1;
  }

  .toolbar-icon-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.75rem;
    height: 1.75rem;
    border: none;
    border-radius: var(--haven-radius-sm);
    background: transparent;
    color: var(--haven-primary);
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    transition:
      background var(--haven-transition),
      color var(--haven-transition);
  }

  .toolbar-icon-button:hover {
    background: var(--haven-primary-wash);
    color: var(--haven-primary-hover);
  }

  .toolbar-icon-button:disabled {
    opacity: 0.45;
    cursor: not-allowed;
    pointer-events: none;
  }

  .toolbar-language-button {
    font-size: 12px;
    letter-spacing: 0.02em;
  }

  .toolbar-export-button {
    position: relative;
    width: 2rem;
    height: 2rem;
    color: var(--haven-text-muted);
    flex-shrink: 0;
  }

  .toolbar-export-button-active {
    color: var(--haven-primary);
  }

  .toolbar-export-badge {
    position: absolute;
    top: 1px;
    right: 1px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 16px;
    height: 16px;
    padding: 0 4px;
    border-radius: 999px;
    background: var(--haven-danger);
    color: var(--haven-bg);
    font-size: 10px;
    font-weight: 700;
    line-height: 1;
  }

  .router-shell {
    width: 100%;
    min-width: 0;
  }

  @media (max-width: 720px) {
    .client-toolbar {
      align-items: flex-start;
      flex-direction: column;
    }

    .client-toolbar-actions {
      width: 100%;
      justify-content: flex-start;
    }
  }
</style>
