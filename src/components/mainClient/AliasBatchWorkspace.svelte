<script lang="ts">
  import { DateTime } from 'luxon';
  import type { AliasBatchActionRequest } from '../../lib/new-app/contracts';
  import type { AliasMapping } from '../../lib/models';
  import {
    getWorkspaceSummary,
    getWorkspaceTitle,
    pickText,
    uiLanguage,
  } from '../../lib/i18n';
  import { normalizeName } from '../../lib/name-utils';
  import { NEW_APP_VIEW_REGISTRY } from '../../lib/new-app/contracts';
  import { frontendArchitecture } from '../../lib/new-app/frontend-architecture';
  import {
    aliasMappingsQuery,
    deleteAliasMappingEntry,
    rosterPeopleQuery,
    saveAliasMappingEntry,
    sessionListQuery,
  } from '../../lib/repository';

  const view = NEW_APP_VIEW_REGISTRY.find((entry) => entry.id === 'alias-batch-review');

  if (!view) {
    throw new Error('alias-batch-review view registration is missing.');
  }

  const aliasMappings = aliasMappingsQuery;
  const rosterPeople = rosterPeopleQuery;
  const sessionList = sessionListQuery;

  let filterText = $state('');
  let sourceFilter = $state<'all' | AliasMapping['source']>('all');
  let usageFilter = $state<'all' | 'used' | 'unused'>('all');
  let sortMode = $state<'recent' | 'usage' | 'name'>('recent');
  let selectedAction = $state<AliasBatchActionRequest['action']>('delete');
  let selectedAliasIds = $state<number[]>([]);
  let targetPersonId = $state('');
  let noteText = $state('');
  let editingAliasId = $state<number | null>(null);
  let aliasDraftZoomName = $state('');
  let aliasDraftPersonId = $state('');
  let aliasDraftNotes = $state('');
  let isBusy = $state(false);
  let statusMessage = $state('');
  let errorMessage = $state('');

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  const actionOptions = $derived.by(
    () =>
      [
        { value: 'delete', label: t('批量删除', 'Bulk Delete') },
        { value: 'retarget', label: t('批量改绑', 'Bulk Retarget') },
        { value: 'append-note', label: t('批量追加备注', 'Bulk Append Note') },
      ] as Array<{ value: AliasBatchActionRequest['action']; label: string }>
  );

  let personNameById = $derived.by(() => {
    const map = new Map<number, string>();
    for (const person of $rosterPeople ?? []) {
      map.set(person.personId, person.canonicalName);
    }
    return map;
  });

  let aliasUsageByKey = $derived.by(() => {
    const usage = new Map<
      string,
      Array<{
        sessionId: string;
        archiveId?: number;
        startedAt: string;
        meetingTopic?: string;
      }>
    >();

    for (const session of $sessionList ?? []) {
      const seenKeys = new Set<string>();
      for (const row of session.derivedRows) {
        if (!row.personId) {
          continue;
        }

        const usageKey = `${normalizeName(row.zoomName)}::${row.personId}`;
        if (seenKeys.has(usageKey)) {
          continue;
        }

        seenKeys.add(usageKey);
        const current = usage.get(usageKey) ?? [];
        current.push({
          sessionId: session.sessionId,
          archiveId: session.id,
          startedAt: session.startedAt,
          meetingTopic: session.meetingTopic,
        });
        usage.set(usageKey, current);
      }
    }

    for (const entries of usage.values()) {
      entries.sort((left, right) => right.startedAt.localeCompare(left.startedAt));
    }

    return usage;
  });

  let sourceCounts = $derived.by(() => {
    const counts = {
      import: 0,
      manual: 0,
      provisional: 0,
      'session-reconciliation': 0,
    };

    for (const alias of $aliasMappings ?? []) {
      counts[alias.source] += 1;
    }

    return counts;
  });

  function getRosterName(personId: number) {
    return personNameById.get(personId) ?? String(personId);
  }

  function getAliasUsage(alias: AliasMapping) {
    return aliasUsageByKey.get(`${normalizeName(alias.zoomName)}::${alias.personId}`) ?? [];
  }

  let filteredAliases = $derived.by(() => {
    const keyword = filterText.trim().toLowerCase();

    return [...($aliasMappings ?? [])]
      .filter((alias) => {
        if (sourceFilter !== 'all' && alias.source !== sourceFilter) {
          return false;
        }

        const usageCount = getAliasUsage(alias).length;
        if (usageFilter === 'used' && usageCount === 0) {
          return false;
        }
        if (usageFilter === 'unused' && usageCount > 0) {
          return false;
        }

        if (!keyword) {
          return true;
        }

        return (
          alias.zoomName.toLowerCase().includes(keyword) ||
          String(alias.personId).toLowerCase().includes(keyword) ||
          getRosterName(alias.personId).toLowerCase().includes(keyword) ||
          alias.notes.toLowerCase().includes(keyword)
        );
      })
      .sort((left, right) => {
        if (sortMode === 'usage') {
          const usageDiff = getAliasUsage(right).length - getAliasUsage(left).length;
          if (usageDiff !== 0) {
            return usageDiff;
          }
        }

        if (sortMode === 'name') {
          return `${getRosterName(left.personId)} ${left.zoomName}`.localeCompare(
            `${getRosterName(right.personId)} ${right.zoomName}`,
            'zh-CN'
          );
        }

        return (right.lastUsedAt ?? right.createdAt).localeCompare(left.lastUsedAt ?? left.createdAt);
      });
  });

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

  function selectVisible() {
    selectedAliasIds = filteredAliases
      .map((alias) => alias.id)
      .filter((id): id is number => typeof id === 'number');
  }

  function clearSelection() {
    selectedAliasIds = [];
  }

  function resetAliasEditor() {
    editingAliasId = null;
    aliasDraftZoomName = '';
    aliasDraftPersonId = '';
    aliasDraftNotes = '';
  }

  function startEditingAlias(alias: AliasMapping) {
    editingAliasId = alias.id ?? null;
    aliasDraftZoomName = alias.zoomName;
    aliasDraftPersonId = String(alias.personId);
    aliasDraftNotes = alias.notes;
  }

  async function saveAliasDraft() {
    isBusy = true;
    statusMessage = '';
    errorMessage = '';

    try {
      const personId = Number(aliasDraftPersonId);
      await saveAliasMappingEntry({
        id: editingAliasId ?? undefined,
        zoomName: aliasDraftZoomName,
        personId,
        notes: aliasDraftNotes,
        source: editingAliasId !== null ? undefined : 'manual',
      });
      statusMessage = editingAliasId !== null ? t('用户名匹配已更新。', 'Name match updated.') : t('已新增用户名匹配。', 'Manual name match added.');
      resetAliasEditor();
    } catch (error) {
      console.error(error);
      errorMessage = `${t('保存用户名匹配失败：', 'Failed to save name match: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
    } finally {
      isBusy = false;
    }
  }

  async function deleteAlias(id?: number) {
    if (id === undefined) {
      return;
    }

    isBusy = true;
    statusMessage = '';
    errorMessage = '';

    try {
      await deleteAliasMappingEntry(id);
      statusMessage = t('用户名匹配已删除。', 'Name match deleted.');
      if (editingAliasId === id) {
        resetAliasEditor();
      }
      selectedAliasIds = selectedAliasIds.filter((value) => value !== id);
    } catch (error) {
      console.error(error);
      errorMessage = `${t('删除用户名匹配失败：', 'Failed to delete name match: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
    } finally {
      isBusy = false;
    }
  }

  async function applyBatchAction() {
    isBusy = true;
    statusMessage = '';
    errorMessage = '';

    try {
      const result = await frontendArchitecture.applyAliasBatchAction({
        aliasIds: selectedAliasIds,
        action: selectedAction,
        personId:
          selectedAction === 'retarget'
            ? Number(targetPersonId)
            : undefined,
        noteText: selectedAction === 'append-note' ? noteText : undefined,
      });

      statusMessage = t(
        `已处理 ${result.affectedCount} 条别名记录。${
          result.warnings.length > 0 ? ` ${result.warnings.join(' ')}` : ''
        }`,
        `Processed ${result.affectedCount} alias record(s).${
          result.warnings.length > 0 ? ` ${result.warnings.join(' ')}` : ''
        }`
      );
      clearSelection();
      if (selectedAction === 'append-note') {
        noteText = '';
      }
    } catch (error) {
      console.error(error);
      errorMessage = `${t('批处理失败：', 'Batch action failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
    } finally {
      isBusy = false;
    }
  }

  function formatTime(value?: string) {
    if (!value) {
      return t('未使用', 'Unused');
    }
    return DateTime.fromISO(value).toFormat('yyyy-LL-dd HH:mm:ss');
  }

  function getAliasSourceLabel(source: AliasMapping['source']) {
    switch (source) {
      case 'import':
        return t('导入', 'Import');
      case 'manual':
        return t('人工', 'Manual');
      case 'provisional':
        return t('临时人员', 'Provisional');
      default:
        return source;
    }
  }

  function getAliasSourceSummary(alias: AliasMapping) {
    const person = ($rosterPeople ?? []).find((entry) => entry.personId === alias.personId);
    const targetLabel = person?.provisional
      ? t('目标为临时人员', 'Target is provisional')
      : t('目标为花名册人员', 'Target is roster person');
    return `${getAliasSourceLabel(alias.source)} · ${t('创建于', 'Created at')} ${formatTime(alias.createdAt)} · ${targetLabel}`;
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
      <strong>{t('全部映射', 'All Mappings')}</strong>
      <span>{$aliasMappings?.length ?? 0}</span>
    </article>
    <article class="summary-card">
      <strong>{t('导入来源', 'Imported')}</strong>
      <span>{sourceCounts.import}</span>
    </article>
    <article class="summary-card">
      <strong>{t('人工来源', 'Manual')}</strong>
      <span>{sourceCounts.manual}</span>
    </article>
    <article class="summary-card">
      <strong>{t('临时人员', 'Provisional')}</strong>
      <span>{sourceCounts.provisional}</span>
    </article>
    <article class="summary-card">
      <strong>{t('当前筛选结果', 'Filtered Results')}</strong>
      <span>{filteredAliases.length}</span>
    </article>
  </div>

  <section class="subpanel">
    <div class="subpanel-header">
      <div>
        <h3>{t('单条编辑', 'Single Edit')}</h3>
        <p>{t('支持新增用户名匹配、修改目标人员和备注。', 'Add name matches and update target people or notes.')}</p>
      </div>
      {#if editingAliasId !== null}
        <button type="button" onclick={resetAliasEditor} disabled={isBusy}>{t('取消编辑', 'Cancel Edit')}</button>
      {/if}
    </div>

    <div class="editor-row">
      <input
        type="text"
        placeholder={t('Zoom 名称', 'Zoom Name')}
        bind:value={aliasDraftZoomName}
        disabled={isBusy}
      />
      <select bind:value={aliasDraftPersonId} disabled={isBusy}>
        <option value="">{t('选择花名册人员', 'Select Roster Person')}</option>
        {#each $rosterPeople ?? [] as person}
          <option value={person.personId}>
            {person.canonicalName}
            {#if person.group}
              · {person.group}
            {/if}
            {#if person.provisional}
              · {t('临时', 'Provisional')}
            {/if}
          </option>
        {/each}
      </select>
      <input
        type="text"
        placeholder={t('备注', 'Notes')}
        bind:value={aliasDraftNotes}
        disabled={isBusy}
      />
      <button
        type="button"
        onclick={saveAliasDraft}
        disabled={isBusy || !aliasDraftZoomName.trim() || !aliasDraftPersonId}
      >
        {editingAliasId !== null ? t('保存修改', 'Save Changes') : t('新增用户名匹配', 'Add Name Match')}
      </button>
    </div>
  </section>

  <section class="subpanel">
    <div class="toolbar">
      <label>
        {t('搜索', 'Search')}
        <input bind:value={filterText} type="text" placeholder={t('Zoom 名称 / 固定编号 / 姓名 / 备注', 'Zoom name / person ID / name / notes')} />
      </label>

      <label>
        {t('来源', 'Source')}
        <select bind:value={sourceFilter}>
          <option value="all">{t('全部来源', 'All sources')}</option>
          <option value="import">{t('仅导入', 'Import only')}</option>
          <option value="manual">{t('仅人工', 'Manual only')}</option>
          <option value="provisional">{t('仅临时人员', 'Provisional only')}</option>
        </select>
      </label>

      <label>
        {t('命中情况', 'Usage')}
        <select bind:value={usageFilter}>
          <option value="all">{t('全部命中情况', 'All usage')}</option>
          <option value="used">{t('仅有档案命中', 'Used in archives')}</option>
          <option value="unused">{t('仅无档案命中', 'Unused in archives')}</option>
        </select>
      </label>

      <label>
        {t('排序', 'Sort')}
        <select bind:value={sortMode}>
          <option value="recent">{t('按最近使用排序', 'Sort by recent use')}</option>
          <option value="usage">{t('按档案命中排序', 'Sort by archive hits')}</option>
          <option value="name">{t('按姓名/Zoom 名称排序', 'Sort by name / Zoom name')}</option>
        </select>
      </label>

      <div class="mini-actions">
        <button type="button" onclick={selectVisible}>{t('选择当前筛选结果', 'Select Filtered')}</button>
        <button type="button" onclick={clearSelection}>{t('清空选择', 'Clear Selection')}</button>
      </div>
    </div>

    <div class="batch-panel">
      <label>
        {t('批处理动作', 'Batch Action')}
        <select bind:value={selectedAction}>
          {#each actionOptions as option}
            <option value={option.value}>{option.label}</option>
          {/each}
        </select>
      </label>

      {#if selectedAction === 'retarget'}
        <label>
          {t('改绑到', 'Retarget To')}
          <select bind:value={targetPersonId}>
            <option value="">{t('请选择人员', 'Choose person')}</option>
            {#each $rosterPeople ?? [] as person}
              <option value={person.personId}>{person.canonicalName} ({person.personId})</option>
            {/each}
          </select>
        </label>
      {/if}

      {#if selectedAction === 'append-note'}
        <label class="wide-field">
          {t('追加备注', 'Append Note')}
          <input bind:value={noteText} type="text" placeholder={t('会用全角分号追加到现有备注后面', 'Appends after the current note with a full-width semicolon')} />
        </label>
      {/if}

      <button type="button" onclick={applyBatchAction} disabled={isBusy}>
        {t('应用到', 'Apply to')} {selectedAliasIds.length} {t('条记录', 'records')}
      </button>
    </div>

    {#if statusMessage}
      <p class="status-message">{statusMessage}</p>
    {/if}
    {#if errorMessage}
      <p class="error-message">{errorMessage}</p>
    {/if}

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th scope="col">{t('选择', 'Select')}</th>
            <th scope="col">{t('Zoom 名称', 'Zoom Name')}</th>
            <th scope="col">{t('对应人员', 'Target Person')}</th>
            <th scope="col">{t('来源', 'Source')}</th>
            <th scope="col">{t('来源详情', 'Source Details')}</th>
            <th scope="col">{t('备注', 'Notes')}</th>
            <th scope="col">{t('最近使用', 'Last Used')}</th>
            <th scope="col">{t('历史档案', 'Archive History')}</th>
            <th scope="col">{t('操作', 'Action')}</th>
          </tr>
        </thead>
        <tbody>
          {#if filteredAliases.length > 0}
            {#each filteredAliases as alias}
              {@const usageHistory = getAliasUsage(alias)}
              <tr>
                <td>
                  <input
                    type="checkbox"
                    checked={isSelected(alias.id)}
                    onchange={(event) =>
                      toggleSelection(alias.id, (event.currentTarget as HTMLInputElement).checked)}
                  />
                </td>
                <td>{alias.zoomName}</td>
                <td>
                  <strong>{getRosterName(alias.personId)}</strong>
                  <div class="cell-note">{alias.personId}</div>
                </td>
                <td>{getAliasSourceLabel(alias.source)}</td>
                <td>{getAliasSourceSummary(alias)}</td>
                <td>{alias.notes || t('无', 'None')}</td>
                <td>{formatTime(alias.lastUsedAt ?? alias.createdAt)}</td>
                <td>
                  <div class="usage-summary">
                    <strong>{usageHistory.length}</strong>
                    <span>{t('个档案', 'archives')}</span>
                  </div>
                  {#if usageHistory.length > 0}
                    <details class="usage-details">
                      <summary>{t('查看最近记录', 'View Recent History')}</summary>
                      <ul>
                        {#each usageHistory.slice(0, 5) as usage}
                          <li>
                            <span>{formatTime(usage.startedAt)}</span>
                            <span>{usage.meetingTopic || usage.sessionId}</span>
                          </li>
                        {/each}
                      </ul>
                    </details>
                  {:else}
                    <span class="usage-empty">{t('尚无档案命中', 'No archive hits yet')}</span>
                  {/if}
                </td>
                <td class="alias-actions">
                  <button type="button" onclick={() => startEditingAlias(alias)} disabled={isBusy}>
                    {t('编辑', 'Edit')}
                  </button>
                  <button type="button" onclick={() => deleteAlias(alias.id)} disabled={isBusy}>
                    {t('删除', 'Delete')}
                  </button>
                </td>
              </tr>
            {/each}
          {:else}
            <tr>
              <td colspan="9" class="empty-cell">{t('当前筛选条件下没有用户名匹配记录。', 'No name match records match the current filters.')}</td>
            </tr>
          {/if}
        </tbody>
      </table>
    </div>
  </section>
</section>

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
  .toolbar,
  .mini-actions,
  .batch-panel,
  .editor-row,
  .alias-actions {
    display: flex;
    gap: 0.75rem;
    flex-wrap: wrap;
  }

  .workspace-header,
  .subpanel-header {
    justify-content: space-between;
    align-items: flex-start;
  }

  .workspace-header h2,
  .workspace-header p,
  .subpanel-header h3,
  .subpanel-header p {
    margin: 0;
  }

  .route-chip {
    padding: 0.2rem 0.55rem;
    border-radius: 999px;
    background: #eef4ff;
    color: #0b5cab;
    font-size: 0.85rem;
  }

  .summary-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
    gap: 0.75rem;
    margin-top: 1rem;
  }

  .summary-card,
  .subpanel {
    border-radius: 12px;
    border: 1px solid #d6dfeb;
    background: #fdfefe;
  }

  .summary-card {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
    padding: 0.8rem;
  }

  .subpanel {
    margin-top: 1rem;
    padding: 1rem;
  }

  label {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }

  .editor-row,
  .toolbar,
  .batch-panel {
    margin-top: 1rem;
    align-items: flex-end;
  }

  .wide-field {
    min-width: min(100%, 280px);
    flex: 1 1 280px;
  }

  input,
  select,
  button {
    color: #1f2937;
    background: #ffffff;
    border: 1px solid #cbd5e1;
  }

  .status-message {
    color: #0b5cab;
  }

  .error-message {
    color: #b42318;
  }

  .table-wrap {
    margin-top: 1rem;
    overflow-x: auto;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    background: #ffffff;
    color: #1f2937;
  }

  th,
  td {
    padding: 0.55rem;
    border: 1px solid #e5e7eb;
    vertical-align: top;
  }

  th {
    background: #f8fafc;
  }

  .cell-note {
    margin-top: 0.2rem;
    color: #667085;
    font-size: 0.86rem;
  }

  .empty-cell {
    text-align: center;
    color: #667085;
  }

  .usage-summary {
    display: flex;
    align-items: baseline;
    gap: 0.35rem;
    margin-bottom: 0.35rem;
  }

  .usage-details summary {
    cursor: pointer;
    color: #0b5cab;
  }

  .usage-details ul {
    margin: 0.5rem 0 0;
    padding-left: 1rem;
  }

  .usage-details li {
    margin: 0.25rem 0;
  }

  .usage-empty {
    color: #667085;
    font-size: 0.92rem;
  }
</style>
