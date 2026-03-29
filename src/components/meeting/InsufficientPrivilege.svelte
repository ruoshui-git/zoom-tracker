<script lang="ts">
  // setTimeout(() => {
  //     window.location.reload();
  // }, 1000);

  import { zoomSdkWrapper as zoomSdk } from '../../lib/zoom-sdk-wrapper';
  import { onMount } from 'svelte';
  import { pickText, uiLanguage } from '../../lib/i18n';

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
    '需要 Host 或 Co-Host 权限才能使用此功能。获得权限后请刷新重试。权限更改时，此页面会自动刷新。',
    'Host or Co-Host privileges are required for this app. Refresh after privileges are granted. This page will refresh automatically when your role changes.'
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
