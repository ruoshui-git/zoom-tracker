<script lang="ts">
  import type { AliasBatchActionRequest } from '../../lib/new-app/contracts';
  import { NEW_APP_VIEW_REGISTRY } from '../../lib/new-app/contracts';
  import { frontendArchitecture } from '../../lib/new-app/frontend-architecture';
  import { aliasMappingsQuery, rosterPeopleQuery } from '../../lib/repository';

  const view = NEW_APP_VIEW_REGISTRY.find((entry) => entry.id === 'alias-batch-review');

  if (!view) {
    throw new Error('alias-batch-review view registration is missing.');
  }

  const actionOptions: Array<{ value: AliasBatchActionRequest['action']; label: string }> = [
    { value: 'delete', label: '批量删除' },
    { value: 'retarget', label: '批量改绑' },
    { value: 'append-note', label: '批量追加备注' },
  ];

  const aliasMappings = aliasMappingsQuery;
  const rosterPeople = rosterPeopleQuery;

  let filterText = $state('');
  let sourceFilter = $state<'all' | 'import' | 'manual' | 'provisional'>('all');
  let selectedAction = $state<AliasBatchActionRequest['action']>('delete');
  let selectedAliasIds = $state<number[]>([]);
  let targetPersonId = $state('');
  let noteText = $state('');
  let isBusy = $state(false);
  let statusMessage = $state('');
  let errorMessage = $state('');

  let personNameById = $derived.by(() => {
    const map = new Map<string, string>();
    for (const person of $rosterPeople ?? []) {
      map.set(person.personId, person.canonicalName);
    }
    return map;
  });

  let filteredAliases = $derived.by(() => {
    const keyword = filterText.trim().toLowerCase();
    return ($aliasMappings ?? []).filter((alias) => {
      const matchesKeyword =
        !keyword ||
        alias.zoomName.toLowerCase().includes(keyword) ||
        alias.personId.toLowerCase().includes(keyword) ||
        (personNameById.get(alias.personId) ?? '').toLowerCase().includes(keyword) ||
        alias.notes.toLowerCase().includes(keyword);
      const matchesSource = sourceFilter === 'all' || alias.source === sourceFilter;
      return matchesKeyword && matchesSource;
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

  async function applyBatchAction() {
    isBusy = true;
    statusMessage = '';
    errorMessage = '';

    try {
      const result = await frontendArchitecture.applyAliasBatchAction({
        aliasIds: selectedAliasIds,
        action: selectedAction,
        personId: selectedAction === 'retarget' ? targetPersonId : undefined,
        noteText: selectedAction === 'append-note' ? noteText : undefined,
      });

      statusMessage = `已处理 ${result.affectedCount} 条别名记录。${
        result.warnings.length > 0 ? ` ${result.warnings.join(' ')}` : ''
      }`;
      clearSelection();
      if (selectedAction === 'append-note') {
        noteText = '';
      }
    } catch (error) {
      console.error(error);
      errorMessage = `批处理失败：${error instanceof Error ? error.message : String(error)}`;
    } finally {
      isBusy = false;
    }
  }
</script>

<section class="workspace-card">
  <div class="workspace-header">
    <div>
      <h2>{view.title}</h2>
      <p>{view.summary}</p>
    </div>
    <span class="route-chip">{view.route}</span>
  </div>

  <div class="toolbar">
    <label>
      搜索
      <input bind:value={filterText} type="text" placeholder="Zoom 名称 / 固定编号 / 姓名 / 备注" />
    </label>

    <label>
      来源
      <select bind:value={sourceFilter}>
        <option value="all">全部来源</option>
        <option value="import">导入</option>
        <option value="manual">手动</option>
        <option value="provisional">临时</option>
      </select>
    </label>

    <div class="mini-actions">
      <button type="button" onclick={selectVisible}>选择当前筛选结果</button>
      <button type="button" onclick={clearSelection}>清空选择</button>
    </div>
  </div>

  <div class="batch-panel">
    <label>
      批处理动作
      <select bind:value={selectedAction}>
        {#each actionOptions as option}
          <option value={option.value}>{option.label}</option>
        {/each}
      </select>
    </label>

    {#if selectedAction === 'retarget'}
      <label>
        改绑到
        <select bind:value={targetPersonId}>
          <option value="">请选择人员</option>
          {#each $rosterPeople ?? [] as person}
            <option value={person.personId}>{person.canonicalName} ({person.personId})</option>
          {/each}
        </select>
      </label>
    {/if}

    {#if selectedAction === 'append-note'}
      <label class="wide-field">
        追加备注
        <input bind:value={noteText} type="text" placeholder="会用全角分号追加到现有备注后面" />
      </label>
    {/if}

    <button type="button" onclick={applyBatchAction} disabled={isBusy}>
      应用到 {selectedAliasIds.length} 条记录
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
          <th scope="col">选择</th>
          <th scope="col">Zoom 名称</th>
          <th scope="col">固定编号</th>
          <th scope="col">姓名</th>
          <th scope="col">来源</th>
          <th scope="col">备注</th>
        </tr>
      </thead>
      <tbody>
        {#if filteredAliases.length > 0}
          {#each filteredAliases as alias}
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
              <td>{alias.personId}</td>
              <td>{personNameById.get(alias.personId) ?? '未找到花名册人员'}</td>
              <td>{alias.source}</td>
              <td>{alias.notes || '无'}</td>
            </tr>
          {/each}
        {:else}
          <tr>
            <td colspan="6" class="empty-cell">当前筛选结果下没有别名记录。</td>
          </tr>
        {/if}
      </tbody>
    </table>
  </div>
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
  .toolbar,
  .mini-actions,
  .batch-panel {
    display: flex;
    gap: 0.75rem;
    flex-wrap: wrap;
    align-items: flex-end;
  }

  .workspace-header {
    justify-content: space-between;
    align-items: flex-start;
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

  .toolbar,
  .batch-panel {
    margin-top: 1rem;
  }

  label {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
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

  .empty-cell {
    text-align: center;
    color: #667085;
  }
</style>
