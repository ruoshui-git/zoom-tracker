<script lang="ts">
  import { DateTime } from 'luxon';
  import { db } from '../../database/db';
  import { pickText, uiLanguage } from '../../lib/i18n';
  import {
    deleteSessionById,
    deleteSessionsByIds,
    exportAllSessionsJson,
    exportSelectedSessionsJson,
    importSessionBundles,
    sessionListQuery,
  } from '../../lib/repository';
  import { toast } from '../../stores/toast';
  import {
    clearPendingMeetingRecordDetail,
    pendingMeetingRecordDetailId,
  } from '../../stores/client-navigation';
  import ConfirmDialog from '../common/ConfirmDialog.svelte';
  import DataTable from '../common/DataTable.svelte';
  import SessionRecordDisplay from '../common/SessionRecordDisplay.svelte';
  import SlideOverPanel from '../common/SlideOverPanel.svelte';

  let archiveImportInput: HTMLInputElement | null = null;
  let selectedSessionId = $state<number | null>(null);
  let isPanelOpen = $state(false);
  let sessionSearchDate = $state('');
  let selectedSessionIds = $state<Set<number>>(new Set());
  let isSelectionMode = $state(false);
  let pendingBulkDeleteCount = $state(0);
  let isBulkDeleteDialogOpen = $state(false);
  let isDeleteDialogOpen = $state(false);
  let pendingDeleteSession: {
    id?: number;
    sessionId?: string;
    meetingTopic?: string;
  } | null = $state(null);

  const sessionRecords = sessionListQuery;

  let filteredSessions = $derived.by(() => {
    if (sessionSearchDate) {
      return ($sessionRecords ?? []).filter((session) =>
        (session.startedAt ?? '').startsWith(sessionSearchDate)
      );
    }
    return $sessionRecords ?? [];
  });

  let selectedSession = $derived.by(() => {
    if (!selectedSessionId) {
      return null;
    }
    return $sessionRecords?.find((session) => session.id === selectedSessionId) ?? null;
  });

  // Track in-progress session (at most 1 can be active at any time)
  let inProgressSessionId = $derived.by(() => {
    return ($sessionRecords ?? []).find(
      (session) => session.isActive && session.recordSource === 'meeting_live'
    )?.id;
  });

  // Check if in-progress session is in current selection
  let hasInProgressInSelection = $derived.by(() => {
    return inProgressSessionId !== undefined && selectedSessionIds.has(inProgressSessionId);
  });

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  function formatDateTime(value?: string) {
    if (!value) {
      return t('未结束', 'Not Ended');
    }
    return DateTime.fromISO(value).toFormat('yyyy-LL-dd HH:mm:ss');
  }

  function openSessionDetail(session: { id?: number }) {
    selectedSessionId = session.id ?? null;
    isPanelOpen = true;
  }

  function closePanel() {
    isPanelOpen = false;
    selectedSessionId = null;
  }

  $effect(() => {
    const pendingSessionId = $pendingMeetingRecordDetailId;
    if (typeof pendingSessionId === 'number') {
      selectedSessionId = pendingSessionId;
      isPanelOpen = true;
      clearPendingMeetingRecordDetail();
    }
  });

  $effect(() => {
    (window as Window & { handleDeleteSession?: typeof handleDeleteSession }).handleDeleteSession =
      handleDeleteSession;

    return () => {
      delete (window as Window & { handleDeleteSession?: typeof handleDeleteSession })
        .handleDeleteSession;
    };
  });

  async function handleArchiveImport(files: FileList | null) {
    const selectedFiles = files ? Array.from(files) : [];
    if (selectedFiles.length === 0) {
      return;
    }

    try {
      const imported = await importSessionBundles(selectedFiles);
      toast.success(t(
        `成功导入 ${imported} 份会议记录。`,
        `Imported ${imported} meeting record(s).`
      ));
    } catch (error) {
      console.error(error);
      toast.error(`${t('导入失败：', 'Import failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`);
    }
  }

  async function handleDeleteSession(session: {
    id?: number;
    sessionId?: string;
    meetingTopic?: string;
  }) {
    let sessionId = session.id;

    if (!sessionId && session.sessionId) {
      const found = await db.sessions.where('sessionId').equals(session.sessionId).first();
      if (found?.id) {
        sessionId = found.id;
      }
    }

    if (!sessionId) {
      toast.error(t(
        '删除失败：会话 ID 无效',
        'Delete failed: Invalid session ID'
      ));
      return;
    }

    pendingDeleteSession = { ...session, id: sessionId };
    isDeleteDialogOpen = true;
  }

  async function confirmDeleteSession() {
    if (!pendingDeleteSession?.id) {
      return;
    }

    const sessionId = pendingDeleteSession.id;
    pendingDeleteSession = null;
    isDeleteDialogOpen = false;

    try {
      await deleteSessionById(sessionId);
      toast.success(t(
        '已成功删除会议记录。',
        'Meeting record deleted successfully.'
      ));
      if (selectedSessionId === sessionId) {
        closePanel();
      }
    } catch (error) {
      console.error('[MeetingRecordsWorkspace] Delete failed:', error);
      toast.error(`${t('删除失败：', 'Delete failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`);
    }
  }

  function cancelDeleteSession() {
    pendingDeleteSession = null;
    isDeleteDialogOpen = false;
  }

  async function handleBulkDelete() {
    if (selectedSessionIds.size === 0) {
      return;
    }

    pendingBulkDeleteCount = selectedSessionIds.size;
    isBulkDeleteDialogOpen = true;
  }

  async function confirmBulkDelete() {
    const count = pendingBulkDeleteCount;
    pendingBulkDeleteCount = 0;
    isBulkDeleteDialogOpen = false;

    if (count === 0) {
      return;
    }

    try {
      const idsToDelete = Array.from(selectedSessionIds).filter(
        (id) => id !== undefined && id !== null
      );
      const result = await deleteSessionsByIds(idsToDelete);
      if (selectedSessionId && idsToDelete.includes(selectedSessionId)) {
        closePanel();
      }
      selectedSessionIds = new Set();
      isSelectionMode = false;
      
      if (result.deleted > 0) {
        toast.success(t(
          `成功删除 ${result.deleted} 份会议记录。`,
          `Successfully deleted ${result.deleted} meeting record(s).`
        ));
      }
      if (result.failed > 0) {
        toast.warning(t(
          `失败：${result.failed}`,
          `Failed: ${result.failed}`
        ));
      }
    } catch (error) {
      console.error('[MeetingRecordsWorkspace] Bulk delete failed:', error);
      toast.error(`${t('批量删除失败：', 'Bulk delete failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`);
    }
  }

  function cancelBulkDelete() {
    pendingBulkDeleteCount = 0;
    isBulkDeleteDialogOpen = false;
  }

  function enterSelectionMode() {
    isSelectionMode = true;
  }

  function exitSelectionMode() {
    isSelectionMode = false;
    selectedSessionIds = new Set();
  }

  function selectAllSessions() {
    const ids = new Set<number>();
    for (const session of filteredSessions) {
      if (session.id) {
        ids.add(session.id);
      }
    }
    selectedSessionIds = ids;
    isSelectionMode = true;
  }

  function clearSelection() {
    selectedSessionIds = new Set();
  }
</script>

{#snippet archiveHeader()}
  <h3>{t('全部会议记录', 'Meeting Records')}</h3>
  <p>
    {t(
      '查看、导入和整理当前保存的会议记录。',
      'View, import, and manage saved meeting records.'
    )}
  </p>
{/snippet}

{#snippet archiveFilters()}
  <div class="archive-toolbar">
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
        oninput={(event) => {
          sessionSearchDate = (event.currentTarget as HTMLInputElement).value;
        }}
      />
    </label>

    <input
      bind:this={archiveImportInput}
      class="hidden-input"
      type="file"
      accept=".json,application/json"
      multiple
      onchange={(event) =>
        handleArchiveImport((event.currentTarget as HTMLInputElement).files)}
    />
  </div>
{/snippet}

<DataTable
  header={archiveHeader}
  filters={archiveFilters}
  items={filteredSessions}
  itemIdKey="id"
  bulkMode={isSelectionMode}
  selectedIds={selectedSessionIds}
  clickableRows={true}
  showBulkModeToggle={true}
  showCountBadge={true}
  totalCount={($sessionRecords ?? []).length}
  countLabel="条记录"
  countLabelEn="records"
  emptyMessage={sessionSearchDate
    ? t('未搜到相应会议记录。', 'No meeting records found.')
    : t('暂无会议记录。', 'No meeting records yet.')}
  onBulkModeToggle={enterSelectionMode}
  importAction={{
    label: '导入 JSON',
    labelEn: 'Import JSON',
    onClick: () => {
      archiveImportInput?.click();
    },
  }}
  exportAction={{
    label: '导出全部',
    labelEn: 'Export All',
    onClick: async () => {
      try {
        await exportAllSessionsJson();
        toast.success(t('会议记录已导出。', 'Meeting records exported.'));
      } catch (error) {
        toast.error(t('导出失败。', 'Export failed.'));
      }
    },
  }}
  exportSelectedAction={{
    label: '导出选中',
    labelEn: 'Export Selected',
    onClick: async (selectedIds: Array<string | number>) => {
      try {
        await exportSelectedSessionsJson(selectedIds as number[]);
        toast.success(t('已导出选中项。', 'Selected items exported.'));
      } catch (error) {
        toast.error(t('导出失败。', 'Export failed.'));
      }
    },
    disabled: (ids) => ids.length === 0,
  }}
  bulkActions={{
    primaryActions: [
      {
        label: '删除选中',
        labelEn: 'Delete Selected',
        onClick: handleBulkDelete,
        disabled: (ids) => {
          // Disabled if no selection, or if only the in-progress session is selected
          if (ids.length === 0) return true;
          if (ids.length === 1 && hasInProgressInSelection) return true;
          return false;
        },
        variant: 'danger',
      },
    ],
    showExitBulkModeButton: true,
    exitBulkModeLabel: t('取消', 'Cancel'),
    exitBulkModeLabelEn: t('Cancel', 'Cancel'),
    countFormatter: (count) => `(${count})`,
  }}
  columns={[
    {
      key: 'meeting',
      title: t('会议', 'Meeting'),
      render: (session) => `
        <div>
          <strong>${session.meetingTopic ?? session.sessionId}</strong>
        </div>
      `,
    },
    {
      key: 'startedAt',
      title: t('开始时间', 'Started At'),
      render: (session) => formatDateTime(session.startedAt),
    },
    {
      key: 'endedAt',
      title: t('结束时间', 'Ended At'),
      render: (session) => formatDateTime(session.endedAt),
    },
    {
      key: 'mode',
      title: t('考勤记录模式', 'Attendance Mode'),
      render: (session) =>
        session.mode === 'roster'
          ? t('花名册模式', 'Roster Mode')
          : t('通用模式', 'Generic Mode'),
    },
    {
      key: 'status',
      title: t('状态', 'Status'),
      render: (session) => {
        if (session.isActive) return t('正在进行', 'Active');
        if (session.needsExport) return t('未下载', 'Not Downloaded');
        return t('已下载', 'Downloaded');
      },
    },
  ]}
  onRowClick={(session) => {
    if (!isSelectionMode) {
      openSessionDetail(session);
    }
  }}
  onBulkSelect={(session, checked) => {
    if (!session.id) {
      return;
    }
    const next = new Set(selectedSessionIds);
    if (checked) {
      next.add(session.id);
    } else {
      next.delete(session.id);
    }
    selectedSessionIds = next;
  }}
  onSelectAll={(checked) => {
    if (checked) {
      selectAllSessions();
    } else {
      clearSelection();
      exitSelectionMode();
    }
  }}
/>

{#if isSelectionMode && hasInProgressInSelection}
  <p class="bulk-warning-message">
    ⚠️ {t('选中的会议中有 1 场正在进行，无法删除。', 'The selected meeting is still in progress and cannot be deleted.')}
  </p>
{/if}

<SlideOverPanel
  isOpen={isPanelOpen}
  title={t('会议记录详情', 'Meeting Record Detail')}
  onClose={closePanel}
>
  {#if selectedSession}
    <SessionRecordDisplay session={selectedSession} onDeleted={closePanel} />
  {/if}
</SlideOverPanel>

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

<style>
  .archive-toolbar {
    display: flex;
    gap: 0.75rem;
    flex-wrap: wrap;
  }

  .search-label {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    flex: 1;
    min-width: 220px;
  }

  .date-text-input {
    padding: 10px 14px;
    border: 1.5px solid var(--haven-border);
    border-radius: var(--haven-radius);
    font-size: var(--haven-font-body-sm);
    color: var(--haven-text);
    background: var(--haven-bg);
    font-family: 'SF Mono', 'Consolas', 'Monaco', monospace;
  }

  .date-text-input::placeholder {
    color: var(--haven-text-muted);
    font-size: 0.85rem;
  }

  .date-text-input:focus {
    outline: none;
    border-color: var(--haven-primary);
    box-shadow: 0 0 0 3px rgba(30, 58, 95, 0.12);
  }

  .hidden-input {
    display: none;
  }

  .bulk-warning-message {
    margin: 0.75rem 0 0;
    padding: 0.5rem 0.75rem;
    background: var(--haven-warning-bg);
    border: 1px solid var(--haven-warning-border);
    border-radius: var(--haven-radius);
    color: var(--haven-warning);
    font-size: 0.85rem;
  }
</style>
