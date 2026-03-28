<script lang="ts">
  import MimoDesignDemo from '../../designDemo/pages/MimoDesignDemo.svelte';
  import ClientSecondaryPage from './ClientSecondaryPage.svelte';
  import { DESIGN_DEMO_TABS } from './client-sections';
</script>

<ClientSecondaryPage
  titleZh="Mimo 设计系统"
  titleEn="Mimo Design System"
  summaryZh="简洁、专业、易读的视觉规范 - 橙色主题，大字体"
  summaryEn="Clean, professional, and readable visual standards - Orange theme, large fonts"
  tabs={DESIGN_DEMO_TABS}
>
  <MimoDesignDemo />
</ClientSecondaryPage>