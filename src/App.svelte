<script lang="ts">
  import zoomSdk from '@zoom/appssdk';

  import Router, { replace } from 'svelte-spa-router';

  import { onMount } from 'svelte';
  import LanguageToggle from './components/common/LanguageToggle.svelte';
  import Toast from './components/common/Toast.svelte';
  import { userRole } from './stores/zoom';
  import { toast } from './stores/toast';
  import { pickText, uiLanguage } from './lib/i18n';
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

      console.log('[App.svelte] Main Client connection check:', {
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
    console.log('[App.svelte] Connection state changed:', {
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
      try {
        const configResponse = await zoomSdk.config({
          size: { width: 480, height: 360 },
          capabilities: [
            'openUrl',
            'getRunningContext',
            'getMeetingContext',
            'getMeetingParticipants',
            'getUserContext',
            'getMeetingUUID',
            'connect',
            'postMessage',
            'getWaitingRoomState',
            'setWaitingRoomState',
            'putParticipantToWaitingRoom',
            'admitParticipantFromWaitingRoom',
            'getWaitingRoomParticipants',

            'toggleParticipantMediaAudio',
            'toggleParticipantMediaVideo',

            'onParticipantChange',
            'onConnect',
            'onMessage',
            'onMyUserContextChange',
            
            'onMyReaction',
            'onReaction',

            'removeParticipant',
            'putParticipantToWaitingRoom',

            'onIncomingParticipantAudioChange',
            'onWaitingRoomParticipantJoin',
            'onWaitingRoomParticipantLeave',
            'onRunningContextChange',

            'getSupportedJsApis',
            'onFeedbackReaction',
            'onRemoveFeedbackReaction',
            'removeAllFeedbackReaction',
            'setFeedbackReaction',
            'removeFeedbackReaction',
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
      // Handle messages in both clients
      const message = event.payload?.message ?? event.message;
      if (!message) return;

      if (isMainClient) {
        // Main Client handles heartbeat from Meeting
        handleHeartbeatMessage(message);
      }
      // Both clients handle sync requests and sync data
      handleSyncRequest(message);
      handleSyncData(message);
      handleSessionCleanup(message);
    };

    zoomSdk.onConnect(handleConnect);
    zoomSdk.onMessage(handleMessage);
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
        console.log(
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
                console.log('[App.svelte] Heartbeat timeout detected, ending session in MainClient...');
                // Mark any active sessions as ended since Meeting is no longer sending heartbeats
                void autoEndActiveSession();
              }
            }
          }, 5000);
          console.log('[App.svelte] Started connection check interval');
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
        console.log('[App.svelte] Auto-ending session due to heartbeat loss:', session.sessionId);
        session.isActive = false;
        session.endedAt = new Date().toISOString();
        session.needsExport = true; // Mark for export so it's synced when Meeting reconnects
        await db.sessions.put(session);
      }
      
      if (activeSessions.length > 0) {
        console.log('[App.svelte] Auto-ended', activeSessions.length, 'sessions');
      }
    } catch (error) {
      console.error('[App.svelte] Auto-end session failed:', error);
    }
  }

  // Handle incoming sync request
  async function handleSyncRequest(message: string) {
    try {
      const parsed = JSON.parse(message);
      if (parsed.type === 'SYNC_REQUEST') {
        console.log('[App.svelte] Received sync request from', parsed.source);
        
        // Respond with appropriate data based on who we are
        // MainClient sends config, Meeting sends sessions
        const { serializeConfigData, serializeSessionData, sendSyncMessage } =
          await import('./lib/dexie-sync');
        
        if (isMainClient) {
          // MainClient sends config data to Meeting
          const data = await serializeConfigData();
          await sendSyncMessage(data, 'client');
          console.log('[App.svelte] Sent config data to Meeting');
        } else {
          // Meeting sends session data to MainClient
          const data = await serializeSessionData();
          await sendSyncMessage(data, 'meeting');
          console.log('[App.svelte] Sent session data to MainClient');
        }
      }
    } catch (error) {
      console.warn('[App.svelte] Sync request handling failed:', error);
    }
  }

  // Handle incoming sync data
  async function handleSyncData(message: string) {
    // Prevent concurrent sync processing
    if (isSyncing) {
      console.log(
        '[App.svelte] Sync data received but sync in progress, ignoring...'
      );
      return;
    }

    try {
      const { parseSyncMessage, deserializeDexieData } =
        await import('./lib/dexie-sync');
      const syncMessage = parseSyncMessage(message);

      if (
        !syncMessage ||
        syncMessage.type !== 'DEXIE_SYNC' ||
        !syncMessage.data
      ) {
        return;
      }

      console.log('[App.svelte] Received sync data from', syncMessage.source);
      isSyncing = true;

      // Import the data
      await deserializeDexieData(syncMessage.data);
      console.log('[App.svelte] Sync data imported successfully');

      // Show success status
      syncStatus = { state: 'sent' };
      setTimeout(() => {
        syncStatus = { state: 'idle' };
      }, 3000);
    } catch (error) {
      console.error('[App.svelte] Sync data handling failed:', error);
      syncStatus = { state: 'error', errorCode: 'unknown_error' };
    } finally {
      isSyncing = false;
    }
  }

  // Handle session cleanup request (Client tells Meeting which sessions to delete)
  async function handleSessionCleanup(message: string) {
    try {
      const parsed = JSON.parse(message) as { type: string; sessionIds?: string[]; source: string };
      if (parsed.type !== 'SESSION_CLEANUP' || !parsed.sessionIds) {
        return;
      }

      console.log('[App.svelte] Received cleanup request from Client:', parsed.sessionIds.length, 'sessions');

      // Only delete if we're in Meeting (not MainClient)
      if (!isMainClient) {
        const { db } = await import('./database/db');
        const { deleteSessionById } = await import('./lib/repository');
        
        let deletedCount = 0;
        for (const sessionId of parsed.sessionIds) {
          try {
            // Don't delete active sessions
            const session = await db.sessions.where('sessionId').equals(sessionId).first();
            if (session && !session.isActive) {
              if (session.id) {
                await deleteSessionById(session.id);
                deletedCount++;
              }
            }
          } catch (error) {
            console.error('[App.svelte] Failed to delete session', sessionId, error);
          }
        }

        console.log('[App.svelte] Deleted', deletedCount, 'sessions');

        // Send acknowledgment back to Client
        const { sendCleanupAck } = await import('./lib/dexie-sync');
        await sendCleanupAck(parsed.sessionIds, 'meeting');
      }
    } catch (error) {
      console.error('[App.svelte] Session cleanup failed:', error);
    }
  }

  async function triggerSync() {
    // Prevent concurrent syncs
    if (isSyncing) {
      console.log('[App.svelte] Sync already in progress, skipping...');
      return;
    }

    // Debounce rapid sync requests
    if (lastSyncAt && Date.now() - lastSyncAt.getTime() < SYNC_DEBOUNCE_MS) {
      console.log('[App.svelte] Sync debounced, skipping...');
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
      const { serializeConfigData, serializeSessionData, sendSyncMessage } =
        await import('./lib/dexie-sync');

      // Step 1: Request data from the other client first
      console.log('[App.svelte] Requesting sync from peer...');
      await zoomSdk.postMessage({
        message: JSON.stringify({
          type: 'SYNC_REQUEST',
          timestamp: new Date().toISOString(),
          source: isMainClient ? 'client' : 'meeting',
        }),
      });

      // Small delay to allow peer to prepare
      await new Promise((resolve) => setTimeout(resolve, 500));

      // Step 2: Send our directional data
      // MainClient sends config, Meeting sends sessions
      console.log('[App.svelte] Sending our data...');
      const data = isMainClient
        ? await serializeConfigData()
        : await serializeSessionData();
      await sendSyncMessage(data, isMainClient ? 'client' : 'meeting');

      syncStatus = { state: 'sent' };
      setTimeout(() => {
        syncStatus = { state: 'idle' };
      }, 3000);

      console.log('[App.svelte] One-way sync initiated');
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
