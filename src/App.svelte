<script lang="ts">
  import zoomSdk from '@zoom/appssdk';

  import Router, { replace } from 'svelte-spa-router';

  import { onMount } from 'svelte';
  import LanguageToggle from './components/common/LanguageToggle.svelte';
  import { userRole } from './stores/zoom';
  import { pickText, uiLanguage } from './lib/i18n';
  import Meeting from './components/meeting/Meeting.svelte';
  import Install from './components/Install.svelte';
  import Client from './components/mainClient/Client.svelte';
  import ExportTray from './components/common/ExportTray.svelte';

  let context = $state<string | undefined>(undefined);
  // When isZoom === undefined, zoomSdk hasn't loaded yet! Don't set this value to `false` by default.
  let isZoom = $state<boolean | undefined>(undefined);
  let isMainClient = $state(false);
  onMount(async () => {
    try {
      const configResponse = await zoomSdk.config({
        size: { width: 480, height: 360 },
        capabilities: [
          'openUrl',
          'getRunningContext',
          'getMeetingContext',
          'getMeetingParticipants',
          'getUserContext',
          'getMeetingUUID',
          'connect',
          'postMessage',
          'getWaitingRoomState',
          'setWaitingRoomState',
          'putParticipantToWaitingRoom',
          'admitParticipantFromWaitingRoom',
          'getWaitingRoomParticipants',

          'onParticipantChange',
          'onConnect',
          'onMessage',
          'onMyUserContextChange',
          'onIncomingParticipantAudioChange',
          'onWaitingRoomParticipantJoin',
          'onWaitingRoomParticipantLeave',
        ],
      });
      isZoom = true;

      context = configResponse.runningContext;
      console.debug('Zoom JS SDK Configuration', configResponse);

      isMainClient = context === 'inMainClient';
      if (isMainClient) {
        replace('/client');
      } else if (isZoom) {
        const userContextRes = await zoomSdk.getUserContext();
        userRole.set(userContextRes.role);
        // zoomSdk.onMyUserContextChange((e) => {
        //   if (e.role === 'host' || e.role === 'coHost') {
        //     window.location.reload();
        //   }
        // });
        replace('/tracker');
      }
    } catch (e) {
      isZoom = false;
      console.error(e);
    }
  });

  $effect(() => {
    console.log(`Context: ${context}`);
  });

  const routes = {
    '/tracker/': Meeting,
    '/tracker/*': Meeting,
    '/client/': Client,
    '/client/*': Client,
    '/*': Install,
  };

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }
</script>

<main>
  <div class="app-header">
    <h1>{t('Zoom考勤', 'Zoom Attendance')}</h1>
    <LanguageToggle />
  </div>

  <ExportTray />

  {#if isZoom !== undefined}
    <Router {routes} />
  {:else}
    <p>{t('正在获取环境信息。请稍等……', 'Loading Zoom runtime context. Please wait...')}</p>
  {/if}
</main>

<style>
  main {
    text-align: center;
    padding: 10px;
  }

  .app-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 1rem;
    margin-bottom: 1rem;
  }

  .app-header h1 {
    margin: 0;
    text-align: left;
  }
</style>
