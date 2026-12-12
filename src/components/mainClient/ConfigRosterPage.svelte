<script lang="ts">
  import ClientSecondaryPage from './ClientSecondaryPage.svelte';
  import ConfigWorkspace from './ConfigWorkspace.svelte';
  import { CONFIG_TABS } from './client-sections';
</script>

<ClientSecondaryPage
  titleZh="考勤配置"
  titleEn="Attendance Configuration"
  summaryZh="管理花名册、分组、考勤配置和昵称匹配。"
  summaryEn="Manage the roster, groups, attendance profiles, and name matching."
  tabs={CONFIG_TABS}
>
  <ConfigWorkspace />
</ClientSecondaryPage>
