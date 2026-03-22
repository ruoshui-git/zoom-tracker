<script lang="ts">
  import { DateTime } from 'luxon';
  import type { ITrackerAppData } from '../../stores/zoom';
  import EntranceHistoryDisplay from './EntranceHistoryDisplay.svelte';
  import RosterRecordsDisplay from './RosterRecordsDisplay.svelte';

  let { trackerData }: { trackerData: ITrackerAppData | undefined | null } = $props();

  let startTime = $derived.by(() =>
    trackerData ? DateTime.fromISO(trackerData.startTime) : undefined
  );
  let endTime = $derived.by(() =>
    trackerData?.endTime ? DateTime.fromISO(trackerData.endTime) : undefined
  );
</script>

<section class="legacy-session-detail">
  <h2>旧格式兼容记录</h2>

  {#if trackerData}
    <p class="legacy-copy">
      该记录来自旧版 `trackerData` 流程，仅保留进出历史和名单快照查看。开麦时间线已从主要产品流程中移除。
    </p>

    <div class="summary-grid">
      <div class="summary-card">
        <strong>开始时间</strong>
        <span>{startTime?.toFormat('yyyy-LL-dd HH:mm:ss') ?? '无开始时间'}</span>
      </div>
      <div class="summary-card">
        <strong>结束时间</strong>
        <span>{endTime?.toFormat('yyyy-LL-dd HH:mm:ss') ?? '暂未结束'}</span>
      </div>
      <div class="summary-card">
        <strong>名单快照数</strong>
        <span>{trackerData.rosterRecords.length}</span>
      </div>
      <div class="summary-card">
        <strong>进出事件数</strong>
        <span>{trackerData.entranceHistory.length}</span>
      </div>
    </div>

    <details class="legacy-section" open>
      <summary>名单快照</summary>
      <RosterRecordsDisplay rosters={trackerData.rosterRecords} />
    </details>

    <details class="legacy-section" open>
      <summary>进出记录</summary>
      <EntranceHistoryDisplay entranceHistory={trackerData.entranceHistory} />
    </details>
  {:else}
    <p>暂无数据。</p>
  {/if}
</section>

<style>
  .legacy-session-detail {
    margin-top: 1rem;
    padding: 1rem;
    border: 1px solid #d1d9e6;
    border-radius: 14px;
    background: #fffdf7;
    color: #1f2937;
    text-align: left;
  }

  h2,
  .legacy-copy {
    margin: 0 0 0.75rem;
  }

  .legacy-copy {
    color: #475467;
  }

  .summary-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    gap: 0.75rem;
    margin-bottom: 1rem;
  }

  .summary-card {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    padding: 0.85rem;
    border-radius: 12px;
    border: 1px solid #e6dcc8;
    background: #ffffff;
    color: #1f2937;
  }

  .legacy-section {
    margin-top: 1rem;
  }

  .legacy-section summary {
    cursor: pointer;
    font-weight: 600;
    color: #1f2937;
  }
</style>
