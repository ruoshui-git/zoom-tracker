<script lang="ts">
  import {
    aliasMappingsQuery,
    configDirtyStateQuery,
    exportAliasCsv,
    exportProfilesJson,
    exportRosterCsv,
    importAliasFile,
    importMeetingProfilesFile,
    importRosterFile,
    meetingProfilesQuery,
    rosterPeopleQuery,
  } from '../../lib/repository';

  let rosterInput: HTMLInputElement | null = null;
  let aliasInput: HTMLInputElement | null = null;
  let profilesInput: HTMLInputElement | null = null;
  let statusMessage = $state('');
  let isBusy = $state(false);

  let rosterPeople = $derived.by(() => rosterPeopleQuery);
  let aliasMappings = $derived.by(() => aliasMappingsQuery);
  let meetingProfiles = $derived.by(() => meetingProfilesQuery);
  let dirtyState = $derived.by(() => configDirtyStateQuery);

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

  async function handleExport(action: () => Promise<void>, label: string) {
    isBusy = true;
    try {
      await action();
      statusMessage = `${label}导出已生成。如果 Zoom 没有直接下载，请在页面上方的导出托盘中手动下载。`;
    } catch (error) {
      console.error(error);
      statusMessage = `${label}导出失败：${error instanceof Error ? error.message : String(error)}`;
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
  .action-card {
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

  .status-message {
    margin: 1rem 0 0;
    color: #0b5cab;
  }

  .hidden-input {
    display: none;
  }
</style>
