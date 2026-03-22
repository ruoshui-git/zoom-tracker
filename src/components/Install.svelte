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

<p>
  {t(
    '目前只能在Zoom房间中使用此软件。',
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
