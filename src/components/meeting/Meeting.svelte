<script lang="ts">
  import zoomSdk from '@zoom/appssdk';
  import { onMount } from 'svelte';
  import { link } from 'svelte-spa-router';
  import active from 'svelte-spa-router/active';
  import type {
    MeetingEventType,
    SessionEvent,
    SessionMode,
    ZoomParticipantRecord,
  } from '../../lib/models';
  import { NEW_APP_VIEW_REGISTRY } from '../../lib/new-app/contracts';
  import { buildPinyin } from '../../lib/name-utils';
  import {
    activeSessionQuery,
    aliasMappingsQuery,
    appendSessionEvents,
    captureManualSnapshot,
    clearSessionReconciliation,
    createProvisionalPersonAndMatch,
    finalizeSession,
    markSessionZoomNameAsGuest,
    matchSessionZoomName,
    meetingProfilesQuery,
    replaceLatestRoster,
    rosterPeopleQuery,
    splitSessionZoomName,
    setSessionMode,
    setSessionProfile,
    startNewSession,
  } from '../../lib/repository';
  import { userRole } from '../../stores/zoom';
  import ConfigManager from '../common/ConfigManager.svelte';
  import InsufficientPrivilege from './InsufficientPrivilege.svelte';
  import LiveSessionDashboard from './LiveSessionDashboard.svelte';
  import Loading from './Loading.svelte';
  import MeetingWorkspacesRouter from './MeetingWorkspacesRouter.svelte';

  type MainClientConnectStatus = '未连接' | '正在尝试连接' | '连接成功' | '连接失败';
  type MeetingContextLike = {
    meetingID?: string;
    meetingId?: string;
    meetingNumber?: string;
    meetingTopic?: string;
    meetingName?: string;
    topic?: string;
  };

  const RECENT_EVENTS_LIMIT = 30;
  const eventTypeLabels: Record<MeetingEventType, string> = {
    joinedBefore: '启动时已在会中',
    join: '进入会议',
    leave: '离开会议',
    waitingRoomJoinFromOutside: '进入等候室',
    waitingRoomJoinFromMeeting: '被移到等候室',
    waitingRoomJoinedBefore: '启动时已在等候室',
    waitingRoomLeave: '离开等候室',
  };
  const locationLabels: Record<ZoomParticipantRecord['location'], string> = {
    meeting: '会议中',
    'waiting-room': '等候室',
  };

  let initDone = $state(false);
  let isBusy = $state(false);
  let statusMessage = $state('');
  let errorMessage = $state('');
  let connectStatus = $state<MainClientConnectStatus>('未连接');
  let hasStartedSession = false;
  let hasRegisteredListeners = false;
  let currentSessionId = $state<number | null>(null);

  const activeSession = activeSessionQuery;
  const aliasMappings = aliasMappingsQuery;
  const meetingProfiles = meetingProfilesQuery;
  const rosterPeople = rosterPeopleQuery;
  const meetingWorkspaceView = NEW_APP_VIEW_REGISTRY.find(
    (view) => view.id === 'meeting-operations'
  );

  let liveSummary = $derived.by(() => {
    const session = $activeSession;
    const rows = session?.derivedRows ?? [];
    return {
      total: rows.length,
      present: rows.filter((row) => row.currentStatus === 'present').length,
      leftEarly: rows.filter((row) => row.currentStatus === 'leftEarly').length,
      returnedAfterLongAbsence: rows.filter(
        (row) => row.currentStatus === 'returnedAfterLongAbsence'
      ).length,
      missing: rows.filter((row) => row.currentStatus === 'missing').length,
      late: rows.filter((row) => row.currentStatus === 'late').length,
      unmatched: rows.filter((row) => row.matchStatus === 'unmatched').length,
    };
  });

  let duplicateNameCounts = $derived.by(() => {
    const counts = new Map<string, number>();
    for (const participant of $activeSession?.latestRoster ?? []) {
      counts.set(participant.screenName, (counts.get(participant.screenName) ?? 0) + 1);
    }
    return counts;
  });

  let recentEvents = $derived.by(() =>
    [...($activeSession?.rawEvents ?? []).slice(-RECENT_EVENTS_LIMIT)].reverse()
  );

  let workspaceRecentEvents = $derived.by(() =>
    recentEvents.map((event) => ({
      id: event.id,
      timestamp: event.timestamp,
      participantLabel: formatParticipantName(event.participant),
      label: formatEventLabel(event),
      locationLabel: locationLabels[event.participant.location],
      role: event.participant.role,
    }))
  );

  function hasRosterLoaded() {
    return ($rosterPeople?.length ?? 0) > 0;
  }

  function mapParticipant(
    participant: { participantUUID?: string; screenName?: string; role?: string },
    location: ZoomParticipantRecord['location']
  ): ZoomParticipantRecord {
    const screenName = participant.screenName?.trim() || '未命名用户';
    return {
      participantUUID:
        participant.participantUUID?.trim() ||
        `${location}-${screenName}-${Math.random().toString(36).slice(2, 8)}`,
      screenName,
      screenNamePinyin: buildPinyin(screenName),
      role: participant.role ?? '',
      location,
    };
  }

  function sortParticipants(left: ZoomParticipantRecord, right: ZoomParticipantRecord) {
    if (left.location !== right.location) {
      return left.location === 'meeting' ? -1 : 1;
    }

    return left.screenNamePinyin.localeCompare(right.screenNamePinyin, 'zh-CN');
  }

  function getShortParticipantSuffix(participantUUID: string) {
    const compact = participantUUID.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    return compact.slice(-4) || participantUUID.slice(-4).toLowerCase();
  }

  function formatParticipantName(participant: ZoomParticipantRecord) {
    const duplicateCount = duplicateNameCounts.get(participant.screenName) ?? 0;
    if (duplicateCount > 1) {
      return `${participant.screenName} · ${getShortParticipantSuffix(participant.participantUUID)}`;
    }
    return participant.screenName;
  }

  async function getCurrentParticipants(): Promise<ZoomParticipantRecord[]> {
    const [meetingParticipants, waitingRoomParticipants] = await Promise.all([
      zoomSdk.getMeetingParticipants(),
      zoomSdk.getWaitingRoomParticipants(),
    ]);

    return meetingParticipants.participants
      .map((participant) => mapParticipant(participant, 'meeting'))
      .concat(
        waitingRoomParticipants.participants.map((participant) =>
          mapParticipant(participant, 'waiting-room')
        )
      )
      .sort(sortParticipants);
  }

  async function getMeetingMetadata() {
    const [meetingContextResult, meetingUuidResult] = await Promise.allSettled([
      zoomSdk.getMeetingContext(),
      zoomSdk.getMeetingUUID(),
    ]);

    const meetingContext =
      meetingContextResult.status === 'fulfilled'
        ? (meetingContextResult.value as MeetingContextLike)
        : {};
    const meetingUUID =
      meetingUuidResult.status === 'fulfilled'
        ? String(meetingUuidResult.value.meetingUUID ?? '')
        : '';

    return {
      meetingUUID: meetingUUID || undefined,
      meetingId: String(
        meetingContext.meetingID ?? meetingContext.meetingId ?? meetingContext.meetingNumber ?? ''
      ) || undefined,
      meetingTopic: String(
        meetingContext.meetingTopic ?? meetingContext.meetingName ?? meetingContext.topic ?? ''
      ) || undefined,
    };
  }

  function makeEventId(prefix: string, participantUUID: string, timestamp: string) {
    return `${prefix}-${participantUUID}-${timestamp}`;
  }

  function buildInitialEvents(participants: ZoomParticipantRecord[]): SessionEvent[] {
    const timestamp = new Date().toISOString();
    return participants.map((participant) => ({
      id: makeEventId('initial', participant.participantUUID, timestamp),
      timestamp,
      type: participant.location === 'meeting' ? 'joinedBefore' : 'waitingRoomJoinedBefore',
      participant,
    }));
  }

  function buildParticipantChangeEvents(args: {
    timestampSeconds: number;
    participants: Array<{ participantUUID?: string; screenName?: string; role?: string }>;
    type: SessionEvent['type'];
    location: ZoomParticipantRecord['location'];
  }): SessionEvent[] {
    const timestamp = new Date(args.timestampSeconds * 1000).toISOString();
    return args.participants.map((participant) => {
      const mapped = mapParticipant(participant, args.location);
      return {
        id: makeEventId(args.type, mapped.participantUUID, timestamp),
        timestamp,
        type: args.type,
        participant: mapped,
      };
    });
  }

  async function connectMainClient() {
    connectStatus = '正在尝试连接';
    try {
      const response = await zoomSdk.connect();
      connectStatus = response.message === 'Success' ? '连接成功' : '连接失败';
    } catch (error) {
      console.error(error);
      connectStatus = '连接失败';
    }
  }

  async function bootstrapNewSession() {
    const metadata = await getMeetingMetadata();
    const participants = await getCurrentParticipants();
    const session = await startNewSession(metadata);
    currentSessionId = Number(session.id);

    const initialEvents = buildInitialEvents(participants);
    if (initialEvents.length > 0) {
      await appendSessionEvents({
        sessionId: Number(session.id),
        events: initialEvents,
        latestRoster: participants,
      });
    } else {
      await replaceLatestRoster(Number(session.id), participants);
    }

    if (!hasRosterLoaded() && session.mode !== 'generic') {
      await setSessionMode(Number(session.id), 'generic');
    }
  }

  function registerListeners() {
    if (hasRegisteredListeners) {
      return;
    }

    zoomSdk.onParticipantChange(async (event) => {
      if (!currentSessionId) {
        return;
      }

      try {
        const timestamp = new Date(event.timestamp * 1000).toISOString();
        const events: SessionEvent[] = event.participants.map((participant) => {
          const mapped = mapParticipant(participant, 'meeting');
          return {
            id: makeEventId(participant.status, mapped.participantUUID, timestamp),
            timestamp,
            type: participant.status === 'join' ? 'join' : 'leave',
            participant: mapped,
          };
        });

        const latestRoster = await getCurrentParticipants();
        await appendSessionEvents({
          sessionId: currentSessionId,
          events,
          latestRoster,
        });
      } catch (error) {
        console.error(error);
        errorMessage = `记录参会人员变动失败：${error instanceof Error ? error.message : String(error)}`;
      }
    });

    zoomSdk.onWaitingRoomParticipantJoin(async (event) => {
      if (!currentSessionId) {
        return;
      }

      try {
        const events = buildParticipantChangeEvents({
          timestampSeconds: event.timestamp,
          participants: [event.participant],
          type:
            event.participant.action === 'joinMeeting'
              ? 'waitingRoomJoinFromOutside'
              : 'waitingRoomJoinFromMeeting',
          location: 'waiting-room',
        });
        const latestRoster = await getCurrentParticipants();
        await appendSessionEvents({
          sessionId: currentSessionId,
          events,
          latestRoster,
        });
      } catch (error) {
        console.error(error);
        errorMessage = `记录等候室进入失败：${error instanceof Error ? error.message : String(error)}`;
      }
    });

    zoomSdk.onWaitingRoomParticipantLeave(async (event) => {
      if (!currentSessionId) {
        return;
      }

      try {
        const events = buildParticipantChangeEvents({
          timestampSeconds: event.timestamp,
          participants: [event.participant],
          type: 'waitingRoomLeave',
          location: 'waiting-room',
        });
        const latestRoster = await getCurrentParticipants();
        await appendSessionEvents({
          sessionId: currentSessionId,
          events,
          latestRoster,
        });
      } catch (error) {
        console.error(error);
        errorMessage = `记录等候室离开失败：${error instanceof Error ? error.message : String(error)}`;
      }
    });

    hasRegisteredListeners = true;
  }

  async function startTracking() {
    if (hasStartedSession) {
      return;
    }

    hasStartedSession = true;
    isBusy = true;
    errorMessage = '';

    try {
      await bootstrapNewSession();
      registerListeners();
      statusMessage = '已开始新的实时会话追踪。';
    } catch (error) {
      console.error(error);
      errorMessage = `初始化会话失败：${error instanceof Error ? error.message : String(error)}`;
      hasStartedSession = false;
      currentSessionId = null;
    } finally {
      isBusy = false;
      initDone = true;
    }
  }

  async function refreshLatestRoster() {
    if (!currentSessionId) {
      return;
    }

    isBusy = true;
    try {
      const participants = await getCurrentParticipants();
      await replaceLatestRoster(currentSessionId, participants);
      statusMessage = `已刷新当前名单，共 ${participants.length} 人。`;
      errorMessage = '';
    } catch (error) {
      console.error(error);
      errorMessage = `刷新名单失败：${error instanceof Error ? error.message : String(error)}`;
    } finally {
      isBusy = false;
    }
  }

  async function takeManualSnapshot() {
    if (!currentSessionId) {
      return;
    }

    isBusy = true;
    try {
      const participants = await getCurrentParticipants();
      const snapshot = await captureManualSnapshot(currentSessionId, participants);
      statusMessage = `已记录手动快照：${snapshot.timestamp}，共 ${snapshot.participants.length} 人。`;
      errorMessage = '';
    } catch (error) {
      console.error(error);
      errorMessage = `记录手动快照失败：${error instanceof Error ? error.message : String(error)}`;
    } finally {
      isBusy = false;
    }
  }

  async function changeMode(mode: SessionMode) {
    if (!currentSessionId) {
      return;
    }

    if (mode === 'roster' && !hasRosterLoaded()) {
      statusMessage = '当前尚未导入花名册，不能切换到花名册模式。';
      return;
    }

    isBusy = true;
    try {
      await setSessionMode(currentSessionId, mode);
      statusMessage = mode === 'roster' ? '已切换到花名册模式。' : '已切换到通用模式。';
      errorMessage = '';
    } catch (error) {
      console.error(error);
      errorMessage = `切换模式失败：${error instanceof Error ? error.message : String(error)}`;
    } finally {
      isBusy = false;
    }
  }

  async function changeProfile(profileId: string) {
    if (!currentSessionId) {
      return;
    }

    isBusy = true;
    try {
      await setSessionProfile(currentSessionId, profileId || undefined);
      statusMessage = profileId ? '已更新会议配置。' : '已清除会议配置。';
      errorMessage = '';
    } catch (error) {
      console.error(error);
      errorMessage = `切换会议配置失败：${error instanceof Error ? error.message : String(error)}`;
    } finally {
      isBusy = false;
    }
  }

  async function endCurrentSession() {
    if (!currentSessionId) {
      return;
    }

    isBusy = true;
    try {
      await finalizeSession(currentSessionId);
      statusMessage = '已结束当前会话，并标记为待导出。';
      errorMessage = '';
      currentSessionId = null;
      hasStartedSession = false;
    } catch (error) {
      console.error(error);
      errorMessage = `结束会话失败：${error instanceof Error ? error.message : String(error)}`;
    } finally {
      isBusy = false;
    }
  }

  function formatEventLabel(event: SessionEvent) {
    return eventTypeLabels[event.type] ?? event.type;
  }

  async function applyManualMatch(zoomName: string, personId: string) {
    if (!currentSessionId) {
      return;
    }

    isBusy = true;
    try {
      await matchSessionZoomName({
        sessionId: currentSessionId,
        zoomName,
        personId,
      });
      statusMessage = `已保存 ${zoomName} 的匹配结果。`;
      errorMessage = '';
    } catch (error) {
      console.error(error);
      errorMessage = `保存匹配失败：${error instanceof Error ? error.message : String(error)}`;
    } finally {
      isBusy = false;
    }
  }

  async function markAsGuest(zoomName: string) {
    if (!currentSessionId) {
      return;
    }

    isBusy = true;
    try {
      await markSessionZoomNameAsGuest({
        sessionId: currentSessionId,
        zoomName,
      });
      statusMessage = `已将 ${zoomName} 标记为来宾。`;
      errorMessage = '';
    } catch (error) {
      console.error(error);
      errorMessage = `标记来宾失败：${error instanceof Error ? error.message : String(error)}`;
    } finally {
      isBusy = false;
    }
  }

  async function createProvisionalPerson(zoomName: string, canonicalName: string) {
    if (!currentSessionId) {
      return;
    }

    isBusy = true;
    try {
      await createProvisionalPersonAndMatch({
        sessionId: currentSessionId,
        zoomName,
        canonicalName,
      });
      statusMessage = `已新增临时人员 ${canonicalName}，并关联到 ${zoomName}。`;
      errorMessage = '';
    } catch (error) {
      console.error(error);
      errorMessage = `新增临时人员失败：${error instanceof Error ? error.message : String(error)}`;
    } finally {
      isBusy = false;
    }
  }

  async function clearDecision(zoomName: string) {
    if (!currentSessionId) {
      return;
    }

    isBusy = true;
    try {
      await clearSessionReconciliation({
        sessionId: currentSessionId,
        zoomName,
      });
      statusMessage = `已清除 ${zoomName} 的本次人工判定。`;
      errorMessage = '';
    } catch (error) {
      console.error(error);
      errorMessage = `清除判定失败：${error instanceof Error ? error.message : String(error)}`;
    } finally {
      isBusy = false;
    }
  }

  async function splitDecision(zoomName: string, personIds: string[]) {
    if (!currentSessionId) {
      return;
    }

    isBusy = true;
    try {
      await splitSessionZoomName({
        sessionId: currentSessionId,
        zoomName,
        personIds,
      });
      statusMessage = `已将 ${zoomName} 设为多人共用拆分。`;
      errorMessage = '';
    } catch (error) {
      console.error(error);
      errorMessage = `保存拆分失败：${error instanceof Error ? error.message : String(error)}`;
    } finally {
      isBusy = false;
    }
  }

  onMount(() => {
    void connectMainClient();
  });

  $effect(() => {
    if ($userRole === 'host' || $userRole === 'coHost') {
      void startTracking();
    }
  });
</script>

<p>Zoom 客户端连接：{connectStatus}</p>
{#if connectStatus === '连接失败' || connectStatus === '未连接'}
  <button type="button" onclick={connectMainClient}>再次尝试连接 Main Client</button>
{/if}

{#if $userRole === 'host' || $userRole === 'coHost'}
  {#if initDone}
    <ConfigManager />

    {#if statusMessage}
      <p class="status-message">{statusMessage}</p>
    {/if}
    {#if errorMessage}
      <p class="error-message">{errorMessage}</p>
    {/if}

    {#if meetingWorkspaceView}
      <section class="workspace-panel">
        <div class="workspace-header">
          <div>
            <h2>新会议工作台</h2>
            <p>把新架构中的会务操作工作台接到真实会话状态和快捷操作上。</p>
          </div>
          <a href={meetingWorkspaceView.route} class="workspace-link" use:link use:active>
            打开工作台
          </a>
        </div>

        <MeetingWorkspacesRouter
          connectStatus={connectStatus}
          session={$activeSession}
          meetingProfiles={$meetingProfiles ?? []}
          hasRosterLoaded={hasRosterLoaded()}
          {isBusy}
          summary={liveSummary}
          recentEvents={workspaceRecentEvents}
          onChangeMode={changeMode}
          onRefreshLatestRoster={refreshLatestRoster}
          onTakeManualSnapshot={takeManualSnapshot}
          onEndCurrentSession={endCurrentSession}
          onChangeProfile={changeProfile}
        />
      </section>
    {/if}

    {#if $activeSession}
      <section class="control-panel">
        <div class="summary-grid">
          <div class="summary-card">
            <strong>当前会话</strong>
            <span>{$activeSession.sessionId}</span>
          </div>
          <div class="summary-card">
            <strong>已统计人数</strong>
            <span>{liveSummary.total}</span>
          </div>
          <div class="summary-card">
            <strong>当前在线</strong>
            <span>{liveSummary.present}</span>
          </div>
          <div class="summary-card alert">
            <strong>早退 / 离开</strong>
            <span>{liveSummary.leftEarly}</span>
          </div>
          <div class="summary-card">
            <strong>久离后返回</strong>
            <span>{liveSummary.returnedAfterLongAbsence}</span>
          </div>
          {#if $activeSession.mode === 'roster'}
            <div class="summary-card">
              <strong>缺席</strong>
              <span>{liveSummary.missing}</span>
            </div>
            <div class="summary-card">
              <strong>迟到</strong>
              <span>{liveSummary.late}</span>
            </div>
            <div class="summary-card">
              <strong>未匹配</strong>
              <span>{liveSummary.unmatched}</span>
            </div>
          {/if}
        </div>

        <div class="button-row">
          <button
            type="button"
            class:active={$activeSession.mode === 'generic'}
            onclick={() => changeMode('generic')}
          >
            通用模式
          </button>
          <button
            type="button"
            class:active={$activeSession.mode === 'roster'}
            disabled={!hasRosterLoaded()}
            onclick={() => changeMode('roster')}
          >
            花名册模式
          </button>
          <button type="button" onclick={refreshLatestRoster} disabled={isBusy}>刷新当前名单</button>
          <button type="button" onclick={takeManualSnapshot} disabled={isBusy}>记录手动快照</button>
          <button type="button" onclick={endCurrentSession} disabled={isBusy}>结束当前会话</button>
        </div>

        <label class="profile-select">
          会议配置：
          <select
            value={$activeSession.selectedProfileId ?? ''}
            onchange={(event) => changeProfile((event.currentTarget as HTMLSelectElement).value)}
          >
            <option value="">默认配置</option>
            {#each $meetingProfiles ?? [] as profile}
              <option value={profile.id}>{profile.name}</option>
            {/each}
          </select>
        </label>
      </section>

      <section class="events-panel">
        <div class="events-header">
          <h3>最近事件</h3>
          <span>显示最近 {RECENT_EVENTS_LIMIT} 条</span>
        </div>

        {#if recentEvents.length > 0}
          <ul class="event-list">
            {#each recentEvents as event}
              <li class="event-item">
                <div>
                  <strong>{formatParticipantName(event.participant)}</strong>
                  <span class="event-meta">
                    {formatEventLabel(event)} · {locationLabels[event.participant.location]}
                    {#if event.participant.role}
                      · {event.participant.role}
                    {/if}
                  </span>
                </div>
                <time>{new Date(event.timestamp).toLocaleString()}</time>
              </li>
            {/each}
          </ul>
        {:else}
          <p>当前还没有记录到事件。</p>
        {/if}
      </section>

      <LiveSessionDashboard
        session={$activeSession}
        rosterPeople={$rosterPeople ?? []}
        aliasMappings={$aliasMappings ?? []}
        {isBusy}
        onMatch={applyManualMatch}
        onMarkGuest={markAsGuest}
        onCreateProvisional={createProvisionalPerson}
        onClearDecision={clearDecision}
        onSplit={splitDecision}
      />
    {:else}
      <p>当前还没有活动会话。</p>
    {/if}
  {:else}
    <p>正在初始化会议数据…</p>
  {/if}
{:else if $userRole === ''}
  <Loading />
{:else}
  <InsufficientPrivilege />
{/if}

<style>
  :global(.control-panel),
  :global(.events-panel),
  :global(.workspace-panel) {
    color: #1f2937;
  }

  .status-message {
    color: #0b5cab;
  }

  .error-message {
    color: #b42318;
  }

  .control-panel,
  .events-panel,
  .workspace-panel {
    margin: 1rem 0;
    padding: 1rem;
    border: 1px solid #d1d9e6;
    border-radius: 14px;
    background: #fffdf7;
    text-align: left;
  }

  .workspace-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 1rem;
    flex-wrap: wrap;
  }

  .workspace-header h2,
  .workspace-header p {
    margin: 0;
  }

  .workspace-link {
    display: inline-flex;
    align-items: center;
    min-height: 2.25rem;
    padding: 0.35rem 0.8rem;
    border-radius: 999px;
    border: 1px solid #d6dfeb;
    background: #ffffff;
    color: #0b5cab;
    text-decoration: none;
  }

  :global(.workspace-link.active) {
    background: #0b5cab;
    border-color: #0b5cab;
    color: #ffffff;
  }

  .summary-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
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
    background: white;
    color: #1f2937;
  }

  .summary-card.alert {
    border-color: #f3b2a8;
    background: #fff6f5;
  }

  .button-row {
    display: flex;
    gap: 0.5rem;
    flex-wrap: wrap;
    margin-bottom: 1rem;
  }

  .button-row button.active {
    background: #0b5cab;
    color: white;
  }

  .button-row button,
  .profile-select select {
    color: #1f2937;
    background: #ffffff;
    border: 1px solid #cbd5e1;
  }

  .profile-select {
    display: inline-flex;
    gap: 0.5rem;
    align-items: center;
    flex-wrap: wrap;
    color: #1f2937;
  }

  .events-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 1rem;
    margin-bottom: 0.75rem;
  }

  .events-header h3,
  .events-header span {
    margin: 0;
  }

  .event-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
  }

  .event-item {
    display: flex;
    justify-content: space-between;
    gap: 1rem;
    padding: 0.75rem;
    border-radius: 12px;
    background: white;
    border: 1px solid #e5e7eb;
    color: #1f2937;
  }

  .event-item strong,
  .event-item time {
    display: block;
  }

  .event-meta {
    display: block;
    margin-top: 0.2rem;
    color: #475467;
    font-size: 0.92rem;
  }
</style>
