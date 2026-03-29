<script lang="ts">
  import { DateTime } from 'luxon';
  import ConfirmDialog from '../common/ConfirmDialog.svelte';
  import SlideOverPanel from '../common/SlideOverPanel.svelte';
  import DataTable from '../common/DataTable.svelte';
  import type {
    AliasImportCommitPlan,
    AliasImportPreviewChange,
    AliasMappingPreviewRecord,
    ConfigImportPreviewResult,
  } from '../../lib/repository';
  import type { AliasMapping } from '../../lib/models';
  import { pickText, uiLanguage } from '../../lib/i18n';
  import { readTextFile } from '../../lib/file-transfer';
  import { toast } from '../../stores/toast';
  import {
    aliasMappingsQuery,
    commitConfigImportText,
    configDirtyStateQuery,
    deleteAliasMappingEntries,
    deleteAliasMappingEntry,
    exportAliasCsv,
    exportSelectedAliasCsv,
    previewConfigImportText,
    rosterPeopleQuery,
    saveAliasMappingEntry,
  } from '../../lib/repository';

  const aliasMappings = aliasMappingsQuery;
  const rosterPeople = rosterPeopleQuery;
  const dirtyState = configDirtyStateQuery;

  let rawText = $state('');
  let filename = $state('');
  let preview = $state<
    | (ConfigImportPreviewResult & {
        kind: 'aliases';
        changes: AliasImportPreviewChange[];
        commitPlan?: AliasImportCommitPlan;
      })
    | null
  >(null);
  let isBusy = $state(false);
  let errorMessage = $state('');
  let statusMessage = $state('');

  let zoomNameFilter = $state('');
  let personIdFilter = $state('');
  let canonicalNameFilter = $state('');
  let notesFilter = $state('');

  let selectedAliasIds = $state<number[]>([]);
  let pendingDeleteAlias = $state<AliasMapping | null>(null);
  let isSingleDeleteDialogOpen = $state(false);
  let isBulkDeleteDialogOpen = $state(false);

  let editingAlias = $state<AliasMapping | null>(null);
  let isAliasEditorOpen = $state(false);
  let aliasDraftZoomName = $state('');
  let aliasDraftPersonId = $state('');
  let aliasDraftNotes = $state('');
  let aliasDraftPersonSearch = $state('');
  let showPersonSuggestions = $state(false);
  let personSelectionError = $state('');
  let aliasFormError = $state('');
  let aliasFieldErrors = $state<Record<string, string>>({});
  let aliasTriedToSave = $state(false);

  // Bulk edit state
  let isBulkEditMode = $state(false);
  let isBulkEditOpen = $state(false);
  let bulkEditPersonId = $state('');
  let bulkEditNotes = $state('');

  // Import panel state
  let isAliasImportOpen = $state(false);

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  function invalidatePreview() {
    preview = null;
    errorMessage = '';
    statusMessage = '';
  }

  const personNameById = $derived.by(() => {
    const map = new Map<number, string>();
    for (const person of $rosterPeople ?? []) {
      map.set(person.personId, person.canonicalName);
    }
    return map;
  });

  const personSuggestions = $derived.by(() => {
    if (!aliasDraftPersonSearch.trim()) {
      return $rosterPeople ?? [];
    }
    const search = aliasDraftPersonSearch.toLowerCase();
    return ($rosterPeople ?? []).filter((person) => {
      return (
        String(person.personId).includes(search) ||
        person.canonicalName.toLowerCase().includes(search) ||
        person.pinyin.toLowerCase().includes(search)
      );
    });
  });

  const filteredAliases = $derived.by(() => {
    const normalizedZoomName = zoomNameFilter.trim().toLowerCase();
    const normalizedPersonId = personIdFilter.trim().toLowerCase();
    const normalizedCanonicalName = canonicalNameFilter.trim().toLowerCase();
    const normalizedNotes = notesFilter.trim().toLowerCase();

    return [...($aliasMappings ?? [])]
      .sort((left, right) => {
        if (left.personId !== right.personId) {
          return left.personId - right.personId;
        }
        return left.zoomName.localeCompare(right.zoomName, 'zh-CN');
      })
      .filter((alias) => {
        const canonicalName = personNameById.get(alias.personId) ?? '';
        const lastUsedLabel = alias.lastUsedAt ?? '';
        return (
          (!normalizedZoomName ||
            alias.zoomName.toLowerCase().includes(normalizedZoomName)) &&
          (!normalizedPersonId ||
            String(alias.personId).includes(normalizedPersonId)) &&
          (!normalizedCanonicalName ||
            canonicalName.toLowerCase().includes(normalizedCanonicalName)) &&
          (!normalizedNotes ||
            alias.notes.toLowerCase().includes(normalizedNotes) ||
            lastUsedLabel.toLowerCase().includes(normalizedNotes))
        );
      });
  });

  function formatTime(value?: string) {
    if (!value) {
      return t('未使用', 'Unused');
    }
    return DateTime.fromISO(value).toFormat('yyyy-LL-dd HH:mm:ss');
  }

  function getRosterName(personId: number) {
    return personNameById.get(personId) ?? t('未知人员', 'Unknown person');
  }

  function toggleSelection(id?: number, checked = false) {
    if (typeof id !== 'number') {
      return;
    }

    if (checked) {
      selectedAliasIds = [...new Set([...selectedAliasIds, id])];
      return;
    }

    selectedAliasIds = selectedAliasIds.filter((value) => value !== id);
  }

  function selectFilteredRows() {
    selectedAliasIds = filteredAliases
      .map((alias) => alias.id)
      .filter((id): id is number => typeof id === 'number');
  }

  function clearSelection() {
    selectedAliasIds = [];
  }

  function resetAliasEditor() {
    editingAlias = null;
    isAliasEditorOpen = false;
    aliasDraftZoomName = '';
    aliasDraftPersonId = '';
    aliasDraftNotes = '';
    aliasDraftPersonSearch = '';
    showPersonSuggestions = false;
    aliasFormError = '';
    aliasFieldErrors = {};
    aliasTriedToSave = false;
  }

  function startEditingAlias(alias: AliasMapping) {
    editingAlias = alias;
    aliasDraftZoomName = alias.zoomName;
    aliasDraftPersonId = String(alias.personId);
    aliasDraftNotes = alias.notes;
    const person = $rosterPeople?.find((p) => p.personId === alias.personId);
    aliasDraftPersonSearch = person ? `${person.personId} · ${person.canonicalName}` : '';
    isAliasEditorOpen = true;
  }

  async function saveAliasDraft() {
    aliasTriedToSave = true;
    aliasFormError = '';
    aliasFieldErrors = {};
    personSelectionError = '';

    // Validate required fields
    const errors: Record<string, string> = {};
    if (!aliasDraftZoomName.trim()) {
      errors.zoomName = t('Zoom 用户名不能为空。', 'Zoom nickname cannot be empty.');
    }

    if (!aliasDraftPersonId) {
      errors.personId = t('请选择对应人员。', 'Please select a roster person.');
    }

    if (Object.keys(errors).length > 0) {
      aliasFieldErrors = errors;
      aliasFormError = t('请修正以下错误后再保存。', 'Please fix the following errors before saving.');
      return;
    }

    isBusy = true;

    try {
      await saveAliasMappingEntry({
        id: editingAlias?.id ?? undefined,
        zoomName: aliasDraftZoomName,
        personId: Number(aliasDraftPersonId),
        notes: aliasDraftNotes,
      });
      toast.success(
        editingAlias === null
          ? t('已新增 Zoom 名称与实名匹配。', 'Zoom Name Matching row added.')
          : t(
              '已更新 Zoom 名称与实名匹配。',
              'Zoom Name Matching row updated.'
            )
      );
      resetAliasEditor();
    } catch (error) {
      console.error(error);
      aliasFormError = `${t('保存失败：', 'Save failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
    } finally {
      isBusy = false;
    }
  }

  function openBulkEditPanel() {
    if (selectedAliasIds.length === 0) {
      return;
    }
    bulkEditPersonId = '';
    bulkEditNotes = '';
    isBulkEditOpen = true;
  }

  function closeBulkEditPanel() {
    isBulkEditOpen = false;
    bulkEditPersonId = '';
    bulkEditNotes = '';
  }

  async function confirmBulkEdit() {
    isBusy = true;
    errorMessage = '';

    try {
      let updatedCount = 0;
      for (const aliasId of selectedAliasIds) {
        const alias = $aliasMappings?.find((a) => a.id === aliasId);
        if (!alias) continue;

        const updates: any = {
          id: alias.id,
          zoomName: alias.zoomName,
          personId: bulkEditPersonId ? Number(bulkEditPersonId) : alias.personId,
          notes: bulkEditNotes || alias.notes,
        };

        await saveAliasMappingEntry(updates);
        updatedCount++;
      }

      toast.success(t(
        `已批量更新 ${updatedCount} 条 Zoom 名称与实名匹配。`,
        `Bulk updated ${updatedCount} Zoom Name Matching row(s).`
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


  async function handleFileChange(files: FileList | null) {
    const file = files?.[0];
    if (!file) {
      return;
    }

    isBusy = true;
    errorMessage = '';

    try {
      filename = file.name;
      rawText = await readTextFile(file);
      preview = null;
      toast.info(t(
        '文件已载入，请先预览再确认导入。',
        'File loaded. Preview the changes before confirming the import.'
      ));
    } catch (error) {
      console.error(error);
      toast.error(`${t('读取文件失败：', 'Failed to read file: ')}${
        error instanceof Error ? error.message : String(error)
      }`);
    } finally {
      isBusy = false;
    }
  }

  async function runPreview() {
    if (!rawText.trim()) {
      preview = null;
      toast.error(t(
        '请先粘贴 zoom-name-matching.csv 内容或选择一个文件。',
        'Paste zoom-name-matching.csv content or choose a file first.'
      ));
      return;
    }

    isBusy = true;
    errorMessage = '';

    try {
      const result = await previewConfigImportText({
        kind: 'aliases',
        rawText,
      });
      if (result.kind !== 'aliases') {
        throw new Error('Unexpected preview result type.');
      }
      preview = result as typeof preview;
      toast.success(t(
        '预览已生成。请核对变更，再确认导入。',
        'Preview generated. Review the changes, then confirm the import.'
      ));
    } catch (error) {
      console.error(error);
      preview = null;
      toast.error(`${t('预览失败：', 'Preview failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`);
    } finally {
      isBusy = false;
    }
  }

  async function commitImport() {
    if (!preview?.commitPlan) {
      toast.error(t(
        '当前没有可确认提交的变更，请先运行预览。',
        'There are no reviewed changes to commit yet. Run preview first.'
      ));
      return;
    }

    isBusy = true;
    errorMessage = '';

    try {
      const result = await commitConfigImportText({
        kind: 'aliases',
        rawText,
        commitPlan: preview.commitPlan,
      });
      toast.success(t('名称匹配导入成功。', 'Name matching imported successfully.'));
      isAliasImportOpen = false;
      preview = null;
      rawText = '';
      filename = '';
    } catch (error) {
      console.error(error);
      toast.error(`${t('导入失败：', 'Import failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`);
    } finally {
      isBusy = false;
    }
  }

  function clearInput() {
    rawText = '';
    filename = '';
    invalidatePreview();
  }


  function cancelSingleDelete() {
    pendingDeleteAlias = null;
    isSingleDeleteDialogOpen = false;
  }

  async function confirmSingleDelete() {
    if (pendingDeleteAlias?.id === undefined) {
      cancelSingleDelete();
      return;
    }

    isBusy = true;
    errorMessage = '';

    try {
      await deleteAliasMappingEntry(pendingDeleteAlias.id);
      selectedAliasIds = selectedAliasIds.filter(
        (id) => id !== pendingDeleteAlias?.id
      );
      toast.success(t(
        '已删除 Zoom 名称与实名匹配。',
        'Zoom Name Matching row deleted.'
      ));
      if (editingAlias?.id === pendingDeleteAlias.id) {
        resetAliasEditor();
      }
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
    if (selectedAliasIds.length === 0) {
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

    try {
      const deletedCount = await deleteAliasMappingEntries(selectedAliasIds);
      toast.success(t(
        `已删除 ${deletedCount} 条 Zoom 名称与实名匹配。`,
        `Deleted ${deletedCount} Zoom Name Matching row(s).`
      ));
      if (
        editingAlias !== null &&
        editingAlias.id !== undefined &&
        selectedAliasIds.includes(editingAlias.id)
      ) {
        resetAliasEditor();
      }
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

  function getActionLabel(action: AliasImportPreviewChange['action']) {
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

  function getActionClass(action: AliasImportPreviewChange['action']) {
    return `action-${action}`;
  }

  function formatPreviewRecord(
    record: AliasMappingPreviewRecord | null | undefined
  ) {
    if (!record) {
      return t('无', 'None');
    }

    return [
      `${t('用户名', 'Nickname')}: ${record.zoomName}`,
      `ID ${record.personId}`,
      record.canonicalName
        ? `${t('姓名', 'Canonical Name')}: ${record.canonicalName}`
        : '',
      record.notes ? `${t('备注', 'Notes')}: ${record.notes}` : '',
      record.lastUsedAt
        ? `${t('最后使用时间', 'Last Used')}: ${formatTime(record.lastUsedAt)}`
        : '',
    ]
      .filter(Boolean)
      .join('\n');
  }
</script>

  {#snippet tableHeader()}
    <h2>{t('Zoom 名称与实名匹配', 'Zoom Name Matching')}</h2>
    <span class="dirty-indicator">
      {$dirtyState?.aliases ? t('有未导出的本地修改', 'Local changes need export') : t('当前已同步', 'Currently synced')}
    </span>
  {/snippet}

  <DataTable
    header={tableHeader}
    items={filteredAliases}
    itemIdKey="id"
    bulkMode={isBulkEditMode || selectedAliasIds.length > 0}
    selectedIds={new Set(selectedAliasIds)}
    clickableRows={true}
    showFilterRow={true}
    showBulkModeToggle={true}
    showCountBadge={true}
    totalCount={$aliasMappings?.length ?? 0}
    countLabel="条记录"
    countLabelEn="records"
    importAction={{
      label: '导入匹配',
      labelEn: 'Import Matching',
      onClick: () => { isAliasImportOpen = true; }
    }}
    exportAction={{
      label: '导出全部',
      labelEn: 'Export All',
      onClick: async () => {
        try {
          await exportAliasCsv();
          toast.success(t('名称匹配已导出。', 'Name matching exported.'));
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
          await exportSelectedAliasCsv(selectedIds as number[]);
          toast.success(t('已导出选中项。', 'Selected items exported.'));
        } catch (error) {
          toast.error(t('导出失败。', 'Export failed.'));
        }
      },
      disabled: (ids) => ids.length === 0,
    }}
    onBulkModeToggle={() => { isBulkEditMode = true; }}
    bulkActions={isBulkEditMode || selectedAliasIds.length > 0 ? {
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
    onRowClick={(alias) => startEditingAlias(alias)}
    columns={[
      {
        key: 'zoomName',
        title: t('用户名', 'Nickname'),
        filterable: true,
        filterPlaceholder: t('筛选用户名', 'Filter nickname'),
      },
      {
        key: 'personId',
        title: t('ID', 'ID'),
        width: '80px',
        filterable: true,
        filterPlaceholder: t('筛选 ID', 'Filter ID'),
      },
      {
        key: 'canonicalName',
        title: t('姓名', 'Canonical Name'),
        filterable: true,
        filterPlaceholder: t('筛选姓名', 'Filter name'),
        render: (alias) => getRosterName(alias.personId),
      },
      {
        key: 'notes',
        title: t('备注', 'Notes'),
        filterable: true,
        filterPlaceholder: t('筛选备注', 'Filter notes'),
      },
      {
        key: 'lastUsedAt',
        title: t('最后使用时间', 'Last Used'),
        filterable: true,
        filterPlaceholder: t('筛选时间', 'Filter time'),
        render: (alias) => formatTime(alias.lastUsedAt),
      },
    ]}
    onBulkSelect={(alias, checked) => toggleSelection(alias.id, checked)}
    onSelectAll={(checked) => {
      if (checked) {
        selectFilteredRows();
      } else {
        clearSelection();
        isBulkEditMode = false;
      }
    }}
    onFilterChange={(key, value) => {
      if (key === 'zoomName') zoomNameFilter = value;
      else if (key === 'personId') personIdFilter = value;
      else if (key === 'canonicalName') canonicalNameFilter = value;
      else if (key === 'notes') notesFilter = value;
    }}
    emptyMessage={t(
      '当前筛选条件下没有匹配记录。',
      'No matching rows found for the current filters.'
    )}
    showAddButton={true}
    onAdd={() => {
      editingAlias = null;
      aliasDraftZoomName = '';
      aliasDraftPersonId = '';
      aliasDraftNotes = '';
      isAliasEditorOpen = true;
    }}
    addButtonText={t('添加匹配', 'Add Matching')}
  >
  </DataTable>

<SlideOverPanel
  isOpen={isAliasEditorOpen}
  title={editingAlias ? t('编辑 Zoom 名称与实名匹配', 'Edit Zoom Name Matching') : t('新增 Zoom 名称与实名匹配', 'Add Zoom Name Matching')}
  onClose={resetAliasEditor}
>
  <div class="editor-form">
    <div class="form-header">
      <h3>{editingAlias ? t('基本信息', 'Basic Information') : t('新增匹配', 'Add Matching')}</h3>
      <p class="form-note">
        {editingAlias
          ? t('修改 Zoom 名称与实名的匹配关系。', 'Edit the Zoom name to canonical name matching.')
          : t('创建新的 Zoom 名称与实名匹配。', 'Create a new Zoom name to canonical name matching.')}
      </p>
    </div>

    <div class="form-grid">
      <div class="form-field full-width">
        <label>
          <span class="field-label">{t('Zoom 用户名', 'Zoom Nickname')} *</span>
          <input
            bind:value={aliasDraftZoomName}
            type="text"
            disabled={isBusy}
            placeholder={t('Zoom 用户名', 'Zoom nickname')}
            required
            class:error={aliasTriedToSave && aliasFieldErrors.zoomName}
          />
        </label>
        {#if aliasTriedToSave && aliasFieldErrors.zoomName}
          <p class="field-error">{aliasFieldErrors.zoomName}</p>
        {/if}
      </div>

      <div class="form-field full-width">
        <label>
          <span class="field-label">{t('对应人员', 'Roster Person')} *</span>
          <div class="autocomplete-container">
            <input
              bind:value={aliasDraftPersonSearch}
              type="text"
              disabled={isBusy}
              placeholder={t('搜索 ID 或姓名', 'Search ID or name')}
              onfocus={() => { showPersonSuggestions = true; }}
              onblur={() => { setTimeout(() => { showPersonSuggestions = false; }, 200); }}
              oninput={(e) => {
                const searchText = (e.currentTarget as HTMLInputElement).value;
                const person = $rosterPeople?.find((p) => `${p.personId} · ${p.canonicalName}` === searchText);
                if (person) {
                  aliasDraftPersonId = String(person.personId);
                } else {
                  aliasDraftPersonId = '';
                }
              }}
            />
            {#if showPersonSuggestions && personSuggestions.length > 0}
              <ul class="suggestions-list" role="listbox">
                {#each personSuggestions as person}
                  <li
                    role="option"
                    tabindex="0"
                    aria-selected={String(person.personId) === aliasDraftPersonId}
                    onclick={() => {
                      aliasDraftPersonId = String(person.personId);
                      aliasDraftPersonSearch = `${person.personId} · ${person.canonicalName}`;
                      personSelectionError = '';
                      showPersonSuggestions = false;
                    }}
                    onkeydown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        aliasDraftPersonId = String(person.personId);
                        aliasDraftPersonSearch = `${person.personId} · ${person.canonicalName}`;
                        showPersonSuggestions = false;
                      }
                    }}
                  >
                    {person.personId} · {person.canonicalName}
                  </li>
                {/each}
              </ul>
            {/if}
          </div>
        </label>
        {#if aliasTriedToSave && aliasFieldErrors.personId}
          <p class="field-error">{aliasFieldErrors.personId}</p>
        {/if}
        {#if personSelectionError}
          <p class="field-error">{personSelectionError}</p>
        {/if}
      </div>

      <div class="form-field full-width">
        <label>
          <span class="field-label">{t('备注', 'Notes')}</span>
          <input
            bind:value={aliasDraftNotes}
            type="text"
            disabled={isBusy}
            placeholder={t('备注（可选）', 'Notes (optional)')}
          />
        </label>
      </div>
    </div>

    <div class="form-actions">
      {#if editingAlias}
        <button
          type="button"
          class="btn-danger"
          onclick={() => {
            if (editingAlias?.id !== undefined) {
              pendingDeleteAlias = editingAlias;
              isSingleDeleteDialogOpen = true;
            }
          }}
          disabled={isBusy}
        >
          {t('删除', 'Delete')}
        </button>
      {/if}
      <button
        type="button"
        class="btn-cancel"
        onclick={resetAliasEditor}
        disabled={isBusy}
      >
        {t('取消', 'Cancel')}
      </button>
      <button
        type="button"
        class="btn-primary"
        onclick={saveAliasDraft}
        disabled={isBusy}
      >
        {editingAlias ? t('保存', 'Save') : t('新增', 'Add')}
      </button>
    </div>

    {#if aliasFormError}
      <p class="form-error">{aliasFormError}</p>
    {/if}
  </div>
</SlideOverPanel>

<SlideOverPanel
  isOpen={isBulkEditOpen}
  title={t('批量编辑 Zoom 名称与实名匹配', 'Bulk Edit Zoom Name Matching')}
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
          <span class="field-label">{t('对应人员', 'Roster Person')}</span>
          <select bind:value={bulkEditPersonId} disabled={isBusy}>
            <option value="">{t('保持原值', 'Keep original')}</option>
            {#each $rosterPeople ?? [] as person}
              <option value={person.personId}
                >{person.personId} · {person.canonicalName}</option
              >
            {/each}
          </select>
        </label>
      </div>

      <div class="form-field full-width">
        <label>
          <span class="field-label">{t('备注', 'Notes')}</span>
          <input
            bind:value={bulkEditNotes}
            type="text"
            disabled={isBusy}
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
  isOpen={isAliasImportOpen}
  title={t('zoom-name-matching.csv 导入', 'zoom-name-matching.csv Import')}
  onClose={() => { isAliasImportOpen = false; }}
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
          '支持表头：id、canonicalName/姓名、nickname/用户名、delete/删除、lastUsed/最后使用时间。',
          'Supported headers: id, canonicalName/姓名, nickname/用户名, delete/删除, lastUsed/最后使用时间.'
        )}
      </li>
      <li>
        {t(
          '新增或更新时，必须提供 nickname/用户名 和 id 或 canonicalName/姓名。',
          'Adds and updates require nickname/用户名 plus either id or canonicalName/姓名.'
        )}
      </li>
      <li>
        {t(
          '删除行只需要 nickname/用户名。预览会显示新增、更新、删除和拒绝。',
          'Delete rows only need nickname/用户名. The preview shows adds, updates, deletes, and rejects.'
        )}
      </li>
    </ul>

    <div class="control-grid">
      <label>
        {t('选择 zoom-name-matching.csv', 'Choose zoom-name-matching.csv')}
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
          '把 zoom-name-matching.csv 内容粘贴到这里，或从上方选择文件。',
          'Paste zoom-name-matching.csv contents here, or choose a file above.'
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
              <th scope="col">{t('用户名', 'Nickname')}</th>
              <th scope="col">{t('当前数据', 'Current')}</th>
              <th scope="col">{t('导入后', 'After Import')}</th>
              <th scope="col">{t('备注', 'Notes')}</th>
            </tr>
          </thead>
          <tbody>
            {#each preview.changes as change}
              <tr class={`preview-row ${getActionClass(change.action)}`}>
                <td>{change.rowIndex}</td>
                <td
                  ><span class={`action-pill ${getActionClass(change.action)}`}
                    >{getActionLabel(change.action)}</span
                  ></td
                >
                <td>{change.zoomName ?? '—'}</td>
                <td
                  ><div class="record-text">
                    {formatPreviewRecord(change.before ?? null)}
                  </div></td
                >
                <td
                  ><div class="record-text">
                    {formatPreviewRecord(change.after ?? null)}
                  </div></td
                >
                <td
                  ><div class="record-text">
                    {change.notes.length > 0
                      ? change.notes.join('\n')
                      : t('无', 'None')}
                  </div></td
                >
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
  </div>
</SlideOverPanel>

<ConfirmDialog
  isOpen={isSingleDeleteDialogOpen}
  title={t('删除 Zoom 名称与实名匹配', 'Delete Zoom Name Matching')}
  message={t(
    `确定要删除 "${pendingDeleteAlias?.zoomName ?? ''}" 这条匹配吗？此操作无法撤销。`,
    `Are you sure you want to delete "${pendingDeleteAlias?.zoomName ?? ''}"? This action cannot be undone.`
  )}
  confirmText={t('删除', 'Delete')}
  cancelText={t('取消', 'Cancel')}
  isDestructive={true}
  onConfirm={confirmSingleDelete}
  onCancel={cancelSingleDelete}
/>

<ConfirmDialog
  isOpen={isBulkDeleteDialogOpen}
  title={t('批量删除 Zoom 名称与实名匹配', 'Bulk Delete Zoom Name Matching')}
  message={t(
    `确定要删除选中的 ${selectedAliasIds.length} 条匹配吗？此操作无法撤销。`,
    `Are you sure you want to delete the selected ${selectedAliasIds.length} matching row(s)? This action cannot be undone.`
  )}
  confirmText={t('删除', 'Delete')}
  cancelText={t('取消', 'Cancel')}
  isDestructive={true}
  onConfirm={confirmBulkDelete}
  onCancel={cancelBulkDelete}
/>

<style>

  .workspace-header,
  .subpanel-header,
  .button-row,
  .selection-row,
  .editor-row {
    display: flex;
    justify-content: space-between;
    gap: 0.9rem;
    align-items: flex-start;
    flex-wrap: wrap;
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
  }

  .summary-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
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

  .control-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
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

  .rule-list,
  .warning-list {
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
  .selection-row,
  .editor-row {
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

  .table-wrap {
    margin-top: 1rem;
    overflow: auto;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    box-shadow: var(--haven-shadow-sm);
  }

  .preview-table-wrap,
  .data-table-wrap {
    max-height: 30rem;
  }

  table {
    width: 100%;
    min-width: 760px;
    border-collapse: collapse;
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

  .editing-row {
    background: var(--haven-primary-wash);
  }

  .inline-editor-row td {
    background: var(--haven-primary-wash);
  }

  .inline-editor-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    gap: 0.75rem;
    align-items: center;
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
    font-size: 0.95rem;
  }

  .form-grid {
    display: grid;
    grid-template-columns: 1fr;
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

  .field-error {
    margin: 0.25rem 0 0;
    padding: 0;
    color: var(--haven-danger);
    font-size: 0.8125rem;
    font-weight: 500;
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

  .form-field input,
  .form-field select {
    font-size: 0.95rem;
    padding: 0.5rem 0.75rem;
  }

  .form-actions {
    display: flex;
    gap: 0.75rem;
    justify-content: flex-end;
    padding-top: 1rem;
    border-top: 1px solid var(--haven-border);
  }

  .autocomplete-container {
    position: relative;
  }

  .autocomplete-container input {
    width: 100%;
    padding: 0.5rem 0.75rem;
    font-size: 0.95rem;
    border: 1.5px solid var(--haven-border);
    border-radius: var(--haven-radius);
    background: var(--haven-bg);
    color: var(--haven-text);
  }

  .autocomplete-container input:focus {
    outline: none;
    border-color: var(--haven-primary);
    box-shadow: 0 0 0 3px rgba(30, 58, 95, 0.12);
  }

  .suggestions-list {
    position: absolute;
    top: 100%;
    left: 0;
    right: 0;
    max-height: 15rem;
    overflow-y: auto;
    margin: 0.25rem 0 0;
    padding: 0;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius);
    background: var(--haven-bg);
    box-shadow: var(--haven-shadow-md);
    z-index: 100;
    list-style: none;
  }

  .suggestions-list li {
    padding: 0.5rem 0.75rem;
    cursor: pointer;
    transition: background var(--haven-transition);
  }

  .suggestions-list li:hover {
    background: var(--haven-primary-wash);
  }

  .suggestions-list li:first-child {
    border-top-left-radius: var(--haven-radius);
    border-top-right-radius: var(--haven-radius);
  }

  .suggestions-list li:last-child {
    border-bottom-left-radius: var(--haven-radius);
    border-bottom-right-radius: var(--haven-radius);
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
    margin-right: auto;
  }

  .btn-danger:hover:not(:disabled) {
    background: var(--haven-danger);
    color: var(--haven-bg);
  }

  .btn-danger:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .empty-cell {
    color: var(--haven-text-muted);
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
