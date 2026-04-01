<script lang="ts">
  import ClientSecondaryPage from './ClientSecondaryPage.svelte';
  import SyncReviewWorkspace from './SyncReviewWorkspace.svelte';
  import { CONFIG_TABS } from './client-sections';
</script>

<ClientSecondaryPage
  titleZh="考勤配置"
  titleEn="Attendance Configuration"
  summaryZh="查看并处理来自会议端的同步冲突与待复核昵称匹配变更。"
  summaryEn="Review and resolve sync conflicts and pending name matching changes from Meeting panel."
  tabs={CONFIG_TABS}
>
  <SyncReviewWorkspace />
</ClientSecondaryPage>
