<script lang="ts">
  import { onMount } from 'svelte';
  import { pickText, uiLanguage } from '../../lib/i18n';
  import { sessionListQuery, cleanupOrphanedActiveSessions } from '../../lib/repository';
  import MainClientRouter from './MainClientRouter.svelte';
  let isZoom = $state(true);

  const sessionRecords = sessionListQuery;

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  // On mount, clean up any orphaned active sessions from previous crashes
  onMount(() => {
    void cleanupOrphanedActiveSessions();
  });

</script>

<section class="client-shell">
  <div class="router-shell">
    <MainClientRouter />
  </div>
</section>

<style>
  .client-shell {
    width: 100%;
    box-sizing: border-box;
    text-align: left;
    color: #1f2937;
    min-width: 712px;
  }

  .router-shell {
    width: 100%;
    min-width: 0;
  }
</style>
