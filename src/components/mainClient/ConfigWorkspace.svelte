<script lang="ts">
  import type {
    ConfigImportPreviewRequest,
    ConfigImportPreviewResult,
  } from '../../lib/new-app/contracts';
  import {
    getWorkspaceSummary,
    getWorkspaceTitle,
    pickText,
    uiLanguage,
  } from '../../lib/i18n';
  import { registerFailedExportAttempt } from '../../lib/export-queue';
  import { NEW_APP_VIEW_REGISTRY } from '../../lib/new-app/contracts';
  import { frontendArchitecture } from '../../lib/new-app/frontend-architecture';
  import { readTextFile } from '../../lib/file-transfer';
  import {
    aliasMappingsQuery,
    configDirtyStateQuery,
    meetingProfilesQuery,
    rosterPeopleQuery,
  } from '../../lib/repository';

  const view = NEW_APP_VIEW_REGISTRY.find((entry) => entry.id === 'config-management');

  if (!view) {
    throw new Error('config-management view registration is missing.');
  }

  const rosterPeople = rosterPeopleQuery;
  const aliasMappings = aliasMappingsQuery;
  const meetingProfiles = meetingProfilesQuery;
  const dirtyState = configDirtyStateQuery;

  let selectedKind = $state<ConfigImportPreviewRequest['kind']>('roster');
  let rawText = $state('');
  let filename = $state('');
  let preview = $state<ConfigImportPreviewResult | null>(null);
  let isBusy = $state(false);
  let errorMessage = $state('');
  let statusMessage = $state('');
  let includeRoster = $state(true);
  let includeAliases = $state(true);
  let includeProfiles = $state(true);
  let exportedFilenames = $state<string[]>([]);

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  const importKinds = $derived.by(
    () =>
      [
        { value: 'roster', label: t('花名册 CSV', 'Roster CSV') },
        { value: 'aliases', label: t('别名 CSV', 'Alias Map CSV') },
        { value: 'profiles', label: t('会议配置 JSON', 'Meeting Profiles JSON') },
      ] as Array<{ value: ConfigImportPreviewRequest['kind']; label: string }>
  );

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
      await runPreview();
    } catch (error) {
      console.error(error);
      errorMessage = `${t('读取文件失败：', 'Failed to read file: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
    } finally {
      isBusy = false;
    }
  }

  function resetPreviewState() {
    preview = null;
    errorMessage = '';
    statusMessage = '';
  }

  async function runPreview() {
    if (!rawText.trim()) {
      preview = null;
      errorMessage = t('请先粘贴内容或选择文件。', 'Paste content or choose a file first.');
      statusMessage = '';
      return;
    }

    isBusy = true;
    errorMessage = '';
    statusMessage = '';

    try {
      preview = await frontendArchitecture.previewConfigImport({
        kind: selectedKind,
        filename,
        rawText,
      });
      statusMessage = t('预览已更新，可以继续正式导入。', 'Preview updated. You can continue with the real import.');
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
    if (!rawText.trim()) {
      errorMessage = t('请先准备要导入的内容。', 'Prepare the content to import first.');
      statusMessage = '';
      return;
    }

    isBusy = true;
    errorMessage = '';
    statusMessage = '';

    try {
      const result = await frontendArchitecture.commitConfigImport({
        kind: selectedKind,
        filename,
        rawText,
      });
      statusMessage = t(
        `正式导入完成：${getKindLabel(result.kind)}共导入 ${result.importedCount} 条。`,
        `Import complete: ${getKindLabel(result.kind)} imported ${result.importedCount} row(s).`
      );
      preview = null;
      rawText = '';
      filename = '';
    } catch (error) {
      console.error(error);
      errorMessage = `${t('正式导入失败：', 'Import failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
    } finally {
      isBusy = false;
    }
  }

  async function exportBundle() {
    isBusy = true;
    errorMessage = '';
    statusMessage = '';

    try {
      const result = await frontendArchitecture.exportCurrentConfigBundle({
        includeRoster,
        includeAliases,
        includeProfiles,
      });
      exportedFilenames = result.filenames;
      statusMessage = t(
        '配置导出包已上传，并尝试打开 Zoom 下载页。若没有弹出，可到页面上方的导出中心托盘重新打开。',
        'The config export bundle was uploaded and the Zoom download page was opened. If nothing popped up, reopen it from the export tray at the top.'
      );
    } catch (error) {
      console.error(error);
      exportedFilenames = [];
      const message = error instanceof Error ? error.message : String(error);
      registerFailedExportAttempt({
        kind: 'config-bundle',
        errorMessage: message,
        includeRoster,
        includeAliases,
        includeProfiles,
      });
      errorMessage = `${t('配置导出失败：', 'Config export failed: ')}${message}`;
    } finally {
      isBusy = false;
    }
  }

  function getKindLabel(kind: ConfigImportPreviewRequest['kind']) {
    switch (kind) {
      case 'roster':
        return t('花名册', 'Roster');
      case 'aliases':
        return t('别名表', 'Alias Map');
      case 'profiles':
        return t('会议配置', 'Meeting Profiles');
      default:
        return kind;
    }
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
      <strong>{t('花名册', 'Roster')}</strong>
      <span>{$rosterPeople?.length ?? 0}</span>
      <small>{$dirtyState?.roster ? t('有未导出的本地修改', 'Local changes need export') : t('当前已同步', 'Currently synced')}</small>
    </article>
    <article class="summary-card">
      <strong>{t('别名表', 'Alias Map')}</strong>
      <span>{$aliasMappings?.length ?? 0}</span>
      <small>{$dirtyState?.aliases ? t('有未导出的本地修改', 'Local changes need export') : t('当前已同步', 'Currently synced')}</small>
    </article>
    <article class="summary-card">
      <strong>{t('会议配置', 'Meeting Profiles')}</strong>
      <span>{$meetingProfiles?.length ?? 0}</span>
      <small>{$dirtyState?.profiles ? t('有未导出的本地修改', 'Local changes need export') : t('当前已同步', 'Currently synced')}</small>
    </article>
  </div>

  <section class="subpanel">
    <div class="subpanel-header">
      <div>
        <h3>{t('导入预览与提交', 'Import Preview And Commit')}</h3>
        <p>{t('先预览，再正式提交到本地配置库。', 'Preview first, then commit into the local config store.')}</p>
      </div>
    </div>

    <div class="control-grid">
      <label>
        {t('导入类型', 'Import Type')}
        <select
          bind:value={selectedKind}
          onchange={resetPreviewState}
        >
          {#each importKinds as kind}
            <option value={kind.value}>{kind.label}</option>
          {/each}
        </select>
      </label>

      <label>
        {t('选择文件', 'Choose File')}
        <input
          type="file"
          accept={selectedKind === 'profiles' ? '.json,application/json' : '.csv,text/csv'}
          onchange={(event) => handleFileChange((event.currentTarget as HTMLInputElement).files)}
        />
      </label>

      <label>
        {t('文件名', 'Filename')}
        <input bind:value={filename} type="text" placeholder={t('可选，用于记录导入来源', 'Optional, used to record import source')} />
      </label>
    </div>

    <label class="text-block">
      {t('原始内容', 'Raw Content')}
      <textarea
        bind:value={rawText}
        rows="12"
        placeholder={t('把配置文件内容粘贴到这里，或直接从上方选择文件。', 'Paste config file contents here, or choose a file above.')}
      ></textarea>
    </label>

    <div class="button-row">
      <button type="button" onclick={runPreview} disabled={isBusy}>{t('执行预览', 'Run Preview')}</button>
      <button type="button" onclick={commitImport} disabled={isBusy || !rawText.trim()}>
        {t('正式导入', 'Commit Import')}
      </button>
    </div>

    {#if preview}
      <div class="summary-grid compact">
        <article class="summary-card">
          <strong>{t('通过行数', 'Accepted Rows')}</strong>
          <span>{preview.acceptedRows}</span>
        </article>
        <article class="summary-card warn">
          <strong>{t('拒绝行数', 'Rejected Rows')}</strong>
          <span>{preview.rejectedRows}</span>
        </article>
        <article class="summary-card">
          <strong>{t('预警条数', 'Warnings')}</strong>
          <span>{preview.warnings.length}</span>
        </article>
      </div>

      {#if preview.warnings.length > 0}
        <ul class="warning-list">
          {#each preview.warnings as warning}
            <li>{warning}</li>
          {/each}
        </ul>
      {/if}
    {/if}
  </section>

  <section class="subpanel">
    <div class="subpanel-header">
      <div>
        <h3>{t('配置导出包', 'Config Export Bundle')}</h3>
        <p>{t('统一导出花名册、别名表和会议配置，减少依赖旧面板的手工操作。', 'Export roster, alias map, and meeting profiles together to reduce manual work in the older panel.')}</p>
      </div>
    </div>

    <div class="bundle-row">
      <label class="checkbox-row">
        <input bind:checked={includeRoster} type="checkbox" />
        <span>{t('花名册 CSV', 'Roster CSV')}</span>
      </label>
      <label class="checkbox-row">
        <input bind:checked={includeAliases} type="checkbox" />
        <span>{t('别名表 CSV', 'Alias Map CSV')}</span>
      </label>
      <label class="checkbox-row">
        <input bind:checked={includeProfiles} type="checkbox" />
        <span>{t('会议配置 JSON', 'Meeting Profiles JSON')}</span>
      </label>
      <button
        type="button"
        onclick={exportBundle}
        disabled={isBusy || (!includeRoster && !includeAliases && !includeProfiles)}
      >
        {t('导出当前配置包', 'Export Current Bundle')}
      </button>
    </div>

    {#if exportedFilenames.length > 0}
      <ul class="file-list">
        {#each exportedFilenames as exportFilename}
          <li>{exportFilename}</li>
        {/each}
      </ul>
    {/if}
  </section>

  {#if statusMessage}
    <p class="status-message">{statusMessage}</p>
  {/if}
  {#if errorMessage}
    <p class="error-message">{errorMessage}</p>
  {/if}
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
  .button-row,
  .bundle-row {
    display: flex;
    justify-content: space-between;
    gap: 1rem;
    align-items: flex-start;
    flex-wrap: wrap;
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

  .summary-card.warn {
    border-color: #edd39c;
    background: #fff8e8;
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

  .checkbox-row {
    flex-direction: row;
    align-items: center;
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
  .bundle-row {
    margin-top: 0.9rem;
    align-items: center;
  }

  .warning-list,
  .file-list {
    margin: 0.85rem 0 0;
    padding-left: 1.2rem;
  }

  .warning-list {
    color: #7a2e0b;
  }

  .file-list {
    color: #475467;
  }

  .status-message {
    margin-top: 1rem;
    color: #0b5cab;
  }

  .error-message {
    margin-top: 1rem;
    color: #b42318;
  }
</style>
