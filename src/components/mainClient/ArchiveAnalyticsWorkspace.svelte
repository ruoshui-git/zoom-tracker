<script lang="ts">
  import type { SessionAnalyticsResult } from '../../lib/new-app/contracts';
  import { NEW_APP_VIEW_REGISTRY } from '../../lib/new-app/contracts';
  import { frontendArchitecture } from '../../lib/new-app/frontend-architecture';
  import { sessionListQuery } from '../../lib/repository';

  const view = NEW_APP_VIEW_REGISTRY.find((entry) => entry.id === 'archive-analytics');

  if (!view) {
    throw new Error('archive-analytics view registration is missing.');
  }

  const sessionRecords = sessionListQuery;

  let selectedSessionId = $state('');
  let analytics = $state<SessionAnalyticsResult | null>(null);
  let isBusy = $state(false);
  let errorMessage = $state('');

  async function loadAnalytics() {
    if (!selectedSessionId) {
      analytics = null;
      errorMessage = '请先选择一份会话档案。';
      return;
    }

    isBusy = true;
    errorMessage = '';

    try {
      analytics = await frontendArchitecture.computeSessionAnalytics({
        sessionId: Number(selectedSessionId),
      });
    } catch (error) {
      console.error(error);
      analytics = null;
      errorMessage = `计算失败：${error instanceof Error ? error.message : String(error)}`;
    } finally {
      isBusy = false;
    }
  }
</script>

<section class="workspace-card">
  <div class="workspace-header">
    <div>
      <h2>{view.title}</h2>
      <p>{view.summary}</p>
    </div>
    <span class="route-chip">{view.route}</span>
  </div>

  <div class="toolbar">
    <label>
      选择会话
      <select bind:value={selectedSessionId}>
        <option value="">请选择</option>
        {#each $sessionRecords ?? [] as session}
          <option value={String(session.id)}>
            {(session.meetingTopic ?? '未命名会议') + ' / ' + session.sessionId}
          </option>
        {/each}
      </select>
    </label>

    <button type="button" onclick={loadAnalytics} disabled={isBusy}>计算本次统计</button>
  </div>

  {#if errorMessage}
    <p class="error-message">{errorMessage}</p>
  {/if}

  {#if analytics}
    <div class="summary-grid">
      <article class="summary-card">
        <strong>迟到</strong>
        <span>{analytics.lateCount}</span>
      </article>
      <article class="summary-card">
        <strong>缺席</strong>
        <span>{analytics.missingCount}</span>
      </article>
      <article class="summary-card">
        <strong>来宾</strong>
        <span>{analytics.guestCount}</span>
      </article>
      <article class="summary-card">
        <strong>未匹配</strong>
        <span>{analytics.unmatchedCount}</span>
      </article>
      <article class="summary-card warn">
        <strong>久离后返回</strong>
        <span>{analytics.returnAfterAbsenceCount}</span>
      </article>
    </div>
  {/if}
</section>

<style>
  .workspace-card {
    margin-top: 1rem;
    padding: 1rem;
    border: 1px solid #d6dfeb;
    border-radius: 16px;
    background: #ffffff;
    color: #1f2937;
  }

  .workspace-header,
  .toolbar {
    display: flex;
    gap: 0.75rem;
    flex-wrap: wrap;
  }

  .workspace-header {
    justify-content: space-between;
    align-items: flex-start;
  }

  .workspace-header h2,
  .workspace-header p {
    margin: 0;
  }

  .route-chip {
    padding: 0.2rem 0.55rem;
    border-radius: 999px;
    background: #eef4ff;
    color: #0b5cab;
    font-size: 0.85rem;
  }

  .toolbar {
    margin-top: 1rem;
    align-items: flex-end;
  }

  label {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }

  select,
  button {
    color: #1f2937;
    background: #ffffff;
    border: 1px solid #cbd5e1;
  }

  .error-message {
    color: #b42318;
  }

  .summary-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
    gap: 0.75rem;
    margin-top: 1rem;
  }

  .summary-card {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
    padding: 0.8rem;
    border: 1px solid #d6dfeb;
    border-radius: 12px;
    background: #f8fbff;
  }

  .summary-card.warn {
    border-color: #edd39c;
    background: #fff8e8;
  }
</style>
