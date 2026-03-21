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

<h3>前期记录详情 `ID = {params.id}`</h3>

{#if $newSessionRecord}
  <SessionRecordDisplay session={$newSessionRecord} />
{:else if $legacyRecord}
  <TrackerDataDisplay trackerData={$legacyRecord} />
{:else}
  <p>正在获取记录</p>
{/if}
