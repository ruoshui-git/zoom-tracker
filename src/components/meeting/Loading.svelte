<script lang="ts">
  import { pickText, uiLanguage } from '../../lib/i18n-core';

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }
</script>

<h2 class="loading">{t('正在获取当前用户权限。请稍等……', 'Checking current Zoom privileges. Please wait...')}</h2>

<style>
    .loading {
        color: var(--haven-warning);
        font-size: 1rem;
        text-align: center;
        padding: 2rem;
    }
</style>
