<script lang="ts">
  import { liveQuery } from 'dexie';
  import { db } from '../../database/db';
  import SessionRecordDisplay from '../common/SessionRecordDisplay.svelte';

  let { params }: { params: { id: number } } = $props();

  let newSessionRecord = $derived.by(() =>
    liveQuery(async () => db.sessions.get(Number(params.id)))
  );
</script>

{#if $newSessionRecord}
  <h3>会话档案详情 `ID = {params.id}`</h3>
  <SessionRecordDisplay session={$newSessionRecord} />
{:else}
  <h3>记录详情 `ID = {params.id}`</h3>
  <p>未找到该会话档案。</p>
{/if}
