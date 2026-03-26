<script lang="ts">
  import Router from 'svelte-spa-router';
  import AttendanceLiveTab from './tabs/AttendanceLiveTab.svelte';
  import EntryExitLogTab from './tabs/EntryExitLogTab.svelte';
  import ManualAttendanceTab from './tabs/ManualAttendanceTab.svelte';
  import OperationsTab from './tabs/OperationsTab.svelte';
  import RaiseHandTab from './tabs/RaiseHandTab.svelte';

  const routes = {
    '/status': AttendanceLiveTab,
    '/manual-attendance': ManualAttendanceTab,
    '/entry-exit-log': EntryExitLogTab,
    '/operations': OperationsTab,
    '/raise-hand': RaiseHandTab,
  };
</script>

<div class="meeting-tabs-router">
  <Router prefix={'/tracker'} {routes} />
</div>

<style>
  .meeting-tabs-router {
    width: 100%;
    min-width: 0;
  }
</style>
