<script lang="ts">
  // setTimeout(() => {
  //     window.location.reload();
  // }, 1000);

  import { zoomSdkWrapper as zoomSdk } from '../../lib/zoom-sdk-wrapper';
  import { onMount } from 'svelte';
  import { pickText, uiLanguage } from '../../lib/i18n-core';

  onMount(() => {
    zoomSdk.onMyUserContextChange((e) => {
      if (e.role === 'host' || e.role === 'coHost') {
        window.location.reload();
      }
    });
  });

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }
</script>

<h2 class="error">
  {t(
    '此功能需要 Host 或 Co-Host 权限。获得权限后页面将自动刷新。',
    'Host or Co-Host privileges required. Page will auto-refresh when granted.'
  )}
</h2>

<style>
  .error {
    color: var(--haven-danger);
    font-size: 1rem;
    text-align: center;
    padding: 2rem;
  }
</style>
