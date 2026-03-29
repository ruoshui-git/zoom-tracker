<script lang="ts">
  import ConfirmDialog from '../common/ConfirmDialog.svelte';
  import SlideOverPanel from '../common/SlideOverPanel.svelte';
  import DataTable from '../common/DataTable.svelte';
  import type {
    AliasMappingPreviewRecord,
    ConfigImportPreviewResult,
  } from '../../lib/repository';
  import type { RosterPerson } from '../../lib/models';
  import {
    pickText,
    uiLanguage,
  } from '../../lib/i18n';
  import { buildPinyin } from '../../lib/name-utils';
  import { readTextFile } from '../../lib/file-transfer';
  import { toast } from '../../stores/toast';
  import {
    aliasMappingsQuery,
    commitConfigImportText,
    configDirtyStateQuery,
    deleteRosterPeopleByIds,
    exportRosterCsv,
    exportSelectedRosterCsv,
    meetingProfilesQuery,
    previewConfigImportText,
    rosterPeopleQuery,
    saveRosterPersonEntry,
  } from '../../lib/repository';

  type PreviewChange = ConfigImportPreviewResult['changes'][number];

  const rosterPeople = rosterPeopleQuery;
  const aliasMappings = aliasMappingsQuery;
  const meetingProfiles = meetingProfilesQuery;
  const dirtyState = configDirtyStateQuery;

  let rawText = $state('');
  let filename = $state('');
  let preview = $state<ConfigImportPreviewResult | null>(null);
  let isBusy = $state(false);
  let errorMessage = $state('');
  let statusMessage = $state('');

  let rosterIdFilter = $state('');
  let rosterCanonicalNameFilter = $state('');
  let rosterPinyinFilter = $state('');
  let rosterGroupFilter = $state('');
  let rosterActiveFilter = $state('');
  let selectedRosterIds = $state<number[]>([]);
  let editingRosterPerson = $state<RosterPerson | null>(null);
  let isRosterEditorOpen = $state(false);
  let rosterDraftCanonicalName = $state('');
  let rosterDraftPinyin = $state('');
  let rosterDraftGroup = $state('');
  let rosterDraftActive = $state(true);
  let pendingDeletePerson = $state<RosterPerson | null>(null);
  let pendingDeleteAliasCount = $state(0);
  let pendingBulkDeleteAliasCount = $state(0);
  let isSingleDeleteDialogOpen = $state(false);
  let isBulkDeleteDialogOpen = $state(false);
  
  // Bulk edit state
  let isBulkEditMode = $state(false);
  let isBulkEditOpen = $state(false);
  let bulkEditGroup = $state('');
  let bulkEditActive = $state<boolean | null>(null);

  // Import panel state
  let isRosterImportOpen = $state(false);
  let rosterFormError = $state('');
  let rosterFieldErrors = $state<Record<string, string>>({});
  let rosterTriedToSave = $state(false);

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  function invalidatePreview() {
    preview = null;
    errorMessage = '';
    statusMessage = '';
  }

  // Auto-generate pinyin when canonical name changes (only in create mode or when pinyin is empty)
  $effect(() => {
    if (rosterDraftCanonicalName.trim()) {
      // Only auto-generate if:
      // 1. We're in create mode (no editingRosterPerson), OR
      // 2. The pinyin field is empty
      if (!editingRosterPerson || !rosterDraftPinyin) {
        rosterDraftPinyin = buildPinyin(rosterDraftCanonicalName);
      }
    }
  });

  const aliasCountsByPersonId = $derived.by(() => {
    const counts = new Map<number, number>();
    for (const alias of $aliasMappings ?? []) {
      counts.set(alias.personId, (counts.get(alias.personId) ?? 0) + 1);
    }
    return counts;
  });

  const filteredRoster = $derived.by(() => {
    const idFilter = rosterIdFilter.trim().toLowerCase();
    const canonicalNameFilter = rosterCanonicalNameFilter.trim().toLowerCase();
    const pinyinFilter = rosterPinyinFilter.trim().toLowerCase();
    const groupFilter = rosterGroupFilter.trim().toLowerCase();
    const activeFilter = rosterActiveFilter.trim().toLowerCase();

    return [...($rosterPeople ?? [])]
      .sort((left, right) => left.personId - right.personId)
      .filter((person) => {
        const activeTokens = person.active
          ? 'yes true active 是 启用'
          : 'no false inactive 否 停用';
        return (
          (!idFilter || String(person.personId).includes(idFilter)) &&
          (!canonicalNameFilter ||
            person.canonicalName.toLowerCase().includes(canonicalNameFilter)) &&
          (!pinyinFilter ||
            person.pinyin.toLowerCase().includes(pinyinFilter)) &&
          (!groupFilter || person.group.toLowerCase().includes(groupFilter)) &&
          (!activeFilter || activeTokens.includes(activeFilter))
        );
      });
  });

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
      preview = null;
      statusMessage = t(
        '文件已载入，请先预览再确认导入。',
        'File loaded. Review the preview before confirming the import.'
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

  async function runPreview() {
    if (!rawText.trim()) {
      preview = null;
      errorMessage = t(
        '请先粘贴 roster.csv 内容或选择一个文件。',
        'Paste roster.csv content or choose a file first.'
      );
      statusMessage = '';
      return;
    }

    isBusy = true;
    errorMessage = '';
    statusMessage = '';

    try {
      preview = await previewConfigImportText({
        kind: 'roster',
        rawText,
      });
      statusMessage = t(
        '预览已生成。请核对变更，再确认导入。',
        'Preview generated. Review the changes, then confirm the import.'
      );
    } catch (error) {
      console.error(error);
      preview = null;
      errorMessage = `${t('预览失败：', 'Preview failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
    } finally {
      isBusy = false;
    }
  }

  async function commitImport() {
    if (!preview?.commitPlan) {
      errorMessage = t(
        '当前没有可确认提交的变更，请先运行预览。',
        'There are no reviewed changes to commit yet. Run preview first.'
      );
      statusMessage = '';
      return;
    }

    isBusy = true;
    errorMessage = '';
    statusMessage = '';

    try {
      const result = await commitConfigImportText({
        kind: 'roster',
        rawText,
        commitPlan: preview.commitPlan,
      });
      toast.success(t('花名册导入成功。', 'Roster imported successfully.'));
      isRosterImportOpen = false;
      preview = null;
      rawText = '';
      filename = '';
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

  function clearInput() {
    rawText = '';
    filename = '';
    invalidatePreview();
  }

  function getActionLabel(action: PreviewChange['action']) {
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

  function getActionClass(action: PreviewChange['action']) {
    return `action-${action}`;
  }

  function isAliasPreviewRecord(
    record: RosterPerson | AliasMappingPreviewRecord | null | undefined
  ): record is AliasMappingPreviewRecord {
    return Boolean(record && 'zoomName' in record);
  }

  function formatRecord(
    record: RosterPerson | AliasMappingPreviewRecord | null | undefined
  ) {
    if (!record) {
      return t('无', 'None');
    }

    if (isAliasPreviewRecord(record)) {
      return [
        `${t('用户名', 'Nickname')}: ${record.zoomName}`,
        `ID ${record.personId}`,
        record.canonicalName
          ? `${t('姓名', 'Canonical Name')}: ${record.canonicalName}`
          : '',
        record.notes ? `${t('备注', 'Notes')}: ${record.notes}` : '',
      ]
        .filter(Boolean)
        .join('\n');
    }

    return [
      `ID ${record.personId}`,
      record.canonicalName,
      record.pinyin ? `${t('拼音', 'Pinyin')}: ${record.pinyin}` : '',
      record.group
        ? `${t('分组', 'Group')}: ${record.group}`
        : t('分组: 空', 'Group: blank'),
      record.active ? t('启用', 'Active') : t('停用', 'Inactive'),
      record.provisional ? t('临时人员', 'Provisional') : '',
    ]
      .filter(Boolean)
      .join('\n');
  }

  function formatNotes(change: PreviewChange) {
    return change.notes.length === 0
      ? t('无', 'None')
      : change.notes.join('\n');
  }

  function isSelected(personId: number) {
    return selectedRosterIds.includes(personId);
  }

  function resetRosterEditor() {
    editingRosterPerson = null;
    isRosterEditorOpen = false;
    rosterDraftCanonicalName = '';
    rosterDraftPinyin = '';
    rosterDraftGroup = '';
    rosterDraftActive = true;
    rosterFormError = '';
    rosterFieldErrors = {};
    rosterTriedToSave = false;
  }

  function startEditingRoster(person: RosterPerson) {
    editingRosterPerson = person;
    rosterDraftCanonicalName = person.canonicalName;
    rosterDraftPinyin = person.pinyin;
    rosterDraftGroup = person.group;
    rosterDraftActive = person.active;
    isRosterEditorOpen = true;
  }

  async function saveRosterDraft() {
    rosterTriedToSave = true;
    rosterFormError = '';
    rosterFieldErrors = {};

    // Validate required fields
    const errors: Record<string, string> = {};
    if (!rosterDraftCanonicalName.trim()) {
      errors.canonicalName = t('姓名不能为空。', 'Canonical name cannot be empty.');
    }

    if (Object.keys(errors).length > 0) {
      rosterFieldErrors = errors;
      rosterFormError = t('请修正以下错误后再保存。', 'Please fix the following errors before saving.');
      return;
    }

    isBusy = true;

    try {
      await saveRosterPersonEntry({
        personId: editingRosterPerson?.personId ?? undefined,
        canonicalName: rosterDraftCanonicalName,
        pinyin: rosterDraftPinyin,
        group: rosterDraftGroup,
        active: rosterDraftActive,
      });
      toast.success(editingRosterPerson
        ? t('花名册已更新。', 'Roster row updated.')
        : t('花名册已添加。', 'Roster row added.'));
      resetRosterEditor();
    } catch (error) {
      console.error(error);
      rosterFormError = `${t('保存失败：', 'Save failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
    } finally {
      isBusy = false;
    }
  }

  function toggleSelection(personId: number, checked = false) {
    if (checked) {
      selectedRosterIds = [...new Set([...selectedRosterIds, personId])];
      return;
    }

    selectedRosterIds = selectedRosterIds.filter((id) => id !== personId);
  }

  function selectFilteredRoster() {
    selectedRosterIds = filteredRoster.map((person) => person.personId);
  }

  function clearSelection() {
    selectedRosterIds = [];
  }

  function openSingleDeleteDialog(person: RosterPerson) {
    pendingDeletePerson = person;
    pendingDeleteAliasCount = aliasCountsByPersonId.get(person.personId) ?? 0;
    isSingleDeleteDialogOpen = true;
  }

  function cancelSingleDelete() {
    pendingDeletePerson = null;
    pendingDeleteAliasCount = 0;
    isSingleDeleteDialogOpen = false;
  }

  async function confirmSingleDelete() {
    if (!pendingDeletePerson) {
      cancelSingleDelete();
      return;
    }

    isBusy = true;
    errorMessage = '';
    statusMessage = '';

    try {
      const personId = pendingDeletePerson.personId;
      const result = await deleteRosterPeopleByIds([personId]);
      selectedRosterIds = selectedRosterIds.filter((id) => id !== personId);
      if (editingRosterPerson?.personId === personId) {
        resetRosterEditor();
      }
      toast.success(t(
        `已删除 ${result.deletedRosterCount} 位花名册人员，并级联删除 ${result.deletedAliasCount} 条 Zoom 名称与实名匹配。`,
        `Deleted ${result.deletedRosterCount} roster person and cascaded ${result.deletedAliasCount} Zoom Name Matching row(s).`
      ));
    } catch (error) {
      console.error(error);
      toast.error(`${t('删除失败：', 'Delete failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`);
    } finally {
      isBusy = false;
      cancelSingleDelete();
    }
  }

  function openBulkDeleteDialog() {
    if (selectedRosterIds.length === 0) {
      return;
    }

    pendingBulkDeleteAliasCount = selectedRosterIds.reduce(
      (sum, personId) => sum + (aliasCountsByPersonId.get(personId) ?? 0),
      0
    );
    isBulkDeleteDialogOpen = true;
  }

  function cancelBulkDelete() {
    pendingBulkDeleteAliasCount = 0;
    isBulkDeleteDialogOpen = false;
  }

  async function confirmBulkDelete() {
    isBusy = true;
    errorMessage = '';
    statusMessage = '';

    try {
      const result = await deleteRosterPeopleByIds(selectedRosterIds);
      if (
        editingRosterPerson !== null &&
        selectedRosterIds.includes(editingRosterPerson.personId)
      ) {
        resetRosterEditor();
      }
      toast.success(t(
        `已删除 ${result.deletedRosterCount} 位花名册人员，并级联删除 ${result.deletedAliasCount} 条 Zoom 名称与实名匹配。`,
        `Deleted ${result.deletedRosterCount} roster people and cascaded ${result.deletedAliasCount} Zoom Name Matching row(s).`
      ));
      clearSelection();
    } catch (error) {
      console.error(error);
      toast.error(`${t('批量删除失败：', 'Bulk delete failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`);
    } finally {
      isBusy = false;
      cancelBulkDelete();
    }
  }

  function openBulkEditPanel() {
    if (selectedRosterIds.length === 0) {
      return;
    }
    bulkEditGroup = '';
    bulkEditActive = null;
    isBulkEditOpen = true;
  }

  function closeBulkEditPanel() {
    isBulkEditOpen = false;
    bulkEditGroup = '';
    bulkEditActive = null;
  }

  async function confirmBulkEdit() {
    isBusy = true;
    errorMessage = '';
    statusMessage = '';

    try {
      let updatedCount = 0;
      for (const personId of selectedRosterIds) {
        const person = $rosterPeople?.find((p) => p.personId === personId);
        if (!person) continue;

        const updates: any = {
          personId: person.personId,
          canonicalName: person.canonicalName,
          pinyin: person.pinyin,
          group: bulkEditGroup || person.group,
          active: bulkEditActive !== null ? bulkEditActive : person.active,
        };

        await saveRosterPersonEntry(updates);
        updatedCount++;
      }

      toast.success(t(
        `已批量更新 ${updatedCount} 位花名册人员。`,
        `Bulk updated ${updatedCount} roster people.`
      ));
      closeBulkEditPanel();
      clearSelection();
    } catch (error) {
      console.error(error);
      toast.error(`${t('批量更新失败：', 'Bulk update failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`);
    } finally {
      isBusy = false;
    }
  }
</script>

  {#snippet tableHeader()}
    <h2>{t('花名册', 'Roster')}</h2>
    <span class="dirty-indicator">
      {$dirtyState?.roster ? t('有未导出的本地修改', 'Local changes need export') : t('当前已同步', 'Currently synced')}
    </span>
  {/snippet}

  <DataTable
    header={tableHeader}
    items={filteredRoster}
    itemIdKey="personId"
    bulkMode={isBulkEditMode || selectedRosterIds.length > 0}
    selectedIds={new Set(selectedRosterIds)}
    clickableRows={true}
    showFilterRow={true}
    showBulkModeToggle={true}
    showCountBadge={true}
    totalCount={$rosterPeople?.length ?? 0}
    countLabel="条记录"
    countLabelEn="records"
    importAction={{
      label: '导入花名册',
      labelEn: 'Import Roster',
      onClick: () => { isRosterImportOpen = true; }
    }}
    exportAction={{
      label: '导出全部',
      labelEn: 'Export All',
      onClick: async () => {
        try {
          await exportRosterCsv();
          toast.success(t('花名册已导出。', 'Roster exported.'));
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
          await exportSelectedRosterCsv(selectedIds as number[]);
          toast.success(t('已导出选中项。', 'Selected items exported.'));
        } catch (error) {
          toast.error(t('导出失败。', 'Export failed.'));
        }
      },
      disabled: (ids) => ids.length === 0,
    }}
    onBulkModeToggle={() => { isBulkEditMode = true; }}
    bulkActions={isBulkEditMode || selectedRosterIds.length > 0 ? {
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
    onRowClick={(person) => startEditingRoster(person)}
    columns={[
      {
        key: 'personId',
        title: t('ID', 'ID'),
        width: '60px',
        filterable: true,
        filterPlaceholder: t('筛选 ID', 'Filter ID'),
      },
      {
        key: 'canonicalName',
        title: t('姓名', 'Canonical Name'),
        filterable: true,
        filterPlaceholder: t('筛选姓名', 'Filter name'),
      },
      {
        key: 'pinyin',
        title: t('拼音', 'Pinyin'),
        filterable: true,
        filterPlaceholder: t('筛选拼音', 'Filter pinyin'),
      },
      {
        key: 'group',
        title: t('分组', 'Group'),
        filterable: true,
        filterPlaceholder: t('筛选分组', 'Filter group'),
      },
      {
        key: 'active',
        title: t('启用', 'Active'),
        width: '80px',
        filterable: true,
        filterPlaceholder: t('是/否', 'yes/no'),
      },
    ]}
    onBulkSelect={(person, checked) => toggleSelection(person.personId, checked)}
    onSelectAll={(checked) => {
      if (checked) {
        selectFilteredRoster();
      } else {
        clearSelection();
        isBulkEditMode = false;
      }
    }}
    onFilterChange={(key, value) => {
      if (key === 'personId') rosterIdFilter = value;
      else if (key === 'canonicalName') rosterCanonicalNameFilter = value;
      else if (key === 'pinyin') rosterPinyinFilter = value;
      else if (key === 'group') rosterGroupFilter = value;
      else if (key === 'active') rosterActiveFilter = value;
    }}
    emptyMessage={t(
      '当前筛选条件下没有花名册记录。若系统为空，导出时仍会生成只有表头的 CSV。',
      'No roster rows match the current filters. If the system is empty, export will still generate a CSV with headers only.'
    )}
    showAddButton={true}
    onAdd={() => {
      editingRosterPerson = null;
      rosterDraftCanonicalName = '';
      rosterDraftPinyin = '';
      rosterDraftGroup = '';
      rosterDraftActive = true;
      isRosterEditorOpen = true;
    }}
    addButtonText={t('添加人员', 'Add Person')}
    actions={(person) => {
      return `<button type="button" onclick={() => startEditingRoster(person)} disabled={isBusy}>${t('编辑', 'Edit')}</button><button type="button" class="danger-button" onclick={() => openSingleDeleteDialog(person)} disabled={isBusy}>${t('删除', 'Delete')}</button>`;
    }}
  >
  </DataTable>

<SlideOverPanel
  isOpen={isRosterEditorOpen}
  title={editingRosterPerson ? t('编辑花名册人员', 'Edit Roster Person') : t('添加花名册人员', 'Add Roster Person')}
  onClose={resetRosterEditor}
>
  <div class="editor-form">
    <div class="form-header">
      <h3>{editingRosterPerson ? t('基本信息', 'Basic Information') : t('新增人员', 'Add Person')}</h3>
      <p class="form-note">
        {editingRosterPerson
          ? t('修改花名册人员的详细信息。', 'Edit detailed information for roster person.')
          : t('创建新的花名册人员。', 'Create a new roster person.')}
      </p>
    </div>

    <div class="form-grid">
      {#if editingRosterPerson}
        <div class="form-field">
          <label>
            <span class="field-label">{t('ID', 'ID')}</span>
            <input
              type="text"
              value={editingRosterPerson.personId}
              disabled
              class="disabled-input"
            />
          </label>
        </div>
      {/if}

      <div class="form-field full-width">
        <label>
          <span class="field-label">{t('姓名', 'Canonical Name')} *</span>
          <input
            bind:value={rosterDraftCanonicalName}
            type="text"
            disabled={isBusy}
            placeholder={t('姓名', 'Canonical Name')}
            required
            class:error={rosterTriedToSave && rosterFieldErrors.canonicalName}
          />
        </label>
        {#if rosterTriedToSave && rosterFieldErrors.canonicalName}
          <p class="field-error">{rosterFieldErrors.canonicalName}</p>
        {/if}
      </div>

      <div class="form-field">
        <label>
          <span class="field-label">{t('拼音', 'Pinyin')}</span>
          <input
            bind:value={rosterDraftPinyin}
            type="text"
            disabled={isBusy}
            placeholder={t('空白时自动生成', 'Auto-generate if blank')}
          />
        </label>
      </div>

      <div class="form-field">
        <label>
          <span class="field-label">{t('分组', 'Group')}</span>
          <input
            bind:value={rosterDraftGroup}
            type="text"
            disabled={isBusy}
            placeholder={t('分组', 'Group')}
          />
        </label>
      </div>

      <div class="form-field full-width">
        <label class="checkbox-field">
          <input
            bind:checked={rosterDraftActive}
            type="checkbox"
            disabled={isBusy}
          />
          <span class="checkbox-label">{rosterDraftActive ? t('启用', 'Active') : t('停用', 'Inactive')}</span>
        </label>
      </div>
    </div>

    {#if rosterFormError}
      <p class="form-error">{rosterFormError}</p>
    {/if}

    <div class="form-actions">
        <button
          type="button"
          class="btn-delete"
          onclick={() => {
            if (editingRosterPerson) {
              openSingleDeleteDialog(editingRosterPerson);
              resetRosterEditor();
            }
          }}
          disabled={isBusy}
        >
          {t('删除', 'Delete')}
        </button>
        <button
          type="button"
          class="btn-cancel"
          onclick={resetRosterEditor}
          disabled={isBusy}
        >
          {t('取消', 'Cancel')}
        </button>
        <button
          type="button"
          class="btn-primary"
          onclick={saveRosterDraft}
          disabled={isBusy}
        >
          {t('保存', 'Save')}
        </button>
      </div>
    </div>
</SlideOverPanel>

<SlideOverPanel
  isOpen={isBulkEditOpen}
  title={t('批量编辑花名册', 'Bulk Edit Roster')}
  onClose={closeBulkEditPanel}
>
  <div class="editor-form">
    <div class="form-header">
      <h3>{t('批量更新字段', 'Bulk Update Fields')}</h3>
      <p class="form-note">
        {t('留空的字段将保持原值不变。', 'Leave fields blank to keep original values.')}
      </p>
    </div>

    <div class="form-grid">
      <div class="form-field">
        <label>
          <span class="field-label">{t('分组', 'Group')}</span>
          <input
            bind:value={bulkEditGroup}
            type="text"
            disabled={isBusy}
            placeholder={t('留空保持原值', 'Leave blank to keep original')}
          />
        </label>
      </div>

      <div class="form-field full-width">
        <label>
          <span class="field-label">{t('启用状态', 'Active Status')}</span>
          <select
            bind:value={bulkEditActive}
            disabled={isBusy}
          >
            <option value="">{t('留空保持原值', 'Leave blank to keep original')}</option>
            <option value="true">{t('启用', 'Active')}</option>
            <option value="false">{t('停用', 'Inactive')}</option>
          </select>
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
        {t('确认更新', 'Confirm Update')}
      </button>
    </div>
  </div>
</SlideOverPanel>

<SlideOverPanel
  isOpen={isRosterImportOpen}
  title={t('roster.csv 导入', 'roster.csv Import')}
  onClose={() => { isRosterImportOpen = false; }}
>
  <div class="import-form">
    <div class="form-header">
      <h3>{t('导入说明', 'Import Instructions')}</h3>
      <p class="form-note">
        {t(
          '支持文件上传和原始文本粘贴，但都必须先预览，再确认导入。',
          'Supports file upload and raw-text paste, but both must go through preview before confirm.'
        )}
      </p>
    </div>

    <ul class="rule-list">
      <li>
        {t(
          '支持表头：id、canonicalName/姓名、pinyin/拼音、group/分组、active/启用、delete/删除。',
          'Supported headers: id, canonicalName/姓名, pinyin/拼音, group/分组,  active/启用, delete/删除.'
        )}
      </li>
      <li>
        {t(
          '更新时空白的可选列表表示"保持原值"。没有 id 时必须提供 canonicalName/姓名。',
          'For updates, blank optional cells mean "keep existing value." canonicalName/姓名 is required when id is missing.'
        )}
      </li>
      <li>
        {t(
          '删除行必须带 id。删除时会级联删除相关的 Zoom 名称与实名匹配。',
          'Delete rows must include id. Deleting a person also cascades related Zoom Name Matching rows.'
        )}
      </li>
    </ul>

    <div class="control-grid">
      <label>
        {t('选择 roster.csv', 'Choose roster.csv')}
        <input
          type="file"
          accept=".csv,text/csv"
          onchange={(event) =>
            handleFileChange((event.currentTarget as HTMLInputElement).files)}
        />
      </label>

      <label>
        {t('文件名', 'Filename')}
        <input
          bind:value={filename}
          type="text"
          placeholder={t(
            '可选，用于记录导入来源',
            'Optional, used to record import source'
          )}
          oninput={invalidatePreview}
        />
      </label>
    </div>

    <label class="text-block">
      {t('CSV 原始文本', 'Raw CSV Text')}
      <textarea
        bind:value={rawText}
        rows="10"
        placeholder={t(
          '把 roster.csv 内容粘贴到这里，或从上方选择文件。',
          'Paste roster.csv contents here, or choose a file above.'
        )}
        oninput={invalidatePreview}
      ></textarea>
    </label>

    <div class="button-row">
      <button
        type="button"
        class="primary-button"
        onclick={runPreview}
        disabled={isBusy || !rawText.trim()}
      >
        {t('预览变更', 'Preview Changes')}
      </button>
      <button
        type="button"
        class="secondary-button"
        onclick={clearInput}
        disabled={isBusy || (!rawText && !filename && !preview)}
      >
        {t('清空输入', 'Clear Input')}
      </button>
      {#if preview}
        <button
          type="button"
          class="confirm-button"
          onclick={commitImport}
          disabled={isBusy || !preview.commitPlan}
        >
          {t('确认导入', 'Confirm Import')}
        </button>
      {/if}
    </div>

    {#if preview}
      <div class="summary-grid compact">
        <article class="summary-card">
          <strong>{t('总行数', 'Total Rows')}</strong><span
            >{preview.summary.totalRows}</span
          >
        </article>
        <article class="summary-card good">
          <strong>{t('新增', 'Adds')}</strong><span
            >{preview.summary.addCount}</span
          >
        </article>
        <article class="summary-card good">
          <strong>{t('更新', 'Updates')}</strong><span
            >{preview.summary.updateCount}</span
          >
        </article>
        <article class="summary-card warn">
          <strong>{t('删除', 'Deletes')}</strong><span
            >{preview.summary.deleteCount}</span
          >
        </article>
        <article class="summary-card alert">
          <strong>{t('拒绝', 'Rejected')}</strong><span
            >{preview.summary.rejectCount}</span
          >
        </article>
        <article class="summary-card">
          <strong>{t('预警', 'Warnings')}</strong><span
            >{preview.summary.warningCount}</span
          >
        </article>
      </div>

      {#if preview.warnings.length > 0}
        <ul class="warning-list">
          {#each preview.warnings as warning}
            <li>{warning}</li>
          {/each}
        </ul>
      {/if}

      <div class="table-wrap preview-table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">{t('行', 'Row')}</th>
              <th scope="col">{t('动作', 'Action')}</th>
              <th scope="col">{t('ID', 'ID')}</th>
              <th scope="col">{t('当前数据', 'Current')}</th>
              <th scope="col">{t('导入后', 'After Import')}</th>
              <th scope="col">{t('备注', 'Notes')}</th>
            </tr>
          </thead>
          <tbody>
            {#if preview.changes.length > 0}
              {#each preview.changes as change}
                <tr class={`preview-row ${getActionClass(change.action)}`}>
                  <td>{change.rowIndex}</td>
                  <td
                    ><span
                      class={`action-pill ${getActionClass(change.action)}`}
                      >{getActionLabel(change.action)}</span
                    ></td
                  >
                  <td>{change.personId ?? '—'}</td>
                  <td
                    ><div class="record-text">
                      {formatRecord(change.before ?? null)}
                    </div></td
                  >
                  <td
                    ><div class="record-text">
                      {formatRecord(change.after ?? null)}
                    </div></td
                  >
                  <td>
                    <div class="record-text">{formatNotes(change)}</div>
                    {#if 'aliasImpactCount' in change && change.aliasImpactCount}
                      <div class="cell-note">
                        {t('匹配影响', 'Matching impact')}: {change.aliasImpactCount}
                      </div>
                    {/if}
                  </td>
                </tr>
              {/each}
            {:else}
              <tr>
                <td colspan="6" class="empty-cell">
                  {t(
                    '当前预览没有可显示的行。',
                    'There are no preview rows to display.'
                  )}
                </td>
              </tr>
            {/if}
          </tbody>
        </table>
      </div>
    {/if}
  </div>
</SlideOverPanel>

<ConfirmDialog
  isOpen={isSingleDeleteDialogOpen}
  title={t('删除花名册人员', 'Delete Roster Person')}
  message={t(
    `确定要删除 "${pendingDeletePerson?.canonicalName ?? ''}"（ID ${pendingDeletePerson?.personId ?? '—'}）吗？这会同时删除 ${pendingDeleteAliasCount} 条相关的 Zoom 名称与实名匹配。`,
    `Are you sure you want to delete "${pendingDeletePerson?.canonicalName ?? ''}" (ID ${pendingDeletePerson?.personId ?? '—'})? This will also delete ${pendingDeleteAliasCount} related Zoom Name Matching row(s).`
  )}
  confirmText={t('删除', 'Delete')}
  cancelText={t('取消', 'Cancel')}
  isDestructive={true}
  onConfirm={confirmSingleDelete}
  onCancel={cancelSingleDelete}
/>

<ConfirmDialog
  isOpen={isBulkDeleteDialogOpen}
  title={t('批量删除花名册人员', 'Bulk Delete Roster People')}
  message={t(
    `确定要删除选中的 ${selectedRosterIds.length} 位花名册人员吗？这会同时删除 ${pendingBulkDeleteAliasCount} 条相关的 Zoom 名称与实名匹配。`,
    `Are you sure you want to delete the selected ${selectedRosterIds.length} roster people? This will also delete ${pendingBulkDeleteAliasCount} related Zoom Name Matching row(s).`
  )}
  confirmText={t('删除', 'Delete')}
  cancelText={t('取消', 'Cancel')}
  isDestructive={true}
  onConfirm={confirmBulkDelete}
  onCancel={cancelBulkDelete}
/>

<style>
  .subpanel-header,
  .button-row,
  .bundle-row,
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
  }

  .selection-count {
    display: inline-flex;
    align-items: center;
    min-height: 1.75rem;
    color: var(--haven-primary);
    font-size: 0.875rem;
    font-weight: 600;
    padding: 0 0.65rem;
    border-radius: var(--haven-radius-pill);
    background: var(--haven-primary-tint);
  }

  .dirty-indicator {
    font-size: 0.85rem;
    font-weight: 500;
    color: var(--haven-warning);
  }

  .count-badge {
    display: inline-flex;
    align-items: center;
    font-size: 0.85rem;
    color: var(--haven-primary);
    padding: 0.2rem 0.55rem;
    border-radius: var(--haven-radius-pill);
    background: var(--haven-primary-tint);
  }

  .route-chip {
    padding: 0.2rem 0.55rem;
    border-radius: var(--haven-radius-pill);
    background: var(--haven-primary-wash);
    color: var(--haven-primary);
    font-size: 0.85rem;
  }

  .subpanel {
    margin-top: 1rem;
    padding: 1rem;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    background: var(--haven-bg);
    box-shadow: var(--haven-shadow-sm);
    color: var(--haven-text);
  }

  .summary-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
    gap: 0.75rem;
    margin-top: 1rem;
  }

  .summary-grid.compact {
    grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  }

  .summary-card {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
    padding: 0.8rem;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    background: var(--haven-surface);
  }

  .summary-card.good {
    border-color: var(--haven-success-border);
    background: var(--haven-success-bg);
  }

  .summary-card.warn {
    border-color: var(--haven-warning-border);
    background: var(--haven-warning-bg);
  }

  .summary-card.alert {
    border-color: var(--haven-danger-border);
    background: var(--haven-danger-bg);
  }

  .panel-note {
    color: var(--haven-text-muted);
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

  .checkbox-row {
    flex-direction: row;
    align-items: center;
  }

  .rule-list,
  .warning-list,
  .file-list {
    margin: 0.85rem 0 0;
    padding-left: 1.2rem;
  }

  .rule-list {
    color: var(--haven-text-secondary);
  }

  .warning-list {
    color: var(--haven-warning);
  }

  textarea,
  input,
  select,
  button {
    color: var(--haven-text);
    background: var(--haven-bg);
    border: 1.5px solid var(--haven-border);
    border-radius: var(--haven-radius);
    font-size: var(--haven-font-body-sm);
  }

  textarea {
    resize: vertical;
  }

  textarea,
  input,
  select {
    padding: 10px 14px;
  }

  textarea:focus,
  input:focus,
  select:focus {
    outline: none;
    border-color: var(--haven-primary);
    box-shadow: 0 0 0 3px rgba(30, 58, 95, 0.12);
  }

  button {
    padding: 10px 20px;
    font-weight: 600;
    cursor: pointer;
    transition: all var(--haven-transition);
  }

  button:disabled {
    opacity: 0.45;
    cursor: not-allowed;
    pointer-events: none;
  }

  .button-row,
  .bundle-row,
  .selection-row {
    margin-bottom: 0.75rem;
    align-items: center;
  }

  .primary-button {
    background: var(--haven-primary);
    color: var(--haven-bg);
    border-color: var(--haven-primary);
  }

  .confirm-button {
    background: var(--haven-success);
    color: var(--haven-bg);
    border-color: var(--haven-success);
  }

  .secondary-button {
    background: var(--haven-bg);
    color: var(--haven-text-secondary);
    border-color: var(--haven-border);
  }

  .danger-button {
    border-color: var(--haven-danger);
    color: var(--haven-danger);
    background: var(--haven-bg);
  }

  .table-wrap {
    margin-top: 1rem;
    overflow: auto;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    box-shadow: var(--haven-shadow-sm);
  }

  .preview-table-wrap,
  .roster-table-wrap {
    max-height: 30rem;
  }

  table {
    width: 100%;
    min-width: 760px;
    border-collapse: collapse;
    background: var(--haven-bg);
    color: var(--haven-text);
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
    background: var(--haven-danger-bg);
  }

  .preview-row.action-reject {
    background: var(--haven-surface);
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
    background: var(--haven-danger-bg);
    color: var(--haven-danger);
  }

  .action-pill.action-reject {
    background: var(--haven-surface);
    color: var(--haven-text-muted);
  }

  .record-text {
    white-space: pre-line;
    color: var(--haven-text-secondary);
  }

  .cell-note,
  .confirm-hint,
  .empty-cell {
    color: var(--haven-text-muted);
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
    color: var(--haven-text-muted);
    margin-left: auto;
    transition: transform 0.18s ease;
  }

  .panel-summary::-webkit-details-marker {
    display: none;
  }

  .action-cell {
    display: flex;
    gap: 0.5rem;
    flex-wrap: wrap;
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
    font-size: 0.9375rem;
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
    font-size: 0.9375rem;
    font-weight: 600;
    color: var(--haven-text-secondary);
  }

  .field-hint {
    font-size: 0.8125rem;
    color: var(--haven-text-muted);
    font-style: italic;
    margin-top: 0.25rem;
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

  .disabled-input {
    background: var(--haven-surface);
    color: var(--haven-text-muted);
    cursor: not-allowed;
  }

  /* Increase input font size */
  .form-field input {
    font-size: 1rem;
    padding: 0.5rem 0.625rem;
  }

  .form-field input.error {
    border-color: var(--haven-danger);
    background: var(--haven-danger-bg);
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

  .form-actions {
    display: flex;
    gap: 0.75rem;
    justify-content: flex-end;
    padding-top: 1rem;
    border-top: 1px solid var(--haven-border);
  }

  .btn-primary {
    padding: 0.5rem 1rem;
    border-radius: var(--haven-radius);
    border: 1px solid var(--haven-primary);
    background: var(--haven-primary);
    color: var(--haven-bg);
    font-size: 0.875rem;
    font-weight: 600;
    cursor: pointer;
    transition: all var(--haven-transition);
  }

  .btn-primary:hover:not(:disabled) {
    background: var(--haven-primary-hover);
    border-color: var(--haven-primary-hover);
  }

  .btn-primary:disabled {
    background: var(--haven-primary);
    border-color: var(--haven-primary);
    cursor: not-allowed;
    opacity: 0.45;
  }

  .btn-cancel {
    padding: 0.5rem 1rem;
    border-radius: var(--haven-radius);
    border: 1px solid var(--haven-border);
    background: var(--haven-bg);
    color: var(--haven-text-secondary);
    font-size: 0.875rem;
    font-weight: 600;
    cursor: pointer;
    transition: all var(--haven-transition);
  }

  .btn-cancel:hover {
    background: var(--haven-primary-wash);
    border-color: var(--haven-primary);
    color: var(--haven-primary);
  }

  .btn-delete {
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

  .btn-delete:hover {
    background: var(--haven-danger);
    color: var(--haven-bg);
    border-color: var(--haven-danger);
  }

  .editing-row {
    background: var(--haven-primary-wash);
  }

  .inline-editor-row td {
    background: var(--haven-primary-wash);
  }

  .inline-editor-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: 0.75rem;
    align-items: center;
  }

  .inline-toggle {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    min-height: 2.5rem;
  }

  .import-button-row {
    margin-top: 1rem;
    display: flex;
    justify-content: flex-end;
  }

  .action-button-row {
    margin-top: 0.5rem;
    display: flex;
    justify-content: flex-end;
    gap: 0.5rem;
  }

  .import-form {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
  }

  .import-form .rule-list {
    margin: 0;
    padding-left: 1.2rem;
    color: var(--haven-text-secondary);
  }

  .import-form .preview-table-wrap {
    max-height: 32rem;
  }
</style>
