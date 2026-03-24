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
  } from '../../lib/new-app/contracts';
  import type { AliasMapping } from '../../lib/models';
  import {
    getWorkspaceSummary,
    getWorkspaceTitle,
    pickText,
    uiLanguage,
  } from '../../lib/i18n';
  import { readTextFile } from '../../lib/file-transfer';
  import { NEW_APP_VIEW_REGISTRY } from '../../lib/new-app/contracts';
  import { frontendArchitecture } from '../../lib/new-app/frontend-architecture';
  import { toast } from '../../stores/toast';
  import {
    aliasMappingsQuery,
    configDirtyStateQuery,
    deleteAliasMappingEntries,
    deleteAliasMappingEntry,
    rosterPeopleQuery,
    saveAliasMappingEntry,
  } from '../../lib/repository';

  const view = NEW_APP_VIEW_REGISTRY.find(
    (entry) => entry.id === 'alias-batch-review'
  );

  if (!view) {
    throw new Error('alias-batch-review view registration is missing.');
  }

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

  function isSelected(id?: number) {
    return typeof id === 'number' && selectedAliasIds.includes(id);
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
      const result = await frontendArchitecture.previewConfigImport({
        kind: 'aliases',
        filename,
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
      const result = await frontendArchitecture.commitConfigImport({
        kind: 'aliases',
        filename,
        rawText,
        commitPlan: preview.commitPlan,
      });
      toast.success(t(
        `已确认导入，共应用 ${result.importedCount} 条变更。`,
        `Import confirmed. Applied ${result.importedCount} change(s).`
      ));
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

  function openSingleDeleteDialog(alias: AliasMapping) {
    pendingDeleteAlias = alias;
    isSingleDeleteDialogOpen = true;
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

<section class="workspace-card">
  <div class="workspace-header">
    <div>
      <h2>{getWorkspaceTitle(view.id, $uiLanguage)}</h2>
      <p>{getWorkspaceSummary(view.id, $uiLanguage)}</p>
    </div>
    <span class="route-chip">{view.route}</span>
  </div>

  <div class="summary-grid">
    <article class="summary-card">
      <strong>{t('Zoom 名称与实名匹配', 'Zoom Name Matching')}</strong>
      <span>{$aliasMappings?.length ?? 0}</span>
      <small>
        {$dirtyState?.aliases
          ? t('有未导出的本地修改', 'Local changes need export')
          : t('当前已同步', 'Currently synced')}
      </small>
    </article>
    <article class="summary-card">
      <strong>{t('当前筛选结果', 'Filtered Results')}</strong>
      <span>{filteredAliases.length}</span>
      <small>{t('支持多列同时筛选', 'Supports multi-column filtering')}</small>
    </article>
  </div>

  <section class="subpanel">
    <details open>
      <summary class="panel-summary">
        <span
          >{t('当前 Zoom 名称与实名匹配', 'Current Zoom Name Matching')}</span
        >
        <span>{filteredAliases.length} / {$aliasMappings?.length ?? 0}</span>
      </summary>

      <div class="selection-row">
        {#if isBulkEditMode || selectedAliasIds.length > 0}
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
            {selectedAliasIds.length} {t('项已选择', 'selected')}
          </span>
          <button
            type="button"
            class="primary-button"
            onclick={openBulkEditPanel}
            disabled={isBusy || selectedAliasIds.length === 0}
          >
            {t('批量编辑', 'Bulk Edit')}
          </button>
          <button
            type="button"
            class="danger-button"
            onclick={openBulkDeleteDialog}
            disabled={isBusy || selectedAliasIds.length === 0}
          >
            {t('批量删除', 'Bulk Delete')}
          </button>
        {:else}
          <button
            type="button"
            onclick={() => { isBulkEditMode = true; }}
            disabled={isBusy || filteredAliases.length === 0}
          >
            {t('批量管理', 'Bulk Select')}
          </button>
        {/if}
      </div>

      <DataTable
        items={filteredAliases}
        itemIdKey="id"
        maxHeight="30rem"
        bulkMode={isBulkEditMode || selectedAliasIds.length > 0}
        selectedIds={new Set(selectedAliasIds)}
        clickableRows={true}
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

      <div class="action-button-row">
        <button
          type="button"
          onclick={() => { isAliasImportOpen = true; }}
          disabled={isBusy}
        >
          {t('导入匹配', 'Import Matching')}
        </button>
      </div>
    </details>
  </section>

  {#if errorMessage}
    <p class="error-message">{errorMessage}</p>
  {/if}
</section>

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

    {#if errorMessage}
      <p class="error-message">{errorMessage}</p>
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

    {#if errorMessage}
      <p class="error-message">{errorMessage}</p>
    {/if}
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

    {#if errorMessage}
      <p class="error-message">{errorMessage}</p>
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
  .selection-row,
  .editor-row {
    display: flex;
    justify-content: space-between;
    gap: 0.9rem;
    align-items: flex-start;
    flex-wrap: wrap;
  }

  .workspace-header h2,
  .workspace-header p {
    margin: 0;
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
    border: 1px solid #d6dfeb;
    border-radius: 12px;
    background: #f8fbff;
  }

  .summary-card.good {
    border-color: #b7e0c1;
    background: #f2fbf4;
  }

  .summary-card.warn {
    border-color: #edd39c;
    background: #fff8e8;
  }

  .summary-card.alert {
    border-color: #f0b6b2;
    background: #fff3f2;
  }

  .summary-card small {
    color: #667085;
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
    color: #475467;
  }

  .warning-list {
    color: #7a2e0b;
  }

  textarea,
  input,
  select,
  button {
    color: #1f2937;
    background: #ffffff;
    border: 1px solid #cbd5e1;
  }

  textarea {
    resize: vertical;
  }

  .button-row,
  .selection-row,
  .editor-row {
    margin-top: 0.9rem;
    align-items: center;
  }

  .primary-button {
    background: #0b5cab;
    color: #ffffff;
    border-color: #0b5cab;
  }

  .confirm-button {
    background: #146c2e;
    color: #ffffff;
    border-color: #146c2e;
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

  .table-wrap {
    margin-top: 1rem;
    overflow: auto;
    border: 1px solid #d6dfeb;
    border-radius: 12px;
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
    border-bottom: 1px solid #e5e7eb;
    text-align: left;
    vertical-align: top;
  }

  th {
    position: sticky;
    top: 0;
    background: #f8fbff;
    z-index: 1;
  }

  .editing-row {
    background: #f8fbff;
  }

  .inline-editor-row td {
    background: #f8fbff;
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
    background: #f5fbf6;
  }

  .preview-row.action-update {
    background: #f8fbff;
  }

  .preview-row.action-delete {
    background: #fff8ee;
  }

  .preview-row.action-reject {
    background: #fff5f5;
  }

  .action-pill {
    display: inline-flex;
    padding: 0.2rem 0.55rem;
    border-radius: 999px;
    font-size: 0.85rem;
    font-weight: 600;
  }

  .action-pill.action-add {
    background: #dff5e5;
    color: #146c2e;
  }

  .action-pill.action-update {
    background: #e8f1ff;
    color: #0b5cab;
  }

  .action-pill.action-delete {
    background: #fff0d8;
    color: #9a5b00;
  }

  .action-pill.action-reject {
    background: #ffe4e1;
    color: #b42318;
  }

  .record-text {
    white-space: pre-line;
    color: #475467;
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
    font-weight: 500;
    color: #374151;
  }

  .field-error {
    margin: 0.25rem 0 0;
    padding: 0;
    color: #b42318;
    font-size: 0.8125rem;
    font-weight: 500;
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
    border-top: 1px solid #e5e7eb;
  }

  .autocomplete-container {
    position: relative;
  }

  .autocomplete-container input {
    width: 100%;
    padding: 0.5rem 0.75rem;
    font-size: 0.95rem;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    background: #ffffff;
    color: #1f2937;
  }

  .autocomplete-container input:focus {
    outline: none;
    border-color: #0b5cab;
    box-shadow: 0 0 0 2px rgba(11, 92, 171, 0.15);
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
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    background: #ffffff;
    box-shadow: 0 4px 8px rgba(0, 0, 0, 0.1);
    z-index: 100;
    list-style: none;
  }

  .suggestions-list li {
    padding: 0.5rem 0.75rem;
    cursor: pointer;
    transition: background 0.15s ease;
  }

  .suggestions-list li:hover {
    background: #eef4ff;
  }

  .suggestions-list li:first-child {
    border-top-left-radius: 6px;
    border-top-right-radius: 6px;
  }

  .suggestions-list li:last-child {
    border-bottom-left-radius: 6px;
    border-bottom-right-radius: 6px;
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

  .empty-cell {
    color: #667085;
  }

  .status-message {
    margin-top: 1rem;
    color: #0b5cab;
  }

  .error-message {
    margin-top: 0.75rem;
    color: #b42318;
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

  .import-form .rule-list {
    margin: 0;
    padding-left: 1.2rem;
    color: #475467;
  }

  .import-form .preview-table-wrap {
    max-height: 32rem;
  }
</style>
