<script lang="ts">
  import { DateTime } from 'luxon';
  import { pickText, uiLanguage } from '../../lib/i18n';
  import {
    aliasMappingsQuery,
    configDirtyStateQuery,
    deleteAliasMappingEntries,
    deleteAliasMappingEntry,
    downloadAllAppDataBackup,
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
    uploadAndImportAllAppData,
  } from '../../lib/repository';
  import type { AliasMapping } from '../../lib/models';
  import { normalizeName } from '../../lib/name-utils';

  let rosterInput: HTMLInputElement | null = null;
  let aliasInput: HTMLInputElement | null = null;
  let profilesInput: HTMLInputElement | null = null;
  let backupInput: HTMLInputElement | null = null;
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

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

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
      'session-reconciliation': 0,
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
      statusMessage = t(
        `${label}${t('导入成功，共', ' imported successfully with ')} ${count} ${t('条。', 'row(s).')}`,
        `${label} imported successfully with ${count} row(s).`
      );
    } catch (error) {
      console.error(error);
      statusMessage = `${label}${t('导入失败：', ' import failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
    } finally {
      isBusy = false;
    }
  }

  async function handleExport(action: () => Promise<unknown>, label: string) {
    isBusy = true;
    try {
      await action();
      statusMessage = `${label}${t(
        '导出已上传，并尝试打开 Zoom 下载页。若没有弹出，可到页面上方的导出中心托盘重新打开。',
        ' export was uploaded and the Zoom download page was opened. If nothing popped up, reopen it from the export tray at the top.'
      )}`;
    } catch (error) {
      console.error(error);
      statusMessage = `${label}${t('导出失败：', ' export failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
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
      return t('未使用', 'Unused');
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
        ? t('用户名匹配已更新。', 'Name match updated.')
        : t('已新增用户名匹配。', 'Manual name match added.');
      resetAliasEditor();
    } catch (error) {
      console.error(error);
      statusMessage = `${t('保存用户名匹配失败：', 'Failed to save name match: ')}${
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
    try {
      await deleteAliasMappingEntry(id);
      statusMessage = t('用户名匹配已删除。', 'Name match deleted.');
      if (editingAliasId === id) {
        resetAliasEditor();
      }
    } catch (error) {
      console.error(error);
      statusMessage = `${t('删除用户名匹配失败：', 'Failed to delete name match: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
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
      statusMessage = t(
        `已批量删除 ${deleted} 条用户名匹配。`,
        `Deleted ${deleted} name match(es) in bulk.`
      );
      if (
        editingAliasId !== null &&
        selectedVisibleAliasIds.includes(editingAliasId)
      ) {
        resetAliasEditor();
      }
      clearAliasSelection();
    } catch (error) {
      console.error(error);
      statusMessage = `${t('批量删除用户名匹配失败：', 'Bulk delete failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
    } finally {
      isBusy = false;
    }
  }

  async function handleBackupExport() {
    isBusy = true;
    try {
      const filename = await downloadAllAppDataBackup();
      statusMessage = `${t('已导出完整备份：', 'Full backup exported: ')}${filename}`;
    } catch (error) {
      console.error(error);
      statusMessage = `${t('导出备份失败：', 'Backup export failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
    } finally {
      isBusy = false;
    }
  }

  async function handleBackupImport(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;

    isBusy = true;
    try {
      const counts = await uploadAndImportAllAppData(file);
      statusMessage = t(
        `已恢复备份：${counts.sessions} 份会议、${counts.rosterPeople} 人名单、${counts.aliasMappings} 条用户名匹配、${counts.meetingProfiles} 个会议配置。`,
        `Backup restored: ${counts.sessions} session(s), ${counts.rosterPeople} roster people, ${counts.aliasMappings} name matches, ${counts.meetingProfiles} meeting profiles.`
      );
    } catch (error) {
      console.error(error);
      statusMessage = `${t('恢复备份失败：', 'Backup restore failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
    } finally {
      isBusy = false;
    }
  }
</script>

<section class="config-panel">
  <div class="panel-header">
    <div>
      <h3>{t('配置管理', 'Config Manager')}</h3>
      <p>{t('可在主客户端或会议中导入/导出名单、用户名匹配表和会议配置。', 'Import or export roster, name match table, and meeting profiles from either the main client or the meeting view.')}</p>
    </div>
    {#if isBusy}
      <p class="busy">{t('正在处理文件，请稍等…', 'Processing files, please wait...')}</p>
    {/if}
  </div>

  <div class="stats-grid">
    <div class="stat-card">
      <strong>{t('名单', 'Roster')}</strong>
      <span>{$rosterPeople?.length ?? 0} {t('人', 'people')}</span>
      {#if $dirtyState?.roster}
        <em>{t('有未导出的本地修改', 'Local changes need export')}</em>
      {/if}
    </div>
    <div class="stat-card">
      <strong>{t('用户名匹配表', 'Name Match Table')}</strong>
      <span>{$aliasMappings?.length ?? 0} {t('条', 'rows')}</span>
      {#if $dirtyState?.aliases}
        <em>{t('有未导出的本地修改', 'Local changes need export')}</em>
      {/if}
    </div>
    <div class="stat-card">
      <strong>{t('会议配置', 'Meeting Profiles')}</strong>
      <span>{$meetingProfiles?.length ?? 0} {t('条', 'rows')}</span>
      {#if $dirtyState?.profiles}
        <em>{t('有未导出的本地修改', 'Local changes need export')}</em>
      {/if}
    </div>
  </div>

  <div class="action-grid">
    <div class="action-card">
      <h4>{t('名单 CSV', 'Roster CSV')}</h4>
      <div class="button-row">
        <button type="button" onclick={() => rosterInput?.click()}>{t('导入', 'Import')}</button>
        <button type="button" onclick={() => handleExport(exportRosterCsv, t('名单', 'Roster'))}>
          {t('导出', 'Export')}
        </button>
      </div>
      <input
        bind:this={rosterInput}
        class="hidden-input"
        type="file"
        accept=".csv,text/csv"
        onchange={(event) =>
          handleImport((event.currentTarget as HTMLInputElement).files, importRosterFile, t('名单', 'Roster'))}
      />
    </div>

    <div class="action-card">
      <h4>{t('用户名匹配表 CSV', 'Name Match Table CSV')}</h4>
      <div class="button-row">
        <button type="button" onclick={() => aliasInput?.click()}>{t('导入', 'Import')}</button>
        <button type="button" onclick={() => handleExport(exportAliasCsv, t('用户名匹配表', 'Name Match Table'))}>
          {t('导出', 'Export')}
        </button>
      </div>
      <input
        bind:this={aliasInput}
        class="hidden-input"
        type="file"
        accept=".csv,text/csv"
        onchange={(event) =>
          handleImport((event.currentTarget as HTMLInputElement).files, importAliasFile, t('用户名匹配表', 'Name Match Table'))}
      />
    </div>

    <div class="action-card">
      <h4>{t('会议配置 JSON', 'Meeting Profiles JSON')}</h4>
      <div class="button-row">
        <button type="button" onclick={() => profilesInput?.click()}>{t('导入', 'Import')}</button>
        <button type="button" onclick={() => handleExport(exportProfilesJson, t('会议配置', 'Meeting Profiles'))}>
          {t('导出', 'Export')}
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
            t('会议配置', 'Meeting Profiles')
          )}
      />
    </div>
  </div>

  <section class="alias-section">
    <div class="alias-header">
      <div>
        <h4>{t('用户名匹配管理', 'Name Match Management')}</h4>
        <p>{t('集中查看最近使用的用户名匹配，并可按来源、命中情况和关键字批量筛查。', 'Review recent name matches in one place and filter them by source, usage, and keywords.')}</p>
      </div>
      {#if editingAliasId !== null}
        <button type="button" onclick={resetAliasEditor} disabled={isBusy}>{t('取消编辑', 'Cancel Edit')}</button>
      {/if}
    </div>

    <div class="alias-summary-grid">
      <div class="alias-summary-card">
        <strong>{t('全部映射', 'All Mappings')}</strong>
        <span>{$aliasMappings?.length ?? 0}</span>
      </div>
      <div class="alias-summary-card">
        <strong>{t('导入来源', 'Imported')}</strong>
        <span>{aliasSourceCounts.import}</span>
      </div>
      <div class="alias-summary-card">
        <strong>{t('人工来源', 'Manual')}</strong>
        <span>{aliasSourceCounts.manual}</span>
      </div>
      <div class="alias-summary-card">
        <strong>{t('临时人员', 'Provisional')}</strong>
        <span>{aliasSourceCounts.provisional}</span>
      </div>
      <div class="alias-summary-card">
        <strong>{t('当前筛选结果', 'Filtered Results')}</strong>
        <span>{filteredAliasRows.length}</span>
      </div>
    </div>

    <div class="alias-editor">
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
            {#if person.subgroup}
              · {person.subgroup}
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
        {editingAliasId !== null ? t('保存修改', 'Save Changes') : t('新增别名', 'Add Alias')}
      </button>
    </div>

    <div class="alias-filters">
      <input
        type="text"
        placeholder={t('搜索 Zoom 名称 / 姓名 / 固定编号 / 备注', 'Search Zoom name / name / person ID / notes')}
        bind:value={aliasSearch}
        disabled={isBusy}
      />
      <select bind:value={aliasSourceFilter} disabled={isBusy}>
        <option value="all">{t('全部来源', 'All sources')}</option>
        <option value="import">{t('仅导入', 'Import only')}</option>
        <option value="manual">{t('仅人工', 'Manual only')}</option>
        <option value="provisional">{t('仅临时人员', 'Provisional only')}</option>
      </select>
      <select bind:value={aliasUsageFilter} disabled={isBusy}>
        <option value="all">{t('全部命中情况', 'All usage')}</option>
        <option value="used">{t('仅有档案命中', 'Used in archives')}</option>
        <option value="unused">{t('仅无档案命中', 'Unused in archives')}</option>
      </select>
      <select bind:value={aliasSort} disabled={isBusy}>
        <option value="recent">{t('按最近使用排序', 'Sort by recent use')}</option>
        <option value="usage">{t('按档案命中排序', 'Sort by archive hits')}</option>
        <option value="name">{t('按姓名/Zoom 名称排序', 'Sort by name / Zoom name')}</option>
      </select>
    </div>

    {#if filteredAliasRows.length > 0}
      <div class="alias-batch-bar">
        <span>{t('当前已选', 'Selected')} {selectedVisibleAliasIds.length} / {filteredAliasRows.length} {t('条', 'rows')}</span>
        <button type="button" onclick={selectFilteredAliases} disabled={isBusy}>
          {t('全选当前筛选', 'Select Filtered')}
        </button>
        <button
          type="button"
          onclick={clearAliasSelection}
          disabled={isBusy || selectedVisibleAliasIds.length === 0}
        >
          {t('清空选择', 'Clear Selection')}
        </button>
        <button
          type="button"
          class="danger"
          onclick={deleteSelectedAliases}
          disabled={isBusy || selectedVisibleAliasIds.length === 0}
        >
          {t('批量删除', 'Bulk Delete')}
        </button>
      </div>
    {/if}

    {#if aliasRows.length > 0}
      <div class="alias-table-wrap">
        <table class="alias-table">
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
          </tbody>
        </table>
      </div>
      {#if filteredAliasRows.length === 0}
        <p class="alias-empty">{t('当前筛选条件下没有用户名匹配。', 'No name matches match the current filters.')}</p>
      {/if}
    {:else}
      <p class="alias-empty">{t('当前还没有用户名匹配。', 'There are no name matches yet.')}</p>
    {/if}
  </section>

  <section class="backup-section">
    <div class="backup-header">
      <h3>{t('完整数据备份', 'Full Data Backup')}</h3>
      <p>{t('导出或恢复所有应用数据，包括会议记录、名单、用户名匹配表和会议配置。', 'Export or restore all app data including meeting records, roster, name matches, and meeting profiles.')}</p>
    </div>
    <div class="backup-actions">
      <button type="button" onclick={handleBackupExport} disabled={isBusy}>
        {t('导出完整备份', 'Export Full Backup')}
      </button>
      <button type="button" onclick={() => backupInput?.click()} disabled={isBusy}>
        {t('恢复备份', 'Restore Backup')}
      </button>
      <input
        bind:this={backupInput}
        class="hidden-input"
        type="file"
        accept=".json,application/json"
        onchange={(event) => handleBackupImport((event.currentTarget as HTMLInputElement).files)}
      />
    </div>
    <p class="backup-note">
      {t('注意：恢复备份将覆盖当前所有数据。建议先导出当前数据作为备份。', 'Note: Restoring a backup will overwrite all current data. Consider exporting current data first as a backup.')}
    </p>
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

  .backup-section {
    margin-top: 1.5rem;
    padding: 1.25rem;
    border-radius: 12px;
    background: #fff9eb;
    border: 1px solid #fcd34d;
  }

  .backup-header h3 {
    margin: 0 0 0.5rem;
    color: #92400e;
  }

  .backup-header p {
    margin: 0 0 1rem;
    color: #78350f;
    font-size: 0.9rem;
  }

  .backup-actions {
    display: flex;
    gap: 0.75rem;
    flex-wrap: wrap;
    align-items: center;
  }

  .backup-note {
    margin: 0.75rem 0 0;
    color: #92400e;
    font-size: 0.85rem;
    font-style: italic;
  }
</style>
