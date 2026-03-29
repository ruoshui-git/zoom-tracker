<script lang="ts">
  import CodexDesignDemo from '../../designDemo/pages/CodexDesignDemo.svelte';
  import ClientSecondaryPage from './ClientSecondaryPage.svelte';
  import { DESIGN_DEMO_TABS } from './client-sections';
</script>

<ClientSecondaryPage
  titleZh="Codex Atlas 设计提案"
  titleEn="Codex Atlas Design Proposal"
  summaryZh="Codex 提出的统一视觉方案：更大的字体、清晰层级、稳定专业的运营后台风格。"
  summaryEn="Codex's unified visual proposal: larger type, clearer hierarchy, and a stable professional operations UI."
  tabs={DESIGN_DEMO_TABS}
>
  <CodexDesignDemo />
</ClientSecondaryPage>
