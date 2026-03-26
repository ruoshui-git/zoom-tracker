<script lang="ts">
  import Router from 'svelte-spa-router';
  import ClientHomePage from './ClientHomePage.svelte';
  import ClientSettingsPage from './ClientSettingsPage.svelte';
  import ConfigAliasesPage from './ConfigAliasesPage.svelte';
  import ConfigProfilesPage from './ConfigProfilesPage.svelte';
  import ConfigRosterPage from './ConfigRosterPage.svelte';
  import MeetingRecordsAnalysisPage from './MeetingRecordsAnalysisPage.svelte';
  import MeetingRecordsRecordsPage from './MeetingRecordsRecordsPage.svelte';

  const routes = {
    '/': ClientHomePage,
    '/meeting-records/records': MeetingRecordsRecordsPage,
    '/meeting-records/analysis': MeetingRecordsAnalysisPage,
    '/config/roster': ConfigRosterPage,
    '/config/profiles': ConfigProfilesPage,
    '/config/aliases': ConfigAliasesPage,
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
