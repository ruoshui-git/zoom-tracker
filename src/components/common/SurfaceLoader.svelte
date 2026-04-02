<script lang="ts">
  import { fade } from 'svelte/transition';
  import LanguageToggle from './LanguageToggle.svelte';
  import { APP_DISPLAY_NAME } from '../../config/app-config';
  import { pickText, uiLanguage } from '../../lib/i18n-core';

  type LoaderParams = {
    badgeZh?: string;
    badgeEn?: string;
    titleZh?: string;
    titleEn?: string;
    descriptionZh?: string;
    descriptionEn?: string;
    compact?: boolean;
    showAppName?: boolean;
    showLanguageToggle?: boolean;
    tone?: 'default' | 'install' | 'meeting';
  };

  export let params: LoaderParams = {};

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  $: compact = params.compact ?? false;
  $: showAppName = params.showAppName ?? true;
  $: showLanguageToggle = params.showLanguageToggle ?? false;
  $: tone = params.tone ?? 'default';
  $: badgeText = params.badgeZh && params.badgeEn ? t(params.badgeZh, params.badgeEn) : '';
  $: titleText = t(
    params.titleZh ?? `正在载入${APP_DISPLAY_NAME.zh}`,
    params.titleEn ?? `Loading ${APP_DISPLAY_NAME.en}`
  );
  $: descriptionText = t(
    params.descriptionZh ?? '正在获取当前环境与页面资源，请稍等。',
    params.descriptionEn ?? 'Loading runtime context and page resources. Please wait.'
  );
</script>

<section
  class="surface-loader"
  class:surface-loader-compact={compact}
  class:surface-loader-install={tone === 'install'}
  class:surface-loader-meeting={tone === 'meeting'}
  transition:fade={{ duration: 150 }}
  aria-live="polite"
>
  <div class="surface-loader-panel">
    {#if badgeText}
      <div class="surface-loader-badge">{badgeText}</div>
    {/if}

    {#if showAppName}
      <div class="surface-loader-app-name">
        {t(APP_DISPLAY_NAME.zh, APP_DISPLAY_NAME.en)}
      </div>
    {/if}

    <div class="surface-loader-spinner" aria-hidden="true"></div>

    <h2 class="surface-loader-title">{titleText}</h2>
    <p class="surface-loader-description">{descriptionText}</p>

    {#if showLanguageToggle}
      <div class="surface-loader-language-toggle">
        <LanguageToggle />
      </div>
    {/if}
  </div>
</section>

<style>
  .surface-loader {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    min-height: min(68vh, 36rem);
    padding: 1.5rem;
    color: var(--haven-text);
  }

  .surface-loader-panel {
    width: min(100%, 36rem);
    padding: 2rem 1.5rem;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    background:
      radial-gradient(circle at top right, rgba(3, 105, 161, 0.09), transparent 42%),
      linear-gradient(180deg, var(--haven-primary-wash), var(--haven-bg));
    box-shadow: var(--haven-shadow-md);
    text-align: center;
  }

  .surface-loader-install .surface-loader-panel {
    background:
      radial-gradient(circle at top right, rgba(30, 58, 95, 0.14), transparent 42%),
      linear-gradient(180deg, var(--haven-primary-wash), var(--haven-bg));
  }

  .surface-loader-meeting .surface-loader-panel {
    background:
      radial-gradient(circle at top right, rgba(180, 83, 9, 0.12), transparent 40%),
      linear-gradient(180deg, var(--haven-warning-bg), var(--haven-bg));
  }

  .surface-loader-compact {
    min-height: 14rem;
    padding: 0;
  }

  .surface-loader-compact .surface-loader-panel {
    width: min(100%, 30rem);
    padding: 1.5rem 1.25rem;
  }

  .surface-loader-badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 2rem;
    padding: 0.35rem 0.8rem;
    margin-bottom: 0.9rem;
    border-radius: var(--haven-radius-pill);
    background: rgba(255, 255, 255, 0.82);
    border: 1px solid var(--haven-border);
    color: var(--haven-primary);
    font-size: var(--haven-font-caption);
    font-weight: 700;
    letter-spacing: 0.03em;
  }

  .surface-loader-app-name {
    font-size: clamp(1.1rem, 1rem + 0.8vw, 1.55rem);
    font-weight: 800;
    line-height: 1.2;
    color: var(--haven-primary);
    margin-bottom: 1rem;
  }

  .surface-loader-spinner {
    width: 3rem;
    height: 3rem;
    margin: 0 auto 1rem;
    border-radius: 999px;
    border: 4px solid rgba(30, 58, 95, 0.14);
    border-top-color: var(--haven-primary);
    animation: surface-loader-spin 0.9s linear infinite;
  }

  .surface-loader-title {
    margin: 0;
    font-size: clamp(1.35rem, 1.1rem + 1vw, 1.9rem);
    line-height: 1.2;
    font-weight: 800;
    color: var(--haven-text);
  }

  .surface-loader-description {
    margin: 0.8rem auto 0;
    max-width: 28rem;
    color: var(--haven-text-secondary);
    font-size: 1rem;
    line-height: 1.65;
  }

  .surface-loader-language-toggle {
    margin-top: 1.1rem;
    display: flex;
    justify-content: center;
  }

  @keyframes surface-loader-spin {
    to {
      transform: rotate(360deg);
    }
  }
</style>