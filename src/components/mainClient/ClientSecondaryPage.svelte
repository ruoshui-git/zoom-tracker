<script lang="ts">
  import type { Snippet } from 'svelte';
  import { link } from 'svelte-spa-router';
  import active from 'svelte-spa-router/active';
  import { pickText, uiLanguage } from '../../lib/i18n';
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
  <div class="page-topbar">
    <a href="/client" class="back-button" use:link>
      ← {t('返回首页', 'Back')}
    </a>
  </div>

  <header class="page-header">
    <div>
      <h2>{t(titleZh, titleEn)}</h2>
      {#if summaryZh || summaryEn}
        <p>{t(summaryZh, summaryEn)}</p>
      {/if}
    </div>
  </header>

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
    {@render children?.()}
  </div>
</section>

<style>
  .secondary-page {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .page-topbar {
    display: flex;
    justify-content: flex-start;
  }

  .back-button {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.45rem 0.8rem;
    border: 1px solid #d6dfeb;
    border-radius: 999px;
    background: #ffffff;
    color: #0b5cab;
    text-decoration: none;
    font-weight: 500;
  }

  .page-header h2,
  .page-header p {
    margin: 0;
  }

  .page-header p {
    margin-top: 0.35rem;
    color: #667085;
  }

  .tab-nav {
    display: flex;
    gap: 0.6rem;
    flex-wrap: wrap;
  }

  .tab-link {
    display: inline-flex;
    align-items: center;
    min-height: 2.35rem;
    padding: 0.45rem 0.9rem;
    border-radius: 999px;
    border: 1px solid #d6dfeb;
    background: #ffffff;
    color: #0b5cab;
    text-decoration: none;
    font-weight: 500;
  }

  .page-content {
    min-width: 0;
  }

  :global(.tab-link.active) {
    background: #0b5cab;
    border-color: #0b5cab;
    color: #ffffff;
  }
</style>
