<script lang="ts">
  import { getApp } from 'firebase/app';
  import {
    connectFunctionsEmulator,
    getFunctions,
    httpsCallable,
    type HttpsCallable,
  } from 'firebase/functions';
  import { pickText, uiLanguage } from '../lib/i18n-core';

  const functions = getFunctions(getApp());
  const install: HttpsCallable<void, string> = httpsCallable(
    functions,
    'install'
  );

  if (process.env.NODE_ENV !== 'production')
    connectFunctionsEmulator(functions, 'localhost', 5001);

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

<div class="install-wrapper">
  <p>
    {t(
      '目前只能在 Zoom 房间中使用此软件。',
      'This app can only be used inside a Zoom meeting.'
    )}
  </p>
  <button class="install" onclick={onClick} disabled={isLoading}>
    {#if isLoading}
      {t('安装中...', 'Installing...')}
    {:else}
      {t('点此安装', 'Install App')}
    {/if}
  </button>
  {#if isLoading}
    <p>{t('请稍候，正在安装...', 'Please wait, installing...')}</p>
  {/if}
  {#if errorMessage}
    <p class="error">{errorMessage}</p>
  {/if}
</div>

<style>
  .install-wrapper {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-height: 60vh;
    gap: 1rem;
    max-width: 480px;
    margin: 0 auto;
    padding: 0 24px;
  }

  .install {
    padding: 10px 28px;
    font-size: 1rem;
    font-weight: 600;
    background: var(--haven-primary);
    color: var(--haven-bg);
    border: none;
    border-radius: var(--haven-radius);
    cursor: pointer;
    transition: background var(--haven-transition);
    box-shadow: var(--haven-shadow-sm);
  }

  .install:hover:not(:disabled) {
    background: var(--haven-primary-hover);
  }

  .install:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .error {
    color: var(--haven-danger);
    font-size: 0.9rem;
    text-align: center;
  }

  p {
    color: var(--haven-text-secondary);
    font-size: 1rem;
    text-align: center;
  }
</style>
