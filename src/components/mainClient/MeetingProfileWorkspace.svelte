<script lang="ts">
  import ConfirmDialog from '../common/ConfirmDialog.svelte';
  import SlideOverPanel from '../common/SlideOverPanel.svelte';
  import DataTerm from '../common/DataTerm.svelte';
  import FormActions from '../common/FormActions.svelte';
  import DataTable from '../common/DataTable.svelte';
  import ImportPreviewSummary from '../common/ImportPreviewSummary.svelte';
  import ImportWorkflowPanel from '../common/ImportWorkflowPanel.svelte';
  import GroupPatternEditor from '../common/GroupPatternEditor.svelte';
  import GroupPatternList from '../common/GroupPatternList.svelte';
  import type { MeetingProfile } from '../../lib/models';
  import {
    pickText,
    uiLanguage,
  } from '../../lib/i18n-core';
  import { EXAMPLE_PROFILE_EDITOR_PLACEHOLDERS } from '../../lib/example-config-data';
  import { readTextFile } from '../../lib/file-transfer';
  import { parseDelimitedEntries } from '../../lib/profile-patterns';
  import { toast } from '../../stores/toast';
  import {
    meetingProfilesQuery,
    rosterGroupsQuery,
    configDirtyStateQuery,
    saveMeetingProfileEntry,
    deleteMeetingProfile,
    deleteMeetingProfiles,
    type ConfigImportPreviewResult,
    exportProfilesJson,
    exportSelectedProfilesJson,
    commitConfigImportText,
    previewConfigImportText,
    resetDefaultProfile,
  } from '../../lib/repository';

  const meetingProfiles = meetingProfilesQuery;
  const groups = rosterGroupsQuery;
  const dirtyState = configDirtyStateQuery;

  let rawText = $state('');
  let filename = $state('');
  let isBusy = $state(false);
  let errorMessage = $state('');
  let statusMessage = $state('');
  let previewScrollToken = $state(0);

  let nameFilter = $state('');
  let activeFilter = $state('');
  let selectedProfileIds = $state<string[]>([]);
  let editingProfile = $state<MeetingProfile | null>(null);
  let isEditorOpen = $state(false);
  let pendingDeleteProfile = $state<MeetingProfile | null>(null);
  let isSingleDeleteDialogOpen = $state(false);
  let isBulkDeleteDialogOpen = $state(false);
  let isGlobHelpOpen = $state(false);

  // Bulk edit state
  let isBulkEditMode = $state(false);
  let isBulkEditOpen = $state(false);
  let bulkEditActive = $state<boolean | null>(null);
  let bulkEditLateAfterMinutes = $state('');
  let bulkEditReturnWindowMinutes = $state('');

  // Import panel state
  let isProfileImportOpen = $state(false);
  let profileImportPreview = $state<ConfigImportPreviewResult | null>(null);
  let profileFormError = $state('');
  let profileFieldErrors = $state<Record<string, string>>({});
  let profileTriedToSave = $state(false);

  // Editor draft state
  let draftName = $state('');
  let draftDescription = $state('');
  let draftSubgroups = $state<string[]>([]);
  let draftLateAfterMinutes = $state('10');
  let draftReturnWindowMinutes = $state('8');
  let draftMeetingIds = $state('');
  let draftTopicKeywords = $state('');
  let draftGroupSortOrder = $state<string[]>([]);
  let draftActive = $state(true);

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  const filteredProfiles = $derived.by(() => {
    const normalizedName = nameFilter.trim().toLowerCase();
    const normalizedActive = activeFilter.trim().toLowerCase();

    return [...($meetingProfiles ?? [])]
      .sort((left, right) => left.name.localeCompare(right.name, 'zh-CN'))
      .filter((profile) => {
        const activeTokens = profile.active
          ? 'yes true active 是 启用'
          : 'no false inactive 否 停用';
        return (
          (!normalizedName ||
            profile.name.toLowerCase().includes(normalizedName)) &&
          (!normalizedActive || activeTokens.includes(normalizedActive))
        );
      });
  });

  function resetEditor() {
    editingProfile = null;
    isEditorOpen = false;
    draftName = '';
    draftDescription = '';
    draftSubgroups = [];
    draftLateAfterMinutes = '10';
    draftReturnWindowMinutes = '8';
    draftMeetingIds = '';
    draftTopicKeywords = '';
    draftGroupSortOrder = [];
    draftActive = true;
    profileFormError = '';
    profileFieldErrors = {};
    profileTriedToSave = false;
  }

  function startEditing(profile: MeetingProfile) {
    editingProfile = profile;
    draftName = profile.name;
    draftDescription = profile.description || '';
    draftSubgroups = [...profile.includedSubgroups];
    draftLateAfterMinutes = String(profile.lateAfterMinutes);
    draftReturnWindowMinutes = String(profile.returnWindowMinutes);
    draftMeetingIds = profile.meetingIds.join('\n');
    draftTopicKeywords = profile.topicKeywords.join(', ');
    draftGroupSortOrder = [...(profile.groupSortOrder ?? [])];
    draftActive = profile.active;
    profileFormError = '';
    profileFieldErrors = {};
    profileTriedToSave = false;
    isEditorOpen = true;
  }

  function openNewProfileEditor() {
    editingProfile = null;
    draftName = '';
    draftDescription = '';
    draftSubgroups = [];
    draftLateAfterMinutes = '10';
    draftReturnWindowMinutes = '8';
    draftMeetingIds = '';
    draftTopicKeywords = '';
    draftGroupSortOrder = [];
    draftActive = true;
    profileFormError = '';
    profileFieldErrors = {};
    profileTriedToSave = false;
    isEditorOpen = true;
  }

  const editorPlaceholders = $derived(
    EXAMPLE_PROFILE_EDITOR_PLACEHOLDERS[$uiLanguage === 'en' ? 'en' : 'zh-CN']
  );

  async function saveProfile() {
    profileTriedToSave = true;
    profileFormError = '';
    profileFieldErrors = {};

    // Validate required fields
    const errors: Record<string, string> = {};
    if (!draftName.trim()) {
      errors.name = t('配置名称不能为空。', 'Profile name cannot be empty.');
    }

    const lateAfter = parseInt(draftLateAfterMinutes, 10);
    const returnWindow = parseInt(draftReturnWindowMinutes, 10);

    if (isNaN(lateAfter) || lateAfter <= 0) {
      errors.lateAfterMinutes = t('迟到分钟数必须是正整数。', 'Late minutes must be a positive integer.');
    }

    if (isNaN(returnWindow) || returnWindow <= 0) {
      errors.returnWindowMinutes = t('返回窗口分钟数必须是正整数。', 'Return window minutes must be a positive integer.');
    }

    if (Object.keys(errors).length > 0) {
      profileFieldErrors = errors;
      profileFormError = t('请修正以下错误后再保存。', 'Please fix the following errors before saving.');
      return;
    }

    isBusy = true;

    try {

      await saveMeetingProfileEntry({
        id: editingProfile?.id,
        name: draftName,
        description: draftDescription || undefined,
        includedSubgroups: $state.snapshot(draftSubgroups),
        lateAfterMinutes: lateAfter,
        returnWindowMinutes: returnWindow,
        meetingIds: parseDelimitedEntries(draftMeetingIds),
        topicKeywords: parseDelimitedEntries(draftTopicKeywords),
        specialParticipants: [],
        blacklist: [],
        groupSortOrder: $state.snapshot(draftGroupSortOrder),
        active: draftActive,
      });

      toast.success(editingProfile
        ? t('考勤配置已更新。', 'Attendance profile updated.')
        : t('已新增考勤配置。', 'Attendance profile added.'));
      resetEditor();
    } catch (error) {
      console.error(error);
      profileFormError = `${t('保存失败：', 'Save failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
    } finally {
      isBusy = false;
    }
  }

  async function handleResetToFactoryDefaults() {
    if (!confirm(t('确定要重置默认配置吗？此操作无法撤销。', 'Are you sure you want to reset the default profile? This cannot be undone.'))) {
      return;
    }
    
    isBusy = true;
    try {
      await resetDefaultProfile();
      toast.success(t('默认配置已重置为出厂设置。', 'Default profile reset to factory defaults.'));
      // Refresh the editor with the reset values
      if (editingProfile?.id === 'default-all') {
        startEditing(editingProfile);
      }
    } catch (error) {
      console.error(error);
      toast.error(`${t('重置失败：', 'Reset failed: ')}${error instanceof Error ? error.message : String(error)}`);
    } finally {
      isBusy = false;
    }
  }

  function isSelected(id?: string) {
    return typeof id === 'string' && selectedProfileIds.includes(id);
  }

  function toggleSelection(id?: string, checked = false) {
    if (typeof id !== 'string') {
      return;
    }

    if (checked) {
      selectedProfileIds = [...new Set([...selectedProfileIds, id])];
      return;
    }

    selectedProfileIds = selectedProfileIds.filter((value) => value !== id);
  }

  function selectFilteredProfiles() {
    selectedProfileIds = filteredProfiles
      .map((profile) => profile.id)
      .filter((id): id is string => typeof id === 'string');
  }

  function clearSelection() {
    selectedProfileIds = [];
  }

  function openSingleDeleteDialog(profile: MeetingProfile) {
    if (profile.id === 'default-all') {
      statusMessage = t('默认配置不能删除。', 'Default profile cannot be deleted.');
      return;
    }
    pendingDeleteProfile = profile;
    isSingleDeleteDialogOpen = true;
  }

  function cancelSingleDelete() {
    pendingDeleteProfile = null;
    isSingleDeleteDialogOpen = false;
  }

  async function confirmSingleDelete() {
    if (!pendingDeleteProfile) {
      cancelSingleDelete();
      return;
    }

    isBusy = true;
    errorMessage = '';
    statusMessage = '';

    try {
      await deleteMeetingProfile(pendingDeleteProfile.id);
      selectedProfileIds = selectedProfileIds.filter(
        (id) => id !== pendingDeleteProfile?.id
      );
      toast.success(t('考勤配置已删除。', 'Attendance profile deleted successfully.'));
      if (editingProfile?.id === pendingDeleteProfile.id) {
        resetEditor();
      }
    } catch (error) {
      console.error(error);
      errorMessage = `${t('删除失败：', 'Delete failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
      toast.error(errorMessage);
    } finally {
      isBusy = false;
      cancelSingleDelete();
    }
  }

  function openBulkDeleteDialog() {
    if (selectedProfileIds.length === 0) {
      return;
    }
    isBulkDeleteDialogOpen = true;
  }

  function cancelBulkDelete() {
    isBulkDeleteDialogOpen = false;
  }

  async function confirmBulkDelete() {
    isBusy = true;
    errorMessage = '';
    statusMessage = '';

    try {
      // Filter out default profile (cannot be deleted)
      const idsToDelete = selectedProfileIds.filter(id => id !== 'default-all');
      
      if (idsToDelete.length === 0) {
        toast.warning(t('无法删除默认配置。', 'Cannot delete default profile.'));
      } else {
        const deletedCount = await deleteMeetingProfiles(idsToDelete);
        toast.success(t(
          `已删除 ${deletedCount} 个考勤配置。`,
          `Deleted ${deletedCount} attendance profile(s).`
        ));
      }
      
      if (
        editingProfile !== null &&
        selectedProfileIds.includes(editingProfile.id)
      ) {
        resetEditor();
      }
      clearSelection();
    } catch (error) {
      console.error(error);
      errorMessage = `${t('批量删除失败：', 'Bulk delete failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
      toast.error(errorMessage);
    } finally {
      isBusy = false;
      cancelBulkDelete();
    }
  }

  async function handleFileChange(files: FileList | null) {
    const file = files?.[0];
    if (!file) {
      return;
    }

    isBusy = true;
    errorMessage = '';
    statusMessage = '';

    try {
      filename = file.name;
      rawText = await readTextFile(file);
      profileImportPreview = null;
      statusMessage = t(
        '文件已载入，请先预览，再确认导入。',
        'File loaded. Preview the changes before confirming the import.'
      );
    } catch (error) {
      console.error(error);
      errorMessage = `${t('读取文件失败：', 'Failed to read file: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
    } finally {
      isBusy = false;
    }
  }

  function invalidateProfilePreview() {
    profileImportPreview = null;
    errorMessage = '';
    statusMessage = '';
  }

  async function runProfilePreview() {
    if (!rawText.trim()) {
      errorMessage = t('请先选择文件或粘贴 JSON 内容。', 'Choose a file or paste JSON content first.');
      return;
    }

    isBusy = true;
    errorMessage = '';
    statusMessage = '';

    try {
      profileImportPreview = await previewConfigImportText({
        kind: 'profiles',
        rawText,
      });
      previewScrollToken += 1;
      statusMessage = t(
        '预览已生成。请核对将新增或更新的考勤配置，再确认导入。',
        'Preview generated. Review the profiles to add or update, then confirm the import.'
      );
    } catch (error) {
      console.error(error);
      profileImportPreview = null;
      errorMessage = `${t('预览失败：', 'Preview failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
    } finally {
      isBusy = false;
    }
  }

  async function commitProfileImport() {
    if (!profileImportPreview?.commitPlan) {
      errorMessage = t(
        '当前没有可确认提交的变更，请先运行预览。',
        'There are no reviewed changes to commit yet. Run preview first.'
      );
      return;
    }

    isBusy = true;
    errorMessage = '';
    statusMessage = '';

    try {
      await commitConfigImportText({
        kind: 'profiles',
        rawText,
        commitPlan: profileImportPreview.commitPlan,
      });
      toast.success(t('考勤配置导入成功。', 'Attendance profiles imported successfully.'));
      clearImportInput();
      isProfileImportOpen = false;
    } catch (error) {
      console.error(error);
      errorMessage = `${t('导入失败：', 'Import failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
      toast.error(errorMessage);
    } finally {
      isBusy = false;
    }
  }

  function clearImportInput() {
    rawText = '';
    filename = '';
    profileImportPreview = null;
    errorMessage = '';
    statusMessage = '';
  }

  function getProfileActionLabel(action: 'add' | 'update' | 'delete' | 'reject') {
    switch (action) {
      case 'add':
        return t('新增', 'Add');
      case 'update':
        return t('更新', 'Update');
      case 'delete':
        return t('删除', 'Delete');
      default:
        return t('拒绝', 'Reject');
    }
  }

  function getProfileActionClass(action: 'add' | 'update' | 'delete' | 'reject') {
    return `action-${action}`;
  }

  function formatProfileRecord(profile: MeetingProfile | null | undefined) {
    if (!profile) {
      return t('无', 'None');
    }

    return [
      `ID: ${profile.id}`,
      `${t('名称', 'Name')}: ${profile.name}`,
      profile.description ? `${t('描述', 'Description')}: ${profile.description}` : '',
      `${t('迟到阈值', 'Late Threshold')}: ${profile.lateAfterMinutes}`,
      `${t('返回窗口', 'Return Window')}: ${profile.returnWindowMinutes}`,
      `${t('会议 ID', 'Meeting IDs')}: ${profile.meetingIds.join(', ') || '—'}`,
      `${t('主题关键词', 'Topic Keywords')}: ${profile.topicKeywords.join(', ') || '—'}`,
      `${t('启用', 'Active')}: ${profile.active ? t('是', 'Yes') : t('否', 'No')}`,
    ]
      .filter(Boolean)
      .join('\n');
  }

  function openBulkEditPanel() {
    if (selectedProfileIds.length === 0) {
      return;
    }
    bulkEditActive = null;
    bulkEditLateAfterMinutes = '';
    bulkEditReturnWindowMinutes = '';
    isBulkEditOpen = true;
  }

  function closeBulkEditPanel() {
    isBulkEditOpen = false;
    bulkEditActive = null;
    bulkEditLateAfterMinutes = '';
    bulkEditReturnWindowMinutes = '';
  }

  async function confirmBulkEdit() {
    isBusy = true;
    errorMessage = '';
    statusMessage = '';

    try {
      let updatedCount = 0;
      for (const profileId of selectedProfileIds) {
        const profile = $meetingProfiles?.find((p) => p.id === profileId);
        if (!profile) continue;

        const updates: any = {
          id: profile.id,
          name: profile.name,
          description: profile.description,
          includedSubgroups: profile.includedSubgroups,
          lateAfterMinutes: bulkEditLateAfterMinutes ? parseInt(bulkEditLateAfterMinutes, 10) : profile.lateAfterMinutes,
          returnWindowMinutes: bulkEditReturnWindowMinutes ? parseInt(bulkEditReturnWindowMinutes, 10) : profile.returnWindowMinutes,
          meetingIds: profile.meetingIds,
          topicKeywords: profile.topicKeywords,
          specialParticipants: [],
          blacklist: [],
          active: bulkEditActive !== null ? bulkEditActive : profile.active,
        };

        await saveMeetingProfileEntry(updates);
        updatedCount++;
      }

      statusMessage = t(
        `已批量更新 ${updatedCount} 个考勤配置。`,
        `Bulk updated ${updatedCount} attendance profile(s).`
      );
      closeBulkEditPanel();
      clearSelection();
    } catch (error) {
      console.error(error);
      errorMessage = `${t('批量更新失败：', 'Bulk update failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
    } finally {
      isBusy = false;
    }
  }
</script>

{#snippet subgroupCell(profile: MeetingProfile)}
  <GroupPatternList patterns={profile.includedSubgroups} groups={$groups ?? []} />
{/snippet}

{#snippet sortOrderCell(profile: MeetingProfile)}
  <GroupPatternList patterns={profile.groupSortOrder} groups={$groups ?? []} />
{/snippet}

{#snippet previewProfile(profile: MeetingProfile | null)}
  <div class="record-text data-record-text">{formatProfileRecord(profile)}</div>
  {#if profile}
    <div>{t('包含分组', 'Included Groups')} {@render subgroupCell(profile)}</div>
    <div>{t('分组排序', 'Group Sort Order')} {@render sortOrderCell(profile)}</div>
  {/if}
{/snippet}

  {#snippet tableHeader()}
    <h2>{t('考勤配置', 'Attendance Profiles')}</h2>
  {/snippet}

  <DataTable
    header={tableHeader}
    items={filteredProfiles}
    itemIdKey="id"
    stickyHeader={true}
    bulkMode={isBulkEditMode || selectedProfileIds.length > 0}
    selectedIds={new Set(selectedProfileIds)}
    clickableRows={true}
    showBulkModeToggle={true}
    showCountBadge={true}
    totalCount={$meetingProfiles?.length ?? 0}
    countLabel="条记录"
    countLabelEn="records"
    importAction={{
      label: '导入',
      labelEn: 'Import',
      onClick: () => { isProfileImportOpen = true; }
    }}
    exportAction={{
      label: '导出',
      labelEn: 'Export',
      onClick: async () => {
        try {
          await exportProfilesJson();
          toast.success(t('考勤配置已导出。', 'Attendance profiles exported.'));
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
          await exportSelectedProfilesJson(selectedIds as string[]);
          toast.success(t('已导出选中项。', 'Selected items exported.'));
        } catch (error) {
          toast.error(t('导出失败。', 'Export failed.'));
        }
      },
      disabled: (ids) => ids.length === 0,
    }}
    onBulkModeToggle={() => { isBulkEditMode = true; }}
    bulkActions={isBulkEditMode || selectedProfileIds.length > 0 ? {
      primaryActions: [
        {
          label: '批量编辑',
          labelEn: 'Bulk Edit',
          onClick: openBulkEditPanel,
          disabled: (ids) => isBusy || ids.length === 0,
          variant: 'primary'
        },
        {
          label: '批量删除',
          labelEn: 'Bulk Delete',
          onClick: openBulkDeleteDialog,
          disabled: (ids) => isBusy || ids.length === 0,
          variant: 'danger'
        }
      ],
      showExitBulkModeButton: true,
      exitBulkModeLabel: t('退出批量模式', 'Exit Bulk Mode'),
      exitBulkModeLabelEn: t('Exit Bulk Mode', 'Exit Bulk Mode'),
      countFormatter: (count) => `${count} ${t('项已选择', 'selected')}`
    } : undefined}
    onRowClick={(profile) => startEditing(profile)}
    columns={[
      {
        key: 'name',
        title: t('名称', 'Name'),
        bold: true,
        render: (profile) => profile.name,
      },
      {
        key: 'description',
        title: t('描述', 'Description'),
      },
      {
        key: 'includedSubgroups',
        title: t('包含分组', 'Subgroups'),
        cell: subgroupCell,
      },
      {
        key: 'groupSortOrder',
        title: t('分组排序', 'Group Sort Order'),
        cell: sortOrderCell,
      },
      {
        key: 'lateAfterMinutes',
        title: t('迟到 (分钟)', 'Late (min)'),
        width: '90px',
      },
      {
        key: 'returnWindowMinutes',
        title: t('返回 (分钟)', 'Return (min)'),
        width: '90px',
      },
      {
        key: 'active',
        title: t('启用', 'Active'),
        width: '80px',
      },
    ]}
    onBulkSelect={(profile, checked) => toggleSelection(profile.id, checked)}
    onSelectAll={(checked) => {
      if (checked) {
        selectFilteredProfiles();
      } else {
        clearSelection();
        isBulkEditMode = false;
      }
    }}
    emptyMessage={t(
      '当前没有考勤配置记录。',
      'No attendance profiles found.'
    )}
    showAddButton={true}
    onAdd={openNewProfileEditor}
    addButtonText={t('添加配置', 'Add Profile')}
  >
  </DataTable>

<SlideOverPanel
  isOpen={isEditorOpen}
  title={editingProfile ? t('编辑考勤配置', 'Edit Attendance Profile') : t('新增考勤配置', 'Add Attendance Profile')}
  onClose={resetEditor}
>
  <div class="editor-form">
    <div class="form-header">
      <h3>{editingProfile ? t('基本信息', 'Basic Information') : t('新增配置', 'Add Profile')}</h3>
      <p class="form-note">
        {editingProfile
          ? t('修改考勤配置的详细信息。', 'Edit detailed information for attendance profile.')
          : t('创建新的考勤配置。', 'Create a new attendance profile.')}
      </p>
      <div class="glob-note-row">
        <p class="glob-note">
          {t(
            '包含分组和分组排序支持简单通配符：`*` 可放在开头、中间或结尾，例如 `同工-*`、`分组-*-第二班`、`*`。',
            'Included subgroups and group sort order support simple wildcards: `*` may appear at the start, middle, or end, for example `STAFF-*`, `Group-*-Section2`, and `*`.'
          )}
        </p>
        <button
          type="button"
          class="help-link-button"
          onclick={() => { isGlobHelpOpen = true; }}
        >
          {t('查看规则', 'View Rules')}
        </button>
      </div>
    </div>

    <div class="form-grid">
      <div class="form-field full-width">
        <label>
          <span class="field-label">{t('配置名称', 'Profile Name')} *</span>
          <input
            bind:value={draftName}
            type="text"
            disabled={isBusy}
            placeholder={editorPlaceholders.name}
            required
            class:error={profileTriedToSave && profileFieldErrors.name}
          />
        </label>
        {#if profileTriedToSave && profileFieldErrors.name}
          <p class="field-error">{profileFieldErrors.name}</p>
        {/if}
      </div>

      <div class="form-field full-width">
        <label>
          <span class="field-label">{t('描述', 'Description')}</span>
          <input
            bind:value={draftDescription}
            type="text"
            disabled={isBusy}
            placeholder={editorPlaceholders.description}
          />
        </label>
      </div>

      <div class="form-field">
        <span class="field-label">{t('包含分组', 'Included Subgroups')}</span>
        <GroupPatternEditor bind:value={draftSubgroups} groups={$groups ?? []} disabled={isBusy}
          label={t('包含分组', 'Included Subgroups')} placeholder={editorPlaceholders.includedSubgroups} />
      </div>

      <div class="form-field">
        <label>
          <span class="field-label">{t('迟到阈值 (分钟)', 'Late Threshold (min)')}</span>
          <input
            bind:value={draftLateAfterMinutes}
            type="number"
            disabled={isBusy}
            min="1"
            placeholder={t('例：10', 'e.g., 10')}
          />
        </label>
      </div>

      <div class="form-field">
        <label>
          <span class="field-label">{t('返回窗口 (分钟)', 'Return Window (min)')}</span>
          <input
            bind:value={draftReturnWindowMinutes}
            type="number"
            disabled={isBusy}
            min="1"
            placeholder={t('例：8', 'e.g., 8')}
          />
        </label>
      </div>

      <div class="form-field full-width">
        <label>
          <span class="field-label">{t('关联会议 ID', 'Meeting IDs')}</span>
          <textarea
            bind:value={draftMeetingIds}
            disabled={isBusy}
            rows="3"
            placeholder={editorPlaceholders.meetingIds}
          ></textarea>
          <span class="field-help-text">
            {t('可用逗号或换行分隔。会议 ID 仍然按精确值匹配。', 'Use commas or line breaks to separate entries. Meeting IDs still match exact values only.')}
          </span>
        </label>
      </div>

      <div class="form-field full-width">
        <label>
          <span class="field-label">{t('主题关键词', 'Topic Keywords')}</span>
          <input
            bind:value={draftTopicKeywords}
            type="text"
            disabled={isBusy}
            placeholder={editorPlaceholders.topicKeywords}
          />
        </label>
      </div>

      <div class="form-field full-width">
        <span class="field-label">{t('分组排序顺序', 'Group Sort Order')}</span>
        <GroupPatternEditor bind:value={draftGroupSortOrder} groups={$groups ?? []} disabled={isBusy} sortable
          label={t('分组排序顺序', 'Group Sort Order')} placeholder={editorPlaceholders.groupSortOrder} />
      </div>

      <div class="form-field full-width">
        <label class="checkbox-field">
          <input
            bind:checked={draftActive}
            type="checkbox"
            disabled={isBusy}
          />
          <span class="checkbox-label">{draftActive ? t('启用', 'Active') : t('停用', 'Inactive')}</span>
        </label>
      </div>
    </div>

    <FormActions
      showDelete={Boolean(editingProfile)}
      deleteDisabled={editingProfile?.id === 'default-all'}
      onDelete={() => {
        if (editingProfile) {
          openSingleDeleteDialog(editingProfile);
        }
      }}
      {isBusy}
      saveLabel={editingProfile ? '保存' : '新增'}
      saveLabelEn={editingProfile ? 'Save' : 'Add'}
      onCancel={resetEditor}
      onSave={saveProfile}
    />

    {#if editingProfile?.id === 'default-all'}
      <div class="default-profile-warning">
        <p class="warning-text">
          {t('修改默认配置会影响所有新会议', 'Modifying default affects all new meetings')}
        </p>
        <button type="button" class="btn-danger" onclick={handleResetToFactoryDefaults} disabled={isBusy}>
          {t('重置为出厂默认', 'Reset to Factory Defaults')}
        </button>
      </div>
    {/if}

    {#if editingProfile?.id === 'default-all'}
      <p class="form-note">{t('默认配置不可删除，仅支持重置为出厂默认。', 'Default profile cannot be deleted. You can only reset it to factory defaults.')}</p>
    {/if}

    {#if profileFormError}
      <p class="form-error">{profileFormError}</p>
    {/if}
  </div>
</SlideOverPanel>

<SlideOverPanel
  isOpen={isGlobHelpOpen}
  title={t('通配符规则', 'Wildcard Rules')}
  initialWidth={560}
  minWidth={420}
  maxWidth={720}
  zIndex={1150}
  onClose={() => { isGlobHelpOpen = false; }}
>
  <div class="glob-help-panel">
    <p>
      {t(
        '这里使用的是面向非技术用户的简单通配符，不是完整 Linux glob 语法。',
        'This uses a small wildcard rule set for operators, not the full Linux glob syntax.'
      )}
    </p>
    <ul>
      <li>{t('`*` 匹配任意长度字符，也可以匹配空字符串。', '`*` matches any number of characters, including zero.')}</li>
      <li>{t('`*` 可以放在开头、中间或结尾，例如 `同工-*`、`分组-*-第二班`。', '`*` may appear at the start, middle, or end, for example `Staff-*` or `Group-*-Section2`.')}</li>
      <li>{t('其它字符都按字面理解；不支持 `?`、`[]`、`{}`、`**`。', 'All other characters are treated literally; `?`, `[]`, `{}`, and `**` are not supported.')}</li>
      <li>{t('`包含分组` 和 `分组排序顺序` 支持通配符；`会议 ID` 仍然是精确匹配。', '`Included Subgroups` and `Group Sort Order` support wildcards; `Meeting IDs` remain exact-match only.')}</li>
    </ul>

    <div class="glob-help-examples">
      <h4>{t('示例', 'Examples')}</h4>
      <code>Staff-*</code>
      <code>Students-*</code>
      <code>Group-*-Section2</code>
      <code>*</code>
    </div>
  </div>
</SlideOverPanel>

<SlideOverPanel
  isOpen={isBulkEditOpen}
  title={t('批量编辑考勤配置', 'Bulk Edit Attendance Profiles')}
  onClose={closeBulkEditPanel}
>
  <div class="editor-form">
    <div class="form-header">
      <h3>{t('批量更新字段', 'Bulk Update Fields')}</h3>
      <p class="form-note">
        {t(
          '留空的字段将保持原值。',
          'Fields left blank will keep their original values.'
        )}
      </p>
    </div>

    <div class="form-grid">
      <div class="form-field full-width">
        <label>
          <span class="field-label">{t('启用状态', 'Active Status')}</span>
          <select bind:value={bulkEditActive} disabled={isBusy}>
            <option value="">{t('保持原值', 'Keep original')}</option>
            <option value="true">{t('启用', 'Active')}</option>
            <option value="false">{t('停用', 'Inactive')}</option>
          </select>
        </label>
      </div>

      <div class="form-field">
        <label>
          <span class="field-label">{t('迟到阈值 (分钟)', 'Late Threshold (min)')}</span>
          <input
            bind:value={bulkEditLateAfterMinutes}
            type="number"
            disabled={isBusy}
            min="1"
            placeholder={t('留空表示保持原值', 'Leave blank to keep original')}
          />
        </label>
      </div>

      <div class="form-field">
        <label>
          <span class="field-label">{t('返回窗口 (分钟)', 'Return Window (min)')}</span>
          <input
            bind:value={bulkEditReturnWindowMinutes}
            type="number"
            disabled={isBusy}
            min="1"
            placeholder={t('留空表示保持原值', 'Leave blank to keep original')}
          />
        </label>
      </div>
    </div>

    <FormActions
      {isBusy}
      saveLabel="确认批量更新"
      saveLabelEn="Confirm Bulk Update"
      onCancel={closeBulkEditPanel}
      onSave={confirmBulkEdit}
    />
  </div>
</SlideOverPanel>

<ImportWorkflowPanel
  bind:filename
  bind:rawText
  isOpen={isProfileImportOpen}
  title={t('导入考勤配置', 'Import Attendance Profiles')}
  introText={t(
    '考勤配置导入会按配置 ID 执行新增或更新。未出现在导入文件中的现有配置会保留不变。',
    'Attendance profile import adds or updates by profile ID. Existing profiles that are not in the file stay unchanged.'
  )}
  fileLabel="选择 attendance-profiles.json"
  fileLabelEn="Choose attendance-profiles.json"
  fileAccept=".json,application/json"
  filenamePlaceholder="可选，用于记录导入来源"
  filenamePlaceholderEn="Optional, used to record import source"
  rawTextLabel="JSON 原始文本"
  rawTextLabelEn="Raw JSON Text"
  rawTextPlaceholder="把 attendance-profiles.json 内容粘贴到这里，或从上方选择文件。"
  rawTextPlaceholderEn="Paste attendance-profiles.json contents here, or choose a file above."
  {isBusy}
  {errorMessage}
  {statusMessage}
  {previewScrollToken}
  previewDisabled={!rawText.trim()}
  clearDisabled={!rawText && !filename && !profileImportPreview}
  showCommitButton={!!profileImportPreview}
  commitDisabled={!profileImportPreview?.commitPlan}
  onFileChange={handleFileChange}
  onPreview={runProfilePreview}
  onClear={clearImportInput}
  onCommit={commitProfileImport}
  onFilenameInput={invalidateProfilePreview}
  onRawTextInput={invalidateProfilePreview}
  onClose={() => {
    clearImportInput();
    isProfileImportOpen = false;
  }}
>
  {#snippet rules()}
    <ul class="rule-list">
      <li>
        {t('导入文件必须是一个 JSON 数组。每个对象至少包含 ', 'The import file must be a JSON array. Each object must include ')}
        <DataTerm>id</DataTerm>
        {t(' 和 ', ' and ')}
        <DataTerm>name</DataTerm>
        。
      </li>
      <li>
        {t('导入会按 ', 'The import upserts by ')}
        <DataTerm>id</DataTerm>
        {t(' 新增或更新配置；未出现在文件中的现有配置会保留。', '. Existing profiles that are not present in the file remain unchanged.')}
      </li>

    </ul>
  {/snippet}

  {#snippet summary()}
    {#if profileImportPreview}
      <ImportPreviewSummary
        summary={profileImportPreview.summary}
        warnings={profileImportPreview.warnings}
      />
    {/if}
  {/snippet}

  {#snippet preview()}
    {#if profileImportPreview}
      <div class="table-wrap preview-table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">{t('行', 'Row')}</th>
              <th scope="col">{t('操作', 'Action')}</th>
              <th scope="col">{t('配置 ID', 'Profile ID')}</th>
              <th scope="col">{t('当前数据', 'Current')}</th>
              <th scope="col">{t('导入后', 'After Import')}</th>
              <th scope="col">{t('备注', 'Notes')}</th>
            </tr>
          </thead>
          <tbody>
            {#if profileImportPreview.changes.length > 0}
              {#each profileImportPreview.changes as change}
                <tr class={`preview-row ${getProfileActionClass(change.action)}`}>
                  <td>{change.rowIndex || '—'}</td>
                  <td>
                    <span class={`action-pill ${getProfileActionClass(change.action)}`}>
                      {getProfileActionLabel(change.action)}
                    </span>
                  </td>
                  <td>{'profileId' in change ? change.profileId ?? '—' : '—'}</td>
                  <td>{@render previewProfile('before' in change ? change.before as MeetingProfile | null : null)}</td>
                  <td>{@render previewProfile('after' in change ? change.after as MeetingProfile | null : null)}</td>
                  <td><div class="record-text">{change.notes.length > 0 ? change.notes.join('\n') : t('无', 'None')}</div></td>
                </tr>
              {/each}
            {:else}
              <tr>
                <td colspan="6" class="empty-cell">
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

<ConfirmDialog
  isOpen={isSingleDeleteDialogOpen}
  title={t('删除考勤配置', 'Delete Attendance Profile')}
  message={t(
    `确定要删除 "${pendingDeleteProfile?.name ?? ''}" 这个配置吗？此操作无法撤销。`,
    `Are you sure you want to delete "${pendingDeleteProfile?.name ?? ''}"? This action cannot be undone.`
  )}
  confirmText={t('删除', 'Delete')}
  cancelText={t('取消', 'Cancel')}
  isDestructive={true}
  onConfirm={confirmSingleDelete}
  onCancel={cancelSingleDelete}
/>

<ConfirmDialog
  isOpen={isBulkDeleteDialogOpen}
  title={t('批量删除考勤配置', 'Bulk Delete Attendance Profiles')}
  message={t(
    `确定要删除选中的 ${selectedProfileIds.length} 个配置吗？此操作无法撤销。`,
    `Are you sure you want to delete the selected ${selectedProfileIds.length} profile(s)? This action cannot be undone.`
  )}
  confirmText={t('删除', 'Delete')}
  cancelText={t('取消', 'Cancel')}
  isDestructive={true}
  onConfirm={confirmBulkDelete}
  onCancel={cancelBulkDelete}
/>

{#if isBulkEditMode && selectedProfileIds.includes('default-all')}
  <p class="bulk-warning-message">
    ⚠️ {t('选中了默认配置，无法删除。', 'Default profile is selected and cannot be deleted.')}
  </p>
{/if}

<style>

  .button-row {
    display: flex;
    justify-content: space-between;
    gap: 1rem;
    align-items: flex-start;
    flex-wrap: wrap;
  }

  .button-row {
    margin-bottom: 0.75rem;
  }

  .control-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    gap: 0.75rem;
    margin-top: 1rem;
  }

  label,
  .text-block {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }

  .text-block {
    margin-top: 0.9rem;
  }

  .button-row {
    margin-top: 0.9rem;
    align-items: center;
  }

  .secondary-button {
    background: var(--haven-bg);
    color: var(--haven-text-secondary);
    border-color: var(--haven-border);
  }

  .form-error {
    margin: 0.5rem 0;
    padding: 0.75rem;
    background: var(--haven-danger-bg);
    border: 1px solid var(--haven-danger-border);
    border-radius: var(--haven-radius);
    color: var(--haven-danger);
    font-size: 0.875rem;
    font-weight: 500;
  }

  /* Editor Form Styles */
  .editor-form {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
  }

  .form-header {
    padding-bottom: 1rem;
    border-bottom: 1px solid var(--haven-border);
  }

  .form-header h3 {
    margin: 0 0 0.5rem;
    font-size: 1.25rem;
    font-weight: 600;
    color: var(--haven-text);
  }

  .form-note {
    margin: 0;
    color: var(--haven-text-muted);
    font-size: 0.95rem;
  }

  .glob-note-row {
    margin-top: 0.9rem;
    display: flex;
    gap: 0.75rem;
    align-items: flex-start;
    justify-content: space-between;
  }

  .glob-note {
    margin: 0;
    color: var(--haven-text-secondary);
    font-size: 0.9rem;
    line-height: 1.5;
  }

  .help-link-button {
    flex-shrink: 0;
    padding: 0.4rem 0.75rem;
    border-radius: var(--haven-radius-pill);
    border: 1px solid var(--haven-border);
    background: var(--haven-primary-wash);
    color: var(--haven-primary);
    font-size: 0.85rem;
    font-weight: 600;
    cursor: pointer;
    transition: all var(--haven-transition);
  }

  .form-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 1rem;
  }

  .form-field {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }

  .form-field.full-width {
    grid-column: 1 / -1;
  }

  .field-label {
    font-size: 0.95rem;
    font-weight: 600;
    color: var(--haven-text-secondary);
  }

  textarea,
  input,
  select,
  button {
    color: var(--haven-text);
    background: var(--haven-bg);
    border: 1.5px solid var(--haven-border);
    border-radius: var(--haven-radius);
  }

  .form-field input,
  .form-field select,
  .form-field textarea {
    font-size: var(--haven-font-body-sm);
    padding: 10px 14px;
  }

  .form-field textarea {
    min-height: 5.5rem;
    resize: vertical;
    line-height: 1.45;
  }

  .form-field input:focus,
  .form-field select:focus,
  .form-field textarea:focus {
    outline: none;
    border-color: var(--haven-primary);
    box-shadow: 0 0 0 3px rgba(30, 58, 95, 0.12);
  }

  .field-help-text {
    font-size: 0.82rem;
    color: var(--haven-text-muted);
    line-height: 1.4;
  }

  .checkbox-field {
    flex-direction: row;
    align-items: center;
    gap: 0.5rem;
    padding: 0.75rem;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius);
    background: var(--haven-surface);
  }

  .checkbox-label {
    font-size: 0.875rem;
    color: var(--haven-text-secondary);
  }

  .import-form {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
  }

  .rule-list {
    margin: 0;
    padding-left: 1.15rem;
    color: var(--haven-text-secondary);
    line-height: 1.7;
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
    min-width: 780px;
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

  .preview-row.action-delete {
    background: var(--haven-warning-bg);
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

  .action-pill.action-delete {
    background: var(--haven-warning-bg);
    color: var(--haven-warning);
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

  .default-profile-warning {
    background: var(--haven-warning-bg);
    border: 1px solid var(--haven-warning-border);
    padding: 1rem;
    border-radius: var(--haven-radius);
    margin: 1rem 0;
  }

  .default-profile-warning .warning-text {
    color: var(--haven-warning);
    font-size: 0.875rem;
    margin: 0 0 0.75rem 0;
  }

  .btn-danger {
    padding: 0.5rem 1rem;
    border-radius: var(--haven-radius);
    border: 1px solid var(--haven-danger);
    background: var(--haven-bg);
    color: var(--haven-danger);
    font-size: 0.875rem;
    font-weight: 600;
    cursor: pointer;
    transition: all var(--haven-transition);
  }

  .btn-danger:hover:not(:disabled) {
    background: var(--haven-danger);
    color: var(--haven-bg);
  }

  .btn-danger:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .glob-help-panel {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    color: var(--haven-text);
    line-height: 1.6;
  }

  .glob-help-panel p,
  .glob-help-panel ul,
  .glob-help-panel h4 {
    margin: 0;
  }

  .glob-help-panel ul {
    padding-left: 1.25rem;
  }

  .glob-help-examples {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    align-items: center;
  }

  .glob-help-examples h4 {
    width: 100%;
    font-size: 1rem;
  }

  .glob-help-examples code {
    padding: 0.25rem 0.5rem;
    border-radius: var(--haven-radius-pill);
    background: var(--haven-primary-wash);
    color: var(--haven-primary);
    font-size: 0.85rem;
  }

  .bulk-warning-message {
    color: var(--haven-warning);
    font-size: 0.875rem;
    padding: 0.5rem 0;
    margin: 0;
  }

  @media (max-width: 960px) {
    .form-grid {
      grid-template-columns: 1fr;
    }

    .glob-note-row {
      flex-direction: column;
    }
  }
</style>
