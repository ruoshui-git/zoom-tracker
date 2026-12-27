<script lang="ts">
  import { zoomSdkWrapper as zoomSdk } from './lib/zoom-sdk-wrapper';

  import Router, { replace } from 'svelte-spa-router';
  import { wrap } from 'svelte-spa-router/wrap';

  import { onMount } from 'svelte';
  import { fade } from 'svelte/transition';
  import SurfaceLoader from './components/common/SurfaceLoader.svelte';
  import Toast from './components/common/Toast.svelte';
  import { userRole } from './stores/zoom';
  import { toast } from './stores/toast';
  import {
    effectiveConnection as effectiveConnectionStore,
    meetingHasLiveSession as meetingHasLiveSessionStore,
    isMainClient as isMainClientStore,
    isAppExpanded as isAppExpandedStore,
    isAppPoppedOut as isAppPoppedOutStore,
    syncStatus as syncStatusStore,
    isSyncing as isSyncingStore,
    appActions,
  } from './stores/app-state';
  import { pickText, uiLanguage } from './lib/i18n-core';
  import { APP_DEBUG_ENABLED, createDebugLogger } from './lib/debug-log';
  import ExportTray from './components/common/ExportTray.svelte';
  import { APP_CONFIG } from './config/app-config';
  import { clientScale } from './stores/client-scale';
  import { COMPANION_BACKEND, companionBackend } from './lib/companion-backend';

  type RecordingAwareZoomSdk = typeof zoomSdk & {
    recordStartup?: (type: string, payload: unknown) => void;
    recordUserAction?: (type: string, payload: unknown) => void;
    startRecording?: (
      sessionId: string,
      metadata?: Record<string, unknown>
    ) => void;
    stopRecording?: () => ReturnType<typeof zoomSdk.stopRecording>;
  };

  type RecordingConsoleController = {
    start: (label?: string) => Promise<void>;
    stop: (
      options?: {
        persist?: boolean;
      }
    ) => Promise<ReturnType<typeof zoomSdk.stopRecording>>;
    status: () => {
      isRecording: boolean;
      eventsCount: number;
      context?: string;
      isMainClient: boolean;
    };
    listSaved: () => Promise<ReturnType<RecordingExportModule['listSavedRecordedSessions']>>;
    downloadSaved: (id: string) => Promise<void>;
    removeSaved: (id: string) => Promise<void>;
    clearSaved: () => Promise<void>;
  };

  type RecordingWindow = Window & {
    zoomTrackerRecording?: RecordingConsoleController;
  };

  type MeetingContextForRecording = {
    meetingID?: string;
    meetingId?: string;
    meetingTopic?: string;
    meetingName?: string;
  };

  type DexieSyncModule = typeof import('./lib/dexie-sync');
  type RepositoryModule = typeof import('./lib/repository');
  type RecordingExportModule = typeof import('./lib/recording-export');
  type RouteLoaderParams = {
    badgeZh: string;
    badgeEn: string;
    titleZh: string;
    titleEn: string;
    descriptionZh: string;
    descriptionEn: string;
    tone?: 'default' | 'install' | 'meeting';
    compact?: boolean;
    showLanguageToggle?: boolean;
  };

  let dexieSyncModulePromise: Promise<DexieSyncModule> | null = null;
  let repositoryModulePromise: Promise<RepositoryModule> | null = null;
  let recordingExportModulePromise: Promise<RecordingExportModule> | null = null;

  function getDexieSyncModule(): Promise<DexieSyncModule> {
    if (!dexieSyncModulePromise) {
      dexieSyncModulePromise = import('./lib/dexie-sync');
    }
    return dexieSyncModulePromise;
  }

  function getRepositoryModule(): Promise<RepositoryModule> {
    if (!repositoryModulePromise) {
      repositoryModulePromise = import('./lib/repository');
    }
    return repositoryModulePromise;
  }

  function getRecordingExportModule(): Promise<RecordingExportModule> {
    if (!recordingExportModulePromise) {
      recordingExportModulePromise = import('./lib/recording-export');
    }
    return recordingExportModulePromise;
  }

  let context = $state<string | undefined>(undefined);
  let isZoom = $state<boolean | undefined>(undefined);
  let isMainClient = $state(false);
  let isConnected = $state(false);
  let companionConnected = $state(false);
  let companionHasMeeting = $state(false);
  let peerContext = $state<string | undefined>(undefined);
  let syncStatus = $state<{ state: string; errorCode?: string }>({
    state: 'idle',
  });
  let isRouteLoading = $state(false);
  let routeLoaderParams = $state<RouteLoaderParams>({
    badgeZh: '载入中',
    badgeEn: 'Loading',
    titleZh: '正在载入页面',
    titleEn: 'Loading page',
    descriptionZh: '正在载入页面资源。',
    descriptionEn: 'Loading page resources.',
    compact: true,
    showLanguageToggle: true,
  });

  // Expand/Popout state
  let isAppExpanded = $state(false);
  let isAppPoppedOut = $state(false);

  // Sync local state to stores so child components can read them
  $effect(() => { effectiveConnectionStore.set(effectiveConnection); });
  $effect(() => { meetingHasLiveSessionStore.set(meetingHasLiveSession); });
  $effect(() => { isMainClientStore.set(isMainClient); });
  $effect(() => { isAppExpandedStore.set(isAppExpanded); });
  $effect(() => { isAppPoppedOutStore.set(isAppPoppedOut); });
  $effect(() => { syncStatusStore.set(syncStatus); });
  $effect(() => { isSyncingStore.set(isSyncing); });

  // Register action callbacks so child views (Meeting, Client) can trigger them
  $effect(() => {
    appActions.set({
      triggerSync,
      toggleAppExpand,
      switchTab: (tabPath: string) => {
        log.debug('[App.svelte] switchTab called with:', tabPath);
        replace(tabPath);
      },
    });
    return () => { appActions.set({}); };
  });

  // Detect initial expand state based on app width
  // Zoom considers < 346px as collapsed, >= 346px as expanded
  $effect(() => {
    if (!isZoom || isMainClient) return;

    const updateExpandState = () => {
      const width = document.body.clientWidth || window.innerWidth;
      // Use 346px as the threshold (Zoom's default collapsed width, on windows at least)
      isAppExpanded = width >= 346;
    };

    // Initial check
    updateExpandState();

    // Set up resize observer to track changes
    const resizeObserver = new ResizeObserver(() => {
      updateExpandState();
    });
    resizeObserver.observe(document.body);

    return () => {
      resizeObserver.disconnect();
    };
  });

  // Heartbeat-based connection tracking
  let lastHeartbeatAt = $state<Date | undefined>(undefined);
  let heartbeatIntervalId: ReturnType<typeof setInterval> | null = null;
  let connectionCheckIntervalId: ReturnType<typeof setInterval> | null = null;
  const HEARTBEAT_INTERVAL_MS = 15000; // Send heartbeat every 15 seconds
  const HEARTBEAT_TIMEOUT_MS = 45000; // Consider disconnected after 45 seconds without heartbeat
  const SESSION_END_FALLBACK_GRACE_MS = 15000;
  const SYNC_DEBOUNCE_MS = 3000; // Debounce sync requests
  let fallbackSessionEndTimeoutId: ReturnType<typeof setTimeout> | null = null;

  // Sync state tracking
  let isSyncing = $state(false);
  let lastSyncAt = $state<Date | undefined>(undefined);
  let inboundSyncQueue: Promise<void> = Promise.resolve();
  let meetingHasLiveSession = $state(false); // Track if connected Meeting has active session

  // Meeting is connected if it's sending heartbeats, Main Client is connected if it's receiving them
  // Using $state and manual updates for better reactivity control
  let effectiveConnection = $state(false);
  const log = createDebugLogger('app', {
    defaultLevel: 'warn',
    enableDebug: APP_DEBUG_ENABLED,
  });
  const recordingZoomSdk = zoomSdk as RecordingAwareZoomSdk;
  const recordingWindow =
    typeof window === 'undefined' ? undefined : (window as RecordingWindow);

  function safeRecordStartup(type: string, payload: unknown) {
    if (typeof recordingZoomSdk.recordStartup === 'function') {
      recordingZoomSdk.recordStartup(type, payload);
      return;
    }

    log.debug('[App.svelte] zoomSdk.recordStartup is unavailable', {
      type,
    });
  }

  function safeRecordUserAction(type: string, payload: unknown) {
    if (typeof recordingZoomSdk.recordUserAction === 'function') {
      recordingZoomSdk.recordUserAction(type, payload);
    }
  }

  async function startConsoleRecording(label?: string) {
    if (typeof recordingZoomSdk.startRecording !== 'function') {
      throw new Error('zoomSdk.startRecording is unavailable in this build/runtime');
    }

    const sessionId =
      label && label.trim().length > 0
        ? `recording-${label.trim().replace(/\s+/g, '-')}-${Date.now()}`
        : `recording-${Date.now()}`;

    const metadata: Record<string, string> = {
      startedFrom: 'console',
      context: context ?? 'unknown',
      startedAt: new Date().toISOString(),
    };

    if (!isMainClient) {
      try {
        const [meetingContext, meetingUUID] = await Promise.allSettled([
          zoomSdk.getMeetingContext(),
          zoomSdk.getMeetingUUID(),
        ]);
        if (meetingContext.status === 'fulfilled') {
          const meetingContextValue =
            meetingContext.value as MeetingContextForRecording;
          metadata.meetingId = String(
            meetingContextValue.meetingID ??
              meetingContextValue.meetingId ??
              ''
          );
          metadata.meetingTopic = String(
            meetingContextValue.meetingTopic ??
              meetingContextValue.meetingName ??
              ''
          );
        }
        if (meetingUUID.status === 'fulfilled') {
          metadata.meetingUUID = String(meetingUUID.value.meetingUUID ?? '');
        }
      } catch (error) {
        log.debug('[App.svelte] Unable to enrich console recording metadata', error);
      }
    }

    recordingZoomSdk.startRecording(sessionId, metadata);
    console.info('[App.svelte] Recording started from console', {
      sessionId,
      metadata,
    });
  }

  async function stopConsoleRecording(options?: { persist?: boolean }) {
    if (typeof recordingZoomSdk.stopRecording !== 'function') {
      throw new Error('zoomSdk.stopRecording is unavailable in this build/runtime');
    }

    const recording = recordingZoomSdk.stopRecording();
    if (!recording) {
      log.debug('[App.svelte] No active recording to stop');
      return recording;
    }

    if (options?.persist) {
      const recordingExport = await getRecordingExportModule();
      const savedEntry = recordingExport.persistRecordedSession(recording);
      console.info('[App.svelte] Recording stopped and saved locally', {
        id: savedEntry.id,
        sessionId: recording.sessionId,
        eventCount: recording.events.length,
      });
      return recording;
    }

    const recordingExport = await getRecordingExportModule();
    await recordingExport.downloadRecordedSession(recording);
    console.info('[App.svelte] Recording stopped and queued for download', {
      sessionId: recording.sessionId,
      eventCount: recording.events.length,
    });
    return recording;
  }

  // Update connection status when dependencies change
  $effect(() => {
    if (COMPANION_BACKEND) {
      effectiveConnection = companionConnected;
      return;
    }
    // For Main Client, check heartbeat reception
    if (isMainClient) {
      const hasRecentHeartbeat = lastHeartbeatAt
        ? Date.now() - lastHeartbeatAt.getTime() < HEARTBEAT_TIMEOUT_MS
        : false;

      log.debug('[App.svelte] Main Client connection check:', {
        lastHeartbeatAgo: lastHeartbeatAt
          ? Math.round((Date.now() - lastHeartbeatAt.getTime()) / 1000) + 's'
          : 'never',
        hasRecentHeartbeat,
      });

      effectiveConnection = hasRecentHeartbeat;
    }
    // For Meeting client, connection is handled explicitly in startHeartbeat()
  });

  // Log connection state changes
  $effect(() => {
    log.debug('[App.svelte] Connection state changed:', {
      isMainClient,
      hasHeartbeat: !!lastHeartbeatAt,
      effectiveConnection,
      lastHeartbeatAgo: lastHeartbeatAt
        ? Math.round((Date.now() - lastHeartbeatAt.getTime()) / 1000) + 's'
        : 'never',
    });
  });

  onMount(() => {
    const companionPoll = COMPANION_BACKEND ? setInterval(() => {
      companionConnected = Boolean(companionBackend?.isConnected);
      if (companionConnected && !companionBackend?.currentState.meeting) {
        void companionBackend?.getState().then((state) => {
          companionHasMeeting = Boolean(state.meeting?.instanceId);
          if (state.meeting) userRole.set(state.meeting.isHost ? 'host' : 'attendee');
        }).catch(() => {});
      }
      companionHasMeeting = Boolean(companionBackend?.currentState.meeting?.instanceId);
      if (companionBackend?.currentState.meeting) {
        userRole.set(companionBackend.currentState.meeting.isHost ? 'host' : 'attendee');
      }
    }, 400) : null;
    // Load Dexie persistence for export language (side-effect-only import)
    void import('./lib/i18n');

    if (recordingWindow) {
      recordingWindow.zoomTrackerRecording = {
        start: async (label?: string) => {
          await startConsoleRecording(label);
        },
        stop: async (options?: { persist?: boolean }) =>
          stopConsoleRecording(options),
        status: () => ({
          isRecording: zoomSdk.getIsRecording(),
          eventsCount: zoomSdk.getEventsCount(),
          context,
          isMainClient,
        }),
        listSaved: async () => {
          const recordingExport = await getRecordingExportModule();
          return recordingExport.listSavedRecordedSessions();
        },
        downloadSaved: async (id: string) => {
          const recordingExport = await getRecordingExportModule();
          await recordingExport.downloadSavedRecordedSession(id);
          console.info('[App.svelte] Saved recording queued for download', {
            id,
          });
        },
        removeSaved: async (id: string) => {
          const recordingExport = await getRecordingExportModule();
          recordingExport.removeSavedRecordedSession(id);
          console.info('[App.svelte] Removed saved recording', { id });
        },
        clearSaved: async () => {
          const recordingExport = await getRecordingExportModule();
          recordingExport.clearSavedRecordedSessions();
          console.info('[App.svelte] Cleared all saved recordings');
        },
      };
    }

    (async () => {
      // Ensure default profile exists before any operations
      const repository = await getRepositoryModule();
      await repository.ensureDefaultProfile();

      try {
        const configCapabilities = [
          // Download files
          'openUrl',

          // Get context info
          'getRunningContext',
          'onRunningContextChange',
          'getMeetingContext',
          'onMyUserContextChange',
          'getUserContext',
          'getMeetingUUID',

          // Cross-context communication
          'connect',
          'postMessage',
          'onConnect',
          'onMessage',
          'onMeeting',

          // Participant info
          'getMeetingParticipants',
          'onParticipantChange',
          'getWaitingRoomParticipants',
          'onWaitingRoomParticipantJoin',
          'onWaitingRoomParticipantLeave',
          'getBreakoutRoomList',
          'onBreakoutRoomChange',
          'onMeetingConfigChanged',

          // Raise hand tracking
          'onFeedbackReaction',
          'onRemoveFeedbackReaction',
          'removeAllFeedbackReaction',
          'setFeedbackReaction',
          'removeFeedbackReaction',

          // Window management
          'expandApp',
          'onExpandApp',
          'appPopout',
          'onAppPopout',

          // not used yet
          'onIncomingParticipantAudioChange',
          'getSupportedJsApis',
          'onMyReaction',
          'onReaction',
          'toggleParticipantMediaAudio',
          'toggleParticipantMediaVideo',
          'getWaitingRoomState',
          'setWaitingRoomState',
          'putParticipantToWaitingRoom',
          'admitParticipantFromWaitingRoom',
          'removeParticipant',
          'putParticipantToWaitingRoom',
        ];
        safeRecordStartup('app_bootstrap', {
          requestedContext: 'zoom_sdk_config',
          timestamp: new Date().toISOString(),
        });
        safeRecordStartup('config_request', {
          size: { width: 480, height: 360 },
          capabilities: configCapabilities,
        });
        let configResponse: { runningContext: string };
        try {
          configResponse = await zoomSdk.config({
            size: { width: 480, height: 360 },
            capabilities: configCapabilities,
          });
        } catch (configError) {
          safeRecordStartup('config_error', {
            error: configError,
          });
          log.warn('zoomSdk.config failed during bootstrap', {
            error: configError,
          });
          throw configError;
        }
        isZoom = true;
        if (COMPANION_BACKEND) {
          companionConnected = Boolean(companionBackend?.isConnected);
          companionHasMeeting = Boolean(companionBackend?.currentState.meeting?.instanceId);
        }

        context = configResponse.runningContext;
        safeRecordStartup('config_context_resolved', {
          runningContext: configResponse.runningContext,
        });
        log.debug('Zoom JS SDK Configuration', configResponse);

        isMainClient = context === 'inMainClient';

        // Auto-start recording if enabled (must start right after SDK config)
        // If in Main Client, recording will be aborted immediately
        if (APP_CONFIG.autoStartRecording && isZoom && !recordingZoomSdk.getIsRecording?.()) {
          const recordingSessionId = `recording-${Date.now()}`;
          
          // Capture config info in metadata (the config call itself can't be recorded
          // because recording depends on the SDK being initialized first)
          const recordingMetadata: Record<string, string> = {
            autoStarted: 'true',
            context: context ?? 'unknown',
            configTimestamp: new Date().toISOString(),
            capabilitiesRequested: JSON.stringify(configCapabilities),
          };
          
          log.debug('[App.svelte] Auto-starting recording (VITE_AUTO_START_RECORDING=true):', {
            sessionId: recordingSessionId,
            isMainClient,
            context,
          });
          
          if (typeof recordingZoomSdk.startRecording === 'function') {
            recordingZoomSdk.startRecording(recordingSessionId, recordingMetadata);
          } else {
            log.debug('[App.svelte] autoStartRecording requested but startRecording is unavailable');
          }
          
          // If in Main Client, abort recording immediately
          if (isMainClient) {
            log.debug('[App.svelte] Aborting recording (in Main Client, not Meeting)');
            const recording =
              typeof recordingZoomSdk.stopRecording === 'function'
                ? recordingZoomSdk.stopRecording()
                : null;
            if (recording) {
              log.debug('[App.svelte] Recording aborted, captured', recording.events.length, 'events');
            }
          } else {
            log.debug('[App.svelte] Recording started in Meeting client');
          }
        }

        // Establish connection for cross-context communication
        if (isZoom) {
          try {
            await zoomSdk.connect();
            isConnected = true;
            log.debug('[App.svelte] Connected successfully');
          } catch (connectError) {
            log.debug(
              '[App.svelte] Connect failed (expected in Main Client):',
              connectError
            );
            // Main Client will rely on heartbeat messages from Meeting
          }
        }

        if (isMainClient) {
          replace('/client');
        } else if (isZoom) {
          const userContextRes = await zoomSdk.getUserContext();
          userRole.set(userContextRes.role ?? '');
          replace('/tracker/status');
        }
      } catch (e) {
        if (COMPANION_BACKEND) {
          isZoom = true;
          isMainClient = new URLSearchParams(location.search).get('surface') === 'main';
          context = isMainClient ? 'inMainClient' : 'inMeeting';
          userRole.set('attendee');
          replace(isMainClient ? '/client' : '/tracker/status');
        } else isZoom = false;
        log.warn('App bootstrap failed', {
          error: e,
        });
      }
    })();

    // Cleanup on unmount
    return () => {
      if (companionPoll) clearInterval(companionPoll);
      if (recordingWindow) {
        delete recordingWindow.zoomTrackerRecording;
      }

      if (heartbeatIntervalId) {
        clearInterval(heartbeatIntervalId);
        heartbeatIntervalId = null;
        // Mark as disconnected
        if (!isMainClient) {
          effectiveConnection = false;
          log.debug(
            '[App.svelte] Meeting heartbeat stopped, marked as disconnected'
          );
        }
      }
      if (connectionCheckIntervalId) {
        clearInterval(connectionCheckIntervalId);
        connectionCheckIntervalId = null;
      }
      if (fallbackSessionEndTimeoutId) {
        clearTimeout(fallbackSessionEndTimeoutId);
        fallbackSessionEndTimeoutId = null;
      }
    };
  });

  // Listen for connection events
  $effect(() => {
    if (!isZoom) return;

    const handleConnect = (event: {
      action: 'success' | 'failure';
      timestamp: number;
    }) => {
      log.debug('[App.svelte] onConnect fired:', event);
      peerContext = 'connected';

      // Start heartbeat when in Meeting client (onConnect only fires in Meeting)
      if (!isMainClient) {
        log.debug('[App.svelte] Meeting connected, starting heartbeat...');
        startHeartbeat();
      }
    };

    const handleMessage = (event: any) => {
      const message = event.payload?.message ?? event.message;
      if (!message) return;

      if (isMainClient) {
        handleHeartbeatMessage(message);
      }
      queueSyncMessage(message);
    };

    // Expand/Collapse event handler
    const handleExpandApp = (event: any) => {
      log.debug('[App.svelte] App expand/collapse event:', event);
      isAppExpanded = event.action === 'expand';
    };

    // Popout/Dock event handler
    const handleAppPopout = (event: any) => {
      log.debug('[App.svelte] App popout event:', event);
      isAppPoppedOut = event.action === 'undock';
    };

    const handleMyUserContextChange = (event: { role?: string }) => {
      if (!isMainClient && typeof event.role === 'string') {
        userRole.set(event.role);
      }
    };

    zoomSdk.onConnect(handleConnect);
    zoomSdk.onMessage(handleMessage);
    zoomSdk.onMyUserContextChange(handleMyUserContextChange);
    zoomSdk.onExpandApp(handleExpandApp);
    zoomSdk.onAppPopout(handleAppPopout);
  });

  const trackerRouteLoaderParams: RouteLoaderParams = {
    badgeZh: '载入中',
    badgeEn: 'Loading',
    titleZh: '正在载入会议页面',
    titleEn: 'Loading meeting page',
    descriptionZh: '正在载入会议页面资源。',
    descriptionEn: 'Loading meeting page resources.',
    tone: 'meeting',
    compact: true,
    showLanguageToggle: true,
  };

  const clientRouteLoaderParams: RouteLoaderParams = {
    badgeZh: '载入中',
    badgeEn: 'Loading',
    titleZh: '正在载入应用页面',
    titleEn: 'Loading app page',
    descriptionZh: '正在载入应用页面资源。',
    descriptionEn: 'Loading app page resources.',
    compact: true,
    showLanguageToggle: true,
  };

  const installRouteLoaderParams: RouteLoaderParams = {
    badgeZh: '载入中',
    badgeEn: 'Loading',
    titleZh: '正在载入安装页面',
    titleEn: 'Loading install page',
    descriptionZh: '正在载入安装页面资源。',
    descriptionEn: 'Loading install page resources.',
    tone: 'install',
    compact: true,
    showLanguageToggle: true,
  };

  const trackerRoute = wrap({
    asyncComponent: () => import('./components/meeting/Meeting.svelte'),
  });

  const clientRoute = wrap({
    asyncComponent: () => import('./components/mainClient/Client.svelte'),
  });

  const installRoute = wrap({
    asyncComponent: () => import('./components/Install.svelte'),
  });

  function getLoaderParamsForRoute(route: string | null | undefined): RouteLoaderParams {
    if (!route) {
      return installRouteLoaderParams;
    }
    if (route.startsWith('/tracker')) {
      return trackerRouteLoaderParams;
    }
    if (route.startsWith('/client')) {
      return clientRouteLoaderParams;
    }
    return installRouteLoaderParams;
  }

  function onRouteLoading(detail: any) {
    isRouteLoading = true;
    routeLoaderParams = getLoaderParamsForRoute(detail?.route);
    log.debug('[App.svelte] onRouteLoading', JSON.stringify(detail, null, 2));
  }

  function onRouteLoaded(detail: any) {
    isRouteLoading = false;
    log.debug('[App.svelte] onRouteLoaded', JSON.stringify(detail, null, 2));
  }

  const routes = {
    '/tracker/': trackerRoute,
    '/tracker/*': trackerRoute,
    '/client/': clientRoute,
    '/client/*': clientRoute,
    '/*': installRoute,
  };

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  // Toggle app expand/collapse
  async function toggleAppExpand() {
    if (!isZoom || isMainClient) return;
    log.debug(
      '[App.svelte] Toggling app expand, currently expanded:',
      isAppExpanded
    );
    try {
      const action = isAppExpanded ? 'collapse' : 'expand';
      safeRecordUserAction('toggle_app_expand', {
        action,
        isAppExpanded,
      });
      await zoomSdk.expandApp({ action });
      // State will be updated by event handler
    } catch (error) {
      console.error('Failed to toggle app expand:', error);
      toast.error(t('切换窗口大小失败', 'Failed to toggle window size'));
    }
  }

  // Toggle app popout/dock
  async function toggleAppPopout() {
    if (!isZoom || isMainClient) return;

    try {
      const action = isAppPoppedOut ? 'dock' : 'undock';
      safeRecordUserAction('toggle_app_popout', {
        action,
        isAppPoppedOut,
      });
      await zoomSdk.appPopout({ action });
      // State will be updated by event handler
    } catch (error) {
      console.error('Failed to toggle app popout:', error);
      toast.error(t('切换窗口模式失败', 'Failed to toggle window mode'));
    }
  }

  // Send heartbeat message (called from Meeting client)
  async function sendHeartbeat() {
    if (!isZoom || isMainClient) return;

    try {
      await zoomSdk.postMessage({
        message: JSON.stringify({
          type: 'HEARTBEAT',
          timestamp: new Date().toISOString(),
          source: 'meeting',
        }),
      });
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      // Store error code for translation at render time
      let errorCode = 'unknown_error';
      if (errorMsg.includes('Failed to post message to connected app')) {
        errorCode = 'post_message_failed';
      }
      log.debug('[App.svelte] Heartbeat failed:', errorCode);
    }
  }

  // Start heartbeat interval (Meeting client only)
  function startHeartbeat() {
    if (!isMainClient && isZoom) {
      // Send initial heartbeat immediately
      void sendHeartbeat();
      // Then send periodically
      heartbeatIntervalId = setInterval(() => {
        void sendHeartbeat();
      }, HEARTBEAT_INTERVAL_MS);
      log.debug('[App.svelte] Heartbeat started (Meeting client)');

      // Explicitly update connection status
      effectiveConnection = true;
      log.debug(
        '[App.svelte] Meeting connection status updated to connected'
      );

      // Also periodically verify connection status (in case of issues)
      connectionCheckIntervalId = setInterval(() => {
        if (heartbeatIntervalId && !isMainClient) {
          effectiveConnection = true; // Still connected if heartbeat is running
        }
      }, 10000);
    }
  }

  // Handle incoming heartbeat (Main Client)
  function handleHeartbeatMessage(message: string) {
    try {
      const parsed = JSON.parse(message);
      if (parsed.type === 'HEARTBEAT' && parsed.source === 'meeting') {
        if (fallbackSessionEndTimeoutId) {
          clearTimeout(fallbackSessionEndTimeoutId);
          fallbackSessionEndTimeoutId = null;
        }

        // Check if we were disconnected BEFORE updating the timestamp
        const wasDisconnected =
          !lastHeartbeatAt ||
          Date.now() - lastHeartbeatAt.getTime() > HEARTBEAT_TIMEOUT_MS;

        const wasConnected = lastHeartbeatAt !== undefined;
        lastHeartbeatAt = new Date();
        peerContext = 'inMeeting';
        log.debug(
          '[App.svelte] Heartbeat received from Meeting, wasDisconnected:',
          wasDisconnected
        );

        // Auto-sync on first connection
        if (wasDisconnected) {
          log.debug(
            '[App.svelte] First connection detected, auto-syncing...'
          );
          setTimeout(() => {
            void triggerSync();
          }, 1000);
        }

        // If connection was lost and now restored, check if we need to reopen session
        if (wasConnected && wasDisconnected) {
          log.debug('[App.svelte] Connection restored after timeout');
          // Session may have been auto-ended, will be reopened if Meeting sends data
        }

        // Start a periodic check to force UI updates for connection timeout
        if (isMainClient && !connectionCheckIntervalId) {
          connectionCheckIntervalId = setInterval(() => {
            // Force reactivity by touching the state (only if we have a heartbeat)
            if (lastHeartbeatAt) {
              lastHeartbeatAt = new Date(lastHeartbeatAt.getTime());

              // Check if heartbeat has stopped and auto-end session if needed
              const heartbeatAge = Date.now() - lastHeartbeatAt.getTime();
              if (heartbeatAge > HEARTBEAT_TIMEOUT_MS) {
                log.debug(
                  '[App.svelte] Heartbeat timeout detected, scheduling fallback session cleanup in MainClient...'
                );
                if (!fallbackSessionEndTimeoutId) {
                  // Meeting owns the real end-of-session revision. Main only
                  // closes stale local copies after a grace window if that
                  // final SESSION_UPSERT never arrives.
                  fallbackSessionEndTimeoutId = setTimeout(() => {
                    fallbackSessionEndTimeoutId = null;
                    void getRepositoryModule().then((repository) =>
                      repository.closeActiveMeetingSessionsAsFallback()
                    );
                  }, SESSION_END_FALLBACK_GRACE_MS);
                }
              }
            }
          }, 5000);
          log.debug('[App.svelte] Started connection check interval');
        }
      }
    } catch {
      // Not a heartbeat message
    }
  }

  async function pushOwnedSyncData() {
    const [dexieSync, repository] = await Promise.all([
      getDexieSyncModule(),
      getRepositoryModule(),
    ]);

    if (isMainClient) {
      await dexieSync.sendConfigSnapshot(
        await repository.getConfigSnapshot(),
        'client'
      );
      return;
    }

    const [sessions, aliasMutations] = await Promise.all([
      repository.getPendingMeetingSessionsForSync(),
      repository.getPendingAliasMutationMessages(),
    ]);

    if (sessions.length > 0) {
      await dexieSync.sendSessionUpserts(sessions, 'meeting');
    }
    if (aliasMutations.length > 0) {
      await dexieSync.sendAliasMutations(aliasMutations, 'meeting');
    }
  }

  function queueSyncMessage(message: string) {
    inboundSyncQueue = inboundSyncQueue
      .catch((error) => {
        console.error('[App.svelte] inbound sync queue recovered after error:', error);
      })
      .then(() => handleSyncMessage(message));
  }

  async function handleSyncMessage(message: string) {
    log.debug(
      '[App.svelte] handleSyncMessage() called, outboundSyncActive=%s, messageLength=%d',
      isSyncing,
      message.length
    );

    try {
      const [dexieSync, repository] = await Promise.all([
        getDexieSyncModule(),
        getRepositoryModule(),
      ]);
      const syncMessage = dexieSync.parseSyncMessage(message);

      if (!syncMessage) {
        log.debug('[App.svelte] handleSyncMessage() DROPPED: parseSyncMessage returned null');
        return;
      }

      log.debug('[App.svelte] handleSyncMessage() parsed: type=%s, isMainClient=%s', syncMessage.type, isMainClient);
      switch (syncMessage.type) {
        case 'SYNC_HELLO':
          log.debug('[App.svelte] Received SYNC_HELLO:', syncMessage);
          await pushOwnedSyncData();
          break;
        case 'CONFIG_SNAPSHOT':
          if (!isMainClient) {
            log.debug('[App.svelte] Applying CONFIG_SNAPSHOT from Main');
            const applied = await repository.applyConfigSnapshot(syncMessage.payload as any);
            log.debug('[App.svelte] CONFIG_SNAPSHOT applied:', applied);
            
            // Refresh attendance table if config was updated and there's an active session
            if (applied) {
              log.debug('[App.svelte] Recomputing attendance rows after config sync');
              await repository.recomputeActiveSessionDerivedRows();
            }
          } else {
            log.debug('[App.svelte] CONFIG_SNAPSHOT ignored: isMainClient=true');
          }
          break;
        case 'ALIAS_MUTATIONS_SUBMIT':
          if (isMainClient) {
            const results = await repository.applyAliasMutationSubmission(
              syncMessage.payload as any
            );
            await dexieSync.sendAliasMutationResults(results, 'client');
            if (results.some((result) => result.status === 'committed')) {
              await dexieSync.sendConfigSnapshot(
                await repository.getConfigSnapshot(),
                'client'
              );
            }
          }
          break;
        case 'ALIAS_MUTATIONS_RESULT':
          if (!isMainClient) {
            await repository.applyAliasMutationResults(syncMessage.payload as any);
          }
          break;
        case 'SESSION_UPSERT':
          if (isMainClient) {
            const sessions = syncMessage.payload as any;
            // Track if Meeting has active sessions
            meetingHasLiveSession = sessions.some((s: any) => s.isActive);
            
            const { acked, cleanupEligible } =
              await repository.applySessionUpsertsFromMeeting(sessions);
            if (acked.length > 0) {
              await dexieSync.sendSessionAcks(
                acked.map((ack) => ({
                  originSessionKey: ack.originSessionKey,
                  ackedRevision: ack.ackedRevision,
                })),
                'client'
              );
            }
            if (cleanupEligible.length > 0) {
              await dexieSync.sendCleanupEligible(cleanupEligible, 'client');
            }
          }
          break;
        case 'SESSION_ACK':
          if (!isMainClient) {
            await repository.applySessionAcks(syncMessage.payload as any);
          }
          break;
        case 'SESSION_CLEANUP_ELIGIBLE':
          if (!isMainClient) {
            await repository.pruneCleanupEligibleSessions(syncMessage.payload as any);
          }
          break;
      }

      syncStatus = { state: 'sent' };
      setTimeout(() => {
        syncStatus = { state: 'idle' };
      }, 3000);
    } catch (error) {
      console.error('[App.svelte] Sync handling failed:', error);
      syncStatus = { state: 'error', errorCode: 'unknown_error' };
    }
  }

  async function triggerSync() {
    log.debug('[App.svelte] triggerSync() called, isSyncing=%s, isMainClient=%s', isSyncing, isMainClient);
    if (isSyncing) {
      log.debug('[App.svelte] triggerSync() SKIPPED: already syncing');
      return;
    }

    if (lastSyncAt && Date.now() - lastSyncAt.getTime() < SYNC_DEBOUNCE_MS) {
      log.debug('[App.svelte] triggerSync() SKIPPED: debounce active');
      return;
    }

    if (!isZoom || !effectiveConnection) {
      log.debug('[App.svelte] triggerSync() SKIPPED: not connected (isZoom=%s, effectiveConnection=%s)', isZoom, effectiveConnection);
      syncStatus = {
        state: 'error',
        errorCode: 'not_connected',
      };
      return;
    }

    isSyncing = true;
    lastSyncAt = new Date();
    syncStatus = { state: 'sending' };
    safeRecordUserAction('trigger_sync', {
      isMainClient,
      effectiveConnection,
    });
    log.debug('[App.svelte] triggerSync() STARTED: sending SYNC_HELLO');

    try {
      const dexieSync = await getDexieSyncModule();
      await dexieSync.sendSyncHello(isMainClient ? 'client' : 'meeting');
      log.debug('[App.svelte] triggerSync() sent SYNC_HELLO');
      await pushOwnedSyncData();
      log.debug('[App.svelte] triggerSync() pushed owned sync data');

      syncStatus = { state: 'sent' };
      toast.success(t('已同步', 'Synced'));
      setTimeout(() => {
        syncStatus = { state: 'idle' };
      }, 3000);
    } catch (error) {
      console.error(error);
      const errorMsg = error instanceof Error ? error.message : String(error);
      // Store error code for translation at render time
      let errorCode = 'unknown_error';
      if (errorMsg.includes('Failed to post message to connected app')) {
        errorCode = 'post_message_failed';
      } else if (errorMsg.includes('Not connected')) {
        errorCode = 'not_connected';
      }
      syncStatus = {
        state: 'error',
        errorCode,
      };

      // Show error toast notification
      if (errorCode === 'post_message_failed') {
        toast.error(
          t('同步失败，请检查会议端连接', 'Sync failed. Check Meeting panel connection.')
        );
      } else {
        toast.error(t('同步失败，请重试', 'Sync failed. Try again.'));
      }
    } finally {
      isSyncing = false;
    }
  }


</script>

<main
  class="app-shell"
  class:container-meeting={isZoom === true && !isMainClient}
  class:container-client={isZoom === true && isMainClient}
  class:container-client-scaled={isZoom === true && isMainClient && $clientScale !== 'compact'}
  class:container-install={isZoom !== true}
>
  <Toast toasts={$toast} onDismiss={(id) => toast.dismiss(id)} />

  {#if isZoom && isMainClient}
    <ExportTray />
  {/if}

  {#if COMPANION_BACKEND && (!companionConnected || !companionHasMeeting)}
    <section class="companion-state" aria-live="polite">
      <strong>{companionConnected ? 'Companion connected' : 'Companion not connected'}</strong>
      <span>{companionConnected ? 'Join a Zoom meeting to start live attendance capture.' : 'Start attendflow-cli serve, then join a Zoom meeting.'}</span>
      <small>{companionConnected ? 'Waiting for an active meeting…' : 'The browser will reconnect automatically.'}</small>
    </section>
  {:else if isZoom !== undefined}
    <Router {routes} {onRouteLoading} {onRouteLoaded} />
    {#if isRouteLoading}
      <div class="route-loading-overlay" transition:fade={{ duration: 140 }}>
        <SurfaceLoader params={routeLoaderParams} />
      </div>
    {/if}
  {:else}
    <div class="route-loading-overlay" transition:fade={{ duration: 140 }}>
      <SurfaceLoader
        params={{
          badgeZh: '启动中',
          badgeEn: 'Starting',
          titleZh: '正在获取 Zoom 环境信息',
          titleEn: 'Loading Zoom runtime context',
          descriptionZh: '正在检测当前运行环境并载入对应页面。',
          descriptionEn:
            'Detecting the current runtime and loading the matching surface.',
          showLanguageToggle: true,
        }}
      />
    </div>
  {/if}
</main>

<style>
  .app-shell {
    position: relative;
    text-align: center;
    padding: 10px;
    box-sizing: border-box;
    min-height: 100vh;
    background: var(--haven-bg);
  }

  .route-loading-overlay {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 10px;
    background: var(--haven-bg);
    z-index: 20;
  }

  .container-meeting {
    width: 100%;
    max-width: none;
    padding: 0 8px;
  }

  .container-client {
    width: 90vw;
    max-width: 1080px;
    margin: 0 auto;
  }

  .container-client-scaled {
    width: 100%;
    max-width: none;
    margin: 0;
  }

  .container-install {
    width: 100%;
    max-width: none;
    margin: 0 auto;
  }
  .companion-state { min-height: 70vh; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:10px; color:var(--haven-text); }
  .companion-state small { color:var(--haven-text-muted); }
</style>
