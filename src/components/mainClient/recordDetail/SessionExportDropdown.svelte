<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { exportSessionArtifacts } from '../../../lib/repository';
  import { toast } from '../../../stores/toast';
  import { pickText, uiLanguage } from '../../../lib/i18n-core';

  type Props = {
    sessionId: number;
    disabled?: boolean;
  };

  let { sessionId, disabled = false }: Props = $props();

  let isOpen = $state(false);
  let isBusy = $state(false);
  let containerRef: HTMLDivElement | null = null;
  let alignLeft = $state(false);

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  function close() {
    isOpen = false;
  }

  function toggle() {
    if (disabled || isBusy) {
      return;
    }
    isOpen = !isOpen;
    if (isOpen) {
      queueMicrotask(() => {
        if (!containerRef) {
          return;
        }
        const rect = containerRef.getBoundingClientRect();
        const estimatedMenuWidth = 220;
        alignLeft = rect.right - estimatedMenuWidth < 8;
      });
    }
  }

  async function runExport(options: { includeJson?: boolean; includeSummaryCsv?: boolean; includeSnapshotCsv?: boolean }) {
    if (!sessionId || sessionId <= 0) {
      toast.error(t('导出失败：无效的考勤记录 ID。', 'Export failed: invalid attendance record ID.'));
      return;
    }

    isBusy = true;
    try {
      await exportSessionArtifacts(sessionId, {
        includeJson: options.includeJson ?? true,
        includeSummaryCsv: options.includeSummaryCsv ?? true,
        includeSnapshotCsv: options.includeSnapshotCsv ?? true,
      });
      toast.success(t('导出成功。', 'Export succeeded.'));
    } catch (error) {
      console.error(error);
      toast.error(`${t('导出失败：', 'Export failed: ')}${error instanceof Error ? error.message : String(error)}`);
    } finally {
      isBusy = false;
      close();
    }
  }

  function attachClickOutsideListener() {
    const onClick = (event: MouseEvent) => {
      if (!isOpen || !containerRef) return;
      const path = event.composedPath ? event.composedPath() : (event as any).path || [];
      if (!path.includes(containerRef)) {
        close();
      }
    };

    document.addEventListener('click', onClick);
    onDestroy(() => document.removeEventListener('click', onClick));
  }

  onMount(() => {
    attachClickOutsideListener();
  });
</script>

<div class="session-export-dropdown" bind:this={containerRef}>
  <button
    type="button"
    class="btn btn-secondary export-btn"
    onclick={toggle}
    disabled={disabled || isBusy}
    aria-haspopup="true"
    aria-expanded={isOpen}
  >
    {#if isBusy}
      <span class="spinner" aria-hidden="true"></span>
    {/if}
    {t('导出', 'Export')} ▾
  </button>

  {#if isOpen}
    <ul class="menu" class:menu-left={alignLeft} role="menu" aria-label={t('导出选项', 'Export options')}>
      <li>
        <button
          type="button"
          class="menu-item"
          onclick={() => runExport({ includeJson: true, includeSummaryCsv: true, includeSnapshotCsv: true })}
          role="menuitem"
        >
          {t('导出全部', 'Export All')}
        </button>
      </li>
      <li class="separator" aria-hidden="true"></li>
      <li>
        <button
          type="button"
          class="menu-item"
          onclick={() => runExport({ includeJson: true, includeSummaryCsv: false, includeSnapshotCsv: false })}
          role="menuitem"
        >
          {t('导出 JSON', 'Export JSON')}
        </button>
      </li>
      <li>
        <button
          type="button"
          class="menu-item"
          onclick={() => runExport({ includeJson: false, includeSummaryCsv: true, includeSnapshotCsv: false })}
          role="menuitem"
        >
          {t('导出汇总 CSV', 'Export Summary CSV')}
        </button>
      </li>
      <li>
        <button
          type="button"
          class="menu-item"
          onclick={() => runExport({ includeJson: false, includeSummaryCsv: false, includeSnapshotCsv: true })}
          role="menuitem"
        >
          {t('导出手动考勤记录 CSV', 'Export Manual Attendance Records CSV')}
        </button>
      </li>
    </ul>
  {/if}
</div>

<style>
  .session-export-dropdown {
    position: relative;
    display: inline-block;
  }

  .export-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 10px 18px;
    border: 1.5px solid var(--haven-border);
    border-radius: var(--haven-radius);
    background: var(--haven-bg);
    color: var(--haven-text);
    font-size: var(--haven-font-body-sm);
    font-weight: 600;
    cursor: pointer;
    transition: all var(--haven-transition);
  }

  .export-btn:hover:not(:disabled) {
    background: var(--haven-surface);
    border-color: #c8cad4;
  }

  .export-btn:focus-visible {
    outline: 2px solid var(--haven-primary);
    outline-offset: 2px;
  }

  .spinner {
    border: 2px solid transparent;
    border-top-color: var(--haven-text);
    border-radius: 50%;
    width: 14px;
    height: 14px;
    animation: spin 0.8s linear infinite;
  }

  @keyframes spin {
    from {
      transform: rotate(0deg);
    }
    to {
      transform: rotate(360deg);
    }
  }

  .menu {
    position: absolute;
    top: calc(100% + 8px);
    right: 0;
    min-width: 182px;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    box-shadow: var(--haven-shadow-md);
    background: var(--haven-bg);
    z-index: 20;
    padding: 6px 0;
    list-style: none;
    margin: 0;
    max-height: 256px;
    overflow: auto;
  }

  .menu-left {
    left: 0;
    right: auto;
  }

  .menu-item {
    width: 100%;
    border: none;
    background: transparent;
    text-align: left;
    padding: 12px 16px;
    color: var(--haven-text);
    cursor: pointer;
    font: inherit;
    font-size: var(--haven-font-body-sm);
  }

  .menu-item:hover,
  .menu-item:focus {
    background: var(--haven-primary-wash);
    outline: none;
  }

  .separator {
    height: 1px;
    margin: 4px 0;
    background: var(--haven-border);
  }
</style>
