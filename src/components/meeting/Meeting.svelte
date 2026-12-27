<script lang="ts">
  import { zoomSdkWrapper as zoomSdk } from '../../lib/zoom-sdk-wrapper';
  import { randomSuffix } from '../../lib/random-id';
  import { link, router } from 'svelte-spa-router';
  import type {
    BreakoutObservation,
    RaiseHandEntry,
    SessionEvent,
    ZoomParticipantRecord,
  } from '../../lib/models';
  import { pickText, uiLanguage, toggleUiLanguage } from '../../lib/i18n-core';
  import {
    summaryStatConfigs,
    type SummaryStatKey,
    type SummaryStats,
  } from '../../lib/status-summary-config';
  import { computeAttendanceSummary } from '../../lib/attendance-status';
  import {
    hasActiveRaisedHand,
    resolveRaiseHandParticipantName,
  } from '../../lib/raise-hand-utils';
  import {
    activeSessionQuery,
    ensureActiveSession,
    getActiveLiveSessionForMeeting,
    getSessionById,
    appendRaiseHandEntry,
    appendSessionEvents,
    finalizeSession,
    getPendingAliasMutationMessages,
    getPendingMeetingSessionsForSync,
    meetingProfilesQuery,
    replaceLatestRoster,
    rosterPeopleQuery,
    setSessionMode,
    startNewSession,
  } from '../../lib/repository';
  import {
    sendAliasMutations,
    sendSessionUpserts,
    sendSyncHello,
  } from '../../lib/dexie-sync';
  import { createAppDebugLogger } from '../../lib/debug-log';
  import { userRole } from '../../stores/zoom';
  import { COMPANION_BACKEND, canCaptureWithBackend } from '../../lib/companion-backend';
  import { toast } from '../../stores/toast';
  import {
    effectiveConnection,
    isAppExpanded,
    syncStatus,
    isSyncing,
    appActions,
  } from '../../stores/app-state';
  import { setContext } from 'svelte';
  import {
    meetingScale,
    SCALE_ZOOM,
    type MeetingScale,
  } from '../../stores/meeting-scale';
  import InsufficientPrivilege from './InsufficientPrivilege.svelte';
  import Loading from './Loading.svelte';
  import MeetingTabsRouter from './MeetingTabsRouter.svelte';
  import StopSessionDialog from './StopSessionDialog.svelte';
  import SessionStoppedState from './SessionStoppedState.svelte';
  import SurfaceLoader from '../common/SurfaceLoader.svelte';
  import Tooltip from '../common/Tooltip.svelte';
  import SyncButton from '../common/SyncButton.svelte';
  import {
    checkAndHandleBlacklistAction,
    clearMeetingRuntime,
    getCurrentMeetingParticipants,
    getCurrentMeetingUserUUID,
    mapMeetingParticipant,
    registerMeetingRuntime,
    stopSessionAction,
    startSessionAction,
  } from './meeting-runtime';
  import { runMeetingStartupSingleFlight } from './meeting-startup';
  import { downloadRecordedSession } from '../../lib/recording-export';
  import { isBreakoutListClosed, lastKnownBreakoutState, normalizeBreakoutRooms } from '../../lib/breakout-attendance';

  const log = createAppDebugLogger('meeting-view');

  type MeetingContextLike = {
    meetingID?: string;
    meetingId?: string;
    meetingNumber?: string;
    meetingTopic?: string;
    meetingName?: string;
    topic?: string;
  };

  const ROSTER_REFRESH_DEBOUNCE_MS = 1000;
  const ROSTER_POLL_INTERVAL_MS = 10000;
  const BREAKOUT_POLL_INTERVAL_MS = 5000;
  const canCapture = $derived(canCaptureWithBackend($userRole, COMPANION_BACKEND));
  const meetingTabs = [
    {
      href: '/tracker/status',
      zh: '自动考勤',
      en: 'Auto Attendance',
    },
    {
      href: '/tracker/manual-attendance',
      zh: '手动考勤',
      en: 'Manual Attendance',
    },
    {
      href: '/tracker/entry-exit-log',
      zh: '进出记录',
      en: 'Entry/Exit',
    },
    {
      href: '/tracker/raise-hand',
      zh: '举手跟踪',
      en: 'Raise Hand',
    },
    ...(!COMPANION_BACKEND ? [{
      href: '/tracker/breakout-rooms', zh: '分组讨论室', en: 'Breakout Rooms',
    }] : []),
  ];

  let initDone = $state(false);
  let isStarting = $state(false);
  let statusMessage = $state('');
  let errorMessage = $state('');
  let hasStartedSession = false;
  let hasRegisteredListeners = false;
  let currentSessionId = $state<number | null>(null);
  let pendingEvents: SessionEvent[] = $state([]);
  let pendingCompanionSequence = 0;
  let rosterRefreshTimeoutId: ReturnType<typeof setTimeout> | null = null;
  let rosterPollIntervalId: ReturnType<typeof setInterval> | null = null;
  let raiseHandSequence = $state(0);
  let isFinalizingFromMeeting = $state(false);
  // Zoom keeps this panel open for several seconds after a meeting ends. While
  // set, closing the ended record must not automatically start another one.
  let hasMeetingEnded = $state(false);
  let raiseHandEntriesCache = $state<RaiseHandEntry[]>([]);
  let raiseHandQueue = Promise.resolve();
  let breakoutRefresh: Promise<boolean | undefined> | undefined;
  let breakoutRetry: ReturnType<typeof setTimeout> | undefined;
  let breakoutFailures = 0;
  let breakoutScopeChanged = false;
  let breakoutBoundaries: BreakoutObservation[] = [];

  // Recording state is kept internal for dev-only console control.
  let isRecording = $state(false);
  let recordingStartTime = $state<Date | null>(null);
  let recordedEventsCount = $state(0);

  // Stop session dialog state
  let showStopDialog = $state(false);
  let isStoppingSession = $state(false);
  let isStartingSession = $state(false);
  let isScaleMenuOpen = $state(false);

  const activeSession = activeSessionQuery;
  const meetingProfiles = meetingProfilesQuery;
  const rosterPeople = rosterPeopleQuery;

  // Summary data derived from active session for the compact header strip.
  //
  // Summary semantics:
  // - seen: participant observed at least once in session
  // - full_present: row-level quality tag (not a summary key)
  // - late/returned/leftEarly/absent/ignored: issue slices
  // - total: counted denominator (generic=seen rows, roster=matched+split rows)
  let headerSummary = $derived.by((): SummaryStats => {
    const rows = $activeSession?.derivedRows ?? [];
    return computeAttendanceSummary(rows, $activeSession?.mode ?? 'generic');
  });

  $effect(() => {
    const session = $activeSession;
    if (!session) {
      return;
    }

    const ignoredRows = (session.derivedRows ?? []).filter(
      (row) =>
        row.isCurrentlyPresent &&
        (row.matchStatus === 'unmatched' || row.matchStatus === 'guest')
    );

    log.debug('[Meeting.svelte] headerSummary recalculated', {
      sessionId: session.sessionId,
      originSessionKey: session.originSessionKey,
      mode: session.mode,
      totalDerivedRows: session.derivedRows?.length ?? 0,
      headerSummary,
      ignoredRows: ignoredRows.map((row) => ({
        entityId: row.entityId,
        sessionParticipantId: row.sessionParticipantId,
        participantUUID: row.participantUUID,
        zoomName: row.zoomName,
        canonicalName: row.canonicalName,
        matchStatus: row.matchStatus,
        currentStatus: row.currentStatus,
        isCurrentlyPresent: row.isCurrentlyPresent,
        currentLocation: row.currentLocation,
        totalPresenceMinutes: row.totalPresenceMinutes,
      })),
      seenCountedRows: (session.derivedRows ?? [])
        .filter(
          (row) =>
            row.hasBeenSeen &&
            (row.matchStatus === 'matched' || row.matchStatus === 'split')
        )
        .map((row) => ({
          entityId: row.entityId,
          zoomName: row.zoomName,
          canonicalName: row.canonicalName,
          currentStatus: row.currentStatus,
          matchStatus: row.matchStatus,
          isCurrentlyPresent: row.isCurrentlyPresent,
        })),
    });
  });

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  function handleStatClick(status: SummaryStatKey) {
    log.debug('[Meeting.svelte] handleStatClick:', status);
    $appActions.setFilterPreset?.(status);
    $appActions.switchTab?.('/tracker/status');
  }

  function handleUnmatchedClick() {
    // Navigate to name matching subview without applying a filter preset
    // This lets the user see all unmatched participants in context
    log.debug('[Meeting.svelte] handleUnmatchedClick');
    $appActions.switchTab?.('/tracker/status/matching');
  }

  let visibleSummaryConfigs = $derived.by(() => {
    return summaryStatConfigs.filter((config) => {
      if (config.rosterOnly && $activeSession?.mode === 'generic') return false;
      const value = headerSummary[config.key];
      return value > 0 || config.key === 'total';
    });
  });

  const meetingScaleOptions: Array<{
    value: MeetingScale;
    zh: string;
    en: string;
    shortLabel: string;
  }> = [
    { value: 'compact', zh: '紧凑', en: 'Compact', shortLabel: 'A--' },
    { value: 'medium', zh: '中等', en: 'Medium', shortLabel: 'A-' },
    { value: 'large', zh: '大号', en: 'Large', shortLabel: 'A' },
    { value: 'xlarge', zh: '超大', en: 'Extra Large', shortLabel: 'A+' },
    { value: 'xxlarge', zh: '特大', en: 'Maximum', shortLabel: 'A++' },
  ];

  let meetingScaleOverride = $state<MeetingScale | null>(null);
  let effectiveMeetingScale = $derived(meetingScaleOverride ?? $meetingScale);

  let activeMeetingScaleOption = $derived(
    meetingScaleOptions.find((option) => option.value === effectiveMeetingScale) ??
      meetingScaleOptions[0]
  );

  // Provide the current numeric zoom to child Tooltip/TableTooltip components.
  // The getter is reactive: calling it inside $derived tracks the effective scale.
  setContext('meetingTooltipScale', () => SCALE_ZOOM[effectiveMeetingScale]);

  function selectMeetingScale(value: MeetingScale) {
    meetingScaleOverride = value;
    isScaleMenuOpen = false;
  }

  function handleScaleWindowClick(event: MouseEvent) {
    const target = event.target;
    if (target instanceof Element && target.closest('.mh-scale-control')) {
      return;
    }
    isScaleMenuOpen = false;
  }

  function handleScaleWindowKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      isScaleMenuOpen = false;
    }
  }

  function hasRosterLoaded() {
    return ($rosterPeople?.length ?? 0) > 0;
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

    const parentUUID = meetingUuidResult.status === 'fulfilled'
      ? meetingUuidResult.value.parentUUID : undefined;
    return {
      parentUUID,
      meetingUUID: parentUUID || meetingUUID || undefined,
      meetingId:
        String(
          meetingContext.meetingID ??
            meetingContext.meetingId ??
            meetingContext.meetingNumber ??
            ''
        ) || undefined,
      meetingTopic:
        String(
          meetingContext.meetingTopic ??
            meetingContext.meetingName ??
            meetingContext.topic ??
            ''
        ) || undefined,
    };
  }

  function makeEventId(
    prefix: string,
    participantUUID: string,
    timestamp: string
  ) {
    return `${prefix}-${participantUUID}-${timestamp}-${randomSuffix(6)}`;
  }

  function buildInitialEvents(
    participants: ZoomParticipantRecord[],
    timestamp = new Date().toISOString()
  ): SessionEvent[] {
    return participants.map((participant) => ({
      id: makeEventId('initial', participant.participantUUID, timestamp),
      timestamp,
      type:
        participant.location !== 'waiting-room'
          ? 'joinedBefore'
          : 'waitingRoomJoinedBefore',
      participant,
    }));
  }

  function getReplayReferenceTime() {
    return zoomSdk.getReplayReferenceTime() ?? new Date().toISOString();
  }

  function noteCompanionSequence(event: unknown) {
    const sequence = Number((event as any)?.sequence ?? 0);
    if (COMPANION_BACKEND && sequence > pendingCompanionSequence) pendingCompanionSequence = sequence;
  }

  function buildParticipantChangeEvents(args: {
    timestampSeconds: number;
    participants: Array<{
      participantUUID?: string;
      screenName?: string;
      role?: string;
    }>;
    type: SessionEvent['type'];
    location: 'meeting' | 'waiting-room';
  }): SessionEvent[] {
    const timestamp = new Date(args.timestampSeconds * 1000).toISOString();
    return args.participants.map((participant) => {
      const mapped = mapMeetingParticipant(participant, args.location);
      return {
        id: makeEventId(args.type, mapped.participantUUID, timestamp),
        timestamp,
        type: args.type,
        participant: mapped,
      };
    });
  }

  async function bootstrapNewSession() {
    log.debug('[Meeting.svelte] bootstrapNewSession() called:', {
      currentSessionId,
      hasStartedSession,
      timestamp: new Date().toISOString(),
    });

    const metadata = await getMeetingMetadata();
    let referenceTime = getReplayReferenceTime();
    let participants: ZoomParticipantRecord[];
    let session;
    let replaySeedAt: string | undefined;
    let replaySeedSequence = 0;

    if (COMPANION_BACKEND) {
      const existing = await getActiveLiveSessionForMeeting(metadata.meetingUUID);
      if (existing) {
        session = existing;
        zoomSdk.bindCompanionSession(existing.originSessionKey);
        if (metadata.meetingUUID) zoomSdk.subscribeCompanionResume(metadata.meetingUUID, existing.originSessionKey);
        participants = await getCurrentMeetingParticipants();
      } else {
        zoomSdk.startCompanionReplayFromStart();
        const seed = await zoomSdk.getCompanionReplaySeed();
        replaySeedSequence = seed?.seq ?? 0;
        referenceTime = getReplayReferenceTime() ?? new Date().toISOString();
        replaySeedAt = seed?.at ? new Date(seed.at).toISOString() : referenceTime;
        session = await ensureActiveSession({ ...metadata, startedAt: referenceTime });
        const seedUsers = seed?.users ?? [];
        participants = seedUsers.map((user: any) => mapMeetingParticipant({
          participantUUID: `${metadata.meetingUUID}:${user.userId}`,
          screenName: user.name,
          role: user.host ? 'host' : '',
        }, user.waitingRoom ? 'waiting-room' : 'meeting'));
      }
    } else {
      participants = (await getCurrentMeetingParticipants(Boolean(metadata.parentUUID))).map((person) =>
        metadata.parentUUID && person.location === 'meeting'
          ? { ...person, location: 'breakout-room' as const } : person);
      const existing = await getActiveLiveSessionForMeeting(metadata.meetingUUID);
      const previous = existing?.breakoutObservations?.at(-1);
      session = existing && (metadata.parentUUID || previous?.parentUUID || previous?.state === 'open')
        ? existing
        : await startNewSession({ ...metadata, startedAt: referenceTime });
    }

    log.debug('[Meeting.svelte] New session created:', {
      sessionId: session.id,
      sessionDbId: session.id,
      originSessionKey: session.originSessionKey,
    });

    currentSessionId = Number(session.id);
    if (COMPANION_BACKEND) {
      zoomSdk.bindCompanionSession(session.originSessionKey);
    }

    // Auto-select roster mode if roster is loaded
    if (hasRosterLoaded() && session.mode !== 'roster' && !session.breakoutObservations?.length) {
      await setSessionMode(Number(session.id), 'roster');
    }

    const shouldSeedSession =
      session.movementEvents.length === 0 &&
      session.rosterObservations.length === 0 &&
      session.latestRoster.length === 0;
    const initialEvents = shouldSeedSession
      ? buildInitialEvents(participants, replaySeedAt ?? referenceTime)
      : [];
    if (shouldSeedSession && initialEvents.length > 0) {
      await appendSessionEvents({
        sessionId: Number(session.id),
        events: initialEvents,
        latestRoster: participants,
      });
    } else if (COMPANION_BACKEND) {
      await replaceLatestRoster(Number(session.id), participants);
    }
    if (COMPANION_BACKEND && replaySeedSequence > 0) zoomSdk.acknowledgeCompanionSequence(replaySeedSequence);

    log.debug('[Meeting.svelte] bootstrapNewSession() completed:', {
      currentSessionId,
      initialEventsCount: initialEvents.length,
    });
  }

  async function pushMeetingOwnedSyncData() {
    const [sessions, aliasMutations] = await Promise.all([
      getPendingMeetingSessionsForSync(),
      getPendingAliasMutationMessages(),
    ]);

    if (sessions.length > 0) {
      await sendSessionUpserts(sessions, 'meeting');
    }
    if (aliasMutations.length > 0) {
      await sendAliasMutations(aliasMutations, 'meeting');
    }
  }

  async function flushPendingParticipantEvents(options?: {
    skipRosterRefresh?: boolean;
  }) {
    if (!currentSessionId) {
      return;
    }

    if (!COMPANION_BACKEND && !options?.skipRosterRefresh) {
      await refreshBreakoutAttendance();
      return;
    }
    if (options?.skipRosterRefresh) await breakoutRefresh;

    if (!canCapture && !options?.skipRosterRefresh) {
      return;
    }

    if (rosterRefreshTimeoutId) {
      clearTimeout(rosterRefreshTimeoutId);
      rosterRefreshTimeoutId = null;
    }

    const finalBoundaries = options?.skipRosterRefresh ? breakoutBoundaries : [];
    if (pendingEvents.length === 0 && finalBoundaries.length === 0) {
      return;
    }

    const eventsToSave = [...pendingEvents];
    const companionSequenceToSave = pendingCompanionSequence;
    let latestRoster: ZoomParticipantRecord[] | undefined;

    if (!options?.skipRosterRefresh) {
      try {
        latestRoster = await getCurrentMeetingParticipants();
      } catch (error) {
        log.debug(
          '[Meeting.svelte] flushPendingParticipantEvents deferred after privileged API failure',
          error
        );
        return;
      }
    }

    try {
      const last = options?.skipRosterRefresh
        ? (await getSessionById(currentSessionId)) : undefined;
      const latestBreakout = last?.breakoutObservations?.at(-1);
      const closingBoundary = finalBoundaries.at(-1);
      const duringBreakout = closingBoundary || latestBreakout?.parentUUID ||
        lastKnownBreakoutState(last?.breakoutObservations) === 'open';
      const breakout = closingBoundary ?? latestBreakout;
      if (last && duringBreakout) {
        const leaving = new Set(eventsToSave.filter((event) => event.type === 'leave')
          .map((event) => event.participant.participantUUID));
        latestRoster = last.latestRoster.filter((person) => !leaving.has(person.participantUUID));
      }
      await appendSessionEvents({
        sessionId: currentSessionId,
        events: eventsToSave,
        latestRoster,
        breakout: duringBreakout && breakout ? {
          ...breakout,
          timestamp: eventsToSave.at(-1)?.timestamp ?? breakout.timestamp,
          meetingUUID: latestBreakout?.meetingUUID,
          parentUUID: latestBreakout?.parentUUID,
        } : undefined,
        breakoutBoundaries: finalBoundaries,
        scopeChanged: Boolean(duringBreakout),
      });
      breakoutBoundaries = breakoutBoundaries.slice(finalBoundaries.length);
      if (COMPANION_BACKEND && companionSequenceToSave > 0) {
        zoomSdk.acknowledgeCompanionSequence(companionSequenceToSave);
        pendingCompanionSequence = Math.max(0, pendingCompanionSequence > companionSequenceToSave ? pendingCompanionSequence : 0);
      }

      const consumedEventIds = new Set(eventsToSave.map((event) => event.id));
      pendingEvents = pendingEvents.filter(
        (event) => !consumedEventIds.has(event.id)
      );
    } catch (error) {
      if (error instanceof Error && error.message === 'Session not found.') {
        log.debug(
          '[Meeting.svelte] flushPendingParticipantEvents skipped after session disappeared',
          {
            currentSessionId,
            pendingEventCount: eventsToSave.length,
          }
        );
        return;
      }

      throw error;
    }
  }

  function refreshBreakoutAttendance() {
    if (breakoutRefresh) return breakoutRefresh;
    const sessionId = currentSessionId;
    if (!sessionId || !canCapture || isFinalizingFromMeeting) return;
    const events = [...pendingEvents];
    const boundaries = [...breakoutBoundaries];
    const scopeChanged = breakoutScopeChanged;
    breakoutScopeChanged = false;
    const task = (async (): Promise<boolean | undefined> => {
      const contextRequest = zoomSdk.getMeetingUUID();
      const [context, roomList, roster] = await Promise.allSettled([
        contextRequest,
        zoomSdk.getBreakoutRoomList(),
        contextRequest.then(
          (location) => getCurrentMeetingParticipants(Boolean(location.parentUUID)),
          () => getCurrentMeetingParticipants()
        ),
      ]);
      if (sessionId !== currentSessionId) return;
      if (breakoutScopeChanged || breakoutBoundaries.length > boundaries.length) {
        // A change during the read makes its roster and room list incomparable.
        breakoutScopeChanged ||= scopeChanged;
        schedulePendingFlush();
        return;
      }
      const previous = $activeSession?.breakoutObservations?.at(-1);
      const location = context.status === 'fulfilled' ? context.value : undefined;
      const parentMeeting = location?.parentUUID || location?.meetingUUID;
      if (parentMeeting && $activeSession?.meetingUUID && parentMeeting !== $activeSession.meetingUUID) return;
      const parentUUID = location ? location.parentUUID : previous?.parentUUID;
      const listClosed = roomList.status === 'rejected' && isBreakoutListClosed(roomList.reason);
      const boundaryState = boundaries.at(-1)?.state;
      const listState = roomList.status === 'fulfilled' ? roomList.value.state : listClosed ? 'closed' : 'unavailable';
      const state = boundaryState ?? (listState === 'closed' && parentUUID ? 'unavailable' : listState);
      const replayTime = getReplayReferenceTime();
      const observation: BreakoutObservation = {
        timestamp: replayTime ? (
          [events.at(-1)?.timestamp, boundaries.at(-1)?.timestamp].filter(Boolean).sort().at(-1) ??
          previous?.timestamp ?? replayTime
        ) : new Date().toISOString(),
        state,
        rooms: state === 'open' && roomList.status === 'fulfilled' && roomList.value.state === 'open'
          ? normalizeBreakoutRooms(roomList.value) : [],
        meetingUUID: location?.meetingUUID ?? previous?.meetingUUID,
        parentUUID,
      };
      const mayBeInBreakouts = scopeChanged || observation.parentUUID ||
        observation.state === 'open' || boundaries.some((item) => item.state === 'open') ||
        lastKnownBreakoutState($activeSession?.breakoutObservations) === 'open';
      const rosterIsUsable = roster.status === 'fulfilled' && (location || !mayBeInBreakouts);
      if (!rosterIsUsable && !mayBeInBreakouts) return;

      await appendSessionEvents({
        sessionId,
        events,
        latestRoster: rosterIsUsable ? roster.value : undefined,
        breakout: observation,
        breakoutBoundaries: boundaries,
        scopeChanged: scopeChanged && !location,
      });
      const consumed = new Set(events.map((event) => event.id));
      pendingEvents = pendingEvents.filter((event) => !consumed.has(event.id));
      breakoutBoundaries = breakoutBoundaries.slice(boundaries.length);
      const retry = observation.state === 'unavailable' || !rosterIsUsable ||
        (state === 'open' && !(roomList.status === 'fulfilled' && roomList.value.state === 'open'));
      breakoutFailures = retry ? Math.min(3, breakoutFailures + 1) : 0;
      clearTimeout(breakoutRetry);
      if (retry && (mayBeInBreakouts || breakoutFailures === 1)) {
        breakoutRetry = setTimeout(() => void refreshBreakoutAttendance(), Math.min(4000, 1000 * 2 ** breakoutFailures));
      }
      return Boolean(rosterIsUsable);
    })().catch((error) => {
      log.debug('Breakout attendance refresh failed', error);
      return undefined;
    }).finally(() => {
      breakoutRefresh = undefined;
      const attempted = new Set(events.map((event) => event.id));
      if (currentSessionId === sessionId && pendingEvents.some((event) => !attempted.has(event.id))) {
        schedulePendingFlush();
      }
    });
    breakoutRefresh = task;
    return task;
  }

  async function refreshAttendanceRoster() {
    const id = currentSessionId;
    if (!id) return;
    if (!await refreshBreakoutAttendance()) return;
    return (await getSessionById(id))?.latestRoster;
  }

  // Recording functions
  async function startRecording() {
    if (zoomSdk.getIsRecording()) return;

    const metadata = await getMeetingMetadata();
    const sessionId = `recording-${Date.now()}`;

    zoomSdk.startRecording(sessionId, metadata);

    // Sync state after starting
    isRecording = zoomSdk.getIsRecording();
    recordingStartTime = new Date();
    recordedEventsCount = zoomSdk.getEventsCount();

    toast.success(
      t('已开始录制 Zoom SDK 事件', 'Started recording Zoom SDK events')
    );
  }

  async function stopRecording() {
    if (!zoomSdk.getIsRecording()) return;

    const recording = zoomSdk.stopRecording();
    if (!recording) {
      toast.error(t('录制功能未启用', 'Recording is not enabled'));
      return;
    }

    isRecording = false;
    recordedEventsCount = recording.events.length;
    const duration = recordingStartTime
      ? Date.now() - recordingStartTime.getTime()
      : 0;
    recordingStartTime = null;

    try {
      await downloadRecordedSession(recording);

      toast.success(
        t(
          `录制完成！共录制 ${recording.events.length} 个事件，耗时 ${Math.round(duration / 1000)} 秒`,
          `Recording completed! ${recording.events.length} events recorded in ${Math.round(duration / 1000)} seconds`
        )
      );
    } catch (error) {
      console.error('Failed to download recording:', error);
      toast.error(t('上传录制文件失败', 'Failed to upload recording'));
    }
  }

  function areSameRosterSnapshots(
    left: ZoomParticipantRecord[],
    right: ZoomParticipantRecord[]
  ) {
    if (left.length !== right.length) {
      return false;
    }

    const leftSorted = [...left].sort((a, b) =>
      a.participantUUID.localeCompare(b.participantUUID)
    );
    const rightSorted = [...right].sort((a, b) =>
      a.participantUUID.localeCompare(b.participantUUID)
    );

    return leftSorted.every((participant, index) => {
      const candidate = rightSorted[index];
      return (
        participant.participantUUID === candidate.participantUUID &&
        participant.screenName === candidate.screenName &&
        participant.role === candidate.role &&
        participant.location === candidate.location
      );
    });
  }

  async function refreshLatestRosterSnapshot() {
    if (!currentSessionId) {
      return;
    }

    if (!canCapture) {
      return;
    }

    if (!COMPANION_BACKEND) {
      await refreshBreakoutAttendance();
      return;
    }

    if (pendingEvents.length > 0) {
      await flushPendingParticipantEvents();
      return;
    }

    let latestRoster: ZoomParticipantRecord[];
    try {
      latestRoster = await getCurrentMeetingParticipants();
    } catch (error) {
      log.debug(
        '[Meeting.svelte] refreshLatestRosterSnapshot skipped after privileged API failure',
        error
      );
      return;
    }

    if (
      areSameRosterSnapshots(latestRoster, $activeSession?.latestRoster ?? [])
    ) {
      return;
    }

    await replaceLatestRoster(currentSessionId, latestRoster);
  }

  function schedulePendingFlush() {
    if (!canCapture) {
      return;
    }

    if (rosterRefreshTimeoutId) {
      clearTimeout(rosterRefreshTimeoutId);
    }

    // Zoom can fire multiple participant/waiting-room callbacks in a burst.
    // Coalescing them into one roster refresh keeps rename diffs accurate and
    // avoids recording noisy intermediate snapshots.
    rosterRefreshTimeoutId = setTimeout(() => {
      void flushPendingParticipantEvents();
    }, ROSTER_REFRESH_DEBOUNCE_MS);
  }

  function queueRaiseHandMutation(task: () => Promise<void>) {
    raiseHandQueue = raiseHandQueue
      .then(task)
      .catch((error) => {
        console.error('[RaiseHand] Failed to process queued mutation:', error);
      });
    return raiseHandQueue;
  }

  function getRaiseHandEntriesSource() {
    return raiseHandEntriesCache.length > 0
      ? raiseHandEntriesCache
      : ($activeSession?.raiseHandEntries ?? []);
  }

  function registerListeners() {
    if (hasRegisteredListeners) {
      return;
    }

    zoomSdk.onMeeting((event) => {
      void (async () => {
        if (
          event.action !== 'ended' ||
          !currentSessionId ||
          isFinalizingFromMeeting
        ) {
          return;
        }
        noteCompanionSequence(event);

        isFinalizingFromMeeting = true;
        // The companion build reuses one panel across meetings, so there the
        // automatic start has to stay armed for the next meeting.
        hasMeetingEnded = !COMPANION_BACKEND;
        const endedAt =
          typeof event.timestamp === 'number'
            ? new Date(event.timestamp * 1000).toISOString()
            : new Date().toISOString();

        try {
          // Zoom no longer allows participant roster reads during onMeeting
          // teardown, so this path must only persist already-buffered facts.
          await flushPendingParticipantEvents({ skipRosterRefresh: true });
          await finalizeSession(currentSessionId, endedAt);
          zoomSdk.acknowledgeCompanionSequence(Number((event as any).sequence ?? 0));
        } catch (error) {
          console.error(
            '[Meeting.svelte] Failed to finalize session from onMeeting:',
            error
          );
        }

        try {
          // The ended state must propagate through the normal meeting-owned
          // sync envelopes; Main should never infer it from lifecycle hints.
          await sendSyncHello('meeting');
          await pushMeetingOwnedSyncData();
        } catch (error) {
          console.error(
            '[Meeting.svelte] Failed to sync finalized session from onMeeting:',
            error
          );
        } finally {
          handleSessionEnded();
          isFinalizingFromMeeting = false;
        }
      })();
    });

    zoomSdk.onParticipantChange((event) => {
      void (async () => {
        if (!currentSessionId) {
          return;
        }

        try {
          noteCompanionSequence(event);
          if (COMPANION_BACKEND && event.participants.some((participant: any) => participant.status === 'update')) {
            await refreshLatestRosterSnapshot();
            zoomSdk.acknowledgeCompanionSequence(Number((event as any).sequence ?? 0));
            return;
          }
          const timestamp = new Date(event.timestamp * 1000).toISOString();
          const events: SessionEvent[] = event.participants.filter(
            (participant) => participant.status === 'join' || participant.status === 'leave'
          ).map(
            (participant) => {
              const mapped = mapMeetingParticipant(participant, 'meeting');
              return {
                id: makeEventId(
                  participant.status,
                  mapped.participantUUID,
                  timestamp
                ),
                timestamp,
                type: participant.status === 'join' ? 'join' : 'leave',
                participant: mapped,
              };
            }
          );

          pendingEvents = [...pendingEvents, ...events];
          schedulePendingFlush();
        } catch (error) {
          console.error(error);
        }
      })();
    });

    zoomSdk.onWaitingRoomParticipantJoin((event) => {
      void (async () => {
        if (!currentSessionId) {
          return;
        }

        try {
          noteCompanionSequence(event);
          const timestamp = new Date(event.timestamp * 1000).toISOString();

          // If participant was put from main meeting to waiting room, fire a leave event first
          if (event.participant.action === 'putFromMainMeeting') {
            const leaveEvents = buildParticipantChangeEvents({
              timestampSeconds: event.timestamp,
              participants: [event.participant],
              type: 'leave',
              location: 'meeting',
            });
            pendingEvents = [...pendingEvents, ...leaveEvents];
          }

          // Then fire the waiting room join event
          const joinEvents = buildParticipantChangeEvents({
            timestampSeconds: event.timestamp,
            participants: [event.participant],
            type:
              event.participant.action === 'joinMeeting'
                ? 'waitingRoomJoinFromOutside'
                : 'waitingRoomJoinFromMeeting',
            location: 'waiting-room',
          });

          pendingEvents = [...pendingEvents, ...joinEvents];
          schedulePendingFlush();
        } catch (error) {
          console.error(error);
        }
      })();
    });

    zoomSdk.onWaitingRoomParticipantLeave((event) => {
      void (async () => {
        if (!currentSessionId) {
          return;
        }

        try {
          noteCompanionSequence(event);
          const events = buildParticipantChangeEvents({
            timestampSeconds: event.timestamp,
            participants: [event.participant],
            type: 'waitingRoomLeave',
            location: 'waiting-room',
          });

          pendingEvents = [...pendingEvents, ...events];
          schedulePendingFlush();
        } catch (error) {
          console.error(error);
        }
      })();
    });

    zoomSdk.onFeedbackReaction((event) => {
      void queueRaiseHandMutation(async () => {
        try {
          noteCompanionSequence(event);
          if (!currentSessionId) {
            return;
          }

          const currentEntries = getRaiseHandEntriesSource();
          const hasActiveHand = hasActiveRaisedHand(
            currentEntries,
            event.participantUUID
          );
          const screenName = resolveRaiseHandParticipantName({
            participantUUID: event.participantUUID,
            raiseHandEntries: currentEntries,
            participants: $activeSession?.latestRoster ?? [],
          });

          if (event.feedback === 'raiseHand') {
            if (hasActiveHand) {
              zoomSdk.acknowledgeCompanionSequence(Number((event as any).sequence ?? 0));
              return;
            }

            raiseHandSequence += 1;
            const entry: RaiseHandEntry = {
              id: crypto.randomUUID(),
              participantUUID: event.participantUUID,
              screenName,
              timestamp: new Date(event.timestamp * 1000).toISOString(),
              action: 'raise',
              sequence: raiseHandSequence,
              receivedAt: Date.now(),
            };

            await appendRaiseHandEntry(currentSessionId, entry);
            zoomSdk.acknowledgeCompanionSequence(Number((event as any).sequence ?? 0));
            raiseHandEntriesCache = [...currentEntries, entry];
            return;
          }

          if (!hasActiveHand) {
            zoomSdk.acknowledgeCompanionSequence(Number((event as any).sequence ?? 0));
            return;
          }

          raiseHandSequence += 1;
          const entry: RaiseHandEntry = {
            id: crypto.randomUUID(),
            participantUUID: event.participantUUID,
            screenName,
            timestamp: new Date(event.timestamp * 1000).toISOString(),
            action: 'lower',
            sequence: raiseHandSequence,
            receivedAt: Date.now(),
          };

          await appendRaiseHandEntry(currentSessionId, entry);
          zoomSdk.acknowledgeCompanionSequence(Number((event as any).sequence ?? 0));
          raiseHandEntriesCache = [...currentEntries, entry];
        } catch (error) {
          console.error(
            '[RaiseHand] Failed to track feedback reaction:',
            error
          );
        }
      });
    });

    zoomSdk.onRemoveFeedbackReaction((event) => {
      void queueRaiseHandMutation(async () => {
        try {
          noteCompanionSequence(event);
          if (!currentSessionId) {
            return;
          }

          const currentEntries = getRaiseHandEntriesSource();
          if (!hasActiveRaisedHand(currentEntries, event.participantUUID)) {
            zoomSdk.acknowledgeCompanionSequence(Number((event as any).sequence ?? 0));
            return;
          }

          raiseHandSequence += 1;
          const entry: RaiseHandEntry = {
            id: crypto.randomUUID(),
            participantUUID: event.participantUUID,
            screenName: resolveRaiseHandParticipantName({
              participantUUID: event.participantUUID,
              raiseHandEntries: currentEntries,
              participants: $activeSession?.latestRoster ?? [],
            }),
            timestamp: new Date(event.timestamp * 1000).toISOString(),
            action: 'lower',
            sequence: raiseHandSequence,
            receivedAt: Date.now(),
          };

          await appendRaiseHandEntry(currentSessionId, entry);
          zoomSdk.acknowledgeCompanionSequence(Number((event as any).sequence ?? 0));
          raiseHandEntriesCache = [...currentEntries, entry];
        } catch (error) {
          console.error(
            '[RaiseHand] Failed to track remove feedback reaction:',
            error
          );
        }
      });
    });

    hasRegisteredListeners = true;
    if (COMPANION_BACKEND) zoomSdk.flushCompanionBufferedEvents();
  }

  async function startTracking() {
    log.debug('[Meeting.svelte] startTracking() called:', {
      hasStartedSession,
      currentSessionId,
      userRole: $userRole,
      timestamp: new Date().toISOString(),
    });

    if (!canCapture) {
      log.debug(
        '[Meeting.svelte] startTracking() waiting for host/coHost role:',
        {
          userRole: $userRole,
        }
      );
      return;
    }

    if (hasStartedSession || currentSessionId || isStarting) {
      return;
    }

    isStarting = true;
    errorMessage = '';

    try {
      await runMeetingStartupSingleFlight(async () => {
        await bootstrapNewSession();
      });
      hasStartedSession = true;
      registerListeners();
      toast.success(t('考勤记录已开始。', 'Attendance record started.'));
      log.debug('[Meeting.svelte] startTracking() completed successfully:', {
        currentSessionId,
      });
    } catch (error) {
      console.error('[Meeting.svelte] startTracking() failed:', error);
      const errorMsg = `${t('初始化失败：', 'Failed to initialize: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
      toast.error(errorMsg);
      hasStartedSession = false;
      currentSessionId = null;
    } finally {
      isStarting = false;
      initDone = true;
    }
  }

  function handleSessionEnded() {
    log.debug('[Meeting.svelte] Session ended handler called:', {
      currentSessionId,
      hasStartedSession,
      timestamp: new Date().toISOString(),
    });
    currentSessionId = null;
    hasStartedSession = false;
    breakoutBoundaries = [];
    breakoutScopeChanged = false;
    breakoutFailures = 0;
  }

  $effect(() => {
    if (!currentSessionId || !canCapture) {
      if (rosterPollIntervalId) {
        clearInterval(rosterPollIntervalId);
        rosterPollIntervalId = null;
      }
      return;
    }

    // Rename-only changes are not always surfaced as dedicated SDK events, so
    // keep a low-frequency roster poll running during an active session.
    const unsubscribe = COMPANION_BACKEND ? undefined : zoomSdk.onBreakoutRoomUpdates((signal) => {
      breakoutScopeChanged ||= Boolean(signal.scopeChanged);
      if (signal.state) {
        breakoutBoundaries.push({
          timestamp: Number.isFinite(signal.timestamp)
            ? new Date(signal.timestamp * 1000).toISOString() : new Date().toISOString(),
          state: signal.state,
          rooms: [],
        });
      }
      schedulePendingFlush();
    });
    rosterPollIntervalId = setInterval(() => {
      void refreshLatestRosterSnapshot();
    }, COMPANION_BACKEND ? ROSTER_POLL_INTERVAL_MS : BREAKOUT_POLL_INTERVAL_MS);

    return () => {
      unsubscribe?.();
      clearTimeout(breakoutRetry);
      if (rosterPollIntervalId) {
        clearInterval(rosterPollIntervalId);
        rosterPollIntervalId = null;
      }
      if (rosterRefreshTimeoutId) {
        clearTimeout(rosterRefreshTimeoutId);
        rosterRefreshTimeoutId = null;
      }
    };
  });

  $effect(() => {
    const maxSequence = Math.max(
      0,
      ...($activeSession?.raiseHandEntries ?? []).map(
        (entry) => entry.sequence ?? 0
      )
    );
    raiseHandSequence = maxSequence;
    raiseHandEntriesCache = [...($activeSession?.raiseHandEntries ?? [])];
  });

  $effect(() => {
    registerMeetingRuntime({
      getCurrentSessionId: () => currentSessionId,
      getActiveSession: () => $activeSession,
      getMeetingProfiles: () => $meetingProfiles ?? [],
      getCurrentParticipants: getCurrentMeetingParticipants,
      refreshAttendanceRoster: COMPANION_BACKEND ? undefined : refreshAttendanceRoster,
      getCurrentUserUUID: getCurrentMeetingUserUUID,
      hasRosterLoaded,
      flushPendingEvents: flushPendingParticipantEvents,
      onSessionEnded: handleSessionEnded,
    });

    return () => {
      clearMeetingRuntime();
    };
  });

  // Sync recording state from wrapper
  $effect(() => {
    if (!isRecording && zoomSdk.getIsRecording()) {
      // Recording was started externally (e.g., auto-start in App.svelte)
      isRecording = true;
      recordingStartTime = new Date();
      recordedEventsCount = zoomSdk.getEventsCount();
      log.debug(
        '[Meeting.svelte] Recording state synced from wrapper (auto-started)'
      );
    } else if (isRecording && !zoomSdk.getIsRecording()) {
      // Recording was stopped externally
      isRecording = false;
      recordingStartTime = null;
      log.debug(
        '[Meeting.svelte] Recording state synced from wrapper (stopped)'
      );
    }

    // Update event count periodically while recording
    if (isRecording) {
      const updateEventCount = () => {
        recordedEventsCount = zoomSdk.getEventsCount();
      };
      const intervalId = setInterval(updateEventCount, 1000);
      return () => clearInterval(intervalId);
    }
  });

  $effect(() => {
    // For host/cohost: Start capturing meeting data
    if (
      canCapture &&
      !hasMeetingEnded &&
      !hasStartedSession &&
      !currentSessionId &&
      !isStarting
    ) {
      void startTracking();
    }
    // For non-host: Just mark as initialized to show sync UI
    else if (
      !canCapture &&
      $userRole !== '' &&
      !initDone
    ) {
      log.debug(
        '[Meeting.svelte] Non-host user detected, enabling limited UI mode with sync available:'
      );
      initDone = true;
    }
  });

  $effect(() => {
    // A role that is lost and then given back means the user is in a live
    // meeting again, so let the automatic start run when it returns.
    if (!canCapture && hasMeetingEnded) {
      hasMeetingEnded = false;
    }
  });

  $effect(() => {
    if (($activeSession?.latestRoster?.length ?? 0) > 0) {
      void checkAndHandleBlacklistAction();
    }
  });

  import { changeModeAction } from './meeting-runtime';
  import { APP_DISPLAY_NAME } from '../../config/app-config';

  let isBusy = $state(false);

  async function handleModeChange(mode: 'generic' | 'roster') {
    isBusy = true;
    try {
      await changeModeAction(mode);
    } finally {
      isBusy = false;
    }
  }

  async function handleToggleMode() {
    if (!$activeSession) {
      return;
    }
    if ($activeSession.mode === 'generic') {
      await handleModeChange('roster');
      return;
    }
    await handleModeChange('generic');
  }

  async function handleStopSessionClick() {
    showStopDialog = true;
  }

  async function handleStopSessionConfirmed() {
    isStoppingSession = true;
    try {
      await stopSessionAction();
      
      // Auto-sync after stopping
      try {
        await sendSyncHello('meeting');
        await new Promise((resolve) => setTimeout(resolve, 100));
        const sessionsToSync = await getPendingMeetingSessionsForSync();
        if (sessionsToSync.length > 0) {
          await sendSessionUpserts(sessionsToSync, 'meeting');
        }
        toast.success(
          t(
            '考勤记录已停止并已同步。',
            'Attendance record stopped and synced to settings panel.'
          )
        );
      } catch (syncError) {
        console.error('[Meeting.svelte] Sync error after stop:', syncError);
        toast.warning(
          t(
            '考勤记录已停止，但同步失败。稍后可手动同步。',
            'Attendance record stopped but sync failed. You can manually sync later.'
          )
        );
      }

      showStopDialog = false;
      currentSessionId = null;
    } catch (error) {
      console.error('[Meeting.svelte] Failed to stop session:', error);
      toast.error(
        t(
          '停止考勤记录失败。',
          'Failed to stop attendance record.'
        )
      );
    } finally {
      isStoppingSession = false;
    }
  }

  async function handleStartSessionClick() {
    isStartingSession = true;
    try {
      const newSession = await startSessionAction();
      currentSessionId = Number(newSession.id);
      hasStartedSession = true;
      
      // Register the runtime for the new session
      registerMeetingRuntime({
        getCurrentSessionId: () => currentSessionId,
        getActiveSession: () => $activeSession,
        getMeetingProfiles: () => $meetingProfiles ?? [],
        getCurrentParticipants: getCurrentMeetingParticipants,
        refreshAttendanceRoster: COMPANION_BACKEND ? undefined : refreshAttendanceRoster,
        getCurrentUserUUID: getCurrentMeetingUserUUID,
        hasRosterLoaded,
        flushPendingEvents: flushPendingParticipantEvents,
        onSessionEnded: () => {
          /* handled in onMeeting(ended) */
        },
      });

      toast.success(
        t(
          '新的考勤记录已开始。',
          'New attendance record started.'
        )
      );
    } catch (error) {
      console.error('[Meeting.svelte] Failed to start session:', error);
      toast.error(
        t(
          '启动考勤记录失败。',
          'Failed to start attendance record.'
        )
      );
    } finally {
      isStartingSession = false;
    }
  }

  async function handleStopDialogCancel() {
    showStopDialog = false;
  }
</script>

<svelte:window
  onclick={handleScaleWindowClick}
  onkeydown={handleScaleWindowKeyDown}
/>

<div
  class="meeting-shell"
  style={`--meeting-scale: ${SCALE_ZOOM[effectiveMeetingScale]};`}
>

  <!-- Ultra-compact header bar (always visible) (28px) -->
  <div class="mh-bar">
    <span class="mh-app-name">{t(APP_DISPLAY_NAME.zhShort, APP_DISPLAY_NAME.enShort)}</span>
    <div class="mh-bar-center">
      <span
        class="mh-connection-dot"
        class:mh-connected={$effectiveConnection}
      ></span>
      <span class="mh-connection-text">
        {#if COMPANION_BACKEND}
          <Tooltip content={t('角色来自当前 Zoom 会议', 'Role reported by the current Zoom meeting')}>
            <span>{t('伴侣模式 · ', 'Companion · ')}{$userRole}</span>
          </Tooltip>
        {:else if !canCapture}
          <Tooltip
            content={t(
              '受限模式：可同步配置数据，但需要 Host/Co-Host 权限才能记录考勤',
              'Limited mode: Can sync config, but Host/Co-Host privileges are needed to capture attendance'
            )}
          >
            <span>
              {$effectiveConnection
                ? t('已连接设置端 (受限)', 'Settings connected (limited)')
                : t('未连接设置端 (受限)', 'Settings disconnected (limited)')}
            </span>
          </Tooltip>
        {:else}
          <Tooltip
            content={$effectiveConnection
              ? t('已与设置端建立连接，点击同步按钮可手动同步', 'Connected to settings panel. Use the sync button to sync manually.')
              : t('未连接设置端。请在设置端打开本应用以建立连接', 'Not connected to settings panel. Open this app in the settings panel to connect.')}
          >
            <span>
              {$effectiveConnection
                ? t('已连接设置端', 'Settings connected')
                : t('未连接设置端', 'Settings disconnected')}
            </span>
          </Tooltip>
        {/if}
      </span>
    </div>
    <div class="mh-bar-right">
      {#if $activeSession?.isActive}
        <Tooltip content={t('停止考勤记录', 'Stop Attendance Record')}>
          <button
            class="mh-stop-btn"
            onclick={handleStopSessionClick}
            disabled={isStoppingSession}
          >
            ⏹
          </button>
        </Tooltip>
      {/if}
      {#if $effectiveConnection}
        <SyncButton
          syncStatus={$syncStatus}
          isSyncing={$isSyncing}
          onSync={async () => {
            await $appActions.triggerSync?.();
          }}
        />
      {/if}
      <Tooltip
        content={$isAppExpanded
          ? t('折叠窗口', 'Collapse')
          : t('展开窗口', 'Expand')}
      >
        <button
          class="mh-icon-btn"
          onclick={() => $appActions.toggleAppExpand?.()}
          >{$isAppExpanded ? '⇲' : '⤢'}</button
        >
      </Tooltip>
      <Tooltip content={t('切换语言', 'Language')}>
        <button class="mh-icon-btn mh-lang-btn" onclick={toggleUiLanguage}
          >{$uiLanguage === 'en' ? '中文' : 'EN'}</button
        >
      </Tooltip>
      <div
        class="mh-scale-control"
        role="group"
        aria-label={t('会议界面字号选择', 'Meeting UI size selector')}
      >
        <Tooltip
          content={t(
            `界面字号：${activeMeetingScaleOption.zh}`,
            `UI size: ${activeMeetingScaleOption.en}`
          )}
        >
          <button
            class="mh-icon-btn mh-scale-btn"
            aria-label={t('调整会议界面字号', 'Adjust meeting UI size')}
            aria-haspopup="menu"
            aria-expanded={isScaleMenuOpen}
            onclick={() => {
              isScaleMenuOpen = !isScaleMenuOpen;
            }}
          >
            {activeMeetingScaleOption.shortLabel}
          </button>
        </Tooltip>

        {#if isScaleMenuOpen}
          <div class="mh-scale-menu" role="menu">
            {#each meetingScaleOptions as option}
              <button
                type="button"
                class="mh-scale-menu-item"
                class:mh-scale-menu-item-active={effectiveMeetingScale === option.value}
                role="menuitemradio"
                aria-checked={effectiveMeetingScale === option.value}
                onclick={() => {
                  selectMeetingScale(option.value);
                }}
              >
                <span class="mh-scale-menu-item-label">{t(option.zh, option.en)}</span>
                <span class="mh-scale-menu-item-value">{Math.round(SCALE_ZOOM[option.value] * 100)}%</span>
              </button>
            {/each}
          </div>
        {/if}
      </div>
    </div>
  </div>

  {#if canCapture}
    {#if initDone}
      <!-- Underline tab navigation (32px) — only show when session is active -->
      {#if $activeSession?.isActive}
        <nav
          class="mh-tabs"
          aria-label={t('会议标签导航', 'Meeting tab navigation')}
        >
          {#each meetingTabs as tab}
            {@const isStatusTab = tab.href === '/tracker/status'}
            {@const isActive = isStatusTab 
              ? router.location.startsWith('/tracker/status')
              : router.location === tab.href}
            <a
              href={tab.href}
              class="mh-tab"
              class:mh-tab-active={isActive}
              use:link
            >
              {t(tab.zh, tab.en)}
            </a>
          {/each}
        </nav>
        
        <!-- Summary strip with mode switcher on the right -->
        {#if $activeSession}
        <div class="mh-summary-strip">
          <div class="left">
            {#if headerSummary.total > 0}
            {#each visibleSummaryConfigs as config, idx}
              {@const value = headerSummary[config.key]}
              <Tooltip content={t(
                config.key === 'seen' ? '到过（本次考勤记录中至少出现过一次）' : 
                config.key === 'fullPresent' ? '全程到场（按时到会且全程在场，未有早退）' : 
                config.key === 'late' ? '迟到（当前在会场但到达超过规定时间）' : 
                config.key === 'returned' ? '返回（离开后返回，且离开时长超过返回窗口）' : 
                config.key === 'leftEarly' ? '早退（已加入但当前不在会场）' : 
                config.key === 'absent' ? '缺席（花名册中应到但从未加入）' : 
                config.key === 'ignored' ? '忽略（未匹配的成员）' : 
                '总计（已匹配的所有人）',
                config.key === 'seen' ? 'Seen (observed at least once in this attendance record)' :
                config.key === 'fullPresent' ? 'Full Present (on time, stayed throughout, no absences)' :
                config.key === 'late' ? 'Late (currently here but arrived late)' :
                config.key === 'returned' ? 'Returned (left and came back after exceeding the return window)' :
                config.key === 'leftEarly' ? 'Left Early (joined but no longer here)' :
                config.key === 'absent' ? 'Absent (roster-expected, never joined)' :
                config.key === 'ignored' ? 'Ignored (not roster-matched)' :
                'Total (all roster-matched)'
              )}>
                <button
                  type="button"
                  class="mh-stat mh-stat-btn"
                  style="--stat-color: var({config.colorVar})"
                  onclick={() => config.key === 'ignored' ? handleUnmatchedClick() : handleStatClick(config.key)}
                >
                  <span class="mh-stat-num" style="color: var({config.colorVar})">{value}</span>
                  <span class="mh-stat-label">{t(config.zhCompact, config.enCompact)}</span>
                </button>
              </Tooltip>
              {#if idx < visibleSummaryConfigs.length - 1}
                <span class="mh-stat-divider">·</span>
              {/if}
            {/each}
            {/if}
          </div>
          <div class="right">
            <Tooltip content={t('考勤模式', 'Attendance Mode')}>
              <div class="mode-segment-group">
                <button
                  type="button"
                  class="mode-segment-btn"
                  class:mode-segment-active={$activeSession.mode === 'generic'}
                  onclick={() => handleModeChange('generic')}
                  disabled={isBusy}
                  aria-label={t('普通模式', 'Generic Mode')}
                >
                  {t('普通', 'Gen')}
                </button>
                <button
                  type="button"
                  class="mode-segment-btn"
                  class:mode-segment-active={$activeSession.mode === 'roster'}
                  onclick={() => handleModeChange('roster')}
                  disabled={isBusy || ($rosterPeople?.length ?? 0) === 0}
                  aria-label={t('花名册模式', 'Roster Mode')}
                >
                  {t('花名册', 'Roster')}
                </button>
              </div>
            </Tooltip>
          </div>
        </div>
      {/if}
      {/if}

      <!-- Tab content area — takes remaining viewport -->
      <div class="meeting-content-area">
        {#if $activeSession?.isActive}
          <MeetingTabsRouter />
        {:else}
          <SessionStoppedState
            isLoading={isStartingSession}
            onStartSession={handleStartSessionClick}
          />
        {/if}
      </div>
    {:else}
      <SurfaceLoader
        params={{
          badgeZh: '会议端',
          badgeEn: 'Meeting Panel',
          titleZh: '正在初始化会议数据',
          titleEn: 'Initializing meeting data',
          descriptionZh: '正在整理与会者、考勤状态以及当前会话信息。',
          descriptionEn: 'Preparing participants, attendance status, and the current session state.',
          tone: 'meeting',
          compact: true,
          showAppName: false,
        }}
      />
    {/if}
  {:else if $userRole === ''}
    <Loading />
  {:else}
    <!-- Limited mode message for non-host users -->
    <div class="limited-mode-message">
      <div class="limited-mode-content">
        <h3 class="limited-mode-title">{t('权限受限', 'Limited Mode')}</h3>
        <p class="limited-mode-text">
          {t(
            '此考勤应用需要主持人或联合主持人权限才能进行现场记录。',
            'This attendance app requires host or co-host privileges to capture live attendance.'
          )}
        </p>
        <p class="limited-mode-text">
          {t(
            '但您现在可以与设置端同步配置信息。获得权限后，此页面将自动刷新。',
            'However, you can sync config with the settings panel now. This page will auto-refresh when you gain privileges.'
          )}
        </p>
        <div class="limited-mode-actions">
          <SyncButton
            syncStatus={$syncStatus}
            isSyncing={$isSyncing}
            onSync={async () => {
              await $appActions.triggerSync?.();
            }}
          />
        </div>
      </div>
    </div>
  {/if}
</div>

<!-- Stop Session Dialog -->
<StopSessionDialog
  isOpen={showStopDialog}
  isLoading={isStoppingSession}
  session={$activeSession}
  onConfirm={handleStopSessionConfirmed}
  onCancel={handleStopDialogCancel}
/>

<style>
  .meeting-shell {
    --meeting-scale: 1;
    width: calc(100% / var(--meeting-scale));
    box-sizing: border-box;
    min-width: 0;
    display: flex;
    flex-direction: column;
    height: calc(100vh / var(--meeting-scale));
    overflow: hidden;
    transform: scale(var(--meeting-scale));
    transform-origin: top left;
  }

  /* === Header bar — 28px === */
  .mh-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 8px;
    background: var(--haven-surface);
    border-bottom: 1px solid var(--haven-border);
    min-height: 28px;
    flex-shrink: 0;
  }

  .mh-app-name {
    font-size: 15px;
    font-weight: 600;
    color: var(--haven-primary);
    letter-spacing: 0.02em;
  }

  .mh-bar-center {
    display: flex;
    align-items: center;
    gap: 5px;
  }

  .mh-connection-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--haven-text-muted);
    flex-shrink: 0;
  }

  .mh-connection-dot.mh-connected {
    background: var(--haven-success);
  }

  .mh-connection-text {
    font-size: 11px;
    color: var(--haven-text-muted);
  }

  .mh-bar-right {
    display: flex;
    align-items: center;
    gap: 2px;
  }

  .mh-icon-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 26px;
    height: 26px;
    border: none;
    background: none;
    color: var(--haven-text-secondary);
    font-size: 13px;
    cursor: pointer;
    border-radius: 5px;
    padding: 0;
    transition: background var(--haven-transition);
  }

  .mh-icon-btn:hover {
    background: var(--haven-primary-tint);
    color: var(--haven-primary);
  }

  .mh-icon-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
    pointer-events: none;
  }

  .mh-lang-btn {
    font-size: 10px;
    font-weight: 600;
    letter-spacing: -0.02em;
  }

  .mh-scale-btn {
    /* Override fixed width from .mh-icon-btn so any label length fits. */
    width: auto;
    min-width: 26px;
    padding: 0 4px;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: -0.01em;
  }

  .mh-scale-control {
    position: relative;
    display: inline-flex;
    align-items: center;
  }

  .mh-scale-menu {
    position: absolute;
    top: calc(100% + 4px);
    right: 0;
    min-width: 148px;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius);
    background: var(--haven-bg);
    box-shadow: var(--haven-shadow-md);
    padding: 4px;
    display: flex;
    flex-direction: column;
    gap: 2px;
    z-index: 25;
  }

  .mh-scale-menu-item {
    border: none;
    background: var(--haven-bg);
    border-radius: var(--haven-radius-sm);
    color: var(--haven-text-secondary);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    width: 100%;
    padding: 6px 8px;
    cursor: pointer;
    font-size: 12px;
    text-align: left;
    transition: background var(--haven-transition), color var(--haven-transition);
  }

  .mh-scale-menu-item:hover {
    background: var(--haven-primary-tint);
    color: var(--haven-primary);
  }

  .mh-scale-menu-item-active {
    background: var(--haven-primary-wash);
    color: var(--haven-primary);
    font-weight: 600;
  }

  .mh-scale-menu-item-value {
    font-size: 11px;
    color: var(--haven-text-muted);
    font-variant-numeric: tabular-nums;
  }

  .mh-stop-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 26px;
    height: 26px;
    border: none;
    background: var(--haven-danger);
    color: white;
    font-size: 13px;
    cursor: pointer;
    border-radius: 5px;
    padding: 0;
    transition: all var(--haven-transition);
  }

  .mh-stop-btn:hover:not(:disabled) {
    background: #a31818;
  }

  .mh-stop-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
    pointer-events: none;
  }

  .mh-stop-btn:focus-visible {
    outline: 2px solid var(--haven-primary);
    outline-offset: 2px;
  }

  /* === Tab navigation — 32px, underline style === */
  .mh-tabs {
    display: flex;
    overflow-x: auto;
    scrollbar-width: thin;
    scrollbar-color: var(--haven-border) transparent;
    background: var(--haven-bg);
    border-bottom: 1px solid var(--haven-border);
    flex-shrink: 0;
    min-height: 32px;
  }

  .mh-tabs::-webkit-scrollbar {
    height: 3px;
  }

  .mh-tabs::-webkit-scrollbar-thumb {
    background: var(--haven-border);
    border-radius: 2px;
  }

  .mh-tab {
    flex-shrink: 0;
    padding: 6px 12px;
    font-size: 13px;
    font-weight: 500;
    border: none;
    background: none;
    color: var(--haven-text-muted);
    cursor: pointer;
    white-space: nowrap;
    text-decoration: none;
    border-bottom: 2px solid transparent;
    transition:
      color var(--haven-transition),
      border-color var(--haven-transition);
  }

  .mh-tab:hover {
    color: var(--haven-text);
  }

  .mh-tab:global(.mh-tab-active) {
    color: var(--haven-primary);
    border-bottom-color: var(--haven-primary);
    font-weight: 600;
  }

  /* === Summary strip — compact === */
  .mh-summary-strip {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    padding: 4px 10px;
    background: var(--haven-bg);
    border-bottom: 1px solid
      color-mix(in srgb, var(--haven-border) 60%, transparent);
    font-size: 13px;
    flex-shrink: 0;
  }

  .mh-summary-strip .left {
    display: flex;
    align-items: center;
    gap: 4px;
    flex-wrap: wrap;
    min-width: 0;
  }

  .mh-summary-strip .right {
    flex-shrink: 0;
  }

  .mh-stat {
    display: inline-flex;
    align-items: baseline;
    gap: 2px;
  }

  .mh-stat-num {
    font-weight: 700;
    font-size: 15px;
    font-variant-numeric: tabular-nums;
  }

  .mh-stat-label {
    font-size: 11px;
    color: var(--haven-text-muted);
  }

  .mh-stat-divider {
    color: var(--haven-border);
    font-size: 14px;
  }

  .mh-stat-btn {
    border: none;
    background: none;
    padding: 0;
    cursor: pointer;
    display: inline-flex;
    align-items: baseline;
    gap: 2px;
    transition: opacity var(--haven-transition);
  }

  .mh-stat-btn:hover {
    opacity: 0.7;
  }

  /* === Content area — fills remaining viewport === */
  .meeting-content-area {
    flex: 1;
    overflow-y: auto;
    min-height: 0;
    scrollbar-width: thin;
  }

  /* === Segmented button group (mode selector) === */
  .mode-segment-group {
    display: flex;
    gap: 0;
    border: 1.5px solid var(--haven-border);
    border-radius: var(--haven-radius);
    overflow: hidden;
    background: var(--haven-bg);
  }

  .mode-segment-btn {
    flex: 1;
    padding: 6px 12px;
    border: none;
    background: var(--haven-bg);
    color: var(--haven-text-secondary);
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    transition: all var(--haven-transition);
    border-right: 1.5px solid var(--haven-border);
    min-height: 28px;
    display: flex;
    align-items: center;
    justify-content: center;
    white-space: nowrap;
  }

  .mode-segment-btn:last-child {
    border-right: none;
  }

  .mode-segment-btn:hover:not(:disabled) {
    background: var(--haven-primary-wash);
    color: var(--haven-primary);
  }

  .mode-segment-btn.mode-segment-active {
    background: var(--haven-primary);
    color: var(--haven-bg);
    font-weight: 600;
  }

  .mode-segment-btn.mode-segment-active:hover:not(:disabled) {
    background: var(--haven-primary-hover);
  }

  .mode-segment-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
    pointer-events: none;
  }

  /* === Limited mode message === */
  .limited-mode-message {
    display: flex;
    align-items: center;
    justify-content: center;
    flex: 1;
    padding: 20px 16px;
  }

  .limited-mode-content {
    max-width: 320px;
    text-align: center;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .limited-mode-title {
    font-size: 16px;
    font-weight: 600;
    color: var(--haven-text);
    margin: 0;
    padding: 0;
  }

  .limited-mode-text {
    font-size: 13px;
    line-height: 1.5;
    color: var(--haven-text-secondary);
    margin: 0;
    padding: 0;
  }

  .limited-mode-actions {
    display: flex;
    justify-content: center;
    padding-top: 8px;
  }

  .limited-mode-message p {
    margin: 0;
    max-width: 300px;
  }
</style>
