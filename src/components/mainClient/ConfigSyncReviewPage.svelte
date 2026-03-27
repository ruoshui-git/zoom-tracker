<script lang="ts">
  import ClientSecondaryPage from './ClientSecondaryPage.svelte';
  import SyncReviewWorkspace from './SyncReviewWorkspace.svelte';
  import { CONFIG_TABS } from './client-sections';
</script>

<ClientSecondaryPage
  titleZh="考勤配置"
  titleEn="Attendance Configuration"
  summaryZh="查看并处理来自 Meeting Client 的同步冲突与待复核别名变更。"
  summaryEn="Review and resolve sync conflicts and pending alias changes from Meeting Client."
  tabs={CONFIG_TABS}
>
  <SyncReviewWorkspace />
</ClientSecondaryPage>
