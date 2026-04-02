<script lang="ts">
  import { pickText, uiLanguage } from '../lib/i18n-core';

  let { filterName = $bindable() }: { filterName: string } = $props();

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }
</script>

<label>
  {t('输入姓名或拼音以筛选名单', 'Type a name or pinyin to filter the list')} <br />
  <input type="text" bind:value={filterName} />
</label>
<br />

<!-- <Textfield
    variant="outlined"
    bind:value={filterName}
    label={t('输入姓名或拼音以筛选名单', 'Type a name or pinyin to filter the list')}
>
    <Icon class="material-icons" slot="leadingIcon">person</Icon>
</Textfield> -->
