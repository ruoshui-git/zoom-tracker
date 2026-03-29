<script lang="ts">
  import CursorMeridianDesignDemo from '../../designDemo/pages/CursorMeridianDesignDemo.svelte';
  import ClientSecondaryPage from './ClientSecondaryPage.svelte';
  import { DESIGN_DEMO_TABS } from './client-sections';
</script>

<ClientSecondaryPage
  titleZh="Cursor Meridian 设计提案"
  titleEn="Cursor Meridian Design Proposal"
  summaryZh="Cursor 起草：18px 正文、靛青主色、10px/14px 圆角分层、单主按钮与无花哨动效。"
  summaryEn="Cursor draft: 18px body, indigo primary, 10px/14px radius layers, one primary action, no decorative motion."
  tabs={DESIGN_DEMO_TABS}
>
  <CursorMeridianDesignDemo />
</ClientSecondaryPage>
