<script lang="ts">
  import ClientSecondaryPage from './ClientSecondaryPage.svelte';
  import RosterGroupsWorkspace from './RosterGroupsWorkspace.svelte';
  import { CONFIG_TABS } from './client-sections';
</script>

<ClientSecondaryPage
  titleZh="考勤配置"
  titleEn="Attendance Configuration"
  tabs={CONFIG_TABS}
>
  <RosterGroupsWorkspace />
</ClientSecondaryPage>
