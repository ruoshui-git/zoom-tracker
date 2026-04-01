<script lang="ts">
  import ClientSecondaryPage from './ClientSecondaryPage.svelte';
  import MeetingProfileWorkspace from './MeetingProfileWorkspace.svelte';
  import { CONFIG_TABS } from './client-sections';
</script>

<ClientSecondaryPage
  titleZh="考勤配置"
  titleEn="Attendance Configuration"
  summaryZh="管理花名册、考勤配置和昵称匹配。"
  summaryEn="Manage roster, attendance profiles, and name matching."
  tabs={CONFIG_TABS}
>
  <MeetingProfileWorkspace />
</ClientSecondaryPage>
