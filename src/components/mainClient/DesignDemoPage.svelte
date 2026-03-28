<script lang="ts">
  import ClientSecondaryPage from './ClientSecondaryPage.svelte';
  import { DESIGN_DEMO_TABS } from './client-sections';
</script>

<ClientSecondaryPage
  titleZh="设计系统演示"
  titleEn="Design System Demos"
  summaryZh="比较不同 AI 助手设计的一致性样式系统"
  summaryEn="Compare consistent styling systems from different AI assistants"
  tabs={DESIGN_DEMO_TABS}
/>
