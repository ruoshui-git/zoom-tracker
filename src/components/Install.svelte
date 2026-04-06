<script lang="ts">
  import { getApp } from 'firebase/app';
  import {
    connectFunctionsEmulator,
    getFunctions,
    httpsCallable,
    type HttpsCallable,
  } from 'firebase/functions';
  import { APP_DISPLAY_NAME } from '../config/app-config';
  import LanguageToggle from './common/LanguageToggle.svelte';
  import { pickText, uiLanguage } from '../lib/i18n-core';

  // In production this must be the deployed install-api domain.
  // Override via VITE_INSTALL_API_URL when pointing at a different host (e.g. staging).
  // In local dev (NODE_ENV !== 'production') the emulator is connected below and this value is ignored.
  const installApiOrigin =
    import.meta.env.VITE_INSTALL_API_URL ?? 'https://install-api.attendflow.org';
  const functions = getFunctions(getApp(), installApiOrigin);
  const install: HttpsCallable<void, string> = httpsCallable(
    functions,
    'install'
  );

  if (import.meta.env.DEV)
    connectFunctionsEmulator(functions, 'localhost', 5001);

  // Files under /public are served from the site root in Vite builds.
  const INSTALL_ICON_SRC = '/icon-light.png';

  let isLoading = false;
  let errorMessage = '';

  const onClick = async () => {
    isLoading = true;
    errorMessage = '';
    try {
      const { data } = await install();
      const installURL = new URL(data);

      window.location.assign(installURL.href);
    } catch (e) {
      console.error(e);
      const reason = e instanceof Error ? e.message : String(e);
      errorMessage = t(`安装失败：${reason}`, `Install failed: ${reason}`);
      isLoading = false;
    }
  };

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }
</script>

<svelte:head>
  <title>{t('安装Zoom出勤助手', 'Install AttendFlow')}</title>
</svelte:head>

<div class="install-wrapper">
  <header class="install-header">
    <div class="install-branding">
      <div class="install-badge">{t('网页端入口', 'Web Entry')}</div>
      <h1>{t(APP_DISPLAY_NAME.zh, APP_DISPLAY_NAME.en)}</h1>
      <p class="install-subtitle">
        {t(
          '免费 Zoom 考勤追踪工具，支持本地存储、花名册匹配与可导出记录，便于复盘与汇报。',
          'Free Zoom attendance tracking with local-only storage, roster matching, and exportable records for reporting and review.'
        )}
      </p>
    </div>

    <div class="install-header-actions">
      <LanguageToggle />
    </div>
  </header>

  <section class="install-hero">
    <div class="install-copy">
      <h2>
        {t('先完成安装，再在 Zoom 中打开应用', 'Install first, then open the app in Zoom')}
      </h2>
      <p>
        {t(
          '此页面仅用于安装与首次进入。安装完成后，请在 Zoom 内打开应用开始使用。',
          'This page is for installation and first-time access. After installation, open the app inside Zoom to start using it.'
        )}
      </p>

      <div class="install-points" aria-label={t('安装说明', 'Install guidance')}>
        <div class="install-point">
          <span class="install-point-index">01</span>
          <span>{t('点击下方按钮开始 Zoom 安装流程。', 'Use the button below to start the Zoom installation flow.')}</span>
        </div>
        <div class="install-point">
          <span class="install-point-index">02</span>
          <span>{t('安装完成后，在 Zoom 中打开应用。', 'After installation, open the app inside Zoom.')}</span>
        </div>
        <div class="install-point">
          <span class="install-point-index">03</span>
          <span>{t('按需进行实时考勤、记录查看与导出。', 'Track attendance in real time, review records, and export when needed.')}</span>
        </div>
      </div>
    </div>

    <div class="install-card">
      <div class="install-card-eyebrow">{t('开始安装', 'Get Started')}</div>
      <img
        class="install-app-icon"
        src={INSTALL_ICON_SRC}
        alt={t(`${APP_DISPLAY_NAME.zh} 图标`, `${APP_DISPLAY_NAME.en} icon`)}
      />
      <button class="install" onclick={onClick} disabled={isLoading}>
        {#if isLoading}
          <span class="install-spinner" aria-hidden="true"></span>
          {t('安装中...', 'Installing...')}
        {:else}
          {t('安装 Zoom 应用', 'Install Zoom App')}
        {/if}
      </button>

      <p class="install-card-note">
        {#if isLoading}
          {t('请稍候，正在打开 Zoom 安装流程。', 'Please wait while the Zoom installation flow opens.')}
        {/if}
      </p>

      {#if errorMessage}
        <p class="error">{errorMessage}</p>
      {/if}

      <div class="install-links" aria-label={t('相关链接', 'Related links')}>
        <a
          class="install-link"
          href="https://docs.attendflow.org"
          target="_blank"
          rel="noopener noreferrer"
        >
          {t('查看用户指南', 'Open User Guide')}
        </a>
        <a
          class="install-link"
          href="https://www.attendflow.org"
          target="_blank"
          rel="noopener noreferrer"
        >
          {t('访问官网', 'Visit Website')}
        </a>
      </div>
    </div>
  </section>
</div>

<style>
  .install-wrapper {
    display: flex;
    flex-direction: column;
    /* min-height: 100vh; */
    gap: 2rem;
    max-width: 1100px;
    margin: 0 auto;
    padding: 2rem 1.25rem 3rem;
  }

  .install-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 1rem;
  }

  .install-branding {
    text-align: left;
  }

  .install-badge {
    display: inline-flex;
    align-items: center;
    min-height: 2rem;
    padding: 0.3rem 0.75rem;
    border-radius: var(--haven-radius-pill);
    background: var(--haven-primary-wash);
    color: var(--haven-primary);
    border: 1px solid rgba(30, 58, 95, 0.14);
    font-size: var(--haven-font-caption);
    font-weight: 700;
    letter-spacing: 0.03em;
  }

  .install-branding h1 {
    margin: 1rem 0 0;
    font-size: clamp(2rem, 1.5rem + 2vw, 3.4rem);
    line-height: 1.05;
    font-weight: 800;
    color: var(--haven-primary);
  }

  .install-subtitle {
    max-width: 42rem;
    margin: 0.85rem 0 0;
    color: var(--haven-text-secondary);
    text-align: left;
    font-size: 1.05rem;
  }

  .install-header-actions {
    display: flex;
    align-items: center;
    justify-content: flex-end;
  }

  .install-hero {
    display: grid;
    grid-template-columns: minmax(0, 1.15fr) minmax(18rem, 24rem);
    gap: 1.5rem;
    align-items: stretch;
  }

  .install-copy,
  .install-card {
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    box-shadow: var(--haven-shadow-md);
  }

  .install-copy {
    padding: 2rem;
    text-align: left;
    background:
      radial-gradient(circle at top right, rgba(3, 105, 161, 0.08), transparent 38%),
      linear-gradient(180deg, var(--haven-primary-wash), var(--haven-bg));
  }

  .install-copy h2 {
    margin: 0;
    font-size: clamp(1.5rem, 1.25rem + 0.9vw, 2.15rem);
    line-height: 1.15;
    font-weight: 800;
    color: var(--haven-text);
  }

  .install-copy p {
    margin: 1rem 0 0;
    color: var(--haven-text-secondary);
    text-align: left;
  }

  .install-points {
    display: grid;
    gap: 0.9rem;
    margin-top: 1.5rem;
  }

  .install-point {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 0.85rem;
    align-items: start;
    padding: 0.9rem 1rem;
    border-radius: var(--haven-radius);
    background: rgba(255, 255, 255, 0.84);
    border: 1px solid rgba(30, 58, 95, 0.1);
  }

  .install-point-index {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 2.5rem;
    min-height: 2.5rem;
    border-radius: var(--haven-radius-pill);
    background: var(--haven-primary);
    color: var(--haven-bg);
    font-size: 0.85rem;
    font-weight: 700;
    letter-spacing: 0.04em;
  }

  .install-card {
    display: flex;
    flex-direction: column;
    justify-content: center;
    padding: 1.6rem;
    background: var(--haven-bg);
  }

  .install-card-eyebrow {
    color: var(--haven-text-muted);
    font-size: var(--haven-font-caption);
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  .install-app-icon {
    width: 5rem;
    height: 5rem;
    object-fit: contain;
    margin: 0.75rem auto 0.25rem;
    filter: drop-shadow(0 6px 14px rgba(30, 58, 95, 0.18));
  }

  .install {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.65rem;
    width: 100%;
    min-height: 3.5rem;
    margin-top: 1rem;
    padding: 0.95rem 1.25rem;
    font-size: 1rem;
    font-weight: 700;
    background: var(--haven-primary);
    color: var(--haven-bg);
    border: none;
    border-radius: var(--haven-radius);
    cursor: pointer;
    transition:
      background var(--haven-transition),
      transform var(--haven-transition),
      box-shadow var(--haven-transition);
    box-shadow: var(--haven-shadow-sm);
  }

  .install:hover:not(:disabled) {
    background: var(--haven-primary-hover);
    transform: translateY(-1px);
    box-shadow: var(--haven-shadow-md);
  }

  .install:disabled {
    opacity: 0.7;
    cursor: not-allowed;
  }

  .install-spinner {
    width: 1rem;
    height: 1rem;
    border-radius: 999px;
    border: 2px solid rgba(255, 255, 255, 0.35);
    border-top-color: rgba(255, 255, 255, 0.95);
    animation: install-spin 0.85s linear infinite;
  }

  .install-card-note {
    margin: 0.9rem 0 0;
    color: var(--haven-text-secondary);
    font-size: 0.95rem;
    text-align: left;
  }

  .error {
    margin: 1rem 0 0;
    padding: 0.85rem 1rem;
    color: var(--haven-danger);
    background: var(--haven-danger-bg);
    border: 1px solid var(--haven-danger-border);
    border-radius: var(--haven-radius);
    font-size: 0.95rem;
    text-align: left;
  }

  .install-links {
    display: flex;
    gap: 0.75rem;
    flex-wrap: wrap;
    margin-top: 1rem;
  }

  .install-link {
    color: var(--haven-primary);
    font-size: 0.92rem;
    font-weight: 600;
    text-decoration: none;
  }

  .install-link:hover {
    text-decoration: underline;
  }

  @keyframes install-spin {
    to {
      transform: rotate(360deg);
    }
  }

  @media (max-width: 860px) {
    .install-header,
    .install-hero {
      grid-template-columns: 1fr;
      display: grid;
    }

    .install-header-actions {
      justify-content: flex-start;
    }
  }

  @media (max-width: 640px) {
    .install-wrapper {
      padding: 1.25rem 1rem 2rem;
      gap: 1.5rem;
    }

    .install-copy,
    .install-card {
      padding: 1.25rem;
    }
  }
</style>
