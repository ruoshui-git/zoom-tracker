<script lang="ts">
  import ArchiveAnalyticsWorkspace from './ArchiveAnalyticsWorkspace.svelte';
  import ClientSecondaryPage from './ClientSecondaryPage.svelte';
  import { MEETING_RECORD_TABS } from './client-sections';
</script>

<ClientSecondaryPage
  titleZh="考勤记录"
  titleEn="Attendance Records"
  summaryZh="按会次和参与者视角查看归档分析结果。"
  summaryEn="Review archive analytics by session and by participant."
  tabs={MEETING_RECORD_TABS}
>
  <ArchiveAnalyticsWorkspace />
</ClientSecondaryPage>
