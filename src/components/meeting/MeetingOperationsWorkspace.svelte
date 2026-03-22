<script lang="ts">
  import { DateTime } from 'luxon';
  import type {
    MeetingProfile,
    SessionMode,
    SessionRecord,
  } from '../../lib/models';
  import { NEW_APP_VIEW_REGISTRY } from '../../lib/new-app/contracts';

  type WorkspaceEvent = {
    id: string;
    timestamp: string;
    participantLabel: string;
    label: string;
    locationLabel: string;
    role: string;
  };

  type WorkspaceSummary = {
    total: number;
    present: number;
    leftEarly: number;
    returnedAfterLongAbsence: number;
    missing: number;
    late: number;
    unmatched: number;
  };

  type MeetingOperationsWorkspaceProps = {
    session?: SessionRecord;
    meetingProfiles: MeetingProfile[];
    hasRosterLoaded: boolean;
    isBusy?: boolean;
    summary: WorkspaceSummary;
    recentEvents: WorkspaceEvent[];
    onChangeMode: (mode: SessionMode) => Promise<void>;
    onRefreshLatestRoster: () => Promise<void>;
    onTakeManualSnapshot: () => Promise<void>;
    onEndCurrentSession: () => Promise<void>;
    onChangeProfile: (profileId: string) => Promise<void>;
  };

  const view = NEW_APP_VIEW_REGISTRY.find((entry) => entry.id === 'meeting-operations');

  if (!view) {
    throw new Error('meeting-operations view registration is missing.');
  }

  let {
    session,
    meetingProfiles,
    hasRosterLoaded,
    isBusy = false,
    summary,
    recentEvents,
    onChangeMode,
    onRefreshLatestRoster,
    onTakeManualSnapshot,
    onEndCurrentSession,
    onChangeProfile,
  }: MeetingOperationsWorkspaceProps = $props();

  let isRosterMode = $derived.by(() => session?.mode === 'roster' && hasRosterLoaded);

  let operatorAlerts = $derived.by(() => {
    if (!session) {
      return ['当前还没有活动会话，暂时无法使用会议工作台。'];
    }

    const alerts: string[] = [];
    if (session.needsExport) {
      alerts.push('当前会话已标记待导出，结束后请尽快生成 JSON/CSV 档案。');
    }
    if (!hasRosterLoaded) {
      alerts.push('当前未加载花名册，将保持通用模式工作。');
    }
    if (isRosterMode && summary.unmatched > 0) {
      alerts.push(`当前仍有 ${summary.unmatched} 条未匹配记录，建议尽快处理。`);
    }
    if (isRosterMode && summary.missing > 0) {
      alerts.push(`当前有 ${summary.missing} 位应到未到。`);
    }
    if (summary.leftEarly > 0) {
      alerts.push(`当前检测到 ${summary.leftEarly} 位离开/早退。`);
    }

    return alerts;
  });

  function formatTimestamp(value: string) {
    return DateTime.fromISO(value).toFormat('yyyy-LL-dd HH:mm:ss');
  }
</script>

<section class="workspace-card">
  <div class="workspace-header">
    <div>
      <h2>{view.title}</h2>
      <p>{view.summary}</p>
    </div>
    <div class="header-meta">
      <span class="route-chip">{view.route}</span>
      <span class="status-chip">{session ? '已载入实时会话' : '等待实时会话'}</span>
    </div>
  </div>

  {#if session}
    <div class="summary-grid">
      <article class="summary-card">
        <strong>当前会话</strong>
        <span>{session.sessionId}</span>
      </article>
      <article class="summary-card">
        <strong>会议主题</strong>
        <span>{session.meetingTopic ?? '未命名会议'}</span>
      </article>
      <article class="summary-card good">
        <strong>当前在会</strong>
        <span>{summary.present}</span>
      </article>
      {#if isRosterMode}
        <article class="summary-card warn">
          <strong>未匹配</strong>
          <span>{summary.unmatched}</span>
        </article>
        <article class="summary-card warn">
          <strong>缺席 / 迟到</strong>
          <span>{summary.missing + summary.late}</span>
        </article>
      {:else}
        <article class="summary-card">
          <strong>工作模式</strong>
          <span>通用模式</span>
        </article>
      {/if}
      <article class="summary-card">
        <strong>启动时间</strong>
        <span>{formatTimestamp(session.startedAt)}</span>
      </article>
    </div>

    <section class="command-panel">
      <div class="command-header">
        <h3>快捷操作</h3>
        <span>{session.mode === 'roster' ? '花名册模式' : '通用模式'}</span>
      </div>

      <div class="button-row">
        {#if hasRosterLoaded}
          <button
            type="button"
            class:active={session.mode === 'generic'}
            onclick={() => onChangeMode('generic')}
          >
            切换通用模式
          </button>
          <button
            type="button"
            class:active={session.mode === 'roster'}
            onclick={() => onChangeMode('roster')}
          >
            切换花名册模式
          </button>
        {/if}
        <button type="button" onclick={onRefreshLatestRoster} disabled={isBusy}>刷新当前名单</button>
        <button type="button" onclick={onTakeManualSnapshot} disabled={isBusy}>记录手动快照</button>
        <button type="button" onclick={onEndCurrentSession} disabled={isBusy}>结束当前会话</button>
      </div>

      {#if meetingProfiles.length > 1}
        <label class="profile-select">
          会议配置：
          <select
            value={session.selectedProfileId ?? ''}
            onchange={(event) => onChangeProfile((event.currentTarget as HTMLSelectElement).value)}
          >
            <option value="">默认配置</option>
            {#each meetingProfiles as profile}
              <option value={profile.id}>{profile.name}</option>
            {/each}
          </select>
        </label>
      {/if}
    </section>

    <div class="workspace-grid">
      <section class="subpanel">
        <div class="subpanel-header">
          <h3>操作提醒</h3>
          <span>{operatorAlerts.length} 条</span>
        </div>

        {#if operatorAlerts.length > 0}
          <ul class="alert-list">
            {#each operatorAlerts as alert}
              <li>{alert}</li>
            {/each}
          </ul>
        {:else}
          <p>当前没有额外提醒，可以继续观察实时状态。</p>
        {/if}
      </section>

      <section class="subpanel">
        <div class="subpanel-header">
          <h3>最近事件</h3>
          <span>显示 {recentEvents.length} 条</span>
        </div>

        {#if recentEvents.length > 0}
          <ul class="event-list">
            {#each recentEvents as event}
              <li class="event-item">
                <div>
                  <strong>{event.participantLabel}</strong>
                  <span class="event-meta">
                    {event.label} · {event.locationLabel}
                    {#if event.role}
                      · {event.role}
                    {/if}
                  </span>
                </div>
                <time>{formatTimestamp(event.timestamp)}</time>
              </li>
            {/each}
          </ul>
        {:else}
          <p>当前还没有记录到最近事件。</p>
        {/if}
      </section>
    </div>
  {:else}
    <div class="empty-state">
      <p>当前还没有活动会话。获得 host/co-host 权限并开始追踪后，这里会显示会议工作台。</p>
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
    text-align: left;
  }

  .workspace-header,
  .header-meta,
  .command-header,
  .subpanel-header,
  .button-row {
    display: flex;
    gap: 0.75rem;
    flex-wrap: wrap;
  }

  .workspace-header,
  .command-header,
  .subpanel-header {
    justify-content: space-between;
    align-items: flex-start;
  }

  .workspace-header h2,
  .workspace-header p,
  .command-header h3,
  .command-header span,
  .subpanel-header h3,
  .subpanel-header span {
    margin: 0;
  }

  .header-meta {
    justify-content: flex-end;
  }

  .route-chip,
  .status-chip {
    padding: 0.2rem 0.55rem;
    border-radius: 999px;
    font-size: 0.85rem;
  }

  .route-chip {
    background: #eef4ff;
    color: #0b5cab;
  }

  .status-chip {
    background: #f7f9fc;
    color: #475467;
  }

  .summary-grid,
  .workspace-grid {
    display: grid;
    gap: 0.75rem;
    margin-top: 1rem;
  }

  .summary-grid {
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  }

  .workspace-grid {
    grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  }

  .summary-card,
  .command-panel,
  .subpanel,
  .empty-state {
    border: 1px solid #d6dfeb;
    border-radius: 12px;
    background: #fdfefe;
    color: #1f2937;
  }

  .summary-card {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
    padding: 0.8rem;
  }

  .summary-card.good {
    background: #effaf3;
    border-color: #b7e1c2;
  }

  .summary-card.warn {
    background: #fff8e8;
    border-color: #edd39c;
  }

  .command-panel,
  .subpanel,
  .empty-state {
    margin-top: 1rem;
    padding: 1rem;
  }

  .button-row {
    margin-top: 0.9rem;
  }

  .button-row button.active {
    background: #0b5cab;
    color: #ffffff;
  }

  button,
  select {
    color: #1f2937;
    background: #ffffff;
    border: 1px solid #cbd5e1;
  }

  .profile-select {
    display: inline-flex;
    gap: 0.5rem;
    align-items: center;
    flex-wrap: wrap;
    margin-top: 0.9rem;
  }

  .alert-list,
  .event-list {
    list-style: none;
    margin: 0.8rem 0 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
  }

  .alert-list li,
  .event-item {
    padding: 0.75rem;
    border-radius: 12px;
    background: #ffffff;
    border: 1px solid #e5e7eb;
    color: #1f2937;
  }

  .event-item {
    display: flex;
    justify-content: space-between;
    gap: 1rem;
  }

  .event-meta {
    display: block;
    margin-top: 0.2rem;
    color: #667085;
    font-size: 0.9rem;
  }
</style>
