<script lang="ts">
  import Router from 'svelte-spa-router';
  import AttendanceLiveTab from './tabs/AttendanceLiveTab.svelte';
  import EntryExitLogTab from './tabs/EntryExitLogTab.svelte';
  import ManualAttendanceTab from './tabs/ManualAttendanceTab.svelte';
  import RaiseHandTab from './tabs/RaiseHandTab.svelte';
  import BreakoutRoomsTab from './tabs/BreakoutRoomsTab.svelte';

  const routes = {
    '/status': AttendanceLiveTab,
    '/status/*': AttendanceLiveTab,
    '/manual-attendance': ManualAttendanceTab,
    '/entry-exit-log': EntryExitLogTab,
    '/raise-hand': RaiseHandTab,
    '/breakout-rooms': BreakoutRoomsTab,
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
