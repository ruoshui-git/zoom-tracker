<script lang="ts">
  import AliasBatchWorkspace from './AliasBatchWorkspace.svelte';
  import ClientSecondaryPage from './ClientSecondaryPage.svelte';
  import { CONFIG_TABS } from './client-sections';
</script>

<ClientSecondaryPage
  titleZh="考勤配置"
  titleEn="Attendance Configuration"
  summaryZh="管理花名册、会议配置和 Zoom 名称匹配。"
  summaryEn="Manage roster, meeting profiles, and Zoom name matching."
  tabs={CONFIG_TABS}
>
  <AliasBatchWorkspace />
</ClientSecondaryPage>
