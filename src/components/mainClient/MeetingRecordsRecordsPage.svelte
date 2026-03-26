<script lang="ts">
  import ClientSecondaryPage from './ClientSecondaryPage.svelte';
  import MeetingRecordsWorkspace from './MeetingRecordsWorkspace.svelte';
  import { MEETING_RECORD_TABS } from './client-sections';
</script>

<ClientSecondaryPage
  titleZh="会议记录"
  titleEn="Meeting Records"
  summaryZh="查看保存的会议记录、导入 JSON，并在当前页面内打开记录详情。"
  summaryEn="Review saved records, import JSON, and open record detail within this page."
  tabs={MEETING_RECORD_TABS}
>
  <MeetingRecordsWorkspace />
</ClientSecondaryPage>
