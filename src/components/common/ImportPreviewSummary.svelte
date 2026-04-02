<script lang="ts">
  import { pickText, uiLanguage } from '../../lib/i18n-core';

  type ImportSummary = {
    totalRows: number;
    addCount: number;
    updateCount: number;
    deleteCount: number;
    rejectCount: number;
    warningCount: number;
    applicableCount?: number;
  };

  type Props = {
    summary: ImportSummary;
    warnings?: string[];
    showApplicableCount?: boolean;
  };

  let {
    summary,
    warnings = [],
    showApplicableCount = false,
  }: Props = $props();

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }
</script>

<div class="summary-grid">
  <article class="summary-card">
    <strong>{t('总行数', 'Total Rows')}</strong>
    <span>{summary.totalRows}</span>
  </article>
  <article class="summary-card good">
    <strong>{t('新增', 'Adds')}</strong>
    <span>{summary.addCount}</span>
  </article>
  <article class="summary-card info">
    <strong>{t('更新', 'Updates')}</strong>
    <span>{summary.updateCount}</span>
  </article>
  <article class="summary-card warn">
    <strong>{t('删除', 'Deletes')}</strong>
    <span>{summary.deleteCount}</span>
  </article>
  <article class="summary-card alert">
    <strong>{t('拒绝', 'Rejected')}</strong>
    <span>{summary.rejectCount}</span>
  </article>
  <article class="summary-card">
    <strong>{t('预警', 'Warnings')}</strong>
    <span>{summary.warningCount}</span>
  </article>
  {#if showApplicableCount}
    <article class="summary-card info">
      <strong>{t('可导入', 'Applicable')}</strong>
      <span>{summary.applicableCount ?? 0}</span>
    </article>
  {/if}
</div>

{#if warnings.length > 0}
  <ul class="warning-list">
    {#each warnings as warning}
      <li>{warning}</li>
    {/each}
  </ul>
{/if}

<style>
  .summary-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
    gap: 0.75rem;
  }

  .summary-card {
    display: flex;
    flex-direction: column;
    gap: 0.32rem;
    min-height: 4.5rem;
    padding: 0.9rem;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    background: var(--haven-surface);
    box-shadow: var(--haven-shadow-sm);
  }

  .summary-card strong {
    color: var(--haven-text-secondary);
    font-size: var(--haven-font-caption);
    font-weight: 600;
    letter-spacing: 0.02em;
  }

  .summary-card span {
    color: var(--haven-text);
    font-size: 1.25rem;
    font-weight: 700;
    line-height: 1.2;
  }

  .summary-card.good {
    border-color: var(--haven-success-border);
    background: var(--haven-success-bg);
  }

  .summary-card.warn {
    border-color: var(--haven-warning-border);
    background: var(--haven-warning-bg);
  }

  .summary-card.alert {
    border-color: var(--haven-danger-border);
    background: var(--haven-danger-bg);
  }

  .summary-card.info {
    border-color: var(--haven-info-border);
    background: var(--haven-info-bg);
  }

  .warning-list {
    margin: 0;
    padding-left: 1.15rem;
    color: var(--haven-warning);
    font-size: var(--haven-font-body-sm);
    line-height: 1.6;
  }
</style>
