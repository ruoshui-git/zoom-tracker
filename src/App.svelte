<script lang="ts">
  import zoomSdk from '@zoom/appssdk';

  import Router, { replace } from 'svelte-spa-router';

  import { onMount } from 'svelte';
  import LanguageToggle from './components/common/LanguageToggle.svelte';
  import Toast from './components/common/Toast.svelte';
  import Tooltip from './components/common/Tooltip.svelte';
  import { userRole } from './stores/zoom';
  import { toast } from './stores/toast';
  import { pickText, uiLanguage } from './lib/i18n';
  import { ensureDefaultProfile } from './lib/repository';
  import Meeting from './components/meeting/Meeting.svelte';
  import Install from './components/Install.svelte';
  import Client from './components/mainClient/Client.svelte';
  import ExportTray from './components/common/ExportTray.svelte';

  let context = $state<string | undefined>(undefined);
  let isZoom = $state<boolean | undefined>(undefined);
  let isMainClient = $state(false);
  let isConnected = $state(false);
  let peerContext = $state<string | undefined>(undefined);
  let syncStatus = $state<{ state: string; errorCode?: string }>({
    state: 'idle',
  });

  // Expand/Popout state
  let isAppExpanded = $state(false);
  let isAppPoppedOut = $state(false);

  // Detect initial expand state based on app width
  // Zoom considers < 346px as collapsed, >= 346px as expanded
  $effect(() => {
    if (!isZoom || isMainClient) return;

    const updateExpandState = () => {
      const width = document.body.clientWidth || window.innerWidth;
      // Use 346px as the threshold (Zoom's default collapsed width)
      isAppExpanded = width >= 346;
      console.log(
        '[App.svelte] App width check:',
        width,
        'expanded:',
        isAppExpanded
      );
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
  const SYNC_DEBOUNCE_MS = 3000; // Debounce sync requests

  // Sync state tracking
  let isSyncing = $state(false);
  let lastSyncAt = $state<Date | undefined>(undefined);

  // Meeting is connected if it's sending heartbeats, Main Client is connected if it's receiving them
  // Using $state and manual updates for better reactivity control
  let effectiveConnection = $state(false);

  // Update connection status when dependencies change
  $effect(() => {
    // For Main Client, check heartbeat reception
    if (isMainClient) {
      const hasRecentHeartbeat = lastHeartbeatAt
        ? Date.now() - lastHeartbeatAt.getTime() < HEARTBEAT_TIMEOUT_MS
        : false;

      console.debug('[App.svelte] Main Client connection check:', {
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
    console.debug('[App.svelte] Connection state changed:', {
      isMainClient,
      hasHeartbeat: !!lastHeartbeatAt,
      effectiveConnection,
      lastHeartbeatAgo: lastHeartbeatAt
        ? Math.round((Date.now() - lastHeartbeatAt.getTime()) / 1000) + 's'
        : 'never',
    });
  });

  onMount(() => {
    (async () => {
      // Ensure default profile exists before any operations
      await ensureDefaultProfile();

      try {
        const configResponse = await zoomSdk.config({
          size: { width: 480, height: 360 },
          capabilities: [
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
          ],
        });
        isZoom = true;

        context = configResponse.runningContext;
        console.debug('Zoom JS SDK Configuration', configResponse);

        isMainClient = context === 'inMainClient';

        // Establish connection for cross-context communication
        if (isZoom) {
          try {
            await zoomSdk.connect();
            isConnected = true;
            console.log('[App.svelte] Connected successfully');
          } catch (connectError) {
            console.warn(
              '[App.svelte] Connect failed (expected in Main Client):',
              connectError
            );
            // Main Client will rely on heartbeat messages from Meeting
          }
        }

        if (isMainClient) {
          console.log('[App.svelte] Running in Main Client context and registering OnMeeting event listener');
          zoomSdk.onMeeting((e) => {
            console.log('[App.svelte] onMeeting event in Main Client:', e);
          });
          replace('/client');
        } else if (isZoom) {
          const userContextRes = await zoomSdk.getUserContext();
          userRole.set(userContextRes.role);
          replace('/tracker');
        }
      } catch (e) {
        isZoom = false;
        console.error(e);
      }
    })();

    // Cleanup on unmount
    return () => {
      if (heartbeatIntervalId) {
        clearInterval(heartbeatIntervalId);
        heartbeatIntervalId = null;
        // Mark as disconnected
        if (!isMainClient) {
          effectiveConnection = false;
          console.log(
            '[App.svelte] Meeting heartbeat stopped, marked as disconnected'
          );
        }
      }
      if (connectionCheckIntervalId) {
        clearInterval(connectionCheckIntervalId);
        connectionCheckIntervalId = null;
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
      console.log('[App.svelte] onConnect fired:', event);
      peerContext = 'connected';

      // Start heartbeat when in Meeting client (onConnect only fires in Meeting)
      if (!isMainClient) {
        console.log('[App.svelte] Meeting connected, starting heartbeat...');
        startHeartbeat();
      }
    };

    const handleMessage = (event: any) => {
      const message = event.payload?.message ?? event.message;
      if (!message) return;

      if (isMainClient) {
        try {
          const parsed = JSON.parse(message);
          
          // Handle meeting lifecycle event from Meeting client
          if (parsed.type === 'MEETING_LIFECYCLE_EVENT') {
            console.log(
              '[App.svelte] Received MEETING_LIFECYCLE_EVENT from Meeting:',
              parsed
            );
            // This is a direct notification that meeting lifecycle changed
            // Can be used to end session immediately instead of waiting for heartbeat timeout
            handleMeetingLifecycleEvent(parsed);
            return;
          }
          
          handleHeartbeatMessage(message);
        } catch (error) {
          console.error('[App.svelte] Failed to parse message:', error);
        }
      }
      void handleSyncMessage(message);
    };

    // Handle meeting lifecycle event (Main Client)
    function handleMeetingLifecycleEvent(event: any) {
      console.log('[App.svelte] Processing meeting lifecycle event:', event);
      
      // Log the event details for debugging
      console.log('[App.svelte] Meeting event details:', {
        timestamp: event.timestamp,
        source: event.source,
        action: event.action,
        meetingEvent: event.meetingEvent,
      });
      
      // Log the action specifically
      if (event.meetingEvent?.action) {
        console.log('[App.svelte] Meeting action received:', event.meetingEvent.action);
      }
      
      // If meeting ended, immediately end the session
      if (event.meetingEvent?.action === 'ended') {
        console.log('[App.svelte] Meeting ended detected - ending session immediately...');
        void autoEndActiveSession();
      }
    }

    // Expand/Collapse event handler
    const handleExpandApp = (event: any) => {
      console.log('[App.svelte] App expand/collapse event:', event);
      isAppExpanded = event.action === 'expand';
    };

    // Popout/Dock event handler
    const handleAppPopout = (event: any) => {
      console.log('[App.svelte] App popout event:', event);
      isAppPoppedOut = event.action === 'undock';
    };

    // Meeting lifecycle event handler (Meeting client only)
    const handleMeeting = async (event: any) => {
      console.log('[App.svelte] onMeeting event fired:', JSON.stringify(event, null, 2));
      
      if (!isMainClient) {
        // We're in Meeting client - this is where we can detect meeting end
        console.log('[App.svelte] Meeting lifecycle event detected in Meeting client');
        console.log('[App.svelte] Meeting event action:', event.action);
        console.log('[App.svelte] Meeting event timestamp:', event.timestamp);
        
        // Send a message to Main Client to notify about meeting lifecycle change
        try {
          await zoomSdk.postMessage({
            message: JSON.stringify({
              type: 'MEETING_LIFECYCLE_EVENT',
              timestamp: new Date().toISOString(),
              source: 'meeting',
              meetingEvent: event,
              action: event.action,
            }),
          });
          console.log('[App.svelte] Sent MEETING_LIFECYCLE_EVENT to Main Client');
        } catch (error) {
          console.error('[App.svelte] Failed to post MEETING_LIFECYCLE_EVENT:', error);
        }
      } else {
        // We're in Main Client - receive notification from Meeting
        console.log('[App.svelte] Received meeting lifecycle notification from Meeting client');
      }
    };

    zoomSdk.onConnect(handleConnect);
    zoomSdk.onMessage(handleMessage);
    zoomSdk.onExpandApp(handleExpandApp);
    zoomSdk.onAppPopout(handleAppPopout);
    zoomSdk.onMeeting(handleMeeting);
  });

  const routes = {
    '/tracker/': Meeting,
    '/tracker/*': Meeting,
    '/client/': Client,
    '/client/*': Client,
    '/*': Install,
  };

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  // Toggle app expand/collapse
  async function toggleAppExpand() {
    if (!isZoom || isMainClient) return;
    console.log(
      '[App.svelte] Toggling app expand, currently expanded:',
      isAppExpanded
    );
    try {
      const action = isAppExpanded ? 'collapse' : 'expand';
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
      console.warn('[App.svelte] Heartbeat failed:', errorCode);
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
      console.log('[App.svelte] Heartbeat started (Meeting client)');

      // Explicitly update connection status
      effectiveConnection = true;
      console.log(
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
        // Check if we were disconnected BEFORE updating the timestamp
        const wasDisconnected =
          !lastHeartbeatAt ||
          Date.now() - lastHeartbeatAt.getTime() > HEARTBEAT_TIMEOUT_MS;

        const wasConnected = lastHeartbeatAt !== undefined;
        lastHeartbeatAt = new Date();
        peerContext = 'inMeeting';
        console.debug(
          '[App.svelte] Heartbeat received from Meeting, wasDisconnected:',
          wasDisconnected
        );

        // Auto-sync on first connection
        if (wasDisconnected) {
          console.log(
            '[App.svelte] First connection detected, auto-syncing...'
          );
          setTimeout(() => {
            void triggerSync();
          }, 1000);
        }

        // If connection was lost and now restored, check if we need to reopen session
        if (wasConnected && wasDisconnected) {
          console.log('[App.svelte] Connection restored after timeout');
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
                console.log(
                  '[App.svelte] Heartbeat timeout detected, ending session in MainClient...'
                );
                // Mark any active sessions as ended since Meeting is no longer sending heartbeats
                void autoEndActiveSession();
              }
            }
          }, 5000);
          console.debug('[App.svelte] Started connection check interval');
        }
      }
    } catch {
      // Not a heartbeat message
    }
  }

  // Auto-end active session when heartbeat is lost
  async function autoEndActiveSession() {
    try {
      const { db } = await import('./database/db');
      const allSessions = await db.sessions.toArray();
      const activeSessions = allSessions.filter((s) => s.isActive);

      for (const session of activeSessions) {
        console.log(
          '[App.svelte] Auto-ending session due to heartbeat loss:',
          session.sessionId
        );
        session.isActive = false;
        session.endedAt = new Date().toISOString();
        session.needsExport = true; // Mark for export so it's synced when Meeting reconnects
        if (session.recordSource === 'meeting_live') {
          session.sessionRevision += 1;
          session.lastSubmittedAt = undefined;
        }
        await db.sessions.put(session);
      }

      if (activeSessions.length > 0) {
        console.log(
          '[App.svelte] Auto-ended',
          activeSessions.length,
          'sessions'
        );
      }
    } catch (error) {
      console.error('[App.svelte] Auto-end session failed:', error);
    }
  }

  async function pushOwnedSyncData() {
    const { sendAliasMutations, sendConfigSnapshot, sendSessionUpserts } =
      await import('./lib/dexie-sync');
    const {
      getConfigSnapshot,
      getPendingAliasMutationMessages,
      getPendingMeetingSessionsForSync,
    } = await import('./lib/repository');

    if (isMainClient) {
      await sendConfigSnapshot(await getConfigSnapshot(), 'client');
      return;
    }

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

  async function handleSyncMessage(message: string) {
    if (isSyncing) {
      return;
    }

    try {
      const {
        parseSyncMessage,
        sendAliasMutationResults,
        sendCleanupEligible,
        sendConfigSnapshot,
        sendSessionAcks,
      } = await import('./lib/dexie-sync');
      const {
        applyAliasMutationResults,
        applyAliasMutationSubmission,
        applyConfigSnapshot,
        applySessionAcks,
        applySessionUpsertsFromMeeting,
        getConfigSnapshot,
        pruneCleanupEligibleSessions,
      } = await import('./lib/repository');
      const syncMessage = parseSyncMessage(message);

      if (!syncMessage) {
        return;
      }

      isSyncing = true;
      switch (syncMessage.type) {
        case 'SYNC_HELLO':
          await pushOwnedSyncData();
          break;
        case 'CONFIG_SNAPSHOT':
          if (!isMainClient) {
            await applyConfigSnapshot(syncMessage.payload as any);
          }
          break;
        case 'ALIAS_MUTATIONS_SUBMIT':
          if (isMainClient) {
            const results = await applyAliasMutationSubmission(
              syncMessage.payload as any
            );
            await sendAliasMutationResults(results, 'client');
            if (results.some((result) => result.status === 'committed')) {
              await sendConfigSnapshot(await getConfigSnapshot(), 'client');
            }
          }
          break;
        case 'ALIAS_MUTATIONS_RESULT':
          if (!isMainClient) {
            await applyAliasMutationResults(syncMessage.payload as any);
          }
          break;
        case 'SESSION_UPSERT':
          if (isMainClient) {
            const { acked, cleanupEligible } =
              await applySessionUpsertsFromMeeting(syncMessage.payload as any);
            if (acked.length > 0) {
              await sendSessionAcks(
                acked.map((ack) => ({
                  originSessionKey: ack.originSessionKey,
                  ackedRevision: ack.ackedRevision,
                })),
                'client'
              );
            }
            if (cleanupEligible.length > 0) {
              await sendCleanupEligible(cleanupEligible, 'client');
            }
          }
          break;
        case 'SESSION_ACK':
          if (!isMainClient) {
            await applySessionAcks(syncMessage.payload as any);
          }
          break;
        case 'SESSION_CLEANUP_ELIGIBLE':
          if (!isMainClient) {
            await pruneCleanupEligibleSessions(syncMessage.payload as any);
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
    } finally {
      isSyncing = false;
    }
  }

  async function triggerSync() {
    if (isSyncing) {
      return;
    }

    if (lastSyncAt && Date.now() - lastSyncAt.getTime() < SYNC_DEBOUNCE_MS) {
      return;
    }

    if (!isZoom || !effectiveConnection) {
      syncStatus = {
        state: 'error',
        errorCode: 'not_connected',
      };
      return;
    }

    isSyncing = true;
    lastSyncAt = new Date();
    syncStatus = { state: 'sending' };

    try {
      const { sendSyncHello } = await import('./lib/dexie-sync');
      await sendSyncHello(isMainClient ? 'client' : 'meeting');
      await pushOwnedSyncData();

      syncStatus = { state: 'sent' };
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
    } finally {
      isSyncing = false;
    }
  }
</script>

<main>
  <Toast toasts={$toast} onDismiss={(id) => toast.dismiss(id)} />

  <div class="app-header">
    <h1>{t('Zoom 考勤', 'Zoom Attendance')}</h1>
    <div class="header-actions">
      {#if syncStatus.state === 'sent'}
        <span class="sync-status success"
          >✓ {t('同步成功', 'Sync successful')}</span
        >
      {:else if syncStatus.state === 'error'}
        <span class="sync-status error">
          ✗ {syncStatus.errorCode === 'post_message_failed'
            ? t('无法发送到已连接的应用', 'Failed to send to connected app')
            : syncStatus.errorCode === 'not_connected'
              ? t('未连接到 Zoom', 'Not connected to Zoom')
              : syncStatus.errorCode
                ? t('未知错误', 'Unknown error')
                : t('未知错误', 'Unknown error')}
        </span>
      {/if}
      {#if isZoom && effectiveConnection}
        <button
          class="sync-button"
          onclick={triggerSync}
          disabled={syncStatus.state === 'sending'}
        >
          {syncStatus.state === 'sending'
            ? t('同步中...', 'Syncing...')
            : t('同步数据', 'Sync Data')}
        </button>
        <span class="sync-status connected">{t('已连接', 'Connected')}</span>
      {:else if isZoom && !effectiveConnection}
        <span class="sync-status disconnected"
          >{t('未连接', 'Not connected')}</span
        >
      {/if}
      {#if isZoom && !isMainClient}
        <div class="window-controls">
          <Tooltip
            content={isAppExpanded
              ? t('折叠窗口', 'Collapse Window')
              : t('展开窗口', 'Expand Window')}
            position="bottom"
          >
            <button class="window-control-btn" onclick={toggleAppExpand}>
              {isAppExpanded ? t('折叠', 'Collapse') : t('展开', 'Expand')}
            </button>
          </Tooltip>

          <Tooltip
            content={isAppPoppedOut
              ? t('合并回主窗口', 'Merge to Main Window')
              : t('弹出为独立窗口', 'Popout Window')}
            position="bottom"
          >
            <button class="window-control-btn" onclick={toggleAppPopout}>
              {isAppPoppedOut ? t('合并', 'Merge') : t('弹出', 'Popout')}
            </button>
          </Tooltip>
        </div>
      {/if}
      <LanguageToggle />
    </div>
  </div>

  {#if isZoom}
    <ExportTray />
  {/if}

  {#if isZoom !== undefined}
    <Router {routes} />
  {:else}
    <p>
      {t(
        '正在获取环境信息。请稍等……',
        'Loading Zoom runtime context. Please wait...'
      )}
    </p>
  {/if}
</main>

<style>
  main {
    text-align: center;
    padding: 10px;
    /* Width based on viewport, constrained by max */
    width: 90vw;
    max-width: 1024px;
    box-sizing: border-box;
    margin: 0 auto;
  }

  .app-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 1rem;
    margin-bottom: 1rem;
  }

  .app-header h1 {
    font-size: 2.5em;
    margin: 0;
    text-align: left;
  }

  .header-actions {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }

  .window-controls {
    display: flex;
    gap: 0.5rem;
  }

  .window-control-btn {
    padding: 0.4rem 0.75rem;
    border: 1px solid #0b5cab;
    background: #ffffff;
    color: #0b5cab;
    font-size: 0.8rem;
    border-radius: 6px;
    cursor: pointer;
    transition: all 0.15s ease;
  }

  .window-control-btn:hover {
    background: #0b5cab;
    color: #ffffff;
  }

  .sync-button {
    display: inline-flex;
    align-items: center;
    padding: 0.4rem 0.9rem;
    border-radius: 999px;
    border: 1px solid #0b5cab;
    background: #0b5cab;
    color: #ffffff;
    font-size: 0.85rem;
    cursor: pointer;
    transition: all 0.2s ease;
  }

  .sync-button:hover:not(:disabled) {
    background: #0a4a8a;
    border-color: #0a4a8a;
  }

  .sync-button:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .sync-status {
    font-size: 0.85rem;
  }

  .sync-status.success {
    color: #059669;
  }

  .sync-status.connected {
    color: #059669;
    font-weight: 500;
  }

  .sync-status.disconnected {
    color: #b45309;
  }

  .sync-status.error {
    color: #b42318;
  }
</style>
