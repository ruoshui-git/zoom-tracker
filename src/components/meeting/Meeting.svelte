<script lang="ts">
  import { zoomSdkWrapper as zoomSdk } from '../../lib/zoom-sdk-wrapper';
  import { link, router } from 'svelte-spa-router';
  import type {
    RaiseHandEntry,
    SessionEvent,
    ZoomParticipantRecord,
  } from '../../lib/models';
  import { pickText, uiLanguage, toggleUiLanguage } from '../../lib/i18n';
  import {
    hasActiveRaisedHand,
    resolveRaiseHandParticipantName,
  } from '../../lib/raise-hand-utils';
  import {
    activeSessionQuery,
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
  import { userRole } from '../../stores/zoom';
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
  import RecordingControls from './RecordingControls.svelte';
  import StopSessionDialog from './StopSessionDialog.svelte';
  import SessionStoppedState from './SessionStoppedState.svelte';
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
      zh: '事件日志',
      en: 'Event Logs',
    },
    {
      href: '/tracker/raise-hand',
      zh: '举手跟踪',
      en: 'Raise Hand',
    },
  ];

  let initDone = $state(false);
  let isStarting = $state(false);
  let statusMessage = $state('');
  let errorMessage = $state('');
  let hasStartedSession = false;
  let hasRegisteredListeners = false;
  let currentSessionId = $state<number | null>(null);
  let pendingEvents: SessionEvent[] = $state([]);
  let rosterRefreshTimeoutId: ReturnType<typeof setTimeout> | null = null;
  let rosterPollIntervalId: ReturnType<typeof setInterval> | null = null;
  let raiseHandSequence = $state(0);
  let isFinalizingFromMeeting = $state(false);

  // Recording state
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
  // Status semantics (documented in models.ts LiveStatus):
  //   present    – currently in meeting, arrived on time, never left (or left briefly)
  //   late       – currently in meeting but arrived after the late threshold
  //   missing    – roster-expected person who has never joined (roster mode only)
  //   leftEarly  – was in meeting at some point but is NOT currently present
  //   returnedAfterLongAbsence – was marked leftEarly, then came back
  //   unmatched/guest – in meeting but not matched to any roster person
  //
  // Summary bar numbers (roster mode):
  //   到场/Here       = all currently in meeting AND matched (includes late + returned)
  //   迟到/Late       = subset of "Here" who arrived late
  //   缺席/Missing    = roster-expected, never seen
  //   早退/Left       = matched person no longer in meeting
  //   返回/Returned   = matched person who left and came back (subset of "Here")
  //   不计入/Ignored  = unmatched/guest currently present
  //   总计/Total      = all matched people who have been seen OR are roster-expected
  //                     (i.e. everyone except unmatched/guest)
  let headerSummary = $derived.by(() => {
    const rows = $activeSession?.derivedRows ?? [];
    const isRosterMode = $activeSession?.mode === 'roster';
    
    // Helper: row is matched (not unmatched/guest)
    const isMatched = (r: any) => r.matchStatus === 'matched' || r.matchStatus === 'split';
    const isUnmatched = (r: any) => r.matchStatus === 'unmatched' || r.matchStatus === 'guest';
    
    // "Here" = currently in meeting & matched (includes late and returned)
    const here = isRosterMode
      ? rows.filter((r) => r.isCurrentlyPresent && isMatched(r)).length
      : rows.filter((r) => r.isCurrentlyPresent).length;
    
    // Late = currently in meeting & matched & arrived late
    const late = isRosterMode
      ? rows.filter((r) => r.isCurrentlyPresent && isMatched(r) && r.wasLate).length
      : rows.filter((r) => r.isCurrentlyPresent && r.wasLate).length;
    
    // Returned = currently in meeting & matched & returnedAfterLongAbsence
    const returned = isRosterMode
      ? rows.filter((r) => r.isCurrentlyPresent && isMatched(r) && r.currentStatus === 'returnedAfterLongAbsence').length
      : rows.filter((r) => r.isCurrentlyPresent && r.currentStatus === 'returnedAfterLongAbsence').length;
    
    // Missing = roster-expected, never joined (roster mode only)
    const missing = isRosterMode
      ? rows.filter((r) => r.currentStatus === 'missing' && isMatched(r)).length
      : 0;
    
    // Left Early = matched person who was here but is no longer present
    const leftEarly = isRosterMode
      ? rows.filter((r) => r.currentStatus === 'leftEarly' && isMatched(r)).length
      : rows.filter((r) => r.currentStatus === 'leftEarly').length;
    
    // Ignored = unmatched/guest currently present
    const ignored = isRosterMode
      ? rows.filter((r) => r.isCurrentlyPresent && isUnmatched(r)).length
      : 0;
    
    // Total = all matched people (seen or roster-expected), excluding unmatched/guest
    const total = isRosterMode
      ? rows.filter((r) => isMatched(r)).length
      : rows.length;
    
    return {
      here,
      late,
      returned,
      missing,
      leftEarly,
      ignored,
      total,
    };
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

    console.debug('[Meeting.svelte] headerSummary recalculated', {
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
      presentMatchedRows: (session.derivedRows ?? [])
        .filter(
          (row) =>
            row.isCurrentlyPresent &&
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

  function handleStatClick(status: string) {
    console.log('[Meeting.svelte] handleStatClick:', status);
    $appActions.setFilterPreset?.(status);
    $appActions.switchTab?.('/tracker/status');
  }

  function handleUnmatchedClick() {
    // Navigate to name matching subview without applying a filter preset
    // This lets the user see all unmatched participants in context
    console.log('[Meeting.svelte] handleUnmatchedClick');
    $appActions.switchTab?.('/tracker/status/matching');
  }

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

    return {
      meetingUUID: meetingUUID || undefined,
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
    return `${prefix}-${participantUUID}-${timestamp}-${Math.random().toString(36).slice(2, 8)}`;
  }

  function buildInitialEvents(
    participants: ZoomParticipantRecord[]
  ): SessionEvent[] {
    const timestamp = new Date().toISOString();
    return participants.map((participant) => ({
      id: makeEventId('initial', participant.participantUUID, timestamp),
      timestamp,
      type:
        participant.location === 'meeting'
          ? 'joinedBefore'
          : 'waitingRoomJoinedBefore',
      participant,
    }));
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
    console.log('[Meeting.svelte] bootstrapNewSession() called:', {
      currentSessionId,
      hasStartedSession,
      timestamp: new Date().toISOString(),
    });

    const metadata = await getMeetingMetadata();
    const participants = await getCurrentMeetingParticipants();
    const session = await startNewSession(metadata);

    console.log('[Meeting.svelte] New session created:', {
      sessionId: session.id,
      sessionDbId: session.id,
      originSessionKey: session.originSessionKey,
    });

    currentSessionId = Number(session.id);

    // Auto-select roster mode if roster is loaded
    if (hasRosterLoaded()) {
      await setSessionMode(Number(session.id), 'roster');
    }

    const shouldSeedSession =
      session.movementEvents.length === 0 &&
      session.rosterObservations.length === 0 &&
      session.latestRoster.length === 0;
    const initialEvents = shouldSeedSession
      ? buildInitialEvents(participants)
      : [];
    if (shouldSeedSession && initialEvents.length > 0) {
      await appendSessionEvents({
        sessionId: Number(session.id),
        events: initialEvents,
        latestRoster: participants,
      });
    } else {
      await replaceLatestRoster(Number(session.id), participants);
    }

    console.log('[Meeting.svelte] bootstrapNewSession() completed:', {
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

    if (rosterRefreshTimeoutId) {
      clearTimeout(rosterRefreshTimeoutId);
      rosterRefreshTimeoutId = null;
    }

    if (pendingEvents.length === 0) {
      return;
    }

    const eventsToSave = [...pendingEvents];
    pendingEvents = [];

    await appendSessionEvents({
      sessionId: currentSessionId,
      events: eventsToSave,
      latestRoster: options?.skipRosterRefresh
        ? undefined
        : await getCurrentMeetingParticipants(),
    });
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
      // Upload to Zoom download worker
      const response = await fetch(
        'https://zoom-download-worker.ruoshuim.workers.dev/upload',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            content: JSON.stringify(recording, null, 2),
            filename: `${recording.sessionId}.json`,
            type: 'application/json',
          }),
        }
      );

      if (!response.ok) {
        throw new Error(`Upload failed: ${response.status}`);
      }

      const { url } = await response.json();

      // Open download URL in Zoom
      await zoomSdk.openUrl({ url });

      toast.success(
        t(
          `录制完成！共录制 ${recording.events.length} 个事件，耗时 ${Math.round(duration / 1000)} 秒`,
          `Recording completed! ${recording.events.length} events recorded in ${Math.round(duration / 1000)} seconds`
        )
      );
    } catch (error) {
      console.error('Failed to upload recording:', error);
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

    if (pendingEvents.length > 0) {
      await flushPendingParticipantEvents();
      return;
    }

    const latestRoster = await getCurrentMeetingParticipants();
    if (
      areSameRosterSnapshots(latestRoster, $activeSession?.latestRoster ?? [])
    ) {
      return;
    }

    await replaceLatestRoster(currentSessionId, latestRoster);
  }

  function schedulePendingFlush() {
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

        isFinalizingFromMeeting = true;
        const endedAt =
          typeof event.timestamp === 'number'
            ? new Date(event.timestamp * 1000).toISOString()
            : new Date().toISOString();

        try {
          // Zoom no longer allows participant roster reads during onMeeting
          // teardown, so this path must only persist already-buffered facts.
          await flushPendingParticipantEvents({ skipRosterRefresh: true });
          await finalizeSession(currentSessionId, endedAt);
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
          const timestamp = new Date(event.timestamp * 1000).toISOString();
          const events: SessionEvent[] = event.participants.map(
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
      void (async () => {
        try {
          if (!currentSessionId) {
            return;
          }

          const currentEntries = $activeSession?.raiseHandEntries ?? [];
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
            return;
          }

          if (!hasActiveHand) {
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
        } catch (error) {
          console.error(
            '[RaiseHand] Failed to track feedback reaction:',
            error
          );
        }
      })();
    });

    zoomSdk.onRemoveFeedbackReaction((event) => {
      void (async () => {
        try {
          if (!currentSessionId) {
            return;
          }

          const currentEntries = $activeSession?.raiseHandEntries ?? [];
          if (!hasActiveRaisedHand(currentEntries, event.participantUUID)) {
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
        } catch (error) {
          console.error(
            '[RaiseHand] Failed to track remove feedback reaction:',
            error
          );
        }
      })();
    });

    hasRegisteredListeners = true;
  }

  async function startTracking() {
    console.log('[Meeting.svelte] startTracking() called:', {
      hasStartedSession,
      currentSessionId,
      userRole: $userRole,
      timestamp: new Date().toISOString(),
    });

    if ($userRole !== 'host' && $userRole !== 'coHost') {
      console.log(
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
      toast.success(t('已开始新的会议记录。', 'Started new meeting record.'));
      console.log('[Meeting.svelte] startTracking() completed successfully:', {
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
    console.log('[Meeting.svelte] Session ended handler called:', {
      currentSessionId,
      hasStartedSession,
      timestamp: new Date().toISOString(),
    });
    currentSessionId = null;
    hasStartedSession = false;
  }

  $effect(() => {
    if (!currentSessionId) {
      if (rosterPollIntervalId) {
        clearInterval(rosterPollIntervalId);
        rosterPollIntervalId = null;
      }
      return;
    }

    // Rename-only changes are not always surfaced as dedicated SDK events, so
    // keep a low-frequency roster poll running during an active session.
    rosterPollIntervalId = setInterval(() => {
      void refreshLatestRosterSnapshot();
    }, ROSTER_POLL_INTERVAL_MS);

    return () => {
      if (rosterPollIntervalId) {
        clearInterval(rosterPollIntervalId);
        rosterPollIntervalId = null;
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
  });

  $effect(() => {
    registerMeetingRuntime({
      getCurrentSessionId: () => currentSessionId,
      getActiveSession: () => $activeSession,
      getMeetingProfiles: () => $meetingProfiles ?? [],
      getCurrentParticipants: getCurrentMeetingParticipants,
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
      console.log(
        '[Meeting.svelte] Recording state synced from wrapper (auto-started)'
      );
    } else if (isRecording && !zoomSdk.getIsRecording()) {
      // Recording was stopped externally
      isRecording = false;
      recordingStartTime = null;
      console.log(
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
      ($userRole === 'host' || $userRole === 'coHost') &&
      !initDone &&
      !hasStartedSession &&
      !currentSessionId &&
      !isStarting
    ) {
      void startTracking();
    }
    // For non-host: Just mark as initialized to show sync UI
    else if (
      $userRole !== 'host' &&
      $userRole !== 'coHost' &&
      $userRole !== '' &&
      !initDone
    ) {
      console.log(
        '[Meeting.svelte] Non-host user detected, enabling limited UI mode with sync available:'
      );
      initDone = true;
    }
  });

  $effect(() => {
    if (($activeSession?.latestRoster?.length ?? 0) > 0) {
      void checkAndHandleBlacklistAction();
    }
  });

  import { changeModeAction } from './meeting-runtime';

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
            'Attendance session stopped and synced to settings panel.'
          )
        );
      } catch (syncError) {
        console.error('[Meeting.svelte] Sync error after stop:', syncError);
        toast.warning(
          t(
            '考勤记录已停止，但同步失败。稍后可手动同步。',
            'Attendance session stopped but sync failed. You can manually sync later.'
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
          'Failed to stop attendance session.'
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
        getCurrentUserUUID: getCurrentMeetingUserUUID,
        hasRosterLoaded,
        flushPendingEvents: async () => {
          if (pendingEvents.length > 0) {
            await appendSessionEvents({
              sessionId: currentSessionId!,
              events: pendingEvents,
              latestRoster: $activeSession?.latestRoster ?? [],
            });
            pendingEvents = [];
          }
        },
        onSessionEnded: () => {
          /* handled in onMeeting(ended) */
        },
      });

      toast.success(
        t(
          '新的考勤记录已开始。',
          'New attendance session started.'
        )
      );
    } catch (error) {
      console.error('[Meeting.svelte] Failed to start session:', error);
      toast.error(
        t(
          '启动考勤记录失败。',
          'Failed to start attendance session.'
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
    <span class="mh-app-name">{t('考勤', 'Attend')}</span>
    <div class="mh-bar-center">
      <span
        class="mh-connection-dot"
        class:mh-connected={$effectiveConnection}
      ></span>
      <span class="mh-connection-text">
        {#if $userRole !== 'host' && $userRole !== 'coHost'}
          <Tooltip
            content={t(
              '权限受限：可同步配置，但无法进行考勤记录',
              'Limited mode: Can sync config but cannot capture attendance'
            )}
          >
            <span>
              {$effectiveConnection
                ? t('已连接 (受限)', 'Connected (Limited)')
                : t('未连接 (受限)', 'Disconnected (Limited)')}
            </span>
          </Tooltip>
        {:else}
          {$effectiveConnection
            ? t('已连接', 'Connected')
            : t('未连接', 'Disconnected')}
        {/if}
      </span>
    </div>
    <div class="mh-bar-right">
      {#if $activeSession?.isActive}
        <Tooltip content={t('停止考勤记录', 'Stop Attendance Session')}>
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

  {#if $userRole === 'host' || $userRole === 'coHost'}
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
        <!-- Summary strip (22px) -->
        {#if headerSummary.total > 0}
        <div class="mh-summary-strip">
          <div class="left">
            {#if headerSummary.here > 0}
              <Tooltip content={t('所有当前在会场的人（含迟到、返回）', 'Everyone currently in the meeting (includes late & returned)')}>
                <button
                  type="button"
                  class="mh-stat mh-stat-btn"
                  onclick={() => handleStatClick('here')}
                >
                  <span class="mh-stat-num mh-stat-present">{headerSummary.here}</span>
                  <span class="mh-stat-label">{t('到场', 'Here')}</span>
                </button>
              </Tooltip>
              <span class="mh-stat-divider">·</span>
            {/if}
            {#if headerSummary.ignored > 0}
              <Tooltip content={t('查看未匹配成员（不计入考勤）', 'View unmatched members (not counted in attendance)')}>
                <button
                  type="button"
                  class="mh-stat mh-stat-btn"
                  onclick={handleUnmatchedClick}
                >
                  <span class="mh-stat-num mh-stat-total">{headerSummary.ignored}</span>
                  <span class="mh-stat-label">{t('不计入', 'Ignored')}</span>
                </button>
              </Tooltip>
              <span class="mh-stat-divider">·</span>
            {/if}
            {#if $activeSession.mode === 'roster' && headerSummary.missing > 0}
              <Tooltip content={t('花名册中应到但从未加入的人', 'Roster-expected members who have never joined')}>
                <button
                  type="button"
                  class="mh-stat mh-stat-btn"
                  onclick={() => handleStatClick('missing')}
                >
                  <span class="mh-stat-num mh-stat-missing">{headerSummary.missing}</span>
                  <span class="mh-stat-label">{t('缺席', 'Miss')}</span>
                </button>
              </Tooltip>
              <span class="mh-stat-divider">·</span>
            {/if}
            {#if headerSummary.late > 0}
              <Tooltip content={t('当前在会场但迟到的人（到场的子集）', 'Currently in meeting but arrived late (subset of Here)')}>
                <button
                  type="button"
                  class="mh-stat mh-stat-btn"
                  onclick={() => handleStatClick('late')}
                >
                  <span class="mh-stat-num mh-stat-late">{headerSummary.late}</span>
                  <span class="mh-stat-label">{t('迟到', 'Late')}</span>
                </button>
              </Tooltip>
              <span class="mh-stat-divider">·</span>
            {/if}
            {#if headerSummary.returned > 0}
              <Tooltip content={t('曾早退后又返回会场的人（到场的子集）', 'People who left early and came back (subset of Here)')}>
                <button
                  type="button"
                  class="mh-stat mh-stat-btn"
                  onclick={() => handleStatClick('returned')}
                >
                  <span class="mh-stat-num mh-stat-info">{headerSummary.returned}</span>
                  <span class="mh-stat-label">{t('返回', 'Returned')}</span>
                </button>
              </Tooltip>
              <span class="mh-stat-divider">·</span>
            {/if}
            {#if headerSummary.leftEarly > 0}
              <Tooltip content={t('曾加入但当前已不在会场的人', 'People who joined but are no longer in the meeting')}>
                <button
                  type="button"
                  class="mh-stat mh-stat-btn"
                  onclick={() => handleStatClick('leftEarly')}
                >
                  <span class="mh-stat-num mh-stat-danger">{headerSummary.leftEarly}</span>
                  <span class="mh-stat-label">{t('早退', 'Left')}</span>
                </button>
              </Tooltip>
              <span class="mh-stat-divider">·</span>
            {/if}
            <Tooltip content={t('所有匹配花名册的人（含早退，不含未匹配）', 'All roster-matched people (includes left early, excludes unmatched)')}>
              <button
                type="button"
                class="mh-stat mh-stat-btn"
                onclick={() => handleStatClick('total')}
              >
                <span class="mh-stat-num mh-stat-total">{headerSummary.total}</span>
                <span class="mh-stat-label">{t('总计', 'Total')}</span>
              </button>
            </Tooltip>
          </div>
          <div class="right">
            {#if $activeSession}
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
                    {t('普通模式', 'Generic')}
                  </button>
                  <button
                    type="button"
                    class="mode-segment-btn"
                    class:mode-segment-active={$activeSession.mode === 'roster'}
                    onclick={() => handleModeChange('roster')}
                    disabled={isBusy || ($rosterPeople?.length ?? 0) === 0}
                    aria-label={t('花名册模式', 'Roster Mode')}
                  >
                    {t('花名册模式', 'Roster')}
                  </button>
                </div>
              </Tooltip>
            {/if}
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
      <p class="mh-loading">
        {t('正在初始化会议数据…', 'Initializing meeting data...')}
      </p>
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

<!-- Recording Controls - only show in development or when explicitly enabled -->
<!-- {#if import.meta.env.DEV || import.meta.env.VITE_ENABLE_RECORDING === 'true'}
  <div class="recording-controls-container">
    <RecordingControls
      {isRecording}
      {recordingStartTime}
      {recordedEventsCount}
      onStartRecording={startRecording}
      onStopRecording={stopRecording}
    />
  </div>
{/if} -->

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

  /* === Summary strip — 22px === */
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

  .mh-stat-present {
    color: var(--haven-success);
  }
  .mh-stat-missing {
    color: var(--haven-text-muted);
  }
  .mh-stat-late {
    color: var(--haven-warning);
  }
  .mh-stat-danger {
    color: var(--haven-danger);
  }
  .mh-stat-info {
    color: var(--haven-info);
  }
  .mh-stat-total {
    color: var(--haven-text);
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
  }

  .mh-loading {
    padding: 20px 8px;
    color: var(--haven-text-muted);
    font-size: var(--haven-font-body-sm);
    text-align: center;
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
