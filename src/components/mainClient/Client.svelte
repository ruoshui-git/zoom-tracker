<script lang="ts">
  import zoomSdk from '@zoom/appssdk';
  import { DateTime } from 'luxon';
  import { pickText, uiLanguage } from '../../lib/i18n';
  import { sessionListQuery } from '../../lib/repository';
  import MainClientRouter from './MainClientRouter.svelte';
  import type { SyncStatus } from '../../lib/dexie-sync';

  let syncStatus: SyncStatus = $state({ state: 'idle' });
  let isZoom = $state(true);

  const sessionRecords = sessionListQuery;

  let activeSession = $derived.by(() =>
    ($sessionRecords ?? []).find((session) => session.isActive)
  );

  let sessionsNeedingExport = $derived.by(() =>
    ($sessionRecords ?? []).filter((session) => session.needsExport)
  );

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  function formatDateTime(value?: string) {
    if (!value) {
      return t('未结束', 'Not Ended');
    }
    return DateTime.fromISO(value).toFormat('yyyy-LL-dd HH:mm:ss');
  }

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
        syncStatus = {
          state: 'error',
          error: error instanceof Error ? error.message : String(error),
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

  {#if activeSession}
    <div class="active-meeting-strip">
      <strong>{t('当前会议', 'Active Meeting')}</strong>
      <span
        >{activeSession.meetingTopic ??
          t('未命名会议', 'Untitled Meeting')}</span
      >
      <span>{t('会议编号：', 'Meeting ID: ')}{activeSession.sessionId}</span>
      <span>
        {t('考勤模式：', 'Attendance Mode: ')}
        {activeSession.mode === 'roster'
          ? t('花名册模式', 'Roster Mode')
          : t('通用模式', 'Generic Mode')}
      </span>
      <span
        >{t('开始于：', 'Started: ')}{formatDateTime(
          activeSession.startedAt
        )}</span
      >
    </div>
  {/if}

  {#if sessionsNeedingExport.length > 0}
    <div class="export-reminder">
      <strong>{t('下载提醒', 'Download Reminder')}</strong>
      <span>
        {t(
          `有 ${sessionsNeedingExport.length} 份会议信息未下载，请尽快下载以备份数据。`,
          `${sessionsNeedingExport.length} meeting record(s) need to be downloaded for backup.`
        )}
      </span>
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

  .status-strip,
  .active-meeting-strip,
  .export-reminder {
    display: flex;
    gap: 0.75rem;
    flex-wrap: wrap;
    margin-bottom: 1rem;
    padding: 0.9rem 1rem;
    border-radius: 14px;
    border: 1px solid #d6dfeb;
    background: #ffffff;
    align-items: center;
  }

  .status-strip {
    color: #475467;
  }

  .active-meeting-strip {
    background: #f8fbff;
  }

  .export-reminder {
    border-color: #edd39c;
    background: #fff8e8;
    color: #7a2e0b;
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
