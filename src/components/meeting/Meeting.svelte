<script lang="ts">
  import zoomSdk from '@zoom/appssdk';
  import { onMount } from 'svelte';
  import type { SessionEvent, SessionMode, ZoomParticipantRecord } from '../../lib/models';
  import { buildPinyin } from '../../lib/name-utils';
  import {
    activeSessionQuery,
    appendSessionEvents,
    captureManualSnapshot,
    ensureActiveSession,
    finalizeSession,
    meetingProfilesQuery,
    replaceLatestRoster,
    rosterPeopleQuery,
    setSessionMode,
    setSessionProfile,
  } from '../../lib/repository';
  import { userRole } from '../../stores/zoom';
  import ConfigManager from '../common/ConfigManager.svelte';
  import SessionRecordDisplay from '../common/SessionRecordDisplay.svelte';
  import InsufficientPrivilege from './InsufficientPrivilege.svelte';
  import Loading from './Loading.svelte';

  type MainClientConnectStatus = '未连接' | '正在尝试连接' | '连接成功' | '连接失败';
  type MeetingContextLike = {
    meetingID?: string;
    meetingId?: string;
    meetingNumber?: string;
    meetingTopic?: string;
    meetingName?: string;
    topic?: string;
  };

  let initDone = $state(false);
  let isBusy = $state(false);
  let statusMessage = $state('');
  let errorMessage = $state('');
  let connectStatus = $state<MainClientConnectStatus>('未连接');
  let hasStartedSession = false;
  let hasRegisteredListeners = false;

  const activeSession = activeSessionQuery;
  const meetingProfiles = meetingProfilesQuery;
  const rosterPeople = rosterPeopleQuery;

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

  async function startSession() {
    if (hasStartedSession) {
      return;
    }

    hasStartedSession = true;
    isBusy = true;
    errorMessage = '';

    try {
      const metadata = await getMeetingMetadata();
      const session = await ensureActiveSession(metadata);
      const participants = await getCurrentParticipants();

      if ((session.rawEvents?.length ?? 0) === 0) {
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
      } else {
        await replaceLatestRoster(Number(session.id), participants);
      }

      if (!hasRosterLoaded() && session.mode !== 'generic') {
        await setSessionMode(Number(session.id), 'generic');
      }

      statusMessage = '已开始新的实时会话追踪。';
    } catch (error) {
      console.error(error);
      errorMessage = `初始化会话失败：${error instanceof Error ? error.message : String(error)}`;
      hasStartedSession = false;
    } finally {
      isBusy = false;
      initDone = true;
    }
  }

  function registerListeners() {
    if (hasRegisteredListeners) {
      return;
    }

    zoomSdk.onParticipantChange(async (event) => {
      if (!$activeSession?.id) {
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
          sessionId: Number($activeSession.id),
          events,
          latestRoster,
        });
      } catch (error) {
        console.error(error);
        errorMessage = `记录参会人员变动失败：${error instanceof Error ? error.message : String(error)}`;
      }
    });

    zoomSdk.onWaitingRoomParticipantJoin(async (event) => {
      if (!$activeSession?.id) {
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
          sessionId: Number($activeSession.id),
          events,
          latestRoster,
        });
      } catch (error) {
        console.error(error);
        errorMessage = `记录等候室进入失败：${error instanceof Error ? error.message : String(error)}`;
      }
    });

    zoomSdk.onWaitingRoomParticipantLeave(async (event) => {
      if (!$activeSession?.id) {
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
          sessionId: Number($activeSession.id),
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

  async function refreshLatestRoster() {
    if (!$activeSession?.id) {
      return;
    }

    isBusy = true;
    try {
      const participants = await getCurrentParticipants();
      await replaceLatestRoster(Number($activeSession.id), participants);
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
    if (!$activeSession?.id) {
      return;
    }

    isBusy = true;
    try {
      const participants = await getCurrentParticipants();
      const snapshot = await captureManualSnapshot(Number($activeSession.id), participants);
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
    if (!$activeSession?.id) {
      return;
    }

    if (mode === 'roster' && !hasRosterLoaded()) {
      statusMessage = '当前尚未导入花名册，不能切换到花名册模式。';
      return;
    }

    isBusy = true;
    try {
      await setSessionMode(Number($activeSession.id), mode);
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
    if (!$activeSession?.id) {
      return;
    }

    isBusy = true;
    try {
      await setSessionProfile(Number($activeSession.id), profileId || undefined);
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
    if (!$activeSession?.id) {
      return;
    }

    isBusy = true;
    try {
      await finalizeSession(Number($activeSession.id));
      statusMessage = '已结束当前会话，并标记为待导出。';
      errorMessage = '';
      hasStartedSession = false;
    } catch (error) {
      console.error(error);
      errorMessage = `结束会话失败：${error instanceof Error ? error.message : String(error)}`;
    } finally {
      isBusy = false;
    }
  }

  onMount(() => {
    void connectMainClient();
  });

  $effect(() => {
    if ($userRole === 'host' || $userRole === 'coHost') {
      registerListeners();
      void startSession();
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
            <strong>左退 / 离开</strong>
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

      <SessionRecordDisplay session={$activeSession} />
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
  .status-message {
    color: #0b5cab;
  }

  .error-message {
    color: #b42318;
  }

  .control-panel {
    margin: 1rem 0;
    padding: 1rem;
    border: 1px solid #d1d9e6;
    border-radius: 14px;
    background: #fffdf7;
    text-align: left;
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

  .profile-select {
    display: inline-flex;
    gap: 0.5rem;
    align-items: center;
    flex-wrap: wrap;
  }
</style>
