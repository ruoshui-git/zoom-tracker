<script lang="ts">
  import type { Snippet } from 'svelte';
  import { link } from 'svelte-spa-router';
  import active from 'svelte-spa-router/active';
  import { pickText, uiLanguage } from '../../lib/i18n-core';
  import type { ClientSectionTab } from './client-sections';

  let {
    titleZh,
    titleEn,
    summaryZh = '',
    summaryEn = '',
    tabs = [],
    children,
  }: {
    titleZh: string;
    titleEn: string;
    summaryZh?: string;
    summaryEn?: string;
    tabs?: ClientSectionTab[];
    children?: Snippet;
  } = $props();

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }
</script>

<section class="secondary-page">
  <nav class="breadcrumb-bar" aria-label={t('面包屑导航', 'Breadcrumb Navigation')}>
    <a href="/client" class="breadcrumb-link" use:link>
      {t('首页', 'Home')}
    </a>
    <span class="breadcrumb-separator">/</span>
    <span class="breadcrumb-current">{t(titleZh, titleEn)}</span>
  </nav>

  {#if tabs.length > 1}
    <nav class="tab-nav" aria-label={t('页面标签', 'Page Tabs')}>
      {#each tabs as tab}
        <a href={tab.href} class="tab-link" use:link use:active>
          {t(tab.labelZh, tab.labelEn)}
        </a>
      {/each}
    </nav>
  {/if}

  <div class="page-content">
    {#if children}
      {@render children()}
    {/if}
  </div>
</section>

<style>
  .secondary-page {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .breadcrumb-bar {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.35rem;
    padding: 0.625rem 0;
    font-size: 14px;
    line-height: 1.4;
    position: sticky;
    top: 0;
    z-index: 90;
    background: var(--haven-bg);
  }

  .breadcrumb-link {
    color: var(--haven-primary);
    text-decoration: none;
  }

  .breadcrumb-link:hover {
    color: var(--haven-primary-hover);
    text-decoration: underline;
  }

  .breadcrumb-separator {
    color: var(--haven-text-muted);
  }

  .breadcrumb-current {
    color: var(--haven-text);
    font-weight: 600;
  }

  .tab-nav {
    display: flex;
    gap: 0.25rem;
    flex-wrap: wrap;
    align-items: flex-end;
    padding-bottom: 0.125rem;
    border-bottom: 1px solid var(--haven-border);
  }

  .tab-link {
    display: inline-flex;
    align-items: center;
    min-height: 2.5rem;
    padding: 0.625rem 1rem;
    margin-bottom: -1px;
    border-bottom: 2px solid transparent;
    background: var(--haven-bg);
    color: var(--haven-text-muted);
    text-decoration: none;
    font-size: 15px;
    font-weight: 500;
    transition: color var(--haven-transition);
  }

  .tab-link:hover {
    color: var(--haven-text-secondary);
  }

  .page-content {
    min-width: 0;
  }

  :global(.tab-link.active) {
    color: var(--haven-primary);
    border-bottom-color: var(--haven-primary);
    font-weight: 600;
  }
</style>
