<script lang="ts">
  import Router from 'svelte-spa-router';
  import { wrap } from 'svelte-spa-router/wrap';
  import ClientHomePage from './ClientHomePage.svelte';

  const routes: Record<string, any> = {
    '/': ClientHomePage,
    '/meeting-records/records': wrap({
      asyncComponent: () => import('./MeetingRecordsRecordsPage.svelte'),
    }),
    '/config/roster': wrap({
      asyncComponent: () => import('./ConfigRosterPage.svelte'),
    }),
    '/config/profiles': wrap({
      asyncComponent: () => import('./ConfigProfilesPage.svelte'),
    }),
    '/config/aliases': wrap({
      asyncComponent: () => import('./ConfigAliasesPage.svelte'),
    }),
    '/config/sync-review': wrap({
      asyncComponent: () => import('./ConfigSyncReviewPage.svelte'),
    }),
    '/settings': wrap({
      asyncComponent: () => import('./ClientSettingsPage.svelte'),
    }),
    '/*': ClientHomePage,
  };

  const showDesignSystem = import.meta.env.VITE_DISPLAY_DESIGN_DEMO === 'true';

  if (showDesignSystem) {
    routes['/design-system'] = wrap({
      asyncComponent: () => import('./DesignDemoOpus.svelte'),
    });
  }
</script>

<div class="main-client-router">
  <Router prefix={'/client'} {routes} />
</div>

<style>
  .main-client-router {
    width: 100%;
    min-width: 0;
    background: inherit;
  }
</style>
