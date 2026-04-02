<script lang="ts">
  import { onMount, setContext } from 'svelte';
  import { push } from 'svelte-spa-router';
  import {
    exportTrayAttentionCount,
    exportTrayExpanded,
    exportTrayItemCount,
    showExportTray,
    collapseExportTray,
  } from '../../lib/export-queue';
  import { pickText, toggleUiLanguage, uiLanguage } from '../../lib/i18n-core';
  import { cleanupOrphanedActiveSessions } from '../../lib/repository';
  import {
    appActions,
    effectiveConnection,
    isSyncing,
    syncStatus,
  } from '../../stores/app-state';
  import { APP_DISPLAY_NAME } from '../../config/app-config';
  import { clientScale, CLIENT_SCALE_ZOOM } from '../../stores/client-scale';
  import MainClientRouter from './MainClientRouter.svelte';
  import Tooltip from '../common/Tooltip.svelte';
  import SyncButton from '../common/SyncButton.svelte';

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
        '连接正常。可在此页面继续查看与管理当前会话数据。',
        'Connection is healthy. You can continue reviewing and managing session data here.'
      );
    }
    return t(
      '未连接会议端。请在 Zoom 会议中打开本应用以建立连接。',
      'Not connected to Meeting panel. Open this app inside a Zoom meeting to connect.'
    );
  });

  // On mount, clean up any orphaned active sessions from previous crashes
  onMount(() => {
    void cleanupOrphanedActiveSessions();
  });

  // Reuse the shared tooltip scale context so body-portaled tooltips match the client zoom.
  setContext('meetingTooltipScale', () => CLIENT_SCALE_ZOOM[$clientScale]);
  setContext('uiScale', () => CLIENT_SCALE_ZOOM[$clientScale]);

</script>

<section
  class="client-shell"
  style={`--client-scale: ${CLIENT_SCALE_ZOOM[$clientScale]};`}
>
  <header class="client-toolbar">
    <div class="client-toolbar-copy">
      <h1>
        <button
          type="button"
          class="client-title-link"
          onclick={() => push('/client/')}
        >{t(APP_DISPLAY_NAME.zh, APP_DISPLAY_NAME.en)}</button>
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
            ? t('已连接会议端', 'Meeting connected')
            : t('未连接会议端', 'Meeting disconnected')}
        >
          <span class="connection-dot"></span>
          <span class="connection-label">
            {$effectiveConnection
              ? t('已连接会议端', 'Meeting connected')
              : t('未连接会议端', 'Meeting disconnected')}
          </span>
        </span>
      </Tooltip>

      {#if $effectiveConnection}
        <SyncButton
          syncStatus={$syncStatus}
          isSyncing={$isSyncing}
          onSync={async () => {
            await $appActions.triggerSync?.();
          }}
        />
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
    --client-scale: 1;
    display: flex;
    flex-direction: column;
    width: 100%;
    min-height: 100vh;
    box-sizing: border-box;
    text-align: left;
    min-width: 0;
    color: var(--haven-text);
    background: var(--haven-bg);
    zoom: var(--client-scale);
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
    flex: 1;
    display: flex;
    width: 100%;
    min-width: 0;
    min-height: 0;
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
