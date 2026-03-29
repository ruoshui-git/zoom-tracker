<script lang="ts">
  import ClaudeDesignDemo from '../../designDemo/pages/ClaudeDesignDemo.svelte';
  import ClientSecondaryPage from './ClientSecondaryPage.svelte';
  import { DESIGN_DEMO_TABS } from './client-sections';
</script>

<ClientSecondaryPage
  titleZh="Claude 设计系统"
  titleEn="Claude Design System"
  summaryZh="Claude 设计系统演示 - 专业、简洁、零花哨，18px 字体 + 8px 圆角"
  summaryEn="Claude Design System Demo - Professional, clean, zero decorative animations. 18px fonts + 8px radius"
  tabs={DESIGN_DEMO_TABS}
>
  <ClaudeDesignDemo />
</ClientSecondaryPage>
