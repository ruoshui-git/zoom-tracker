<script lang="ts">
  import QwenDesignDemo from '../../designDemo/pages/QwenDesignDemo.svelte';
  import ClientSecondaryPage from './ClientSecondaryPage.svelte';
  import { DESIGN_DEMO_TABS } from './client-sections';
</script>

<ClientSecondaryPage
  titleZh="Qwen 设计系统"
  titleEn="Qwen Design System"
  summaryZh="Qwen 设计系统演示 - 大字体、专业简洁、一致性"
  summaryEn="Qwen Design System Demo - Large fonts, professional, consistent"
  tabs={DESIGN_DEMO_TABS}
>
  <QwenDesignDemo />
</ClientSecondaryPage>
