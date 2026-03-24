<script lang="ts">
  import Router from 'svelte-spa-router';
  import AliasBatchWorkspace from './AliasBatchWorkspace.svelte';
  import ArchiveAnalyticsWorkspace from './ArchiveAnalyticsWorkspace.svelte';
  import ConfigWorkspace from './ConfigWorkspace.svelte';
  import MeetingProfileWorkspace from './MeetingProfileWorkspace.svelte';

  const routes = {
    '/config': ConfigWorkspace,
    '/profiles': MeetingProfileWorkspace,
    '/aliases': AliasBatchWorkspace,
    '/analytics': ArchiveAnalyticsWorkspace,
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
