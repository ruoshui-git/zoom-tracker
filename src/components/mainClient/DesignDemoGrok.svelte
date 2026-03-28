<script lang="ts">
  import GrokDesignDemo from '../../designDemo/pages/GrokDesignDemo.svelte';
  import ClientSecondaryPage from './ClientSecondaryPage.svelte';
  import { DESIGN_DEMO_TABS } from './client-sections';
</script>

<ClientSecondaryPage
  titleZh="Grok 设计系统"
  titleEn="Grok Design System"
  summaryZh="Grok 设计系统演示"
  summaryEn="Grok Design System Demo"
  tabs={DESIGN_DEMO_TABS}
>
  <GrokDesignDemo />
</ClientSecondaryPage>
