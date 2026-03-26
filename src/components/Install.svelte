<script lang="ts">
  import { getApp } from 'firebase/app';
  import {
    connectFunctionsEmulator,
    getFunctions,
    httpsCallable,
    type HttpsCallable,
  } from 'firebase/functions';
  import { pickText, uiLanguage } from '../lib/i18n';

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
  }

  .install {
    padding: 0.75rem 1.5rem;
    font-size: 1rem;
    font-weight: 500;
    background: linear-gradient(180deg, #0b5cab 0%, #094a8a 100%);
    color: #ffffff;
    border: 1px solid #094a8a;
    border-radius: 8px;
    cursor: pointer;
    transition: all 0.2s ease;
    box-shadow: 0 2px 4px rgba(11, 92, 171, 0.2);
  }

  .install:hover:not(:disabled) {
    background: linear-gradient(180deg, #0a4a8a 0%, #083d72 100%);
    box-shadow: 0 3px 6px rgba(11, 92, 171, 0.3);
    transform: translateY(-1px);
  }

  .install:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .error {
    color: #b42318;
    text-align: center;
  }
</style>
