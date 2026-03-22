<script lang="ts">
  import { DateTime } from 'luxon';
  import {
    aliasMappingsQuery,
    configDirtyStateQuery,
    deleteAliasMappingEntries,
    deleteAliasMappingEntry,
    exportAliasCsv,
    exportProfilesJson,
    exportRosterCsv,
    importAliasFile,
    importMeetingProfilesFile,
    importRosterFile,
    meetingProfilesQuery,
    rosterPeopleQuery,
    saveAliasMappingEntry,
    sessionListQuery,
  } from '../../lib/repository';
  import type { AliasMapping } from '../../lib/models';
  import { normalizeName } from '../../lib/name-utils';

  let rosterInput: HTMLInputElement | null = null;
  let aliasInput: HTMLInputElement | null = null;
  let profilesInput: HTMLInputElement | null = null;
  let statusMessage = $state('');
  let isBusy = $state(false);
  let editingAliasId = $state<number | null>(null);
  let aliasDraftZoomName = $state('');
  let aliasDraftPersonId = $state('');
  let aliasDraftNotes = $state('');
  let aliasSearch = $state('');
  let aliasSourceFilter = $state<'all' | AliasMapping['source']>('all');
  let aliasUsageFilter = $state<'all' | 'used' | 'unused'>('all');
  let aliasSort = $state<'recent' | 'usage' | 'name'>('recent');
  let selectedAliasIds = $state<Record<number, true>>({});

  let rosterPeople = $derived.by(() => rosterPeopleQuery);
  let aliasMappings = $derived.by(() => aliasMappingsQuery);
  let meetingProfiles = $derived.by(() => meetingProfilesQuery);
  let sessionList = $derived.by(() => sessionListQuery);
  let dirtyState = $derived.by(() => configDirtyStateQuery);
  let aliasRows = $derived.by(() =>
    [...($aliasMappings ?? [])].sort((left, right) => {
      const leftTime = left.lastUsedAt ?? left.createdAt;
      const rightTime = right.lastUsedAt ?? right.createdAt;
      return rightTime.localeCompare(leftTime);
    })
  );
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
  let aliasSourceCounts = $derived.by(() => {
    const counts = {
      import: 0,
      manual: 0,
      provisional: 0,
    };

    for (const alias of $aliasMappings ?? []) {
      counts[alias.source] += 1;
    }

    return counts;
  });
  let filteredAliasRows = $derived.by(() => {
    const search = aliasSearch.trim().toLowerCase();

    return [...aliasRows]
      .filter((alias) => {
        if (aliasSourceFilter !== 'all' && alias.source !== aliasSourceFilter) {
          return false;
        }

        const usageCount = getAliasUsage(alias).length;
        if (aliasUsageFilter === 'used' && usageCount === 0) {
          return false;
        }
        if (aliasUsageFilter === 'unused' && usageCount > 0) {
          return false;
        }

        if (!search) {
          return true;
        }

        const rosterName = getRosterName(alias.personId).toLowerCase();
        return (
          alias.zoomName.toLowerCase().includes(search) ||
          alias.personId.toLowerCase().includes(search) ||
          rosterName.includes(search) ||
          alias.notes.toLowerCase().includes(search)
        );
      })
      .sort((left, right) => {
        if (aliasSort === 'usage') {
          const usageDiff = getAliasUsage(right).length - getAliasUsage(left).length;
          if (usageDiff !== 0) {
            return usageDiff;
          }
        }

        if (aliasSort === 'name') {
          const leftLabel = `${getRosterName(left.personId)} ${left.zoomName}`;
          const rightLabel = `${getRosterName(right.personId)} ${right.zoomName}`;
          return leftLabel.localeCompare(rightLabel, 'zh-CN');
        }

        const leftTime = left.lastUsedAt ?? left.createdAt;
        const rightTime = right.lastUsedAt ?? right.createdAt;
        return rightTime.localeCompare(leftTime);
      });
  });
  let selectedVisibleAliasIds = $derived.by(() =>
    filteredAliasRows
      .map((alias) => alias.id)
      .filter((id): id is number => id !== undefined)
      .filter((id) => Boolean(selectedAliasIds[id]))
  );

  async function handleImport(
    files: FileList | null,
    importer: (file: File) => Promise<number>,
    label: string
  ) {
    const file = files?.[0];
    if (!file) {
      return;
    }

    isBusy = true;
    try {
      const count = await importer(file);
      statusMessage = `${label}导入成功，共 ${count} 条。`;
    } catch (error) {
      console.error(error);
      statusMessage = `${label}导入失败：${error instanceof Error ? error.message : String(error)}`;
    } finally {
      isBusy = false;
    }
  }

  async function handleExport(action: () => Promise<unknown>, label: string) {
    isBusy = true;
    try {
      await action();
      statusMessage = `${label}导出已上传，并尝试打开 Zoom 下载页。若没有弹出，可到页面上方的导出中心托盘重新打开。`;
    } catch (error) {
      console.error(error);
      statusMessage = `${label}导出失败：${error instanceof Error ? error.message : String(error)}`;
    } finally {
      isBusy = false;
    }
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
    aliasDraftPersonId = alias.personId;
    aliasDraftNotes = alias.notes;
  }

  function formatTime(value?: string) {
    if (!value) {
      return '未使用';
    }
    return DateTime.fromISO(value).toFormat('yyyy-LL-dd HH:mm:ss');
  }

  function getRosterName(personId: string) {
    return ($rosterPeople ?? []).find((person) => person.personId === personId)?.canonicalName ?? personId;
  }

  function getAliasUsage(alias: AliasMapping) {
    return (
      aliasUsageByKey.get(`${normalizeName(alias.zoomName)}::${alias.personId}`) ?? []
    );
  }

  function getAliasSourceLabel(source: AliasMapping['source']) {
    switch (source) {
      case 'import':
        return '导入';
      case 'manual':
        return '人工';
      case 'provisional':
        return '临时人员';
      default:
        return source;
    }
  }

  function getAliasSourceSummary(alias: AliasMapping) {
    const person = ($rosterPeople ?? []).find((entry) => entry.personId === alias.personId);
    const targetLabel = person?.provisional ? '目标为临时人员' : '目标为花名册人员';
    return `${getAliasSourceLabel(alias.source)} · 创建于 ${formatTime(alias.createdAt)} · ${targetLabel}`;
  }

  function toggleAliasSelection(id: number, checked: boolean) {
    if (checked) {
      selectedAliasIds = {
        ...selectedAliasIds,
        [id]: true,
      };
      return;
    }

    const next = { ...selectedAliasIds };
    delete next[id];
    selectedAliasIds = next;
  }

  function selectFilteredAliases() {
    const next = { ...selectedAliasIds };
    for (const id of filteredAliasRows
      .map((alias) => alias.id)
      .filter((id): id is number => id !== undefined)) {
      next[id] = true;
    }
    selectedAliasIds = next;
  }

  function clearAliasSelection() {
    selectedAliasIds = {};
  }

  async function saveAliasDraft() {
    isBusy = true;
    try {
      await saveAliasMappingEntry({
        id: editingAliasId ?? undefined,
        zoomName: aliasDraftZoomName,
        personId: aliasDraftPersonId,
        notes: aliasDraftNotes,
        source: editingAliasId ? undefined : 'manual',
      });
      statusMessage = editingAliasId
        ? '别名映射已更新。'
        : '已新增手动别名映射。';
      resetAliasEditor();
    } catch (error) {
      console.error(error);
      statusMessage = `保存别名失败：${error instanceof Error ? error.message : String(error)}`;
    } finally {
      isBusy = false;
    }
  }

  async function deleteAlias(id?: number) {
    if (id === undefined) {
      return;
    }

    isBusy = true;
    try {
      await deleteAliasMappingEntry(id);
      statusMessage = '别名映射已删除。';
      if (editingAliasId === id) {
        resetAliasEditor();
      }
    } catch (error) {
      console.error(error);
      statusMessage = `删除别名失败：${error instanceof Error ? error.message : String(error)}`;
    } finally {
      isBusy = false;
    }
  }

  async function deleteSelectedAliases() {
    if (selectedVisibleAliasIds.length === 0) {
      return;
    }

    isBusy = true;
    try {
      const deleted = await deleteAliasMappingEntries(selectedVisibleAliasIds);
      statusMessage = `已批量删除 ${deleted} 条别名映射。`;
      if (
        editingAliasId !== null &&
        selectedVisibleAliasIds.includes(editingAliasId)
      ) {
        resetAliasEditor();
      }
      clearAliasSelection();
    } catch (error) {
      console.error(error);
      statusMessage = `批量删除别名失败：${error instanceof Error ? error.message : String(error)}`;
    } finally {
      isBusy = false;
    }
  }
</script>

<section class="config-panel">
  <div class="panel-header">
    <div>
      <h3>配置管理</h3>
      <p>可在主客户端或会议中导入/导出花名册、别名表和会议配置。</p>
    </div>
    {#if isBusy}
      <p class="busy">正在处理文件，请稍等…</p>
    {/if}
  </div>

  <div class="stats-grid">
    <div class="stat-card">
      <strong>花名册</strong>
      <span>{$rosterPeople?.length ?? 0} 人</span>
      {#if $dirtyState?.roster}
        <em>有未导出的本地修改</em>
      {/if}
    </div>
    <div class="stat-card">
      <strong>别名表</strong>
      <span>{$aliasMappings?.length ?? 0} 条</span>
      {#if $dirtyState?.aliases}
        <em>有未导出的本地修改</em>
      {/if}
    </div>
    <div class="stat-card">
      <strong>会议配置</strong>
      <span>{$meetingProfiles?.length ?? 0} 条</span>
      {#if $dirtyState?.profiles}
        <em>有未导出的本地修改</em>
      {/if}
    </div>
  </div>

  <div class="action-grid">
    <div class="action-card">
      <h4>花名册 CSV</h4>
      <div class="button-row">
        <button type="button" onclick={() => rosterInput?.click()}>导入</button>
        <button type="button" onclick={() => handleExport(exportRosterCsv, '花名册')}>
          导出
        </button>
      </div>
      <input
        bind:this={rosterInput}
        class="hidden-input"
        type="file"
        accept=".csv,text/csv"
        onchange={(event) =>
          handleImport((event.currentTarget as HTMLInputElement).files, importRosterFile, '花名册')}
      />
    </div>

    <div class="action-card">
      <h4>别名表 CSV</h4>
      <div class="button-row">
        <button type="button" onclick={() => aliasInput?.click()}>导入</button>
        <button type="button" onclick={() => handleExport(exportAliasCsv, '别名表')}>
          导出
        </button>
      </div>
      <input
        bind:this={aliasInput}
        class="hidden-input"
        type="file"
        accept=".csv,text/csv"
        onchange={(event) =>
          handleImport((event.currentTarget as HTMLInputElement).files, importAliasFile, '别名表')}
      />
    </div>

    <div class="action-card">
      <h4>会议配置 JSON</h4>
      <div class="button-row">
        <button type="button" onclick={() => profilesInput?.click()}>导入</button>
        <button type="button" onclick={() => handleExport(exportProfilesJson, '会议配置')}>
          导出
        </button>
      </div>
      <input
        bind:this={profilesInput}
        class="hidden-input"
        type="file"
        accept=".json,application/json"
        onchange={(event) =>
          handleImport(
            (event.currentTarget as HTMLInputElement).files,
            importMeetingProfilesFile,
            '会议配置'
          )}
      />
    </div>
  </div>

  <section class="alias-section">
    <div class="alias-header">
      <div>
        <h4>别名管理</h4>
        <p>集中查看最近使用的别名，并可按来源、命中情况和关键字批量筛查。</p>
      </div>
      {#if editingAliasId !== null}
        <button type="button" onclick={resetAliasEditor} disabled={isBusy}>取消编辑</button>
      {/if}
    </div>

    <div class="alias-summary-grid">
      <div class="alias-summary-card">
        <strong>全部映射</strong>
        <span>{$aliasMappings?.length ?? 0}</span>
      </div>
      <div class="alias-summary-card">
        <strong>导入来源</strong>
        <span>{aliasSourceCounts.import}</span>
      </div>
      <div class="alias-summary-card">
        <strong>人工来源</strong>
        <span>{aliasSourceCounts.manual}</span>
      </div>
      <div class="alias-summary-card">
        <strong>临时人员</strong>
        <span>{aliasSourceCounts.provisional}</span>
      </div>
      <div class="alias-summary-card">
        <strong>当前筛选结果</strong>
        <span>{filteredAliasRows.length}</span>
      </div>
    </div>

    <div class="alias-editor">
      <input
        type="text"
        placeholder="Zoom 名称"
        bind:value={aliasDraftZoomName}
        disabled={isBusy}
      />
      <select bind:value={aliasDraftPersonId} disabled={isBusy}>
        <option value="">选择花名册人员</option>
        {#each $rosterPeople ?? [] as person}
          <option value={person.personId}>
            {person.canonicalName}
            {#if person.subgroup}
              · {person.subgroup}
            {/if}
            {#if person.provisional}
              · 临时
            {/if}
          </option>
        {/each}
      </select>
      <input
        type="text"
        placeholder="备注"
        bind:value={aliasDraftNotes}
        disabled={isBusy}
      />
      <button
        type="button"
        onclick={saveAliasDraft}
        disabled={isBusy || !aliasDraftZoomName.trim() || !aliasDraftPersonId}
      >
        {editingAliasId !== null ? '保存修改' : '新增别名'}
      </button>
    </div>

    <div class="alias-filters">
      <input
        type="text"
        placeholder="搜索 Zoom 名称 / 姓名 / 固定编号 / 备注"
        bind:value={aliasSearch}
        disabled={isBusy}
      />
      <select bind:value={aliasSourceFilter} disabled={isBusy}>
        <option value="all">全部来源</option>
        <option value="import">仅导入</option>
        <option value="manual">仅人工</option>
        <option value="provisional">仅临时人员</option>
      </select>
      <select bind:value={aliasUsageFilter} disabled={isBusy}>
        <option value="all">全部命中情况</option>
        <option value="used">仅有档案命中</option>
        <option value="unused">仅无档案命中</option>
      </select>
      <select bind:value={aliasSort} disabled={isBusy}>
        <option value="recent">按最近使用排序</option>
        <option value="usage">按档案命中排序</option>
        <option value="name">按姓名/Zoom 名称排序</option>
      </select>
    </div>

    {#if filteredAliasRows.length > 0}
      <div class="alias-batch-bar">
        <span>当前已选 {selectedVisibleAliasIds.length} / {filteredAliasRows.length} 条</span>
        <button type="button" onclick={selectFilteredAliases} disabled={isBusy}>
          全选当前筛选
        </button>
        <button
          type="button"
          onclick={clearAliasSelection}
          disabled={isBusy || selectedVisibleAliasIds.length === 0}
        >
          清空选择
        </button>
        <button
          type="button"
          class="danger"
          onclick={deleteSelectedAliases}
          disabled={isBusy || selectedVisibleAliasIds.length === 0}
        >
          批量删除
        </button>
      </div>
    {/if}

    {#if aliasRows.length > 0}
      <div class="alias-table-wrap">
        <table class="alias-table">
          <thead>
            <tr>
              <th scope="col">选择</th>
              <th scope="col">Zoom 名称</th>
              <th scope="col">对应人员</th>
              <th scope="col">来源</th>
              <th scope="col">来源详情</th>
              <th scope="col">备注</th>
              <th scope="col">最近使用</th>
              <th scope="col">历史档案</th>
              <th scope="col">操作</th>
            </tr>
          </thead>
          <tbody>
            {#each filteredAliasRows as alias}
              {@const usageHistory = getAliasUsage(alias)}
              <tr>
                <td>
                  {#if alias.id !== undefined}
                    <input
                      type="checkbox"
                      checked={Boolean(selectedAliasIds[alias.id])}
                      disabled={isBusy}
                      onchange={(event) =>
                        toggleAliasSelection(
                          alias.id!,
                          (event.currentTarget as HTMLInputElement).checked
                        )}
                    />
                  {/if}
                </td>
                <td>{alias.zoomName}</td>
                <td>{getRosterName(alias.personId)}</td>
                <td>{getAliasSourceLabel(alias.source)}</td>
                <td>{getAliasSourceSummary(alias)}</td>
                <td>{alias.notes || ''}</td>
                <td>{formatTime(alias.lastUsedAt ?? alias.createdAt)}</td>
                <td>
                  <div class="usage-summary">
                    <strong>{usageHistory.length}</strong>
                    <span>个档案</span>
                  </div>
                  {#if usageHistory.length > 0}
                    <details class="usage-details">
                      <summary>查看最近记录</summary>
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
                    <span class="usage-empty">尚无档案命中</span>
                  {/if}
                </td>
                <td class="alias-actions">
                  <button type="button" onclick={() => startEditingAlias(alias)} disabled={isBusy}>
                    编辑
                  </button>
                  <button type="button" onclick={() => deleteAlias(alias.id)} disabled={isBusy}>
                    删除
                  </button>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
      {#if filteredAliasRows.length === 0}
        <p class="alias-empty">当前筛选条件下没有匹配的别名映射。</p>
      {/if}
    {:else}
      <p class="alias-empty">当前还没有别名映射。</p>
    {/if}
  </section>

  {#if statusMessage}
    <p class="status-message">{statusMessage}</p>
  {/if}
</section>

<style>
  .config-panel {
    margin: 1rem 0 2rem;
    padding: 1rem;
    border: 1px solid #d1d9e6;
    border-radius: 14px;
    background: #f8fbff;
    text-align: left;
    color: #1f2937;
  }

  .panel-header {
    display: flex;
    justify-content: space-between;
    gap: 1rem;
    align-items: flex-start;
    margin-bottom: 1rem;
  }

  .panel-header h3 {
    margin: 0 0 0.25rem;
  }

  .panel-header p {
    margin: 0;
  }

  .busy {
    color: #1f6feb;
    font-weight: 600;
  }

  .stats-grid,
  .action-grid {
    display: grid;
    gap: 0.75rem;
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  }

  .stats-grid {
    margin-bottom: 1rem;
  }

  .stat-card,
  .action-card,
  .alias-section {
    padding: 0.9rem;
    border-radius: 12px;
    background: white;
    border: 1px solid #dbe4f0;
    color: #1f2937;
  }

  .stat-card {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }

  .stat-card em {
    color: #b54708;
    font-style: normal;
    font-size: 0.92rem;
  }

  .action-card h4 {
    margin: 0 0 0.75rem;
  }

  .alias-section {
    margin-top: 1rem;
  }

  .alias-header,
  .alias-editor,
  .alias-filters,
  .alias-batch-bar,
  .alias-actions {
    display: flex;
    gap: 0.75rem;
    flex-wrap: wrap;
  }

  .alias-header {
    justify-content: space-between;
    align-items: flex-start;
    margin-bottom: 0.75rem;
  }

  .alias-header h4,
  .alias-header p {
    margin: 0;
  }

  .alias-header p {
    margin-top: 0.25rem;
  }

  .alias-editor {
    margin-bottom: 0.75rem;
  }

  .alias-filters {
    margin-bottom: 0.75rem;
  }

  .alias-batch-bar {
    align-items: center;
    margin-bottom: 0.75rem;
  }

  .alias-editor input,
  .alias-editor select,
  .alias-filters input,
  .alias-filters select,
  .alias-header button,
  .alias-batch-bar button,
  .alias-actions button {
    color: #1f2937;
    background: #ffffff;
    border: 1px solid #cbd5e1;
  }

  .alias-editor input,
  .alias-editor select,
  .alias-filters input,
  .alias-filters select {
    min-width: min(100%, 220px);
  }

  .alias-summary-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
    gap: 0.75rem;
    margin-bottom: 0.75rem;
  }

  .alias-summary-card {
    padding: 0.75rem;
    border-radius: 12px;
    border: 1px solid #e5e7eb;
    background: #f8fafc;
    color: #1f2937;
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
  }

  .alias-table-wrap {
    overflow-x: auto;
  }

  .alias-table {
    width: 100%;
    border-collapse: collapse;
    color: #1f2937;
  }

  .alias-table th,
  .alias-table td {
    border: 1px solid #e5e7eb;
    padding: 0.55rem;
    vertical-align: top;
  }

  .alias-table th {
    background: #f8fafc;
  }

  .alias-empty {
    margin: 0;
    color: #475467;
  }

  .usage-summary {
    display: flex;
    align-items: baseline;
    gap: 0.35rem;
    margin-bottom: 0.35rem;
  }

  .usage-summary strong {
    font-size: 1rem;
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

  .button-row {
    display: flex;
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  .button-row button {
    color: #1f2937;
    background: #ffffff;
    border: 1px solid #cbd5e1;
  }

  .alias-batch-bar .danger {
    border-color: #d92d20;
    color: #b42318;
  }

  .status-message {
    margin: 1rem 0 0;
    color: #0b5cab;
  }

  .hidden-input {
    display: none;
  }
</style>
