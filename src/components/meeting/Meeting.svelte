<script lang="ts">
  import zoomSdk from '@zoom/appssdk';
  import { link } from 'svelte-spa-router';
  import active from 'svelte-spa-router/active';
  import type {
    MeetingEventType,
    RaiseHandCapture,
    RaiseHandEntry,
    SessionEvent,
    SessionMode,
    ZoomParticipantRecord,
  } from '../../lib/models';
  import { getWorkspaceTitle, pickText, uiLanguage } from '../../lib/i18n';
  import { NEW_APP_VIEW_REGISTRY } from '../../lib/new-app/contracts';
  import { buildPinyin } from '../../lib/name-utils';
  import {
    activeSessionQuery,
    aliasMappingsQuery,
    appendRaiseHandEntry,
    appendSessionEvents,
    captureManualSnapshot,
    captureRaiseHandList,
    clearSessionReconciliation,
    createProvisionalPersonAndMatch,
    finalizeSession,
    markSessionZoomNameAsGuest,
    matchSessionZoomName,
    meetingProfilesQuery,
    replaceLatestRoster,
    rosterPeopleQuery,
    setSessionMode,
    setSessionProfile,
    splitSessionZoomName,
    startNewSession,
  } from '../../lib/repository';
  import { toast } from '../../stores/toast';
  import { userRole } from '../../stores/zoom';
  import InsufficientPrivilege from './InsufficientPrivilege.svelte';
  import LiveSessionDashboard from './LiveSessionDashboard.svelte';
  import Loading from './Loading.svelte';
  import MeetingOperationsWorkspace from './MeetingOperationsWorkspace.svelte';
  import RaiseHandPanel from './RaiseHandPanel.svelte';
  import SessionReconciliationPanel from '../common/SessionReconciliationPanel.svelte';
  import SpecialParticipantsPanel from './SpecialParticipantsPanel.svelte';

  type MeetingContextLike = {
    meetingID?: string;
    meetingId?: string;
    meetingNumber?: string;
    meetingTopic?: string;
    meetingName?: string;
    topic?: string;
  };

  const RECENT_EVENTS_LIMIT = 30;
  const ROSTER_REFRESH_DEBOUNCE_MS = 1000; // Batch rapid participant changes within 1 second

  let initDone = $state(false);
  let isBusy = $state(false);
  let statusMessage = $state('');
  let errorMessage = $state('');
  let hasStartedSession = false;
  let hasRegisteredListeners = false;
  let currentSessionId = $state<number | null>(null);
  
  // Debounced roster refresh queue
  let pendingEvents: SessionEvent[] = $state([]);
  let rosterRefreshTimeoutId: ReturnType<typeof setTimeout> | null = null;

  // Raise hand tracking
  let raiseHandEntries = $state<RaiseHandEntry[]>([]);
  let raiseHandSequence = $state(0);  // Monotonic counter for stable event ordering
  let isSpecialParticipantsPanelOpen = $state(false);

  // Initialize sequence counter from existing entries and migrate legacy data (for page reloads)
  $effect(() => {
    if ($activeSession?.raiseHandEntries && $activeSession.raiseHandEntries.length > 0) {
      // Check if any entries are missing sequence numbers or receivedAt (legacy data)
      const hasLegacyEntries = $activeSession.raiseHandEntries.some(e => e.sequence === undefined || e.receivedAt === undefined);
      
      if (hasLegacyEntries) {
        console.log('[RaiseHand] Detected', $activeSession.raiseHandEntries.length, 'entries, checking for legacy data...');
        const now = Date.now();
        // Assign sequence numbers and receivedAt based on array order (which is the order they were saved)
        const migratedEntries = $activeSession.raiseHandEntries.map((entry, index) => ({
          ...entry,
          sequence: entry.sequence ?? (index + 1),
          receivedAt: entry.receivedAt ?? (now - ($activeSession.raiseHandEntries.length - index) * 100),  // Estimate: 100ms apart
        }));
        
        // Find max sequence
        const maxSequence = Math.max(
          0,
          ...migratedEntries.map(e => e.sequence)
        );
        raiseHandSequence = maxSequence;
        
        // Update local state with migrated entries
        raiseHandEntries = migratedEntries;
        
        console.log('[RaiseHand] Migrated legacy entries. New sequence counter:', raiseHandSequence);
      } else {
        // All entries have sequence and receivedAt, just initialize counter
        const maxSequence = Math.max(
          0,
          ...$activeSession.raiseHandEntries.map(e => e.sequence || 0)
        );
        raiseHandSequence = maxSequence;
        console.log('[RaiseHand] Initialized sequence counter to:', raiseHandSequence, 'from', $activeSession.raiseHandEntries.length, 'existing entries');
      }
    }
  });

  const activeSession = activeSessionQuery;
  const aliasMappings = aliasMappingsQuery;
  const meetingProfiles = meetingProfilesQuery;
  const rosterPeople = rosterPeopleQuery;
  const meetingWorkspaceView = NEW_APP_VIEW_REGISTRY.find(
    (view) => view.id === 'meeting-operations'
  );
  let isRosterMode = $derived.by(
    () => $activeSession?.mode === 'roster' && hasRosterLoaded()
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
      counts.set(
        participant.screenName,
        (counts.get(participant.screenName) ?? 0) + 1
      );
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
      locationLabel: getLocationLabel(event.participant.location),
      role: event.participant.role,
    }))
  );

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  function hasRosterLoaded() {
    return ($rosterPeople?.length ?? 0) > 0;
  }

  function mapParticipant(
    participant: {
      participantUUID?: string;
      screenName?: string;
      role?: string;
    },
    location: ZoomParticipantRecord['location']
  ): ZoomParticipantRecord {
    const screenName =
      participant.screenName?.trim() || t('未命名用户', 'Unnamed User');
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

  function sortParticipants(
    left: ZoomParticipantRecord,
    right: ZoomParticipantRecord
  ) {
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

  // Get current user's participant UUID to avoid acting on self
  async function getCurrentUserUUID(): Promise<string | null> {
    try {
      const userContext = await zoomSdk.getUserContext();
      return userContext.participantUUID || null;
    } catch (error) {
      console.error('Failed to get current user UUID:', error);
      return null;
    }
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
    // Add random suffix to ensure uniqueness for rapid events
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

  // Flush pending events and refresh roster
  async function flushPendingEvents() {
    if (!currentSessionId || pendingEvents.length === 0) {
      return;
    }

    const eventsToSave = [...pendingEvents];
    pendingEvents = [];
    rosterRefreshTimeoutId = null;

    try {
      const latestRoster = await getCurrentParticipants();
      await appendSessionEvents({
        sessionId: currentSessionId,
        events: eventsToSave,
        latestRoster,
      });
    } catch (error) {
      console.error(error);
      errorMessage = `${t('记录参会人员变动失败：', 'Failed to record participant change: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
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
          const eventType = participant.status === 'join' ? 'join' : 'leave';
          return {
            id: makeEventId(
              participant.status,
              mapped.participantUUID,
              timestamp
            ),
            timestamp,
            type: eventType,
            participant: mapped,
          };
        });

        // Queue events for debounced saving
        pendingEvents = [...pendingEvents, ...events];

        // Clear existing timeout and start a new one
        if (rosterRefreshTimeoutId) {
          clearTimeout(rosterRefreshTimeoutId);
        }
        rosterRefreshTimeoutId = setTimeout(() => {
          void flushPendingEvents();
        }, ROSTER_REFRESH_DEBOUNCE_MS);
      } catch (error) {
        console.error(error);
        errorMessage = `${t('记录参会人员变动失败：', 'Failed to record participant change: ')}${
          error instanceof Error ? error.message : String(error)
        }`;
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

        // Queue events for debounced saving
        pendingEvents = [...pendingEvents, ...events];

        // Clear existing timeout and start a new one
        if (rosterRefreshTimeoutId) {
          clearTimeout(rosterRefreshTimeoutId);
        }
        rosterRefreshTimeoutId = setTimeout(() => {
          void flushPendingEvents();
        }, ROSTER_REFRESH_DEBOUNCE_MS);
      } catch (error) {
        console.error(error);
        errorMessage = `${t('记录等候室进入失败：', 'Failed to record waiting room join: ')}${
          error instanceof Error ? error.message : String(error)
        }`;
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

        // Queue events for debounced saving
        pendingEvents = [...pendingEvents, ...events];

        // Clear existing timeout and start a new one
        if (rosterRefreshTimeoutId) {
          clearTimeout(rosterRefreshTimeoutId);
        }
        rosterRefreshTimeoutId = setTimeout(() => {
          void flushPendingEvents();
        }, ROSTER_REFRESH_DEBOUNCE_MS);
      } catch (error) {
        console.error(error);
        errorMessage = `${t('记录等候室离开失败：', 'Failed to record waiting room leave: ')}${
          error instanceof Error ? error.message : String(error)
        }`;
      }
    });

    // Raise hand tracking using onFeedbackReaction (other participants)
    // Zoom SDK OnFeedbackReactionEvent: { participantUUID, timestamp, feedback }
    // feedback: 'yes' | 'no' | 'slowDown' | 'speedUp' | 'away' | 'raiseHand'
    // Note: No screenName in event, need to get from participant list
    // Reference: Zoom SDK docs
    zoomSdk.onFeedbackReaction(async (event) => {
      try {
        const receiveTime = Date.now();
        const receiveTimeIso = new Date(receiveTime).toISOString();
        console.log('[RaiseHand] === Raise event received ===');
        console.log('[RaiseHand] SDK timestamp:', event.timestamp, '(', new Date(event.timestamp * 1000).toISOString(), ')');
        console.log('[RaiseHand] Receive time:', receiveTime, '(', receiveTimeIso, ')');
        console.log('[RaiseHand] Feedback type:', event.feedback);
        console.log('[RaiseHand] Participant UUID:', event.participantUUID);
        console.log('[RaiseHand] Current sequence counter:', raiseHandSequence);

        // Track raise hand events
        if (event.feedback === 'raiseHand' && currentSessionId) {
          // Get participant info from the current roster to find screen name
          const participant = ($activeSession?.latestRoster ?? []).find(
            p => p.participantUUID === event.participantUUID
          );

          raiseHandSequence += 1;
          const entry: RaiseHandEntry = {
            id: crypto.randomUUID(),
            participantUUID: event.participantUUID,
            screenName: participant?.screenName ?? 'Unknown',
            timestamp: new Date(event.timestamp * 1000).toISOString(), // timestamp is in seconds
            action: 'raise',
            sequence: raiseHandSequence,
            receivedAt: receiveTime,
          };

          raiseHandEntries = [...raiseHandEntries, entry];

          // Persist to DB
          await appendRaiseHandEntry(currentSessionId, entry);

          console.log('[RaiseHand] ✓ Tracked raise hand:', entry.screenName);
          console.log('[RaiseHand] Entry:', { sequence: entry.sequence, receivedAt: entry.receivedAt, timestamp: entry.timestamp, action: entry.action });
        } else {
          // Other feedback types (yes, no, slowDown, speedUp, away) - log for debugging
          console.log('[RaiseHand] Other feedback type:', event.feedback, 'from UUID:', event.participantUUID);
        }
      } catch (error) {
        console.error('[RaiseHand] Failed to track feedback reaction:', error);
      }
    });

    // Listen for remove feedback reaction (lower hand)
    // When a user lowers their hand, this event fires
    zoomSdk.onRemoveFeedbackReaction(async (event) => {
      try {
        const receiveTime = Date.now();
        const receiveTimeIso = new Date(receiveTime).toISOString();
        console.log('[RaiseHand] === Lower event received ===');
        console.log('[RaiseHand] SDK timestamp:', event.timestamp, '(', new Date(event.timestamp * 1000).toISOString(), ')');
        console.log('[RaiseHand] Receive time:', receiveTime, '(', receiveTimeIso, ')');
        console.log('[RaiseHand] Participant UUID:', event.participantUUID);
        console.log('[RaiseHand] Current sequence counter:', raiseHandSequence);

        if (currentSessionId) {
          raiseHandSequence += 1;
          const entry: RaiseHandEntry = {
            id: crypto.randomUUID(),
            participantUUID: event.participantUUID,
            screenName: 'Unknown', // Don't have name, but UUID identifies
            timestamp: new Date(event.timestamp * 1000).toISOString(),
            action: 'lower',
            sequence: raiseHandSequence,
            receivedAt: receiveTime,
          };

          raiseHandEntries = [...raiseHandEntries, entry];

          // Persist to DB
          await appendRaiseHandEntry(currentSessionId, entry);

          console.log('[RaiseHand] ✓ Tracked lower hand for UUID:', event.participantUUID);
          console.log('[RaiseHand] Entry:', { sequence: entry.sequence, receivedAt: entry.receivedAt, timestamp: entry.timestamp, action: entry.action });
        }
      } catch (error) {
        console.error('[RaiseHand] Failed to track remove feedback reaction:', error);
      }
    });

    // Blacklist checking - check new participants against blacklist
    // Note: We'll check on roster refresh instead of relying on specific event properties
    // since Zoom SDK event structure may vary
    hasRegisteredListeners = true;
  }

  // Check participants against blacklist and handle them
  // Called periodically when roster is refreshed
  async function checkAndHandleBlacklist() {
    try {
      const profile = $activeSession?.selectedProfileId
        ? ($meetingProfiles ?? []).find((p) => p.id === $activeSession?.selectedProfileId)
        : undefined;
      
      const blacklist = profile?.blacklist || [];
      const myUUID = await getCurrentUserUUID();
      
      if (blacklist.length === 0) {
        return;
      }

      const participants = $activeSession?.latestRoster || [];
      
      for (const p of participants) {
        const isBlacklisted = blacklist.some((name) => p.screenName.includes(name));
        const isMyself = myUUID && p.participantUUID === myUUID;
        
        if (isBlacklisted && !isMyself && p.location === 'meeting') {
          console.log('[Meeting.svelte] Blacklisted participant detected:', p.screenName);
          
          try {
            // Always move to waiting room for blacklist
            await zoomSdk.putParticipantToWaitingRoom({
              participantUUID: p.participantUUID,
            });
            console.log('[Meeting.svelte] Moved blacklisted participant to waiting room:', p.screenName);
            
            statusMessage = t('已将黑名单人员 {name} 移入等候室。', 'Blacklisted participant {name} has been moved to waiting room.')
              .replace('{name}', p.screenName);
          } catch (error) {
            console.error(`Failed to handle blacklisted participant ${p.screenName}:`, error);
          }
        }
      }
    } catch (error) {
      console.error('Blacklist check failed:', error);
    }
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
      statusMessage = t(
        '已开始记录会议信息。',
        'Started meeting information tracking.'
      );
    } catch (error) {
      console.error(error);
      errorMessage = `${t('初始化失败：', 'Failed to initialize: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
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
      // Flush any pending events first
      if (rosterRefreshTimeoutId) {
        clearTimeout(rosterRefreshTimeoutId);
        rosterRefreshTimeoutId = null;
      }
      if (pendingEvents.length > 0) {
        await flushPendingEvents();
      }
      
      const participants = await getCurrentParticipants();
      await replaceLatestRoster(currentSessionId, participants);
      
      // Check blacklist after roster refresh
      void checkAndHandleBlacklist();
      
      statusMessage = t(
        `已刷新当前名单，共 ${participants.length} 人。`,
        `Refreshed the current roster. ${participants.length} participant(s) found.`
      );
      errorMessage = '';
    } catch (error) {
      console.error(error);
      errorMessage = `${t('刷新名单失败：', 'Failed to refresh roster: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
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
      // Flush any pending events first
      if (rosterRefreshTimeoutId) {
        clearTimeout(rosterRefreshTimeoutId);
        rosterRefreshTimeoutId = null;
      }
      if (pendingEvents.length > 0) {
        await flushPendingEvents();
      }
      
      const participants = await getCurrentParticipants();
      const snapshot = await captureManualSnapshot(
        currentSessionId,
        participants
      );
      statusMessage = t(
        `已记录手动考勤名单：${snapshot.timestamp}，共 ${snapshot.participants.length} 人。`,
        `Manual attendance saved at ${snapshot.timestamp} with ${snapshot.participants.length} participant(s).`
      );
      errorMessage = '';
    } catch (error) {
      console.error(error);
      errorMessage = `${t('记录手动考勤名单失败：', 'Failed to save manual attendance: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
    } finally {
      isBusy = false;
    }
  }

  async function changeMode(mode: SessionMode) {
    if (!currentSessionId) {
      return;
    }

    if (mode === 'roster' && !hasRosterLoaded()) {
      statusMessage = t(
        '当前尚未导入花名册，不能切换到花名册模式。',
        'No roster has been imported yet, so roster mode is unavailable.'
      );
      return;
    }

    isBusy = true;
    try {
      await setSessionMode(currentSessionId, mode);
      statusMessage =
        mode === 'roster'
          ? t('已切换到花名册模式。', 'Switched to roster mode.')
          : t('已切换到通用模式。', 'Switched to generic mode.');
      errorMessage = '';
    } catch (error) {
      console.error(error);
      errorMessage = `${t('切换模式失败：', 'Failed to change mode: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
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
      statusMessage = profileId
        ? t('已更新会议配置。', 'Meeting profile updated.')
        : t('已清除会议配置。', 'Meeting profile cleared.');
      errorMessage = '';
    } catch (error) {
      console.error(error);
      errorMessage = `${t('切换会议配置失败：', 'Failed to change meeting profile: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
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
      statusMessage = t(
        '已结束当前会议记录，并标记为待下载。',
        'Ended the current meeting record and marked for download.'
      );
      errorMessage = '';
      currentSessionId = null;
      hasStartedSession = false;
    } catch (error) {
      console.error(error);
      errorMessage = `${t('结束会议记录失败：', 'Failed to end meeting record: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
    } finally {
      isBusy = false;
    }
  }

  async function muteAllExceptSP() {
    isBusy = true;
    try {
      const profile = $activeSession?.selectedProfileId
        ? ($meetingProfiles ?? []).find((p) => p.id === $activeSession?.selectedProfileId)
        : undefined;
      const specialNames = profile?.specialParticipants || [];
      const myUUID = await getCurrentUserUUID();
      
      const participants = $activeSession?.latestRoster || [];
      const participantUUIDs = participants
        .filter((p) => {
          const isSpecial = specialNames.some((sp) => p.screenName.includes(sp));
          const isMyself = myUUID && p.participantUUID === myUUID;
          return !isSpecial && !isMyself && p.location === 'meeting';
        })
        .map((p) => p.participantUUID);
      
      if (participantUUIDs.length > 0) {
        // Zoom SDK expects: { participantUUIDs: string[], audio: boolean }
        // audio: false = mute, true = unmute
        await zoomSdk.toggleParticipantMediaAudio({
          participantUUIDs,
          audio: false,
        });
      }
      statusMessage = t('已静音所有普通参与者。', 'Muted all regular participants.');
    } catch (error) {
      console.error(error);
      errorMessage = `${t('静音失败：', 'Failed to mute: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
    } finally {
      isBusy = false;
    }
  }

  async function requestVideoExceptSP() {
    isBusy = true;
    try {
      const profile = $activeSession?.selectedProfileId
        ? ($meetingProfiles ?? []).find((p) => p.id === $activeSession?.selectedProfileId)
        : undefined;
      const specialNames = profile?.specialParticipants || [];
      const myUUID = await getCurrentUserUUID();
      
      const participants = $activeSession?.latestRoster || [];
      const participantUUIDs = participants
        .filter((p) => {
          const isSpecial = specialNames.some((sp) => p.screenName.includes(sp));
          const isMyself = myUUID && p.participantUUID === myUUID;
          return !isSpecial && !isMyself && p.location === 'meeting';
        })
        .map((p) => p.participantUUID);
      
      if (participantUUIDs.length > 0) {
        // Zoom SDK expects: { participantUUIDs: string[], video: boolean }
        // video: true = enable/turn on, false = disable/turn off
        await zoomSdk.toggleParticipantMediaVideo({
          participantUUIDs,
          video: true,
        });
      }
      statusMessage = t('已请求所有普通参与者开启视频。', 'Requested video from all regular participants.');
    } catch (error) {
      console.error(error);
      errorMessage = `${t('请求视频失败：', 'Failed to request video: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
    } finally {
      isBusy = false;
    }
  }

  async function moveToWaitingRoomExceptSP() {
    isBusy = true;
    try {
      const profile = $activeSession?.selectedProfileId
        ? ($meetingProfiles ?? []).find((p) => p.id === $activeSession?.selectedProfileId)
        : undefined;
      const specialNames = profile?.specialParticipants || [];
      const myUUID = await getCurrentUserUUID();
      
      const participants = $activeSession?.latestRoster || [];
      for (const p of participants) {
        const isSpecial = specialNames.some((sp) => p.screenName.includes(sp));
        const isMyself = myUUID && p.participantUUID === myUUID;
        if (!isSpecial && !isMyself && p.location === 'meeting') {
          try {
            await zoomSdk.putParticipantToWaitingRoom({
              participantUUID: p.participantUUID,
            });
          } catch (error) {
            console.error(`Failed to move ${p.screenName} to waiting room:`, error);
          }
        }
      }
      statusMessage = t('已将所有普通参与者移入等候室。', 'Moved all regular participants to waiting room.');
    } catch (error) {
      console.error(error);
      errorMessage = `${t('移入等候室失败：', 'Failed to move to waiting room: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
    } finally {
      isBusy = false;
    }
  }

  async function removeExceptSP() {
    isBusy = true;
    try {
      const profile = $activeSession?.selectedProfileId
        ? ($meetingProfiles ?? []).find((p) => p.id === $activeSession?.selectedProfileId)
        : undefined;
      const specialNames = profile?.specialParticipants || [];
      const myUUID = await getCurrentUserUUID();
      
      const participants = $activeSession?.latestRoster || [];
      for (const p of participants) {
        const isSpecial = specialNames.some((sp) => p.screenName.includes(sp));
        const isMyself = myUUID && p.participantUUID === myUUID;
        if (!isSpecial && !isMyself && p.location === 'meeting') {
          try {
            await zoomSdk.removeParticipant({
              participantUUID: p.participantUUID,
            });
          } catch (error) {
            console.error(`Failed to remove ${p.screenName}:`, error);
          }
        }
      }
      statusMessage = t('已将所有普通参与者移除会议。', 'Removed all regular participants from meeting.');
    } catch (error) {
      console.error(error);
      errorMessage = `${t('移除参与者失败：', 'Failed to remove participants: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
    } finally {
      isBusy = false;
    }
  }

  async function moveBlacklistToWaitingRoom() {
    isBusy = true;
    try {
      const profile = $activeSession?.selectedProfileId
        ? ($meetingProfiles ?? []).find((p) => p.id === $activeSession?.selectedProfileId)
        : undefined;
      const blacklist = profile?.blacklist || [];
      const myUUID = await getCurrentUserUUID();

      const participants = $activeSession?.latestRoster || [];
      for (const p of participants) {
        const isBlacklisted = blacklist.some((bl) => p.screenName.includes(bl));
        const isMyself = myUUID && p.participantUUID === myUUID;
        if (isBlacklisted && !isMyself && p.location === 'meeting') {
          try {
            await zoomSdk.putParticipantToWaitingRoom({
              participantUUID: p.participantUUID,
            });
            console.log('[Meeting.svelte] Moved blacklisted participant to waiting room:', p.screenName);
          } catch (error) {
            console.error(`Failed to move blacklisted ${p.screenName} to waiting room:`, error);
          }
        }
      }
      statusMessage = t('已将黑名单人员移入等候室。', 'Moved blacklisted participants to waiting room.');
    } catch (error) {
      console.error(error);
      errorMessage = `${t('移入等候室失败：', 'Failed to move to waiting room: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
    } finally {
      isBusy = false;
    }
  }

  async function removeBlacklist() {
    isBusy = true;
    try {
      const profile = $activeSession?.selectedProfileId
        ? ($meetingProfiles ?? []).find((p) => p.id === $activeSession?.selectedProfileId)
        : undefined;
      const blacklist = profile?.blacklist || [];
      const myUUID = await getCurrentUserUUID();

      const participants = $activeSession?.latestRoster || [];
      for (const p of participants) {
        const isBlacklisted = blacklist.some((bl) => p.screenName.includes(bl));
        const isMyself = myUUID && p.participantUUID === myUUID;
        if (isBlacklisted && !isMyself && p.location === 'meeting') {
          try {
            await zoomSdk.removeParticipant({
              participantUUID: p.participantUUID,
            });
            console.log('[Meeting.svelte] Removed blacklisted participant from meeting:', p.screenName);
          } catch (error) {
            console.error(`Failed to remove blacklisted ${p.screenName} from meeting:`, error);
          }
        }
      }
      statusMessage = t('已将黑名单人员移除会议。', 'Removed blacklisted participants from meeting.');
    } catch (error) {
      console.error(error);
      errorMessage = `${t('移除失败：', 'Failed to remove: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
    } finally {
      isBusy = false;
    }
  }

  async function captureRaiseHandListWrapper() {
    if (!currentSessionId) return;

    console.log('[RaiseHandCapture] Capture button clicked, current captures:', $activeSession?.raiseHandCaptures?.length ?? 0);

    isBusy = true;
    try {
      const result = await captureRaiseHandList(currentSessionId, raiseHandEntries);
      console.log('[RaiseHandCapture] Capture successful:', result);
      console.log('[RaiseHandCapture] New capture count:', $activeSession?.raiseHandCaptures?.length ?? 0);
      toast.success(t('已捕捉举手列表。', 'Raise hand list captured.'));
    } catch (error) {
      console.error('[RaiseHandCapture] Capture failed:', error);
      toast.error(
        `${t('捕捉举手列表失败：', 'Failed to capture raise hand list: ')}${
          error instanceof Error ? error.message : String(error)
        }`
      );
    } finally {
      isBusy = false;
    }
  }

  function formatEventLabel(event: SessionEvent) {
    switch (event.type) {
      case 'joinedBefore':
        return t('启动时已加入', 'Already In Meeting At Startup');
      case 'join':
        return t('进入会议', 'Joined Meeting');
      case 'leave':
        return t('离开会议', 'Left Meeting');
      case 'waitingRoomJoinFromOutside':
        return t('进入等候室', 'Entered Waiting Room');
      case 'waitingRoomJoinFromMeeting':
        return t('被移到等候室', 'Moved To Waiting Room');
      case 'waitingRoomJoinedBefore':
        return t('启动时已在等候室', 'Already In Waiting Room At Startup');
      case 'waitingRoomLeave':
        return t('离开等候室', 'Left Waiting Room');
      default:
        return event.type;
    }
  }

  function getLocationLabel(location: ZoomParticipantRecord['location']) {
    return location === 'meeting'
      ? t('会议中', 'In Meeting')
      : t('等候室', 'Waiting Room');
  }

  async function applyManualMatch(zoomName: string, personId: number) {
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
      statusMessage = t(
        `已保存 ${zoomName} 的匹配结果。`,
        `Saved the match decision for ${zoomName}.`
      );
      errorMessage = '';
    } catch (error) {
      console.error(error);
      errorMessage = `${t('保存匹配失败：', 'Failed to save match: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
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
      statusMessage = t(
        `已将 ${zoomName} 标记为来宾。`,
        `Marked ${zoomName} as a guest.`
      );
      errorMessage = '';
    } catch (error) {
      console.error(error);
      errorMessage = `${t('标记来宾失败：', 'Failed to mark guest: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
    } finally {
      isBusy = false;
    }
  }

  async function createProvisionalPerson(
    zoomName: string,
    canonicalName: string
  ) {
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
      statusMessage = t(
        `已新增临时人员 ${canonicalName}，并关联到 ${zoomName}。`,
        `Created provisional person ${canonicalName} and linked it to ${zoomName}.`
      );
      errorMessage = '';
    } catch (error) {
      console.error(error);
      errorMessage = `${t('新增临时人员失败：', 'Failed to create provisional person: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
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
      statusMessage = t(
        `已清除 ${zoomName} 的本次人工判定。`,
        `Cleared the current reconciliation decision for ${zoomName}.`
      );
      errorMessage = '';
    } catch (error) {
      console.error(error);
      errorMessage = `${t('清除判定失败：', 'Failed to clear decision: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
    } finally {
      isBusy = false;
    }
  }

  async function splitDecision(zoomName: string, personIds: number[]) {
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
      statusMessage = t(
        `已将 ${zoomName} 设为多人共用拆分。`,
        `Saved a shared-account split for ${zoomName}.`
      );
      errorMessage = '';
    } catch (error) {
      console.error(error);
      errorMessage = `${t('保存拆分失败：', 'Failed to save split: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
    } finally {
      isBusy = false;
    }
  }

  $effect(() => {
    if ($userRole === 'host' || $userRole === 'coHost') {
      void startTracking();
    }
  });
</script>

<div class="meeting-shell">
  {#if $userRole === 'host' || $userRole === 'coHost'}
    {#if initDone}
      {#if statusMessage}
        <p class="status-message message-banner">{statusMessage}</p>
      {/if}
      {#if errorMessage}
        <p class="error-message message-banner">{errorMessage}</p>
      {/if}

      {#if $activeSession}
      <LiveSessionDashboard
        session={$activeSession}
        rosterPeople={$rosterPeople ?? []}
        aliasMappings={$aliasMappings ?? []}
        currentProfile={
          $activeSession?.selectedProfileId
            ? ($meetingProfiles ?? []).find((p) => p.id === $activeSession?.selectedProfileId)
            : undefined
        }
        {isBusy}
        onTakeManualSnapshot={takeManualSnapshot}
        onMatch={applyManualMatch}
        onMarkGuest={markAsGuest}
        onCreateProvisional={createProvisionalPerson}
        onClearDecision={clearDecision}
        onSplit={splitDecision}
      />
    {:else}
      <div class="empty-state">
        <p>
          {t(
            '当前还没有正在进行的会议记录。',
            'There is no active meeting record yet.'
          )}
        </p>
      </div>
    {/if}

    {#if meetingWorkspaceView}
      <details class="secondary-panel" open={true}>
        <summary>
          <div>
            <strong
              >{getWorkspaceTitle(meetingWorkspaceView.id, $uiLanguage)}</strong
            >
            <span
              >{t(
                '快捷操作、提醒、配置切换和最近事件。',
                'Quick actions, reminders, profile switching, and recent events.'
              )}</span
            >
          </div>
        </summary>

        <div class="secondary-body">
          <MeetingOperationsWorkspace
            session={$activeSession}
            meetingProfiles={$meetingProfiles ?? []}
            hasRosterLoaded={hasRosterLoaded()}
            isBusy={isBusy}
            summary={liveSummary}
            recentEvents={workspaceRecentEvents}
            onChangeMode={changeMode}
            onRefreshLatestRoster={refreshLatestRoster}
            onTakeManualSnapshot={takeManualSnapshot}
            onEndCurrentSession={endCurrentSession}
            onChangeProfile={changeProfile}
          />

          <SpecialParticipantsPanel
            currentProfile={
              $activeSession?.selectedProfileId
                ? ($meetingProfiles ?? []).find((p) => p.id === $activeSession?.selectedProfileId)
                : undefined
            }
            participants={$activeSession?.latestRoster || []}
            isBusy={isBusy}
            onMuteAllExceptSP={muteAllExceptSP}
            onRequestVideoExceptSP={requestVideoExceptSP}
            onMoveBlacklistToWaitingRoom={moveBlacklistToWaitingRoom}
            onRemoveBlacklist={removeBlacklist}
          />

          <SessionReconciliationPanel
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

          <RaiseHandPanel
            raiseHandEntries={raiseHandEntries}
            raiseHandCaptures={$activeSession?.raiseHandCaptures ?? []}
            participants={$activeSession?.latestRoster || []}
            isBusy={isBusy}
            onCapture={captureRaiseHandListWrapper}
          />
        </div>
      </details>
    {/if}

  {:else}
    <p>{t('正在初始化会议数据…', 'Initializing meeting data...')}</p>
  {/if}
{:else if $userRole === ''}
  <Loading />
{:else}
  <InsufficientPrivilege />
{/if}
</div>

<style>
  .meeting-shell {
    width: 100%;
    box-sizing: border-box;
    min-width: 20rem;
  }

  :global(.workspace-panel) {
    color: #1f2937;
  }

  .message-banner,
  .secondary-panel {
    margin: 1rem 0;
    border: 1px solid #d1d9e6;
    border-radius: 14px;
    background: #fffdf7;
    text-align: left;
    color: #1f2937;
  }

  .message-banner {
    padding: 1rem;
  }

  .status-message {
    color: #0b5cab;
  }

  .error-message {
    color: #b42318;
  }

  .secondary-panel {
    overflow: hidden;
  }

  .secondary-panel summary {
    cursor: pointer;
    list-style: none;
    padding: 1rem;
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 0.75rem;
  }

  .secondary-panel summary::-webkit-details-marker {
    display: none;
  }

  .secondary-panel > summary::after {
    content: '▸';
    color: #667085;
    font-size: 1.5rem;
    transition: transform 0.16s ease;
    flex-shrink: 0;
  }

  .secondary-panel[open] > summary::after {
    transform: rotate(90deg);
  }

  .secondary-panel summary strong,
  .secondary-panel summary span {
    display: block;
  }

  .secondary-panel summary span {
    margin-top: 0.2rem;
    color: #667085;
    font-size: 0.92rem;
  }

  .secondary-body {
    border-top: 1px solid #e5e7eb;
    background: #ffffff;
  }

  .secondary-body :global(.workspace-card),
  .secondary-body :global(.config-panel) {
    margin: 0;
    border: 0;
    border-radius: 0;
    background: #ffffff;
  }

  .empty-state {
    padding: 1rem;
    border-radius: 12px;
    border: 1px dashed #d6dfeb;
    background: #ffffff;
    color: #475467;
  }
</style>
