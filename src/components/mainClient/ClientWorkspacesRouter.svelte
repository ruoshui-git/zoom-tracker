<script lang="ts">
  import Router from 'svelte-spa-router';
  import AliasBatchWorkspace from './AliasBatchWorkspace.svelte';
  import ArchiveAnalyticsWorkspace from './ArchiveAnalyticsWorkspace.svelte';
  import ArchiveHistoryWorkspace from './ArchiveHistoryWorkspace.svelte';
  import ConfigWorkspace from './ConfigWorkspace.svelte';
  import ExportCenterWorkspace from './ExportCenterWorkspace.svelte';

  const routes = {
    '/config': ConfigWorkspace,
    '/aliases': AliasBatchWorkspace,
    '/archive': ArchiveHistoryWorkspace,
    '/analytics': ArchiveAnalyticsWorkspace,
    '/export': ExportCenterWorkspace,
  };
</script>

<div class="client-workspaces-router">
  <Router prefix={'/client/workspaces'} {routes} />
</div>

<style>
  .client-workspaces-router {
    width: 100%;
    min-width: 0;
  }
</style>
