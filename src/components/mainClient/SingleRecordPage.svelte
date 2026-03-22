<script lang="ts">
  import { liveQuery } from 'dexie';
  import { db } from '../../database/db';
  import SessionRecordDisplay from '../common/SessionRecordDisplay.svelte';
  import TrackerDataDisplay from '../common/TrackerDataDisplay.svelte';

  let { params }: { params: { id: number } } = $props();

  let newSessionRecord = $derived.by(() =>
    liveQuery(async () => db.sessions.get(Number(params.id)))
  );
  let legacyRecord = $derived.by(() =>
    liveQuery(async () => db.trackerDataTb.get(Number(params.id)))
  );
</script>

{#if $newSessionRecord}
  <h3>会话档案详情 `ID = {params.id}`</h3>
  <SessionRecordDisplay session={$newSessionRecord} />
{:else if $legacyRecord}
  <h3>旧格式记录详情 `ID = {params.id}`</h3>
  <TrackerDataDisplay trackerData={$legacyRecord} />
{:else}
  <h3>记录详情 `ID = {params.id}`</h3>
  <p>正在获取记录</p>
{/if}
