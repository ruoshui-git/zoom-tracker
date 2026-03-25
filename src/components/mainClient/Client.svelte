<script lang="ts">
  import zoomSdk from '@zoom/appssdk';
  import { DateTime } from 'luxon';
  import { link } from 'svelte-spa-router';
  import active from 'svelte-spa-router/active';
  import { getWorkspaceTitle, pickText, uiLanguage } from '../../lib/i18n';
  import { NEW_APP_VIEW_REGISTRY } from '../../lib/new-app/contracts';
  import {
    deleteSessionById,
    deleteSessionsByIds,
    importSessionBundles,
    sessionListQuery,
  } from '../../lib/repository';
  import { db } from '../../database/db';
  import ConfirmDialog from '../common/ConfirmDialog.svelte';
  import SlideOverPanel from '../common/SlideOverPanel.svelte';
  import SessionRecordDisplay from '../common/SessionRecordDisplay.svelte';
  import ClientWorkspacesRouter from './ClientWorkspacesRouter.svelte';
  import RecordsRouter from './RecordsRouter.svelte';
  import {
    deserializeDexieData,
    parseSyncMessage,
    type SyncStatus,
  } from '../../lib/dexie-sync';

  let archiveImportInput: HTMLInputElement | null = null;
  let archiveStatusMessage = $state('');
  let deleteStatusMessage = $state('');
  let isOverviewOpen = $state(true);
  let isWorkspaceOpen = $state(true);
  let isActiveSessionOpen = $state(true);
  let isRecentArchivesOpen = $state(true);
  let selectedSessionId = $state<number | null>(null);
  let isPanelOpen = $state(false);
  let sessionSearchDate = $state(''); // ISO 8601 date/time string (can be partial)
  let selectedSessionIds = $state<Set<number>>(new Set());
  let isSelectionMode = $state(false);

  // Delete confirmation dialog state
  let isDeleteDialogOpen = $state(false);
  let pendingDeleteSession: {
    id?: number;
    sessionId?: string;
    meetingTopic?: string;
  } | null = $state(null);

  // Sync status from Meeting
  let syncStatus: SyncStatus = $state({ state: 'idle' });
  let isZoom = $state(true); // We're in Main Client, so we're in Zoom

  let sessionRecords = $derived.by(() => sessionListQuery);

  let activeSession = $derived.by(() =>
    ($sessionRecords ?? []).find((session) => session.isActive)
  );
  let sessionsNeedingExport = $derived.by(() =>
    ($sessionRecords ?? []).filter((session) => session.needsExport)
  );
  let completedSessions = $derived.by(() =>
    ($sessionRecords ?? []).filter((session) => !session.isActive)
  );
  let recentSessions = $derived.by(() => {
    const sessions = ($sessionRecords ?? []).filter(
      (session) => !session.isActive
    );
    // Filter by year-month if search date is provided
    if (sessionSearchDate) {
      return sessions.filter((session) =>
        (session.startedAt ?? '').startsWith(sessionSearchDate)
      );
    }
    return sessions;
  });

  let selectedSession = $derived.by(() => {
    if (!selectedSessionId) return null;
    return $sessionRecords?.find((s) => s.id === selectedSessionId) ?? null;
  });

  function openSessionDetail(session: { id?: number }) {
    selectedSessionId = session.id ?? null;
    isPanelOpen = true;
  }

  function closePanel() {
    isPanelOpen = false;
    selectedSessionId = null;
  }

  const workspaceViews = NEW_APP_VIEW_REGISTRY.filter(
    (view) => view.surface === 'client'
  );

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  async function handleArchiveImport(files: FileList | null) {
    const selectedFiles = files ? Array.from(files) : [];
    if (selectedFiles.length === 0) {
      return;
    }

    try {
      const imported = await importSessionBundles(selectedFiles);
      archiveStatusMessage = t(
        `成功导入 ${imported} 份会议记录。`,
        `Imported ${imported} meeting record(s).`
      );
    } catch (error) {
      console.error(error);
      archiveStatusMessage = `${t('导入失败：', 'Import failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
    }
  }

  function formatDateTime(value?: string) {
    if (!value) {
      return t('未结束', 'Not Ended');
    }
    return DateTime.fromISO(value).toFormat('yyyy-LL-dd HH:mm:ss');
  }

  async function handleDeleteSession(session: {
    id?: number;
    sessionId?: string;
    meetingTopic?: string;
    startedAt?: string;
  }) {
    let sessionId = session.id;

    // If we don't have the numeric id, look it up by sessionId string
    if (!sessionId && session.sessionId) {
      const found = await db.sessions
        .where('sessionId')
        .equals(session.sessionId)
        .first();
      if (found && found.id) {
        sessionId = found.id;
      }
    }

    if (!sessionId) {
      console.error('[Client] Session has no ID, cannot delete', session);
      deleteStatusMessage = t(
        '删除失败：会话 ID 无效',
        'Delete failed: Invalid session ID'
      );
      return;
    }

    // Store the session and open dialog
    pendingDeleteSession = { ...session, id: sessionId };
    isDeleteDialogOpen = true;
  }

  async function confirmDeleteSession() {
    if (!pendingDeleteSession) {
      return;
    }

    const session = pendingDeleteSession;
    const sessionId = session.id;
    pendingDeleteSession = null;
    isDeleteDialogOpen = false;

    if (!sessionId) {
      console.error('[Client] No session ID for confirmed delete');
      return;
    }

    try {
      await deleteSessionById(sessionId);
      deleteStatusMessage = t(
        `已成功删除会议记录。`,
        `Meeting record deleted successfully.`
      );
      setTimeout(() => {
        deleteStatusMessage = '';
      }, 3000);
    } catch (error) {
      console.error('[Client] Delete failed:', error);
      deleteStatusMessage = `${t('删除失败：', 'Delete failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
    }
  }

  function cancelDeleteSession() {
    pendingDeleteSession = null;
    isDeleteDialogOpen = false;
  }

  async function handleBulkDelete() {
    const count = selectedSessionIds.size;
    if (count === 0) {
      return;
    }

    // Store the count and open dialog
    pendingBulkDeleteCount = count;
    isBulkDeleteDialogOpen = true;
  }

  let pendingBulkDeleteCount = $state(0);
  let isBulkDeleteDialogOpen = $state(false);

  async function confirmBulkDelete() {
    const count = pendingBulkDeleteCount;
    pendingBulkDeleteCount = 0;
    isBulkDeleteDialogOpen = false;

    if (count === 0) {
      return;
    }

    try {
      // selectedSessionIds should contain numeric IDs, but verify each one exists
      const idsToDelete = Array.from(selectedSessionIds).filter(
        (id) => id !== undefined && id !== null
      );
      const result = await deleteSessionsByIds(idsToDelete);
      selectedSessionIds = new Set();
      isSelectionMode = false;

      if (result.deleted > 0) {
        deleteStatusMessage = t(
          `成功删除 ${result.deleted} 份会议记录。`,
          `Successfully deleted ${result.deleted} meeting record(s).`
        );
      }
      if (result.failed > 0) {
        deleteStatusMessage += ` ${t('失败：', 'Failed: ')}${result.failed}`;
      }
      setTimeout(() => {
        deleteStatusMessage = '';
      }, 5000);
    } catch (error) {
      console.error('[Client] Bulk delete failed:', error);
      deleteStatusMessage = `${t('批量删除失败：', 'Bulk delete failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
    }
  }

  function cancelBulkDelete() {
    pendingBulkDeleteCount = 0;
    isBulkDeleteDialogOpen = false;
  }

  function toggleSessionSelection(sessionId: number, event: Event) {
    event.stopPropagation();
    const newSet = new Set(selectedSessionIds);
    if (newSet.has(sessionId)) {
      newSet.delete(sessionId);
      selectedSessionIds = newSet;
      // Don't exit selection mode when last item is deselected
      // User must explicitly click "取消" to exit
    } else {
      newSet.add(sessionId);
      selectedSessionIds = newSet;
      isSelectionMode = true;
    }
  }

  function enterSelectionMode() {
    isSelectionMode = true;
  }

  function exitSelectionMode() {
    isSelectionMode = false;
    selectedSessionIds = new Set();
  }

  function selectAllSessions() {
    const newSet = new Set<number>();
    recentSessions.forEach((session) => {
      if (session.id) {
        newSet.add(session.id);
      }
    });
    selectedSessionIds = newSet;
    isSelectionMode = true;
  }

  function clearSelection() {
    selectedSessionIds = new Set();
    // Don't exit selection mode - user must explicitly click "取消" to exit
  }

  // Derived value for sessions with valid IDs (for checkbox calculations)
  let sessionsWithIds = $derived(recentSessions.filter((s) => s.id));

  // Handle sync messages from Meeting
  async function handleSyncMessage(message: string) {
    console.log(
      '[Client.svelte] Parsing sync message:',
      message.substring(0, 200)
    );
    const syncMessage = parseSyncMessage(message);
    console.log(
      '[Client.svelte] Parsed result:',
      syncMessage?.type,
      syncMessage?.source
    );

    if (!syncMessage) {
      console.log('[Client.svelte] parseSyncMessage returned null');
      return;
    }

    // Handle SYNC_REQUEST from Meeting (send our config data)
    if (
      syncMessage.type === 'SYNC_REQUEST' &&
      syncMessage.source === 'meeting'
    ) {
      console.log(
        '[Client.svelte] Received sync request from Meeting, sending config...'
      );
      // Meeting will handle receiving our response via App.svelte
      return;
    }

    // Handle DEXIE_SYNC from Meeting (receive session data)
    if (syncMessage.type === 'DEXIE_SYNC' && syncMessage.source === 'meeting') {
      console.log(
        '[Client.svelte] Received session data from Meeting, processing...'
      );
      syncStatus = { state: 'received' };

      try {
        console.log('[Client.svelte] Starting Dexie deserialization...');
        await deserializeDexieData(syncMessage.data!);
        console.log('[Client.svelte] Dexie deserialization complete!');

        syncStatus = {
          state: 'received',
          lastSyncAt: new Date().toISOString(),
          peerContext: 'inMeeting',
        };

        // After successful sync, identify sessions that can be cleaned up from Meeting
        // These are completed sessions that are no longer active and have been synced
        const syncedSessionIds = (syncMessage.data?.sessions || [])
          .filter((s) => !s.isActive && s.endedAt)
          .map((s) => s.sessionId)
          .filter((id): id is string => !!id);

        if (syncedSessionIds.length > 0) {
          console.log('[Client.svelte] Requesting cleanup of', syncedSessionIds.length, 'sessions from Meeting');
          const { sendSessionCleanup } = await import('../../lib/dexie-sync');
          await sendSessionCleanup(syncedSessionIds, 'client');
        }

        // Verify data was imported
        const { db } = await import('../../database/db');
        const sessionCount = await db.sessions.count();
        console.log(
          '[Client.svelte] Sync completed! Sessions in DB:',
          sessionCount
        );
      } catch (error) {
        console.error('[Client.svelte] Sync error:', error);
        syncStatus = {
          state: 'error',
          error: error instanceof Error ? error.message : String(error),
        };
      }
      return;
    }

    // Handle SESSION_CLEANUP acknowledgment from Meeting
    if (syncMessage.type === 'SYNC_ACK' && syncMessage.source === 'meeting') {
      console.log('[Client.svelte] Received cleanup ack from Meeting');
      // Cleanup was successful, no action needed
      return;
    }

    console.log('[Client.svelte] Unknown sync message type:', syncMessage.type);
  }

  // Register Zoom SDK listeners on mount
  $effect(() => {
    if (!isZoom) return;

    const handleMessage = (event: any) => {
      console.log('[Client.svelte] Received message:', event);
      // Zoom SDK wraps the message in event.payload.message
      const message = event.payload?.message ?? event.message;
      if (message) {
        handleSyncMessage(message);
      }
    };

    const handleConnect = (event: any) => {
      console.log('[Client.svelte] Connected:', event.context);
      syncStatus = { ...syncStatus, peerContext: event.context };
    };

    zoomSdk.onMessage(handleMessage);
    zoomSdk.onConnect(handleConnect);

    // Note: Zoom SDK doesn't provide unsubscribe, so we can't clean up
  });
</script>

<section class="client-shell">
  <div class="status-strip">
    {#if syncStatus.state === 'received'}
      <span class="sync-success">
        ✓ {t('已从会议客户端同步数据！', 'Data synced from Meeting Client!')}
        {#if syncStatus.lastSyncAt}
          ({new Date(syncStatus.lastSyncAt).toLocaleTimeString()})
        {/if}
      </span>
    {:else if syncStatus.peerContext === 'inMeeting'}
      <span>
        {t('会议客户端已连接。', 'Meeting Client connected.')}
      </span>
    {:else if activeSession}
      <span>
        {t(
          '检测到会议正在进行，数据将实时更新。',
          'Meeting in progress, data updating in real-time.'
        )}
      </span>
    {:else}
      <span>
        {t('当前没有正在进行的会议。', 'No meeting in progress right now.')}
      </span>
    {/if}
  </div>

  <details class="panel overview-panel" bind:open={isOverviewOpen}>
    <summary class="panel-summary">
      <div>
        <h2>{t('会议记录总览', 'Meeting Records Overview')}</h2>
      </div>
      <button
        type="button"
        onclick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          archiveImportInput?.click();
        }}
      >
        {t('导入会议记录 JSON', 'Import Meeting Records JSON')}
      </button>
      <input
        bind:this={archiveImportInput}
        class="hidden-input"
        type="file"
        accept=".json,application/json"
        multiple
        onchange={(event) =>
          handleArchiveImport((event.currentTarget as HTMLInputElement).files)}
      />
    </summary>

    {#if archiveStatusMessage}
      <p class="archive-status">{archiveStatusMessage}</p>
    {/if}

    {#if deleteStatusMessage}
      <p class="delete-status">{deleteStatusMessage}</p>
    {/if}

    <div class="summary-grid">
      <article class="summary-card">
        <strong>{t('正在进行的会议', 'Meetings In Progress')}</strong>
        <span>{activeSession ? '1' : '0'}</span>
      </article>
      <article class="summary-card">
        <strong>{t('已结束的会议', 'Meetings Completed')}</strong>
        <span>{completedSessions.length}</span>
      </article>
      <article class="summary-card warn">
        <strong
          >{t('未下载信息的会议', 'Meetings with Info Not Downloaded')}</strong
        >
        <span>{sessionsNeedingExport.length}</span>
      </article>
    </div>

    {#if sessionsNeedingExport.length > 0}
      <div class="export-banner">
        <strong>{t('下载提醒', 'Download Reminder')}</strong>
        <span>
          {t(
            `有 ${sessionsNeedingExport.length} 份会议信息未下载，请尽快下载以备份数据。`,
            `${sessionsNeedingExport.length} meeting record(s) need to be downloaded for backup.`
          )}
        </span>
      </div>
    {/if}
  </details>

  <details class="panel workspace-panel" bind:open={isWorkspaceOpen}>
    <summary class="panel-summary">
      <div>
        <h2>{t('信息管理', 'Info Management')}</h2>
        <p>
          {t(
            '配置管理、别名批量处理、会议记录查看和数据分析。',
            'Config management, alias batch processing, meeting records, and analytics.'
          )}
        </p>
      </div>
    </summary>

    <nav
      class="workspace-nav"
      aria-label={t('工作台导航', 'Workspace Navigation')}
    >
      {#each workspaceViews as view}
        <a href={view.route} class="workspace-link" use:link use:active>
          {getWorkspaceTitle(view.id, $uiLanguage)}
        </a>
      {/each}
    </nav>

    <div class="workspace-router-shell">
      <ClientWorkspacesRouter />
    </div>
  </details>

  <details class="panel archive-panel" bind:open={isActiveSessionOpen}>
    <summary class="panel-summary">
      <div>
        <h2>{t('正在进行的会议', 'In Progress')}</h2>
        <!-- <p>{t('显示当前会议的核心信息和快捷入口。', 'Shows current meeting info and quick access.')}</p> -->
      </div>
    </summary>

    {#if activeSession}
      <div
        class="active-session-card clickable"
        onclick={() => openSessionDetail(activeSession)}
        onkeydown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openSessionDetail(activeSession);
          }
        }}
        role="button"
        tabindex="0"
      >
        <div class="session-meta">
          <strong
            >{activeSession.meetingTopic ??
              t('未命名会议', 'Untitled Meeting')}</strong
          >
          <span>{t('会议编号：', 'Meeting ID: ')}{activeSession.sessionId}</span
          >
          <span>
            {t('考勤记录模式：', 'Attendance Mode: ')}
            {activeSession.mode === 'roster'
              ? t('名单模式', 'Roster Mode')
              : t('通用模式', 'Generic Mode')}
          </span>
          <span
            >{t('开始于', 'Started')}:
            {formatDateTime(activeSession.startedAt)}
          </span>
          <span>
            {t('共', 'Total')}
            {activeSession.derivedRows.length}
            {t('人参与，手动人名记录', 'participants, snapshots')}
            {activeSession.manualSnapshots.length}
            {t('次', '')}
          </span>
        </div>
      </div>
    {:else}
      <p class="empty-state">
        {t('当前没有正在进行的会议。', 'No meeting in progress right now.')}
      </p>
    {/if}
  </details>

  <details class="panel archive-panel" bind:open={isRecentArchivesOpen}>
    <summary class="panel-summary">
      <div>
        <h2>{t('全部会议记录', 'Meeting Records')}</h2>
        <p>
          {t(
            '查看和导出历史会议记录。',
            'View and export historical meeting records.'
          )}
        </p>
      </div>
      {#if isSelectionMode}
        <div class="selection-actions">
          <button
            type="button"
            class="btn-select-all"
            onclick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              selectAllSessions();
            }}
          >
            {t('全选', 'Select All')}
          </button>
          <button
            type="button"
            class="btn-clear"
            onclick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              clearSelection();
            }}
          >
            {t('清除选择', 'Clear Selection')}
          </button>
          <button
            type="button"
            class="btn-delete"
            onclick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              void handleBulkDelete();
            }}
            disabled={selectedSessionIds.size === 0}
          >
            {t('删除选中', 'Delete Selected')} ({selectedSessionIds.size})
          </button>
          <button
            type="button"
            class="btn-cancel"
            onclick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              exitSelectionMode();
            }}
          >
            {t('取消', 'Cancel')}
          </button>
        </div>
      {:else}
        <button
          type="button"
          class="btn-bulk-actions"
          onclick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            enterSelectionMode();
          }}
        >
          {t('批量管理', 'Bulk Management')}
        </button>
      {/if}
    </summary>

    <div class="search-bar">
      <label class="search-label">
        {t('按日期/时间搜索', 'Search by date/time')}
        <input
          type="text"
          class="date-text-input"
          placeholder={t(
            '例如：2024-03, 2024-03-15, 2024-03-15T14:30',
            'e.g. 2024-03, 2024-03-15, 2024-03-15T14:30'
          )}
          value={sessionSearchDate}
          oninput={(e) => {
            sessionSearchDate = (e.currentTarget as HTMLInputElement).value;
          }}
        />
      </label>
      <span class="result-count">
        {recentSessions.length}
        {t('条记录', 'records')}
      </span>
    </div>

    {#if recentSessions.length > 0}
      <div class="scrollable-table-wrap">
        <table>
          <thead>
            <tr>
              {#if isSelectionMode}
                <th scope="col" class="checkbox-column sticky-header">
                  <input
                    type="checkbox"
                    aria-label={t('全选', 'Select All')}
                    checked={selectedSessionIds.size ===
                      sessionsWithIds.length && sessionsWithIds.length > 0}
                    onclick={(e) => {
                      e.stopPropagation();
                    }}
                    onchange={(e) => {
                      const checked = (e.currentTarget as HTMLInputElement)
                        .checked;
                      if (checked) {
                        selectAllSessions();
                      } else {
                        clearSelection();
                      }
                    }}
                  />
                </th>
              {/if}
              <th scope="col" class="sticky-header">{t('会议', 'Meeting')}</th>
              <th scope="col" class="sticky-header"
                >{t('开始时间', 'Started At')}</th
              >
              <th scope="col" class="sticky-header"
                >{t('结束时间', 'Ended At')}</th
              >
              <th scope="col" class="sticky-header"
                >{t('考勤记录模式', 'Attendance Mode')}</th
              >
              <th scope="col" class="sticky-header">{t('状态', 'Status')}</th>
              {#if !isSelectionMode}
                <th scope="col" class="action-column sticky-header"
                  >{t('操作', 'Actions')}</th
                >
              {/if}
            </tr>
          </thead>
          <tbody>
            {#each recentSessions as session}
              {#if session.id}
                {@const sessionId = session.id}
                <tr
                  class="clickable {selectedSessionIds.has(sessionId)
                    ? 'selected'
                    : ''}"
                  onclick={(event) => {
                    if (isSelectionMode) {
                      toggleSessionSelection(sessionId, event);
                    } else {
                      openSessionDetail(session);
                    }
                  }}
                >
                  {#if isSelectionMode}
                    <td class="checkbox-column">
                      <input
                        type="checkbox"
                        aria-label={t('选择', 'Select')}
                        checked={selectedSessionIds.has(sessionId)}
                        onclick={(e) => {
                          e.stopPropagation();
                        }}
                        readonly
                      />
                    </td>
                  {/if}
                  <td>
                    <strong>{session.meetingTopic ?? session.sessionId}</strong>
                    <div class="cell-note">{session.sessionId}</div>
                  </td>
                  <td>{formatDateTime(session.startedAt)}</td>
                  <td>{formatDateTime(session.endedAt)}</td>
                  <td
                    >{session.mode === 'roster'
                      ? t('花名册模式', 'Roster Mode')
                      : t('通用模式', 'Generic Mode')}</td
                  >
                  <td>
                    {#if session.isActive}
                      {t('正在进行', 'Active')}
                    {:else if session.needsExport}
                      {t('未下载', 'Not Downloaded')}
                    {:else}
                      {t('已下载', 'Downloaded')}
                    {/if}
                  </td>
                  {#if !isSelectionMode}
                    <td class="action-column">
                      <button
                        type="button"
                        class="btn-delete-small"
                        onclick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          void handleDeleteSession(session);
                        }}
                        title={t(
                          '删除此会议记录',
                          'Delete this meeting record'
                        )}
                      >
                        {t('删除', 'Delete')}
                      </button>
                    </td>
                  {/if}
                </tr>
              {/if}
            {/each}
          </tbody>
        </table>
      </div>
    {:else}
      <p class="empty-state">
        {sessionSearchDate
          ? t('未搜到相应会议记录。', 'No meeting records found.')
          : t('暂无会议记录。', 'No meeting records yet.')}
      </p>
    {/if}
  </details>

  <SlideOverPanel
    isOpen={isPanelOpen}
    title={t('会议记录详情', 'Meeting Record Detail')}
    onClose={closePanel}
  >
    {#if selectedSession}
      <SessionRecordDisplay session={selectedSession} onDeleted={closePanel} />
    {/if}
  </SlideOverPanel>

  <!-- Single delete confirmation dialog -->
  <ConfirmDialog
    isOpen={isDeleteDialogOpen}
    title={t('删除会议记录', 'Delete Meeting Record')}
    message={t(
      `确定要删除会议记录 "${pendingDeleteSession?.meetingTopic || pendingDeleteSession?.sessionId || '未知会议'}" 吗？此操作无法撤销。`,
      `Are you sure you want to delete the meeting record "${pendingDeleteSession?.meetingTopic || pendingDeleteSession?.sessionId || 'Unknown Meeting'}"? This action cannot be undone.`
    )}
    confirmText={t('删除', 'Delete')}
    cancelText={t('取消', 'Cancel')}
    isDestructive={true}
    onConfirm={confirmDeleteSession}
    onCancel={cancelDeleteSession}
  />

  <!-- Bulk delete confirmation dialog -->
  <ConfirmDialog
    isOpen={isBulkDeleteDialogOpen}
    title={t('批量删除会议记录', 'Bulk Delete Meeting Records')}
    message={t(
      `确定要删除选中的 ${pendingBulkDeleteCount} 份会议记录吗？此操作无法撤销。`,
      `Are you sure you want to delete the selected ${pendingBulkDeleteCount} meeting record(s)? This action cannot be undone.`
    )}
    confirmText={t('删除', 'Delete')}
    cancelText={t('取消', 'Cancel')}
    isDestructive={true}
    onConfirm={confirmBulkDelete}
    onCancel={cancelBulkDelete}
  />
</section>

<RecordsRouter />

<style>
  .client-shell {
    width: 100%;
    box-sizing: border-box;
    text-align: left;
    color: #1f2937;
    min-width: 712px;
  }

  .status-strip,
  .panel-summary,
  .active-session-card,
  .session-meta {
    display: flex;
    gap: 0.75rem;
    flex-wrap: wrap;
  }

  .status-strip {
    margin-bottom: 1rem;
    color: #475467;
  }

  .panel-summary,
  .active-session-card {
    justify-content: space-between;
    align-items: flex-start;
  }

  .panel {
    margin: 1rem 0;
    padding: 1rem;
    border: 1px solid #d1d9e6;
    border-radius: 16px;
    background: #fffdf7;
    color: #1f2937;
  }

  .panel summary {
    cursor: pointer;
    list-style: none;
  }

  .panel summary::-webkit-details-marker {
    display: none;
  }

  .panel > summary::after {
    content: '▸';
    color: #667085;
    font-size: 1.5rem;
    line-height: 1;
    flex-shrink: 0;
    transition: transform 0.16s ease;
  }

  .panel[open] > summary::after {
    transform: rotate(90deg);
  }

  .panel-summary h2 {
    margin: 0;
  }

  .panel-summary p {
    margin: 0;
  }

  .workspace-nav {
    display: flex;
    gap: 0.6rem;
    flex-wrap: wrap;
    margin-top: 0.9rem;
  }

  .workspace-router-shell {
    width: 100%;
    margin-top: 1rem;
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

  .summary-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
    gap: 0.75rem;
    margin-top: 1rem;
  }

  .summary-card {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    padding: 0.85rem;
    border-radius: 12px;
    border: 1px solid #e6dcc8;
    background: #ffffff;
    color: #1f2937;
  }

  .summary-card.warn {
    background: #fff8e8;
    border-color: #edd39c;
  }

  .export-banner,
  .active-session-card {
    margin-top: 1rem;
    padding: 0.9rem;
    border-radius: 12px;
    border: 1px solid #edd39c;
    background: #fff8e8;
    color: #7a2e0b;
  }

  .active-session-card {
    border-color: #d1d9e6;
    background: #ffffff;
    color: #1f2937;
  }

  .active-session-card.clickable {
    cursor: pointer;
    transition: all 0.15s ease;
  }

  .active-session-card.clickable:hover {
    background: #eef4ff;
    border-color: #0b5cab;
    transform: translateX(3px);
    box-shadow: 3px 0 0 #0b5cab inset;
  }

  .session-meta {
    flex-direction: column;
    gap: 0.25rem;
  }

  .search-bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.75rem;
    margin: 0.75rem 0;
    flex-wrap: wrap;
  }

  .search-label {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    flex: 1;
    min-width: 200px;
  }

  .date-text-input {
    padding: 0.4rem 0.6rem;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    font-size: 0.9rem;
    font-family: 'SF Mono', 'Consolas', 'Monaco', monospace;
    letter-spacing: 0.5px;
    min-width: 180px;
  }

  .date-text-input::placeholder {
    color: #94a3b8;
    font-size: 0.85rem;
  }

  .date-text-input:focus {
    outline: none;
    border-color: #0b5cab;
    box-shadow: 0 0 0 2px rgba(11, 92, 171, 0.15);
  }

  .result-count {
    color: #667085;
    font-size: 0.9rem;
    white-space: nowrap;
  }

  .scrollable-table-wrap {
    max-height: 40rem;
    overflow-y: auto;
    overflow-x: hidden;
    margin-top: 0.75rem;
    border: 1px solid #e5e7eb;
    border-radius: 8px;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    background: #ffffff;
    color: #1f2937;
  }

  th.sticky-header {
    position: sticky;
    top: 0;
    z-index: 10;
    background: #f8fafc;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
  }

  th,
  td {
    border: 1px solid #e5e7eb;
    padding: 0.55rem;
    vertical-align: top;
  }

  th {
    background: #f8fafc;
  }

  tbody tr.clickable {
    cursor: pointer;
    transition: all 0.15s ease;
  }

  tbody tr.clickable:hover {
    background: #eef4ff;
    transform: translateX(2px);
    box-shadow: 2px 0 0 #0b5cab inset;
  }

  .cell-note {
    margin-top: 0.2rem;
    color: #667085;
    font-size: 0.86rem;
  }

  .archive-status {
    color: #0b5cab;
  }

  .delete-status {
    color: #059669;
    font-weight: 500;
  }

  .sync-success {
    color: #059669;
    font-weight: 500;
  }

  .empty-state,
  .cell-note {
    color: #475467;
  }

  button {
    color: #1f2937;
    background: #ffffff;
    border: 1px solid #cbd5e1;
  }

  .btn-bulk-actions {
    padding: 0.4rem 0.9rem;
    border-radius: 999px;
    border: 1px solid #0b5cab;
    background: #0b5cab;
    color: #ffffff;
    font-size: 0.85rem;
    cursor: pointer;
    transition: all 0.2s ease;
    flex-shrink: 0;
  }

  .btn-bulk-actions:hover {
    background: #0a4a8a;
    border-color: #0a4a8a;
  }

  .selection-actions {
    display: flex;
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  .btn-select-all,
  .btn-clear,
  .btn-cancel {
    padding: 0.4rem 0.8rem;
    border-radius: 6px;
    border: 1px solid #cbd5e1;
    background: #ffffff;
    color: #1f2937;
    font-size: 0.85rem;
    cursor: pointer;
    transition: all 0.2s ease;
  }

  .btn-select-all:hover,
  .btn-clear:hover,
  .btn-cancel:hover {
    background: #f3f4f6;
    border-color: #9ca3af;
  }

  .btn-delete {
    padding: 0.4rem 0.8rem;
    border-radius: 6px;
    border: 1px solid #dc2626;
    background: #dc2626;
    color: #ffffff;
    font-size: 0.85rem;
    cursor: pointer;
    transition: all 0.2s ease;
  }

  .btn-delete:hover:not(:disabled) {
    background: #b91c1c;
    border-color: #b91c1c;
  }

  .btn-delete:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .btn-delete-small {
    padding: 0.25rem 0.6rem;
    border-radius: 4px;
    border: 1px solid #dc2626;
    background: #ffffff;
    color: #dc2626;
    font-size: 0.8rem;
    cursor: pointer;
    transition: all 0.2s ease;
  }

  .btn-delete-small:hover {
    background: #dc2626;
    color: #ffffff;
  }

  .action-column {
    width: 80px;
    text-align: center;
  }

  .checkbox-column {
    width: 40px;
    text-align: center;
  }

  .checkbox-column input[type='checkbox'] {
    cursor: pointer;
    width: 16px;
    height: 16px;
  }

  tbody tr.selected {
    background: #dbe7ff !important;
  }

  tbody tr.selected:hover {
    background: #c5d5ff !important;
  }

  .hidden-input {
    display: none;
  }

  :global(a.active) {
    color: #0b5cab;
  }

  :global(.workspace-link.active) {
    background: #0b5cab;
    border-color: #0b5cab;
    color: #ffffff;
  }
</style>
