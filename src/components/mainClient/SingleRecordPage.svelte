<script lang="ts">
  import { liveQuery } from 'dexie';
  import { db } from '../../database/db';
  import { pickText, uiLanguage } from '../../lib/i18n';
  import SessionRecordDisplay from '../common/SessionRecordDisplay.svelte';

  let { params }: { params: { id: number } } = $props();

  let newSessionRecord = $derived.by(() =>
    liveQuery(async () => db.sessions.get(Number(params.id)))
  );

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }
</script>

{#if $newSessionRecord}
  <h3>{t('会议记录详情', 'Meeting Records Detail')} `ID = {params.id}`</h3>
  <SessionRecordDisplay session={$newSessionRecord} />
{:else}
  <h3>{t('记录详情', 'Record Detail')} `ID = {params.id}`</h3>
  <p>{t('未找到该会议记录。', 'This meeting record could not be found.')}</p>
{/if}
