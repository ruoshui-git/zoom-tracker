<script lang="ts">
  import TrinityDesignDemo from '../../designDemo/pages/TrinityDesignDemo.svelte';
  import ClientSecondaryPage from './ClientSecondaryPage.svelte';
  import { DESIGN_DEMO_TABS } from './client-sections';
</script>

<ClientSecondaryPage
  titleZh="Trinity 设计系统"
  titleEn="Trinity Design System"
  summaryZh="Trinity 设计系统演示"
  summaryEn="Trinity Design System Demo"
  tabs={DESIGN_DEMO_TABS}
>
  <TrinityDesignDemo />
</ClientSecondaryPage>
