<script lang="ts">
  import type { RosterGroup } from '../../lib/models';
  import type { GroupImportChange } from '../../lib/group-import';
  import { pickText, uiLanguage } from '../../lib/i18n-core';
  import { readTextFile } from '../../lib/file-transfer';
  import { compareGroupCodes, groupChangeImpact, groupCodeError, groupMatchesSearch, groupNameError, wouldWidenProfileMessage } from '../../lib/roster-groups';
  import {
    commitRosterGroupsCsv, deleteRosterGroup, exportRosterGroupsCsv, meetingProfilesQuery,
    previewRosterGroupChange, previewRosterGroupsCsv, rosterGroupsQuery, rosterPeopleQuery, saveRosterGroup,
  } from '../../lib/repository';
  import { toast } from '../../stores/toast';
  import DataTable from '../common/DataTable.svelte';
  import ConfirmDialog from '../common/ConfirmDialog.svelte';
  import FormActions from '../common/FormActions.svelte';
  import GroupLabel from '../common/GroupLabel.svelte';
  import ImportPreviewSummary from '../common/ImportPreviewSummary.svelte';
  import ImportWorkflowPanel from '../common/ImportWorkflowPanel.svelte';
  import SlideOverPanel from '../common/SlideOverPanel.svelte';
  import Tooltip from '../common/Tooltip.svelte';

  const groups = rosterGroupsQuery;
  const roster = rosterPeopleQuery;
  const profiles = meetingProfilesQuery;
  const t = (zh: string, en: string) => pickText($uiLanguage, zh, en);
  let search = $state('');
  let editorOpen = $state(false);
  let from = $state<string | undefined>();
  let code = $state('');
  let name = $state('');
  let error = $state('');
  let busy = $state(false);
  let confirmation = $state<{ deleting: boolean; message: string; run: () => Promise<unknown> } | null>(null);
  let importOpen = $state(false);
  let rawText = $state('');
  let filename = $state('');
  let csvError = $state('');
  let csvPreview = $state<Awaited<ReturnType<typeof previewRosterGroupsCsv>> | null>(null);
  let previewScrollToken = $state(0);

  let rows = $derived(($groups ?? [])
    .filter((group) => groupMatchesSearch(group.code, search, $groups ?? []))
    .sort((left, right) => compareGroupCodes(left.code, right.code))
    .map((group) => {
      const impact = groupChangeImpact(group.code, $roster ?? [], $profiles ?? []);
      return {
        ...group,
        memberCount: impact.members.length,
        inactive: impact.members.filter((person) => !person.active).length,
        profileCount: new Set([...impact.included, ...impact.sortOrder].map((profile) => profile.id)).size,
        invalid: !!groupCodeError(group.code, $groups ?? [], group.code),
      };
    }));

  function openEditor(group?: RosterGroup) {
    from = group?.code;
    code = group?.code ?? '';
    name = group?.name ?? '';
    error = '';
    editorOpen = true;
  }

  async function runSave(action: () => Promise<unknown>) {
    busy = true;
    error = '';
    try {
      await action();
      editorOpen = false;
    } catch (failure) {
      error = (failure as Error).message;
    } finally {
      busy = false;
    }
  }

  async function review(deleting: boolean) {
    const previous = from;
    const next = code;
    const nextName = name;
    error = deleting ? '' : groupNameError(name) ||
      (code.trim() === previous ? '' : groupCodeError(code, $groups ?? [], previous)) || '';
    if (error || busy) return;
    if (!deleting && (previous === undefined || next.trim() === previous)) {
      await runSave(() => saveRosterGroup({ from: previous, code: next, name: nextName }));
      return;
    }
    if (previous === undefined) return;
    busy = true;
    try {
      const impact = await previewRosterGroupChange(previous, deleting ? undefined : next);
      if (deleting && impact.blocked.length) {
        error = wouldWidenProfileMessage(impact.blocked);
        return;
      }
      const destination = deleting ? t('未分组', 'Ungrouped') : next.trim();
      const lines = [t(
        `“${previous}”的 ${impact.members.length} 位成员将移至“${destination}”。`,
        `${impact.members.length} members of “${previous}” will move to “${destination}”.`
      )];
      if (impact.included.length) {
        const names = impact.included.map((profile) => profile.name).join(', ');
        lines.push(t(`统计范围将更新：${names}。`, `Included groups will change for ${names}.`));
      }
      if (impact.sortOrder.length) {
        const names = impact.sortOrder.map((profile) => profile.name).join(', ');
        lines.push(t(`分组排序将更新：${names}。`, `Group sort order will change for ${names}.`));
      }
      for (const { profile, pattern } of impact.lostWildcards) {
        lines.push(t(`${profile.name} 中的“${pattern}”将不再匹配。`, `“${pattern}” in ${profile.name} will no longer match.`));
      }
      confirmation = {
        deleting,
        message: lines.join('\n'),
        run: deleting
          ? () => deleteRosterGroup(previous, impact.configVersion)
          : () => saveRosterGroup({ from: previous, code: next, name: nextName, expectedVersion: impact.configVersion }),
      };
    } catch (failure) {
      error = (failure as Error).message;
    } finally {
      busy = false;
    }
  }

  async function confirm() {
    const action = confirmation;
    confirmation = null;
    if (action) await runSave(action.run);
  }

  function invalidateCsv() {
    csvPreview = null;
    csvError = '';
  }

  function clearCsv() {
    rawText = '';
    filename = '';
    invalidateCsv();
  }

  async function readCsv(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    clearCsv();
    busy = true;
    try {
      rawText = await readTextFile(file);
      filename = file.name;
    } catch (failure) {
      csvError = (failure as Error).message;
    } finally {
      busy = false;
    }
  }

  async function previewCsv() {
    invalidateCsv();
    busy = true;
    try {
      csvPreview = await previewRosterGroupsCsv(rawText);
      previewScrollToken += 1;
    } catch (failure) {
      csvError = (failure as Error).message;
    } finally {
      busy = false;
    }
  }

  async function commitCsv() {
    if (!csvPreview) return;
    busy = true;
    try {
      const count = await commitRosterGroupsCsv(rawText, csvPreview.configVersion);
      toast.success(t(`已导入 ${count} 条分组变更。`, `Imported ${count} group changes.`));
      importOpen = false;
      clearCsv();
    } catch (failure) {
      csvPreview = null;
      csvError = (failure as Error).message;
    } finally {
      busy = false;
    }
  }

  async function exportCsv() {
    try {
      await exportRosterGroupsCsv();
    } catch (failure) {
      toast.error((failure as Error).message);
    }
  }

  function actionLabel(action: 'add' | 'update' | 'delete' | 'reject') {
    return {
      add: t('添加', 'Add'), update: t('更新', 'Update'),
      delete: t('删除', 'Delete'), reject: t('错误', 'Error'),
    }[action];
  }
</script>

{#snippet codeCell(group: RosterGroup & { invalid: boolean })}
  <Tooltip content={group.name}>
    <button type="button" class="group-code" aria-label={t(`编辑分组 ${group.code}`, `Edit group ${group.code}`)}
      onclick={(event) => { event.stopPropagation(); openEditor(group); }}>{group.code}</button>
  </Tooltip>
  {#if group.invalid}<span class="group-warning">{t('代码无效，请重命名', 'Invalid code — rename it')}</span>{/if}
{/snippet}

<DataTable items={rows} itemIdKey="code" showAddButton onAdd={() => openEditor()}
  addButtonText={t('添加分组', 'Add Group')} clickableRows onRowClick={openEditor}
  stickyHeader showFilterRow onFilterChange={(_, value) => { search = value; }}
  showCountBadge totalCount={$groups?.length ?? 0}
  importAction={{ label: '导入', labelEn: 'Import', onClick: () => { importOpen = true; } }}
  exportAction={{ label: '导出', labelEn: 'Export', onClick: exportCsv }}
  columns={[
    { key: 'code', title: t('分组代码', 'Group code'), cell: codeCell,
      filterable: true, filterPlaceholder: t('搜索代码或名称', 'Search code or name') },
    { key: 'name', title: t('分组名称', 'Group name') },
    { key: 'memberCount', title: t('成员', 'Members'), render: (group) => group.inactive
      ? t(`${group.memberCount}（${group.inactive} 人停用）`, `${group.memberCount} (${group.inactive} inactive)`)
      : group.memberCount },
    { key: 'profileCount', title: t('考勤配置', 'Profiles') },
  ]}>
  {#snippet header()}
    <h2>{t('分组', 'Groups')}</h2>
  {/snippet}
</DataTable>

<SlideOverPanel isOpen={editorOpen} title={from ? t('编辑分组', 'Edit Group') : t('添加分组', 'Add Group')}
  onClose={() => { editorOpen = false; }}>
  <div class="group-form">
    <label class="form-field">
      <span class="field-label">{t('分组代码', 'Group code')}</span>
      <input type="text" bind:value={code} disabled={busy} />
    </label>
    <label class="form-field">
      <span class="field-label">{t('分组名称', 'Group name')}</span>
      <input type="text" bind:value={name} disabled={busy} />
    </label>
    {#if error}<p class="group-warning" role="alert">{error}</p>{/if}
    <FormActions isBusy={busy} showDelete={from !== undefined} onDelete={() => review(true)}
      onCancel={() => { editorOpen = false; }} onSave={() => review(false)} />
  </div>
</SlideOverPanel>

<ConfirmDialog isOpen={!!confirmation}
  title={confirmation?.deleting ? t('删除分组', 'Delete Group') : t('更改分组代码', 'Change Group Code')}
  message={confirmation?.message ?? ''} isDestructive={confirmation?.deleting}
  confirmText={confirmation?.deleting ? t('删除', 'Delete') : t('确认', 'Confirm')}
  cancelText={t('取消', 'Cancel')} onConfirm={confirm} onCancel={() => { confirmation = null; }} />

<ImportWorkflowPanel isOpen={importOpen} title={t('导入分组 CSV', 'Import Groups CSV')}
  introText="用代码匹配现有分组。名称留空保留原值；删除列可选。"
  introTextEn="Match existing groups by code. A blank name keeps the current name. The delete column is optional."
  fileLabel="选择 CSV 文件" fileLabelEn="Select CSV file" fileAccept=".csv,text/csv"
  bind:filename bind:rawText isBusy={busy} errorMessage={csvError}
  previewDisabled={!rawText.trim()} showCommitButton={!!csvPreview} commitDisabled={!csvPreview?.summary.applicableCount}
  {previewScrollToken} onFileChange={readCsv} onPreview={previewCsv} onCommit={commitCsv}
  onRawTextInput={invalidateCsv} onClear={clearCsv} onClose={() => { importOpen = false; }}>
  {#snippet summary()}
    {#if csvPreview}<ImportPreviewSummary summary={csvPreview.summary} warnings={[]} />{/if}
  {/snippet}
  {#snippet preview()}
    {#if csvPreview}
      <DataTable items={csvPreview.changes} itemIdKey="rowIndex" columns={[
        { key: 'rowIndex', title: t('行', 'Row') },
        { key: 'action', title: t('操作', 'Action'), render: (change) => actionLabel(change.action) },
        { key: 'code', title: t('分组代码', 'Group code'), cell: previewCode },
        { key: 'previousName', title: t('当前名称', 'Current name'), render: (change) => change.before?.name || '—' },
        { key: 'nextName', title: t('导入后名称', 'Name after import'), render: (change) => change.after?.name || '—' },
        { key: 'notes', title: t('备注', 'Notes'), render: (change) => change.notes.join(' ') },
      ]} />
    {/if}
  {/snippet}
</ImportWorkflowPanel>

{#snippet previewCode(change: GroupImportChange)}
  {#if change.code}
    {@const group = change.after ?? change.before}
    <GroupLabel code={change.code} groups={group ? [group] : $groups ?? []} />
  {:else}
    —
  {/if}
{/snippet}

<style>
  .group-form { display: grid; gap: 1.5rem; }
  .form-field { display: grid; gap: 0.35rem; }
  .field-label {
    font-size: 0.9375rem;
    font-weight: 600;
    color: var(--haven-text-secondary);
  }
  .form-field input {
    color: var(--haven-text);
    background: var(--haven-bg);
    border: 1.5px solid var(--haven-border);
    border-radius: var(--haven-radius);
    font-size: 1rem;
    padding: 0.5rem 0.625rem;
  }
  .form-field input:focus {
    outline: 2px solid var(--haven-primary);
    outline-offset: -1px;
  }
  .group-warning { display: block; color: var(--haven-danger); }
  .group-code {
    border: 0;
    background: transparent;
    color: inherit;
    padding: 0;
    font: inherit;
    cursor: pointer;
  }
</style>
