<script lang="ts">
  import ClientSecondaryPage from './ClientSecondaryPage.svelte';
  import MeetingProfileWorkspace from './MeetingProfileWorkspace.svelte';
  import { CONFIG_TABS } from './client-sections';
</script>

<ClientSecondaryPage
  titleZh="考勤配置"
  titleEn="Attendance Configuration"
  summaryZh="管理花名册、会议配置和 Zoom 名称匹配。"
  summaryEn="Manage roster, meeting profiles, and Zoom name matching."
  tabs={CONFIG_TABS}
>
  <MeetingProfileWorkspace />
</ClientSecondaryPage>
