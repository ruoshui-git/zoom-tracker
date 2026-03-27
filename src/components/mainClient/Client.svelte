<script lang="ts">
  import zoomSdk from '@zoom/appssdk';
  import { onMount } from 'svelte';
  import { pickText, uiLanguage } from '../../lib/i18n';
  import { toast } from '../../stores/toast';
  import { sessionListQuery, cleanupOrphanedActiveSessions } from '../../lib/repository';
  import MainClientRouter from './MainClientRouter.svelte';
  import type { SyncStatus } from '../../lib/dexie-sync';

  let syncStatus: SyncStatus = $state({ state: 'idle' });
  let isZoom = $state(true);

  const sessionRecords = sessionListQuery;

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  // On mount, clean up any orphaned active sessions from previous crashes
  onMount(() => {
    void cleanupOrphanedActiveSessions();
  });

  async function handleSyncMessage(message: string) {
    const { deserializeDexieData, parseSyncMessage, sendSessionCleanup } =
      await import('../../lib/dexie-sync');
    const syncMessage = parseSyncMessage(message);
    if (!syncMessage) {
      return;
    }

    if (
      syncMessage.type === 'SYNC_REQUEST' &&
      syncMessage.source === 'meeting'
    ) {
      return;
    }

    if (syncMessage.type === 'DEXIE_SYNC' && syncMessage.source === 'meeting') {
      syncStatus = { state: 'received' };

      try {
        await deserializeDexieData(syncMessage.data!);

        syncStatus = {
          state: 'received',
          lastSyncAt: new Date().toISOString(),
          peerContext: 'inMeeting',
        };

        const syncedSessionIds = (syncMessage.data?.sessions || [])
          .filter((session) => !session.isActive && session.endedAt)
          .map((session) => session.sessionId)
          .filter((id): id is string => !!id);

        if (syncedSessionIds.length > 0) {
          await sendSessionCleanup(syncedSessionIds, 'client');
        }
      } catch (error) {
        console.error('[Client.svelte] Sync error:', error);
        const errorMsg = error instanceof Error ? error.message : String(error);
        toast.error(`${t('同步失败：', 'Sync failed: ')}${errorMsg}`);
        syncStatus = {
          state: 'error',
          error: errorMsg,
        };
      }
      return;
    }

    if (syncMessage.type === 'SYNC_ACK' && syncMessage.source === 'meeting') {
      return;
    }
  }

  $effect(() => {
    if (!isZoom) {
      return;
    }

    const handleMessage = (event: any) => {
      const message = event.payload?.message ?? event.message;
      if (message) {
        void handleSyncMessage(message);
      }
    };

    const handleConnect = (event: any) => {
      syncStatus = { ...syncStatus, peerContext: event.context };
    };

    zoomSdk.onMessage(handleMessage);
    zoomSdk.onConnect(handleConnect);
  });
</script>

<section class="client-shell">
  {#if syncStatus.state === 'received'}
    <div class="status-strip">
      <span class="sync-success">
        ✓ {t('已从会议客户端同步数据！', 'Data synced from Meeting Client!')}
        {#if syncStatus.lastSyncAt}
          ({new Date(syncStatus.lastSyncAt).toLocaleTimeString()})
        {/if}
      </span>
    </div>
  {:else if syncStatus.peerContext === 'inMeeting'}
    <div class="status-strip">
      <span>{t('会议客户端已连接。', 'Meeting Client connected.')}</span>
    </div>
  {/if}

  <div class="router-shell">
    <MainClientRouter />
  </div>
</section>

<style>
  .client-shell {
    width: 100%;
    box-sizing: border-box;
    text-align: left;
    color: #1f2937;
    min-width: 712px;
  }

  .status-strip {
    display: flex;
    gap: 0.75rem;
    flex-wrap: wrap;
    margin-bottom: 1rem;
    padding: 0.9rem 1rem;
    border-radius: 14px;
    border: 1px solid #d6dfeb;
    background: #ffffff;
    align-items: center;
    color: #475467;
  }

  .sync-success {
    color: #059669;
    font-weight: 500;
  }

  .router-shell {
    width: 100%;
    min-width: 0;
  }
</style>
