<script lang="ts">
  import ConfirmDialog from '../common/ConfirmDialog.svelte';
  import SlideOverPanel from '../common/SlideOverPanel.svelte';
  import DataTable from '../common/DataTable.svelte';
  import type { MeetingProfile } from '../../lib/models';
  import {
    pickText,
    uiLanguage,
  } from '../../lib/i18n';
  import { readTextFile } from '../../lib/file-transfer';
  import { toast } from '../../stores/toast';
  import {
    meetingProfilesQuery,
    configDirtyStateQuery,
    saveMeetingProfileEntry,
    deleteMeetingProfile,
    deleteMeetingProfiles,
    importMeetingProfilesText,
    exportProfilesJson,
    exportSelectedProfilesJson,
    resetDefaultProfile,
  } from '../../lib/repository';

  const meetingProfiles = meetingProfilesQuery;
  const dirtyState = configDirtyStateQuery;

  let rawText = $state('');
  let filename = $state('');
  let isBusy = $state(false);
  let errorMessage = $state('');
  let statusMessage = $state('');
  let exportedFilenames = $state<string[]>([]);

  let nameFilter = $state('');
  let activeFilter = $state('');
  let selectedProfileIds = $state<string[]>([]);
  let editingProfile = $state<MeetingProfile | null>(null);
  let isEditorOpen = $state(false);
  let isImportOpen = $state(false);
  let pendingDeleteProfile = $state<MeetingProfile | null>(null);
  let isSingleDeleteDialogOpen = $state(false);
  let isBulkDeleteDialogOpen = $state(false);

  // Bulk edit state
  let isBulkEditMode = $state(false);
  let isBulkEditOpen = $state(false);
  let bulkEditActive = $state<boolean | null>(null);
  let bulkEditLateAfterMinutes = $state('');
  let bulkEditReturnWindowMinutes = $state('');

  // Import panel state
  let isProfileImportOpen = $state(false);
  let profileFormError = $state('');
  let profileFieldErrors = $state<Record<string, string>>({});
  let profileTriedToSave = $state(false);

  // Editor draft state
  let draftName = $state('');
  let draftDescription = $state('');
  let draftSubgroups = $state('');
  let draftLateAfterMinutes = $state('10');
  let draftReturnWindowMinutes = $state('8');
  let draftMeetingIds = $state('');
  let draftTopicKeywords = $state('');
  let draftGroupSortOrder = $state('');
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
    draftSubgroups = '';
    draftLateAfterMinutes = '10';
    draftReturnWindowMinutes = '8';
    draftMeetingIds = '';
    draftTopicKeywords = '';
    draftGroupSortOrder = '';
    draftActive = true;
    profileFormError = '';
    profileFieldErrors = {};
    profileTriedToSave = false;
  }

  function startEditing(profile: MeetingProfile) {
    editingProfile = profile;
    draftName = profile.name;
    draftDescription = profile.description || '';
    draftSubgroups = profile.includedSubgroups.join(', ');
    draftLateAfterMinutes = String(profile.lateAfterMinutes);
    draftReturnWindowMinutes = String(profile.returnWindowMinutes);
    draftMeetingIds = profile.meetingIds.join(', ');
    draftTopicKeywords = profile.topicKeywords.join(', ');
    draftGroupSortOrder = (profile.groupSortOrder || []).join('\n');
    draftActive = profile.active;
    isEditorOpen = true;
  }

  function openNewProfileEditor() {
    editingProfile = null;
    draftName = '';
    draftDescription = '';
    draftSubgroups = '';
    draftLateAfterMinutes = '10';
    draftReturnWindowMinutes = '8';
    draftMeetingIds = '';
    draftTopicKeywords = '';
    draftGroupSortOrder = '';
    draftActive = true;
    isEditorOpen = true;
  }

  function parseCommaSeparated(value: string): string[] {
    return value
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
  }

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
        includedSubgroups: parseCommaSeparated(draftSubgroups),
        lateAfterMinutes: lateAfter,
        returnWindowMinutes: returnWindow,
        meetingIds: parseCommaSeparated(draftMeetingIds),
        topicKeywords: parseCommaSeparated(draftTopicKeywords),
        specialParticipants: [],
        blacklist: [],
        groupSortOrder: draftGroupSortOrder.split('\n').map(s => s.trim()).filter(s => s.length > 0),
        active: draftActive,
      });

      toast.success(editingProfile
        ? t('会议配置已更新。', 'Meeting profile updated.')
        : t('已新增会议配置。', 'Meeting profile added.'));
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
      statusMessage = t('已删除会议配置。', 'Meeting profile deleted.');
      if (editingProfile?.id === pendingDeleteProfile.id) {
        resetEditor();
      }
    } catch (error) {
      console.error(error);
      errorMessage = `${t('删除失败：', 'Delete failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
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
        statusMessage = t('无法删除默认配置。', 'Cannot delete default profile.');
      } else {
        const deletedCount = await deleteMeetingProfiles(idsToDelete);
        statusMessage = t(
          `已删除 ${deletedCount} 个会议配置。`,
          `Deleted ${deletedCount} meeting profile(s).`
        );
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
      statusMessage = t(
        '文件已载入，请点击导入。',
        'File loaded. Click import to apply the profiles.'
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

  async function importProfiles() {
    if (!rawText.trim()) {
      errorMessage = t('请先选择文件或粘贴 JSON 内容。', 'Choose a file or paste JSON content first.');
      return;
    }

    isBusy = true;
    errorMessage = '';
    statusMessage = '';

    try {
      const count = await importMeetingProfilesText(rawText);
      toast.success(t('会议配置导入成功。', 'Meeting profiles imported successfully.'));
      rawText = '';
      filename = '';
      isImportOpen = false;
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
    errorMessage = '';
    statusMessage = '';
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
        `已批量更新 ${updatedCount} 个会议配置。`,
        `Bulk updated ${updatedCount} meeting profile(s).`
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

  {#snippet tableHeader()}
    <h2>{t('会议配置', 'Meeting Profiles')}</h2>
    <span class="dirty-indicator">
      {$dirtyState?.profiles ? t('有未导出的本地修改', 'Local changes need export') : t('当前已同步', 'Currently synced')}
    </span>
  {/snippet}

  <DataTable
    header={tableHeader}
    items={filteredProfiles}
    itemIdKey="id"
    bulkMode={isBulkEditMode || selectedProfileIds.length > 0}
    selectedIds={new Set(selectedProfileIds)}
    clickableRows={true}
    showBulkModeToggle={true}
    showCountBadge={true}
    totalCount={$meetingProfiles?.length ?? 0}
    countLabel="条记录"
    countLabelEn="records"
    importAction={{
      label: '导入配置',
      labelEn: 'Import Profiles',
      onClick: () => { isProfileImportOpen = true; }
    }}
    exportAction={{
      label: '导出全部',
      labelEn: 'Export All',
      onClick: async () => {
        try {
          await exportProfilesJson();
          toast.success(t('会议配置已导出。', 'Meeting profiles exported.'));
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
        render: (profile) => `
          <span style="display: flex; align-items: center; gap: 0.5rem;">
            <span>${profile.name}</span>
            ${profile.isDefault ? '<span class="default-badge">📋 ' + t('默认', 'Default') + '</span>' : ''}
          </span>
        `,
      },
      {
        key: 'description',
        title: t('描述', 'Description'),
      },
      {
        key: 'includedSubgroups',
        title: t('包含分组', 'Subgroups'),
        render: (profile) => profile.includedSubgroups.join(', ') || '—',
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
        render: (profile) => profile.active ? t('是', 'Yes') : t('否', 'No'),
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
      '当前没有会议配置记录。',
      'No meeting profiles found.'
    )}
    showAddButton={true}
    onAdd={openNewProfileEditor}
    addButtonText={t('添加配置', 'Add Profile')}
  >
  </DataTable>

<SlideOverPanel
  isOpen={isEditorOpen}
  title={editingProfile ? t('编辑会议配置', 'Edit Meeting Profile') : t('新增会议配置', 'Add Meeting Profile')}
  onClose={resetEditor}
>
  <div class="editor-form">
    <div class="form-header">
      <h3>{editingProfile ? t('基本信息', 'Basic Information') : t('新增配置', 'Add Profile')}</h3>
      <p class="form-note">
        {editingProfile
          ? t('修改会议配置的详细信息。', 'Edit detailed information for meeting profile.')
          : t('创建新的会议配置。', 'Create a new meeting profile.')}
      </p>
    </div>

    <div class="form-grid">
      <div class="form-field full-width">
        <label>
          <span class="field-label">{t('配置名称', 'Profile Name')} *</span>
          <input
            bind:value={draftName}
            type="text"
            disabled={isBusy}
            placeholder={t('例如：大群学习（例行）', 'e.g., Large Group Study (Regular)')}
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
            placeholder={t('可选描述', 'Optional description')}
          />
        </label>
      </div>

      <div class="form-field">
        <label>
          <span class="field-label">{t('包含分组', 'Included Subgroups')}</span>
          <input
            bind:value={draftSubgroups}
            type="text"
            disabled={isBusy}
            placeholder={t('用逗号分隔，例如：特殊，美国 -*, 加拿大-*', 'Comma-separated, e.g., Special, US-*, Canada-*')}
          />
        </label>
      </div>

      <div class="form-field">
        <label>
          <span class="field-label">{t('迟到阈值 (分钟)', 'Late Threshold (min)')}</span>
          <input
            bind:value={draftLateAfterMinutes}
            type="number"
            disabled={isBusy}
            min="1"
            placeholder="10"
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
            placeholder="8"
          />
        </label>
      </div>

      <div class="form-field full-width">
        <label>
          <span class="field-label">{t('关联会议 ID', 'Meeting IDs')}</span>
          <input
            bind:value={draftMeetingIds}
            type="text"
            disabled={isBusy}
            placeholder={t('用逗号分隔的 Zoom 会议 ID（可选）', 'Comma-separated Zoom meeting IDs (optional)')}
          />
        </label>
      </div>

      <div class="form-field full-width">
        <label>
          <span class="field-label">{t('主题关键词', 'Topic Keywords')}</span>
          <input
            bind:value={draftTopicKeywords}
            type="text"
            disabled={isBusy}
            placeholder={t('用逗号分隔的关键词，用于自动匹配会议（可选）', 'Comma-separated keywords for auto-matching meetings (optional)')}
          />
        </label>
      </div>

      <div class="form-field full-width">
        <label>
          <span class="field-label">{t('分组排序顺序', 'Group Sort Order')}</span>
          <textarea
            bind:value={draftGroupSortOrder}
            rows="5"
            disabled={isBusy}
            placeholder={t('每行一个分组名称，按期望的排序顺序排列（可选）&#10;例如：&#10;美国 - 加州&#10;美国 - 纽约&#10;加拿大 - 多伦多', 'One group name per line, in desired sort order (optional)&#10;e.g.:&#10;US - California&#10;US - New York&#10;Canada - Toronto')}
          ></textarea>
        </label>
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

    {#if editingProfile?.id === 'default-all'}
      <div class="default-profile-warning">
        <p class="warning-text">
          ⚠️ {t('修改默认配置会影响所有新会议', 'Modifying default affects all new meetings')}
        </p>
        <button type="button" class="btn-danger" onclick={handleResetToFactoryDefaults} disabled={isBusy}>
          🔄 {t('重置为出厂默认', 'Reset to Factory Defaults')}
        </button>
      </div>
    {/if}

    <div class="form-actions">
      <button
        type="button"
        class="btn-cancel"
        onclick={resetEditor}
        disabled={isBusy}
      >
        {t('取消', 'Cancel')}
      </button>
      <button
        type="button"
        class="btn-primary"
        onclick={saveProfile}
        disabled={isBusy}
      >
        {editingProfile ? t('保存', 'Save') : t('新增', 'Add')}
      </button>
    </div>

    {#if profileFormError}
      <p class="form-error">{profileFormError}</p>
    {/if}
  </div>
</SlideOverPanel>

<SlideOverPanel
  isOpen={isBulkEditOpen}
  title={t('批量编辑会议配置', 'Bulk Edit Meeting Profiles')}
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

    <div class="form-actions">
      <button
        type="button"
        class="btn-cancel"
        onclick={closeBulkEditPanel}
        disabled={isBusy}
      >
        {t('取消', 'Cancel')}
      </button>
      <button
        type="button"
        class="btn-primary"
        onclick={confirmBulkEdit}
        disabled={isBusy}
      >
        {t('确认批量更新', 'Confirm Bulk Update')}
      </button>
    </div>
  </div>
</SlideOverPanel>

<SlideOverPanel
  isOpen={isProfileImportOpen}
  title={t('导入会议配置', 'Import Meeting Profiles')}
  onClose={() => { isProfileImportOpen = false; }}
>
  <div class="import-form">
    <div class="form-header">
      <h3>{t('导入说明', 'Import Instructions')}</h3>
      <p class="form-note">
        {t(
          '支持 JSON 格式导入会议配置。',
          'Import meeting profiles in JSON format.'
        )}
      </p>
    </div>

    <div class="control-grid">
      <label>
        {t('选择 JSON 文件', 'Choose JSON File')}
        <input
          type="file"
          accept=".json,application/json"
          onchange={(event) =>
            handleFileChange((event.currentTarget as HTMLInputElement).files)}
        />
      </label>

      <label>
        {t('文件名', 'Filename')}
        <input
          bind:value={filename}
          type="text"
          placeholder={t('可选', 'Optional')}
        />
      </label>
    </div>

    <label class="text-block">
      {t('JSON 原始文本', 'Raw JSON Text')}
      <textarea
        bind:value={rawText}
        rows="10"
        placeholder={t(
          '把 meeting-profiles.json 内容粘贴到这里，或从上方选择文件。',
          'Paste meeting-profiles.json contents here, or choose a file above.'
        )}
      ></textarea>
    </label>

    <div class="button-row">
      <button
        type="button"
        class="primary-button"
        onclick={importProfiles}
        disabled={isBusy || !rawText.trim()}
      >
        {t('导入配置', 'Import Profiles')}
      </button>
      <button
        type="button"
        class="secondary-button"
        onclick={clearImportInput}
        disabled={isBusy || (!rawText && !filename)}
      >
        {t('清空输入', 'Clear Input')}
      </button>
    </div>
  </div>
</SlideOverPanel>

<ConfirmDialog
  isOpen={isSingleDeleteDialogOpen}
  title={t('删除会议配置', 'Delete Meeting Profile')}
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
  title={t('批量删除会议配置', 'Bulk Delete Meeting Profiles')}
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

  .dirty-indicator {
    font-size: 0.85rem;
    font-weight: 400;
    color: #667085;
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
    background: #f8fafc;
  }

  .form-error {
    margin: 0.5rem 0;
    padding: 0.75rem;
    background: #fef3f2;
    border: 1px solid #f0b6b2;
    border-radius: 6px;
    color: #b42318;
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
    border-bottom: 1px solid #e5e7eb;
  }

  .form-header h3 {
    margin: 0 0 0.5rem;
    font-size: 1.25rem;
    font-weight: 600;
    color: #1f2937;
  }

  .form-note {
    margin: 0;
    color: #667085;
    font-size: 0.95rem;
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
    font-weight: 500;
    color: #374151;
  }

  textarea,
  input,
  button {
    color: #1f2937;
    background: #ffffff;
    border: 1px solid #cbd5e1;
  }

  .form-field input,
  .form-field select {
    font-size: 0.95rem;
    padding: 0.5rem 0.75rem;
  }

  .checkbox-field {
    flex-direction: row;
    align-items: center;
    gap: 0.5rem;
    padding: 0.75rem;
    border: 1px solid #e5e7eb;
    border-radius: 6px;
    background: #f9fafb;
  }

  .checkbox-label {
    font-size: 0.875rem;
    color: #374151;
  }

  .form-actions {
    display: flex;
    gap: 0.75rem;
    justify-content: flex-end;
    padding-top: 1rem;
    border-top: 1px solid #e5e7eb;
  }

  .btn-primary {
    padding: 0.5rem 1rem;
    border-radius: 6px;
    border: 1px solid #0b5cab;
    background: #0b5cab;
    color: #ffffff;
    font-size: 0.875rem;
    font-weight: 500;
    cursor: pointer;
    transition: all 0.2s ease;
  }

  .btn-primary:hover:not(:disabled) {
    background: #0a4a8a;
    border-color: #0a4a8a;
  }

  .btn-primary:disabled {
    background: #9ca3af;
    border-color: #6b7280;
    cursor: not-allowed;
    opacity: 0.6;
  }

  .import-form {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
  }

  .default-profile-warning {
    background: #fff4f4;
    border: 1px solid #f3b2a8;
    padding: 1rem;
    border-radius: 8px;
    margin: 1rem 0;
  }

  .default-profile-warning .warning-text {
    color: #b42318;
    font-size: 0.875rem;
    margin: 0 0 0.75rem 0;
  }

  .btn-danger {
    padding: 0.5rem 1rem;
    border-radius: 6px;
    border: 1px solid #b42318;
    background: #ffffff;
    color: #b42318;
    font-size: 0.875rem;
    font-weight: 500;
    cursor: pointer;
    transition: all 0.2s ease;
  }

  .btn-danger:hover:not(:disabled) {
    background: #b42318;
    color: #ffffff;
  }

  .btn-danger:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  /* svelte-ignore css_unused_selector */
  .default-badge {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    padding: 0.125rem 0.5rem;
    background: #fef3c7;
    border: 1px solid #fcd34d;
    border-radius: 9999px;
    font-size: 0.75rem;
    color: #92400e;
    font-weight: 500;
  }

  .bulk-warning-message {
    color: #b42318;
    font-size: 0.875rem;
    padding: 0.5rem 0;
    margin: 0;
  }
</style>
