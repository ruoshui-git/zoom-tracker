<script lang="ts">
  import OpusDesignDemo from '../../designDemo/pages/OpusDesignDemo.svelte';
  import ClientSecondaryPage from './ClientSecondaryPage.svelte';
  import { DESIGN_DEMO_TABS } from './client-sections';
</script>

<ClientSecondaryPage
  titleZh="Opus 设计系统"
  titleEn="Opus Design System"
  summaryZh="Claude Opus 设计系统演示 — 沉稳权威，18px 字体 + 10px 圆角 + 深海蓝"
  summaryEn="Claude Opus Design System — Calm Authority. 18px fonts + 10px radius + deep navy"
  tabs={DESIGN_DEMO_TABS}
>
  <OpusDesignDemo />
</ClientSecondaryPage>
