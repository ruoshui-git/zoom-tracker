<script lang="ts">
  import { DateTime } from 'luxon';
  import { db } from '../../database/db';
  import { pickText, uiLanguage } from '../../lib/i18n-core';
  import { type AttendanceRow } from '../../lib/models';
  import {
    commitSessionImport,
    deleteSessionById,
    deleteSessionsByIds,
    exportAllSessionsJson,
    exportSelectedSessionsJson,
    type SessionImportPreviewRecord,
    type SessionImportPreviewResult,
    previewSessionBundles,
    sessionListQuery,
  } from '../../lib/repository';
  import { toast } from '../../stores/toast';
  import {
    clearPendingMeetingRecordDetail,
    pendingMeetingRecordDetailId,
  } from '../../stores/client-navigation';
  import ConfirmDialog from '../common/ConfirmDialog.svelte';
  import DataTable from '../common/DataTable.svelte';
  import ImportPreviewSummary from '../common/ImportPreviewSummary.svelte';
  import ImportWorkflowPanel from '../common/ImportWorkflowPanel.svelte';
  import SessionRecordDetail from './recordDetail/SessionRecordDetail.svelte';
  import SlideOverPanel from '../common/SlideOverPanel.svelte';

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
  let isArchiveImportOpen = $state(false);
  let archiveImportRawText = $state('');
  let selectedImportFiles = $state<File[]>([]);
  let archiveImportPreview = $state<SessionImportPreviewResult | null>(null);
  let archiveImportError = $state('');
  let archiveImportStatus = $state('');
  let isArchiveImportBusy = $state(false);
  let previewScrollToken = $state(0);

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

  function invalidateArchiveImportPreview() {
    archiveImportPreview = null;
    archiveImportError = '';
    archiveImportStatus = '';
  }

  function handleArchiveImportFileSelection(files: FileList | null) {
    selectedImportFiles = files ? Array.from(files) : [];
    archiveImportPreview = null;
    archiveImportError = '';
    archiveImportStatus =
      selectedImportFiles.length > 0
        ? t(
            '文件已选择，请先预览导入结果。',
            'Files selected. Preview the import results before confirming.'
          )
        : '';
  }

  function clearArchiveImportInput() {
    archiveImportRawText = '';
    selectedImportFiles = [];
    archiveImportPreview = null;
    archiveImportError = '';
    archiveImportStatus = '';
  }

  async function runArchiveImportPreview() {
    isArchiveImportBusy = true;
    archiveImportError = '';
    archiveImportStatus = '';

    try {
      archiveImportPreview = await previewSessionBundles({
        files: selectedImportFiles,
        rawText: archiveImportRawText,
      });
      previewScrollToken += 1;
      archiveImportStatus = t(
        '预览已生成。请核对将新增或按同一逻辑会议覆盖的记录，再确认导入。',
        'Preview generated. Review the attendance records to add or replace for the same logical session, then confirm the import.'
      );
    } catch (error) {
      console.error(error);
      archiveImportPreview = null;
      archiveImportError = `${t('预览失败：', 'Preview failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
    } finally {
      isArchiveImportBusy = false;
    }
  }

  async function commitArchiveImport() {
    if (!archiveImportPreview?.commitPlan) {
      archiveImportError = t(
        '当前没有可确认提交的考勤记录，请先运行预览。',
        'There are no reviewed attendance records to commit yet. Run preview first.'
      );
      return;
    }

    isArchiveImportBusy = true;
    archiveImportError = '';
    archiveImportStatus = '';

    try {
      const imported = await commitSessionImport(archiveImportPreview.commitPlan);
      toast.success(t(
        `成功导入 ${imported} 份考勤记录。`,
        `Imported ${imported} attendance record(s).`
      ));
      clearArchiveImportInput();
      isArchiveImportOpen = false;
    } catch (error) {
      console.error(error);
      archiveImportError = `${t('导入失败：', 'Import failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
      toast.error(archiveImportError);
    } finally {
      isArchiveImportBusy = false;
    }
  }

  function formatSessionImportRecord(record: SessionImportPreviewRecord | null | undefined) {
    if (!record) {
      return t('无', 'None');
    }

    return [
      record.meetingTopic || record.sessionId,
      `${t('来源键', 'Origin Key')}: ${record.originSessionKey}`,
      `${t('开始时间', 'Started At')}: ${formatDateTime(record.startedAt)}`,
      `${t('结束时间', 'Ended At')}: ${formatDateTime(record.endedAt)}`,
      `${t('模式', 'Mode')}: ${record.mode === 'roster' ? t('花名册模式', 'Roster Mode') : t('通用模式', 'Generic Mode')}`,
      `${t('修订号', 'Revision')}: ${record.sessionRevision}`,
      `${t('参与者', 'Participants')}: ${record.participantCount}`,
      `${t('进出事件', 'Movement Events')}: ${record.movementEventCount}`,
      `${t('手动考勤', 'Manual Attendance Records')}: ${record.snapshotCount}`,
    ].join('\n');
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
        '删除失败：考勤记录 ID 无效',
        'Delete failed: Invalid attendance record ID'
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
        '已成功删除考勤记录。',
        'Attendance record deleted successfully.'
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
          `成功删除 ${result.deleted} 份考勤记录。`,
          `Successfully deleted ${result.deleted} attendance record(s).`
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
  <span class="table-header-title">{t('全部考勤记录', 'Attendance Records')}</span>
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
  </div>
{/snippet}

<DataTable
  header={archiveHeader}
  filters={archiveFilters}
  items={filteredSessions}
  itemIdKey="id"
  stickyHeader={true}
  bulkMode={isSelectionMode}
  selectedIds={selectedSessionIds}
  clickableRows={true}
  showBulkModeToggle={true}
  showCountBadge={true}
  totalCount={($sessionRecords ?? []).length}
  countLabel="条记录"
  countLabelEn="records"
  emptyMessage={sessionSearchDate
    ? t('未搜到相应考勤记录。', 'No attendance records found.')
    : t('暂无考勤记录。', 'No attendance records yet.')}
  onBulkModeToggle={enterSelectionMode}
  importAction={{
    label: '导入',
    labelEn: 'Import',
    onClick: () => {
      isArchiveImportOpen = true;
    },
  }}
  exportAction={{
    label: '导出',
    labelEn: 'Export',
    onClick: async () => {
      try {
        await exportAllSessionsJson();
        toast.success(t('考勤记录已导出。', 'Attendance records exported.'));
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
      bold: true,
      render: (session) => session.meetingTopic ?? session.sessionId,
    },
    {
      key: 'startedAt',
      title: t('开始时间', 'Started At'),
      bold: true,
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
      key: 'attended',
      title: t('参与人数', '# Attended'),
      render: (session) => {
        // Prefer derivedRows count, fall back to sessionParticipants
        if (session.derivedRows?.length) {
          return String(
            session.derivedRows.filter((r: AttendanceRow) => r.hasBeenSeen).length
          );
        }
        if (session.sessionParticipants?.length) {
          return String(session.sessionParticipants.length);
        }
        return '—';
      },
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

<ImportWorkflowPanel
  bind:rawText={archiveImportRawText}
  isOpen={isArchiveImportOpen}
  title={t('导入考勤记录 JSON', 'Import Attendance Records JSON')}
  introText={t(
    '支持选择一个或多个考勤记录 JSON，也支持直接粘贴 JSON 文本。若导入记录与现有记录拥有相同的来源键，确认后会覆盖同一逻辑会议的已存档版本。',
    'Choose one or more attendance record JSON files, or paste raw JSON text. If an imported record has the same origin key as an existing record, confirm will replace the saved copy for that logical session.'
  )}
  fileLabel="选择考勤记录 JSON"
  fileLabelEn="Choose Attendance Record JSON"
  fileAccept=".json,application/json"
  fileMultiple={true}
  selectedFileNames={selectedImportFiles.map((file) => file.name)}
  showFilenameField={false}
  rawTextLabel="JSON 原始文本"
  rawTextLabelEn="Raw JSON Text"
  rawTextPlaceholder="可粘贴单场会议 JSON、带 session 包装的 JSON，或导出的考勤记录数组。"
  rawTextPlaceholderEn={`Paste a single session JSON, a wrapped { session } JSON, or an exported array of attendance records.`}
  isBusy={isArchiveImportBusy}
  errorMessage={archiveImportError}
  statusMessage={archiveImportStatus}
  {previewScrollToken}
  previewDisabled={selectedImportFiles.length === 0 && !archiveImportRawText.trim()}
  clearDisabled={selectedImportFiles.length === 0 && !archiveImportRawText && !archiveImportPreview}
  showCommitButton={!!archiveImportPreview}
  commitDisabled={!archiveImportPreview?.commitPlan}
  onFileChange={handleArchiveImportFileSelection}
  onPreview={runArchiveImportPreview}
  onClear={clearArchiveImportInput}
  onCommit={commitArchiveImport}
  onRawTextInput={invalidateArchiveImportPreview}
  onClose={() => {
    clearArchiveImportInput();
    isArchiveImportOpen = false;
  }}
>
  {#snippet summary()}
    {#if archiveImportPreview}
      <ImportPreviewSummary
        summary={archiveImportPreview.summary}
        warnings={archiveImportPreview.warnings}
      />
    {/if}
  {/snippet}

  {#snippet preview()}
    {#if archiveImportPreview}
      <div class="table-wrap preview-table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">{t('行', 'Row')}</th>
              <th scope="col">{t('来源', 'Source')}</th>
              <th scope="col">{t('操作', 'Action')}</th>
              <th scope="col">{t('会议', 'Meeting')}</th>
              <th scope="col">{t('当前数据', 'Current')}</th>
              <th scope="col">{t('导入后', 'After Import')}</th>
              <th scope="col">{t('备注', 'Notes')}</th>
            </tr>
          </thead>
          <tbody>
            {#if archiveImportPreview.changes.length > 0}
              {#each archiveImportPreview.changes as change}
                <tr class={`preview-row action-${change.action}`}>
                  <td>{change.rowIndex}</td>
                  <td>{change.sourceLabel}</td>
                  <td>
                    <span class={`action-pill action-${change.action}`}>
                      {change.action === 'add'
                        ? t('新增', 'Add')
                        : change.action === 'update'
                          ? t('更新', 'Update')
                          : t('拒绝', 'Reject')}
                    </span>
                  </td>
                  <td>{change.sessionId ?? '—'}</td>
                  <td><div class="record-text data-record-text">{formatSessionImportRecord(change.before ?? null)}</div></td>
                  <td><div class="record-text data-record-text">{formatSessionImportRecord(change.after ?? null)}</div></td>
                  <td><div class="record-text">{change.notes.length > 0 ? change.notes.join('\n') : t('无', 'None')}</div></td>
                </tr>
              {/each}
            {:else}
              <tr>
                <td colspan="7" class="empty-cell">
                  {t('当前预览没有可显示的行。', 'There are no preview rows to display.')}
                </td>
              </tr>
            {/if}
          </tbody>
        </table>
      </div>
    {/if}
  {/snippet}
</ImportWorkflowPanel>

<SlideOverPanel
  isOpen={isPanelOpen}
  title={t('考勤记录详情', 'Attendance Record Detail')}
  initialWidth={1400}
  onClose={closePanel}
  maxWidth={1920}
>
  {#if selectedSession}
    <SessionRecordDetail session={selectedSession} onDeleted={closePanel} />
  {/if}
</SlideOverPanel>

<ConfirmDialog
  isOpen={isDeleteDialogOpen}
  title={t('删除考勤记录', 'Delete Attendance Record')}
  message={t(
    `确定要删除考勤记录 "${pendingDeleteSession?.meetingTopic || pendingDeleteSession?.sessionId || '未知会议'}" 吗？此操作无法撤销。`,
    `Are you sure you want to delete the attendance record "${pendingDeleteSession?.meetingTopic || pendingDeleteSession?.sessionId || 'Unknown Meeting'}"? This action cannot be undone.`
  )}
  confirmText={t('删除', 'Delete')}
  cancelText={t('取消', 'Cancel')}
  isDestructive={true}
  onConfirm={confirmDeleteSession}
  onCancel={cancelDeleteSession}
/>

<ConfirmDialog
  isOpen={isBulkDeleteDialogOpen}
  title={t('批量删除考勤记录', 'Bulk Delete Attendance Records')}
  message={t(
    `确定要删除选中的 ${pendingBulkDeleteCount} 份考勤记录吗？此操作无法撤销。`,
    `Are you sure you want to delete the selected ${pendingBulkDeleteCount} attendance record(s)? This action cannot be undone.`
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

  .table-wrap {
    overflow: auto;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    box-shadow: var(--haven-shadow-sm);
  }

  .preview-table-wrap {
    max-height: min(68vh, 64rem);
  }

  table {
    width: 100%;
    min-width: 980px;
    border-collapse: collapse;
    background: var(--haven-bg);
  }

  th,
  td {
    padding: 0.75rem;
    border-bottom: 1px solid var(--haven-border);
    text-align: left;
    vertical-align: top;
  }

  th {
    position: sticky;
    top: 0;
    background: var(--haven-surface);
    color: var(--haven-text-secondary);
    font-size: 0.875rem;
    font-weight: 600;
    letter-spacing: 0.3px;
    text-transform: uppercase;
    z-index: 1;
  }

  tbody tr:last-child td {
    border-bottom: none;
  }

  .preview-row.action-add {
    background: var(--haven-success-bg);
  }

  .preview-row.action-update {
    background: var(--haven-info-bg);
  }

  .preview-row.action-reject {
    background: var(--haven-danger-bg);
  }

  .action-pill {
    display: inline-flex;
    padding: 0.2rem 0.55rem;
    border-radius: var(--haven-radius-pill);
    font-size: var(--haven-font-caption);
    font-weight: 600;
  }

  .action-pill.action-add {
    background: var(--haven-success-bg);
    color: var(--haven-success);
  }

  .action-pill.action-update {
    background: var(--haven-info-bg);
    color: var(--haven-info);
  }

  .action-pill.action-reject {
    background: var(--haven-danger-bg);
    color: var(--haven-danger);
  }

  .record-text {
    white-space: pre-line;
    color: var(--haven-text-secondary);
    font-size: var(--haven-font-body-sm);
    line-height: 1.55;
  }

  .data-record-text {
    font-family: 'SF Mono', 'Consolas', 'Monaco', monospace;
    background: color-mix(in srgb, var(--haven-bg) 84%, var(--haven-surface) 16%);
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius);
    padding: 0.6rem 0.7rem;
    color: var(--haven-text);
  }

  .empty-cell {
    color: var(--haven-text-muted);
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
