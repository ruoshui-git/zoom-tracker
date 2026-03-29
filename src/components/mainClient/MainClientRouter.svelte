<script lang="ts">
  import Router from 'svelte-spa-router';
  import ClientHomePage from './ClientHomePage.svelte';
  import ClientSettingsPage from './ClientSettingsPage.svelte';
  import ConfigAliasesPage from './ConfigAliasesPage.svelte';
  import ConfigProfilesPage from './ConfigProfilesPage.svelte';
  import ConfigRosterPage from './ConfigRosterPage.svelte';
  import ConfigSyncReviewPage from './ConfigSyncReviewPage.svelte';
  import MeetingRecordsRecordsPage from './MeetingRecordsRecordsPage.svelte';
  import DesignDemoPage from './DesignDemoPage.svelte';
  import DesignDemoGrok from './DesignDemoGrok.svelte';
  import DesignDemoQwen from './DesignDemoQwen.svelte';
  import DesignDemoClaudeComponent from './DesignDemoClaudeComponent.svelte';
  import DesignDemoCodex from './DesignDemoCodex.svelte';
  import DesignDemoTrinity from './DesignDemoTrinity.svelte';
  import DesignDemoMimo from './DesignDemoMimo.svelte';
  import DesignDemoCursorMeridian from './DesignDemoCursorMeridian.svelte';
  import DesignDemoOpus from './DesignDemoOpus.svelte';

  const routes = {
    '/': ClientHomePage,
    '/meeting-records/records': MeetingRecordsRecordsPage,
    '/config/roster': ConfigRosterPage,
    '/config/profiles': ConfigProfilesPage,
    '/config/aliases': ConfigAliasesPage,
    '/config/sync-review': ConfigSyncReviewPage,
    '/design-system': DesignDemoPage,
    '/design-system/grok': DesignDemoGrok,
    '/design-system/qwen': DesignDemoQwen,
    '/design-system/claude': DesignDemoClaudeComponent,
    '/design-system/codex': DesignDemoCodex,
    '/design-system/trinity': DesignDemoTrinity,
    '/design-system/mimo': DesignDemoMimo,
    '/design-system/meridian': DesignDemoCursorMeridian,
    '/design-system/opus': DesignDemoOpus,
    '/settings': ClientSettingsPage,
    '/*': ClientHomePage,
  };
</script>

<div class="main-client-router">
  <Router prefix={'/client'} {routes} />
</div>

<style>
  .main-client-router {
    width: 100%;
    min-width: 0;
  }
</style>
