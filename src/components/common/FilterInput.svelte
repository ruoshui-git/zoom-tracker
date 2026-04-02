<script lang="ts">
  import { pickText, uiLanguage } from '../../lib/i18n-core';

  let { filterName = $bindable() }: { filterName: string } = $props();

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }
</script>

<div>
  <label>
    {t('输入姓名或拼音以筛选名单', 'Type a name or pinyin to filter the list')}
    <input type="text" bind:value={filterName} />
  </label>
</div>

<style>
  div {
    margin: 2em 0;
  }
</style>
