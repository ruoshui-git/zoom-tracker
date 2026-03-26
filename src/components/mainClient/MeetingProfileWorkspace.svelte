<script lang="ts">
  import ConfirmDialog from '../common/ConfirmDialog.svelte';
  import SlideOverPanel from '../common/SlideOverPanel.svelte';
  import DataTable from '../common/DataTable.svelte';
  import type { MeetingProfile } from '../../lib/models';
  import {
    getWorkspaceSummary,
    getWorkspaceTitle,
    pickText,
    uiLanguage,
  } from '../../lib/i18n';
  import { readTextFile } from '../../lib/file-transfer';
  import { NEW_APP_VIEW_REGISTRY } from '../../lib/new-app/contracts';
  import { toast } from '../../stores/toast';
  import {
    meetingProfilesQuery,
    configDirtyStateQuery,
    saveMeetingProfileEntry,
    deleteMeetingProfile,
    deleteMeetingProfiles,
    importMeetingProfilesText,
  } from '../../lib/repository';

  const view = NEW_APP_VIEW_REGISTRY.find(
    (entry) => entry.id === 'meeting-profiles'
  );

  if (!view) {
    throw new Error('meeting-profiles view registration is missing.');
  }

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
  let draftAttendanceTiers = $state('');
  let draftLateAfterMinutes = $state('10');
  let draftReturnWindowMinutes = $state('8');
  let draftMeetingIds = $state('');
  let draftTopicKeywords = $state('');
  let draftSpecialParticipants = $state('');
  let draftBlacklist = $state('');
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
    draftAttendanceTiers = '';
    draftLateAfterMinutes = '10';
    draftReturnWindowMinutes = '8';
    draftMeetingIds = '';
    draftTopicKeywords = '';
    draftSpecialParticipants = '';
    draftBlacklist = '';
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
    draftAttendanceTiers = profile.includedAttendanceTiers.join(', ');
    draftLateAfterMinutes = String(profile.lateAfterMinutes);
    draftReturnWindowMinutes = String(profile.returnWindowMinutes);
    draftMeetingIds = profile.meetingIds.join(', ');
    draftTopicKeywords = profile.topicKeywords.join(', ');
    draftSpecialParticipants = profile.specialParticipants.join(', ');
    draftBlacklist = profile.blacklist.join(', ');
    draftGroupSortOrder = (profile.groupSortOrder || []).join('\n');
    draftActive = profile.active;
    isEditorOpen = true;
  }

  function openNewProfileEditor() {
    editingProfile = null;
    draftName = '';
    draftDescription = '';
    draftSubgroups = '';
    draftAttendanceTiers = '';
    draftLateAfterMinutes = '10';
    draftReturnWindowMinutes = '8';
    draftMeetingIds = '';
    draftTopicKeywords = '';
    draftSpecialParticipants = '';
    draftBlacklist = '';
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
        includedAttendanceTiers: parseCommaSeparated(draftAttendanceTiers),
        lateAfterMinutes: lateAfter,
        returnWindowMinutes: returnWindow,
        meetingIds: parseCommaSeparated(draftMeetingIds),
        topicKeywords: parseCommaSeparated(draftTopicKeywords),
        specialParticipants: parseCommaSeparated(draftSpecialParticipants),
        blacklist: parseCommaSeparated(draftBlacklist),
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
      const deletedCount = await deleteMeetingProfiles(selectedProfileIds);
      statusMessage = t(
        `已删除 ${deletedCount} 个会议配置。`,
        `Deleted ${deletedCount} meeting profile(s).`
      );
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
      statusMessage = t(
        `成功导入 ${count} 个会议配置。`,
        `Successfully imported ${count} meeting profile(s).`
      );
      rawText = '';
      filename = '';
      isImportOpen = false;
    } catch (error) {
      console.error(error);
      errorMessage = `${t('导入失败：', 'Import failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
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
          includedAttendanceTiers: profile.includedAttendanceTiers,
          lateAfterMinutes: bulkEditLateAfterMinutes ? parseInt(bulkEditLateAfterMinutes, 10) : profile.lateAfterMinutes,
          returnWindowMinutes: bulkEditReturnWindowMinutes ? parseInt(bulkEditReturnWindowMinutes, 10) : profile.returnWindowMinutes,
          meetingIds: profile.meetingIds,
          topicKeywords: profile.topicKeywords,
          specialParticipants: profile.specialParticipants,
          blacklist: profile.blacklist,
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

<section class="workspace-card">
  <div class="workspace-header">
    <div>
      <h2>
        {t('会议配置', 'Meeting Profiles')}
        <span class="dirty-indicator">
          {$dirtyState?.profiles ? t('有未导出的本地修改', 'Local changes need export') : t('当前已同步', 'Currently synced')}
        </span>
      </h2>
      <span class="count-badge">{filteredProfiles.length} / {$meetingProfiles?.length ?? 0}</span>
    </div>
    <button
      type="button"
      onclick={() => { isProfileImportOpen = true; }}
      disabled={isBusy}
    >
      {t('导入配置', 'Import Profiles')}
    </button>
  </div>

  <div class="selection-row">
        {#if isBulkEditMode || selectedProfileIds.length > 0}
          <button
            type="button"
            class="btn-cancel"
            onclick={() => {
              clearSelection();
              isBulkEditMode = false;
            }}
          >
            {t('退出批量模式', 'Exit Bulk Mode')}
          </button>
          <span class="selection-count">
            {selectedProfileIds.length} {t('项已选择', 'selected')}
          </span>
          <button
            type="button"
            class="primary-button"
            onclick={openBulkEditPanel}
            disabled={isBusy || selectedProfileIds.length === 0}
          >
            {t('批量编辑', 'Bulk Edit')}
          </button>
          <button
            type="button"
            class="danger-button"
            onclick={openBulkDeleteDialog}
            disabled={isBusy || selectedProfileIds.length === 0}
          >
            {t('批量删除', 'Bulk Delete')}
          </button>
        {:else}
          <button
            type="button"
            onclick={() => { isBulkEditMode = true; }}
            disabled={isBusy || filteredProfiles.length === 0}
          >
            {t('批量管理', 'Bulk Select')}
          </button>
        {/if}
      </div>

      <DataTable
        items={filteredProfiles}
        itemIdKey="id"
        maxHeight="30rem"
        bulkMode={isBulkEditMode || selectedProfileIds.length > 0}
        selectedIds={new Set(selectedProfileIds)}
        clickableRows={true}
        onRowClick={(profile) => startEditing(profile)}
        columns={[
          {
            key: 'name',
            title: t('名称', 'Name'),
            filterable: true,
            filterPlaceholder: t('筛选名称', 'Filter name'),
            render: (profile) => profile.name,
          },
          {
            key: 'description',
            title: t('描述', 'Description'),
            filterable: false,
          },
          {
            key: 'includedSubgroups',
            title: t('包含分组', 'Subgroups'),
            filterable: false,
            render: (profile) => profile.includedSubgroups.join(', ') || '—',
          },
          {
            key: 'includedAttendanceTiers',
            title: t('出席层级', 'Attendance Levels'),
            filterable: false,
            render: (profile) => profile.includedAttendanceTiers.join(', ') || '—',
          },
          {
            key: 'lateAfterMinutes',
            title: t('迟到 (分钟)', 'Late (min)'),
            width: '90px',
            filterable: false,
          },
          {
            key: 'returnWindowMinutes',
            title: t('返回 (分钟)', 'Return (min)'),
            width: '90px',
            filterable: false,
          },
          {
            key: 'specialParticipants',
            title: t('特殊参与者', 'Special Participants'),
            filterable: false,
            render: (profile) => profile.specialParticipants.join(', ') || '—',
          },
          {
            key: 'active',
            title: t('启用', 'Active'),
            width: '80px',
            filterable: true,
            filterPlaceholder: t('是/否', 'yes/no'),
            render: (profile) => profile.active ? t('是', 'Yes') : t('否', 'No'),
          },
        ]}
        onBulkSelect={(profile, checked) => toggleSelection(profile.id, checked)}
        onSelectAll={(checked) => {
          if (checked) {
            selectFilteredProfiles();
          } else {
            clearSelection();
          }
        }}
        onFilterChange={(key, value) => {
          if (key === 'name') nameFilter = value;
          else if (key === 'active') activeFilter = value;
        }}
        emptyMessage={t(
          '当前筛选条件下没有会议配置记录。',
          'No meeting profiles found for the current filters.'
        )}
        showAddButton={true}
        onAdd={openNewProfileEditor}
        addButtonText={t('添加配置', 'Add Profile')}
      >
      </DataTable>
</section>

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
          <span class="field-label">{t('出席层级', 'Attendance Levels')}</span>
          <input
            bind:value={draftAttendanceTiers}
            type="text"
            disabled={isBusy}
            placeholder={t('用逗号分隔，例如：1, 2', 'Comma-separated, e.g., 1, 2')}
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
          <span class="field-label">{t('特殊参与者', 'Special Participants')}</span>
          <input
            bind:value={draftSpecialParticipants}
            type="text"
            disabled={isBusy}
            placeholder={t('用逗号分隔的姓名，这些人员不受批量操作影响（可选）', 'Comma-separated names exempt from bulk operations (optional)')}
          />
        </label>
      </div>

      <div class="form-field full-width">
        <label>
          <span class="field-label">{t('黑名单', 'Blacklist')}</span>
          <input
            bind:value={draftBlacklist}
            type="text"
            disabled={isBusy}
            placeholder={t('用逗号分隔的姓名，这些人将被自动移入等候室（可选）', 'Comma-separated names to auto-move to waiting room (optional)')}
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

    {#if statusMessage}
      <p class="status-message">{statusMessage}</p>
    {/if}
    {#if errorMessage}
      <p class="error-message">{errorMessage}</p>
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

    {#if errorMessage}
      <p class="error-message">{errorMessage}</p>
    {/if}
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

    {#if statusMessage}
      <p class="status-message">{statusMessage}</p>
    {/if}
    {#if errorMessage}
      <p class="error-message">{errorMessage}</p>
    {/if}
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

<style>
  .workspace-card {
    margin-top: 1rem;
    padding: 1rem;
    border: 1px solid #d6dfeb;
    border-radius: 16px;
    background: #ffffff;
    color: #1f2937;
  }

  .workspace-header,
  .subpanel-header,
  .button-row,
  .selection-row {
    display: flex;
    justify-content: space-between;
    gap: 1rem;
    align-items: flex-start;
    flex-wrap: wrap;
  }

  .selection-row {
    justify-content: flex-start;
    align-items: center;
    margin-bottom: 0.75rem;
  }

  .button-row {
    margin-bottom: 0.75rem;
  }

  .workspace-header h2,
  .workspace-header p,
  .subpanel-header h3,
  .subpanel-header p {
    margin: 0;
  }

  .workspace-header h2 {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  .dirty-indicator {
    font-size: 0.85rem;
    font-weight: 400;
    color: #667085;
  }

  .count-badge {
    font-size: 0.85rem;
    color: #667085;
    padding: 0.2rem 0.55rem;
    border-radius: 999px;
    background: #f3f4f6;
  }

  .route-chip {
    padding: 0.2rem 0.55rem;
    border-radius: 999px;
    background: #eef4ff;
    color: #0b5cab;
    font-size: 0.85rem;
  }

  .subpanel {
    margin-top: 1rem;
    padding: 1rem;
    border: 1px solid #d6dfeb;
    border-radius: 14px;
    background: #fdfefe;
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
    gap: 0.3rem;
    padding: 0.8rem;
    border: 1px solid #d6dfeb;
    border-radius: 12px;
    background: #f8fbff;
  }

  .summary-card small {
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

  .primary-button {
    background: #0b5cab;
    color: #ffffff;
    border-color: #0b5cab;
  }

  .secondary-button {
    background: #f8fafc;
  }

  .danger-button {
    border-color: #b42318;
    color: #b42318;
    background: #fff5f5;
  }

  .panel-summary {
    display: flex;
    justify-content: space-between;
    gap: 1rem;
    cursor: pointer;
    font-weight: 600;
  }

  .panel-summary::after {
    content: '▾';
    color: #667085;
    margin-left: auto;
    transition: transform 0.18s ease;
  }

  details:not([open]) > .panel-summary::after {
    transform: rotate(-90deg);
  }

  .panel-summary::-webkit-details-marker {
    display: none;
  }

  .status-message {
    margin-top: 1rem;
    color: #0b5cab;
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

  .error-message {
    margin-top: 0.75rem;
    color: #b42318;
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

  .btn-cancel {
    padding: 0.5rem 1rem;
    border-radius: 6px;
    border: 1px solid #cbd5e1;
    background: #ffffff;
    color: #1f2937;
    font-size: 0.875rem;
    font-weight: 500;
    cursor: pointer;
    transition: all 0.2s ease;
  }

  .btn-cancel:hover {
    background: #f3f4f6;
    border-color: #9ca3af;
  }

  .action-button-row {
    margin-top: 0.5rem;
    display: flex;
    justify-content: flex-end;
    gap: 0.5rem;
  }

  .action-button-row button {
    padding: 0.5rem 1rem;
    background: #0b5cab;
    color: #ffffff;
    border: 1px solid #0b5cab;
    border-radius: 6px;
    font-size: 0.875rem;
    font-weight: 500;
    cursor: pointer;
    transition: all 0.2s ease;
  }

  .action-button-row button:hover:not(:disabled) {
    background: #0a4a8a;
    border-color: #0a4a8a;
  }

  .import-form {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
  }
</style>
