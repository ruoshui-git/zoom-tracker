<script lang="ts">
  import { fade } from 'svelte/transition';
  import Router from 'svelte-spa-router';
  import { wrap } from 'svelte-spa-router/wrap';
  import SurfaceLoader from '../common/SurfaceLoader.svelte';
  import ClientHomePage from './ClientHomePage.svelte';

  type ClientRouteLoaderParams = {
    badgeZh: string;
    badgeEn: string;
    titleZh: string;
    titleEn: string;
    descriptionZh: string;
    descriptionEn: string;
    compact?: boolean;
    showAppName?: boolean;
    showLanguageToggle?: boolean;
  };

  const recordsRouteLoaderParams: ClientRouteLoaderParams = {
    badgeZh: '载入中',
    badgeEn: 'Loading',
    titleZh: '正在载入记录页面',
    titleEn: 'Loading records page',
    descriptionZh: '正在载入记录页面资源。',
    descriptionEn: 'Loading records page resources.',
    compact: true,
    showAppName: false,
  };

  const configRouteLoaderParams: ClientRouteLoaderParams = {
    badgeZh: '载入中',
    badgeEn: 'Loading',
    titleZh: '正在载入配置页面',
    titleEn: 'Loading config page',
    descriptionZh: '正在载入配置页面资源。',
    descriptionEn: 'Loading config page resources.',
    compact: true,
    showAppName: false,
  };

  const settingsRouteLoaderParams: ClientRouteLoaderParams = {
    badgeZh: '载入中',
    badgeEn: 'Loading',
    titleZh: '正在载入设置页面',
    titleEn: 'Loading settings page',
    descriptionZh: '正在载入设置页面资源。',
    descriptionEn: 'Loading settings page resources.',
    compact: true,
    showAppName: false,
  };

  const designRouteLoaderParams: ClientRouteLoaderParams = {
    badgeZh: '载入中',
    badgeEn: 'Loading',
    titleZh: '正在载入设计页',
    titleEn: 'Loading design page',
    descriptionZh: '正在载入设计页面资源。',
    descriptionEn: 'Loading design page resources.',
    compact: true,
    showAppName: false,
  };

  let isRouteLoading = $state(false);
  let routeLoaderParams = $state<ClientRouteLoaderParams>(settingsRouteLoaderParams);

  function getLoaderParamsForRoute(route: string | null | undefined): ClientRouteLoaderParams {
    if (!route) {
      return settingsRouteLoaderParams;
    }
    if (route.startsWith('/meeting-records/')) {
      return recordsRouteLoaderParams;
    }
    if (route.startsWith('/config/')) {
      return configRouteLoaderParams;
    }
    if (route.startsWith('/design-system')) {
      return designRouteLoaderParams;
    }
    return settingsRouteLoaderParams;
  }

  function onRouteLoading(detail: any) {
    isRouteLoading = true;
    routeLoaderParams = getLoaderParamsForRoute(detail?.route);
  }

  function onRouteLoaded() {
    isRouteLoading = false;
  }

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
    '/config/groups': wrap({
      asyncComponent: () => import('./ConfigGroupsPage.svelte'),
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
  <Router prefix={'/client'} {routes} {onRouteLoading} {onRouteLoaded} />
  {#if isRouteLoading}
    <div class="main-client-router-loading" transition:fade={{ duration: 140 }}>
      <SurfaceLoader params={routeLoaderParams} />
    </div>
  {/if}
</div>

<style>
  .main-client-router {
    position: relative;
    flex: 1;
    width: 100%;
    min-height: 100%;
    min-width: 0;
    background: inherit;
  }

  .main-client-router-loading {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0.5rem 0;
    background: var(--haven-bg);
    z-index: 5;
  }
</style>
