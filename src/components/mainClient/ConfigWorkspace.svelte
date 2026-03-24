<script lang="ts">
  import type { ConfigImportPreviewResult } from '../../lib/new-app/contracts';
  import type { RosterPerson } from '../../lib/models';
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

  type PreviewChange = ConfigImportPreviewResult['changes'][number];

  const view = NEW_APP_VIEW_REGISTRY.find((entry) => entry.id === 'config-management');

  if (!view) {
    throw new Error('config-management view registration is missing.');
  }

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
  let includeRoster = $state(true);
  let includeAliases = $state(true);
  let includeProfiles = $state(true);
  let exportedFilenames = $state<string[]>([]);

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  function invalidatePreview() {
    preview = null;
    errorMessage = '';
    statusMessage = '';
  }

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
        '文件已载入，请先查看预览再确认导入。',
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
      preview = await frontendArchitecture.previewConfigImport({
        kind: 'roster',
        filename,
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
      const result = await frontendArchitecture.commitConfigImport({
        kind: 'roster',
        filename,
        rawText,
        commitPlan: preview.commitPlan,
      });
      statusMessage = t(
        `已确认导入，共应用 ${result.importedCount} 条变更。`,
        `Import confirmed. Applied ${result.importedCount} change(s).`
      );
      preview = null;
      rawText = '';
      filename = '';
    } catch (error) {
      console.error(error);
      errorMessage = `${t('导入失败：', 'Import failed: ')}${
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
      case 'reject':
        return t('拒绝', 'Reject');
      default:
        return action;
    }
  }

  function getActionClass(action: PreviewChange['action']) {
    return `action-${action}`;
  }

  function formatRecord(record: RosterPerson | null | undefined) {
    if (!record) {
      return t('无', 'None');
    }

    const parts = [
      `ID ${record.personId}`,
      record.canonicalName,
      record.pinyin ? `${t('拼音', 'Pinyin')}: ${record.pinyin}` : '',
      record.group ? `${t('分组', 'Group')}: ${record.group}` : t('分组: 空', 'Group: blank'),
      record.attendanceLevel
        ? `${t('出席层级', 'Attendance Level')}: ${record.attendanceLevel}`
        : t('出席层级: 空', 'Attendance Level: blank'),
      record.active ? t('启用', 'Active') : t('停用', 'Inactive'),
      record.provisional ? t('临时人员', 'Provisional') : '',
    ].filter(Boolean);

    return parts.join('\n');
  }

  function formatNotes(change: PreviewChange) {
    if (change.notes.length === 0) {
      return t('无', 'None');
    }
    return change.notes.join('\n');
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
      <strong>{t('用户名匹配表', 'Name Match Table')}</strong>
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
        <h3>{t('roster.csv 导入', 'roster.csv Import')}</h3>
        <p>{t('支持文件上传和原始文本粘贴，但都必须先预览，再确认导入。', 'Supports both file upload and raw-text paste, but both must go through preview before confirm.')}</p>
      </div>
    </div>

    <ul class="rule-list">
      <li>{t('支持表头：id、canonicalName/姓名、pinyin/拼音、group/分组、attendanceLevel/出席层级、active/启用、delete/删除。', 'Supported headers: id, canonicalName/姓名, pinyin/拼音, group/分组, attendanceLevel/出席层级, active/启用, delete/删除.')}</li>
      <li>{t('更新时空白的可选列表示“保持原值”。没有 id 时必须提供 canonicalName/姓名。', 'For updates, blank optional cells mean “keep existing value.” canonicalName/姓名 is required when id is missing.')}</li>
      <li>{t('删除行必须带 id。若别名仍指向该 id，预览会发出警告。', 'Delete rows must include id. The preview will warn if aliases still point at that id.')}</li>
    </ul>

    <div class="control-grid">
      <label>
        {t('选择 roster.csv', 'Choose roster.csv')}
        <input
          type="file"
          accept=".csv,text/csv"
          onchange={(event) => handleFileChange((event.currentTarget as HTMLInputElement).files)}
        />
      </label>

      <label>
        {t('文件名', 'Filename')}
        <input
          bind:value={filename}
          type="text"
          placeholder={t('可选，用于记录导入来源', 'Optional, used to record import source')}
          oninput={invalidatePreview}
        />
      </label>
    </div>

    <label class="text-block">
      {t('CSV 原始文本', 'Raw CSV Text')}
      <textarea
        bind:value={rawText}
        rows="12"
        placeholder={t('把 roster.csv 内容粘贴到这里，或从上方选择文件。', 'Paste roster.csv contents here, or choose a file above.')}
        oninput={invalidatePreview}
      ></textarea>
    </label>

    <div class="button-row">
      <button type="button" class="primary-button" onclick={runPreview} disabled={isBusy || !rawText.trim()}>
        {t('预览变更', 'Preview Changes')}
      </button>
      <button type="button" class="secondary-button" onclick={clearInput} disabled={isBusy || (!rawText && !filename && !preview)}>
        {t('清空输入', 'Clear Input')}
      </button>
    </div>

    {#if preview}
      <div class="summary-grid compact">
        <article class="summary-card">
          <strong>{t('总行数', 'Total Rows')}</strong>
          <span>{preview.summary.totalRows}</span>
        </article>
        <article class="summary-card good">
          <strong>{t('新增', 'Adds')}</strong>
          <span>{preview.summary.addCount}</span>
        </article>
        <article class="summary-card good">
          <strong>{t('更新', 'Updates')}</strong>
          <span>{preview.summary.updateCount}</span>
        </article>
        <article class="summary-card warn">
          <strong>{t('删除', 'Deletes')}</strong>
          <span>{preview.summary.deleteCount}</span>
        </article>
        <article class="summary-card alert">
          <strong>{t('拒绝', 'Rejected')}</strong>
          <span>{preview.summary.rejectCount}</span>
        </article>
        <article class="summary-card">
          <strong>{t('预警', 'Warnings')}</strong>
          <span>{preview.summary.warningCount}</span>
        </article>
      </div>

      {#if preview.warnings.length > 0}
        <ul class="warning-list">
          {#each preview.warnings as warning}
            <li>{warning}</li>
          {/each}
        </ul>
      {/if}

      <div class="button-row confirm-row">
        <button type="button" class="confirm-button" onclick={commitImport} disabled={isBusy || !preview.commitPlan}>
          {t('确认导入', 'Confirm Import')}
        </button>
        <span class="confirm-hint">
          {#if preview.commitPlan}
            {t('已完成预览，可以提交这些变更。', 'Preview complete. You can now commit these changes.')}
          {:else}
            {t('当前预览没有可提交的变更。', 'This preview does not contain any committable changes.')}
          {/if}
        </span>
      </div>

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
                  <td>
                    <span class={`action-pill ${getActionClass(change.action)}`}>
                      {getActionLabel(change.action)}
                    </span>
                  </td>
                  <td>{change.personId ?? '—'}</td>
                  <td><div class="record-text">{formatRecord(change.before ?? null)}</div></td>
                  <td><div class="record-text">{formatRecord(change.after ?? null)}</div></td>
                  <td>
                    <div class="record-text">{formatNotes(change)}</div>
                    {#if change.aliasImpactCount}
                      <div class="cell-note">
                        {t('别名影响', 'Alias impact')}: {change.aliasImpactCount}
                      </div>
                    {/if}
                  </td>
                </tr>
              {/each}
            {:else}
              <tr>
                <td colspan="6" class="empty-cell">
                  {t('当前预览没有可显示的行。', 'There are no preview rows to display.')}
                </td>
              </tr>
            {/if}
          </tbody>
        </table>
      </div>
    {/if}
  </section>

  <section class="subpanel">
    <div class="subpanel-header">
      <div>
        <h3>{t('当前花名册', 'Current Roster')}</h3>
        <p>{t('这里会显示系统中的固定编号，方便准备更新 CSV。', 'This shows the system IDs currently in the app so you can prepare update CSVs.')}</p>
      </div>
    </div>

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th scope="col">{t('ID', 'ID')}</th>
            <th scope="col">{t('姓名', 'Canonical Name')}</th>
            <th scope="col">{t('拼音', 'Pinyin')}</th>
            <th scope="col">{t('分组', 'Group')}</th>
            <th scope="col">{t('出席层级', 'Attendance Level')}</th>
            <th scope="col">{t('启用', 'Active')}</th>
          </tr>
        </thead>
        <tbody>
          {#if ($rosterPeople?.length ?? 0) > 0}
            {#each $rosterPeople ?? [] as person}
              <tr>
                <td>{person.personId}</td>
                <td>{person.canonicalName}</td>
                <td>{person.pinyin}</td>
                <td>{person.group || '—'}</td>
                <td>{person.attendanceLevel || '—'}</td>
                <td>{person.active ? t('是', 'Yes') : t('否', 'No')}</td>
              </tr>
            {/each}
          {:else}
            <tr>
              <td colspan="6" class="empty-cell">
                {t('当前还没有花名册。导出时仍会生成只有表头的 CSV。', 'There is no roster yet. Export will still generate a CSV with headers only.')}
              </td>
            </tr>
          {/if}
        </tbody>
      </table>
    </div>
  </section>

  <section class="subpanel">
    <div class="subpanel-header">
      <div>
        <h3>{t('配置导出包', 'Config Export Bundle')}</h3>
        <p>{t('统一导出花名册、用户名匹配表和会议配置。', 'Export roster, name match table, and meeting profiles together.')}</p>
      </div>
    </div>

    <div class="bundle-row">
      <label class="checkbox-row">
        <input bind:checked={includeRoster} type="checkbox" />
        <span>{t('花名册 CSV', 'Roster CSV')}</span>
      </label>
      <label class="checkbox-row">
        <input bind:checked={includeAliases} type="checkbox" />
        <span>{t('用户名匹配表 CSV', 'Name Match Table CSV')}</span>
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
    color: #475467;
  }

  .warning-list {
    color: #7a2e0b;
  }

  .file-list {
    color: #475467;
  }

  textarea,
  input,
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

  .confirm-row {
    margin-top: 1rem;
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

  .confirm-hint {
    color: #475467;
    font-size: 0.95rem;
  }

  .table-wrap {
    margin-top: 1rem;
    overflow: auto;
    border: 1px solid #d6dfeb;
    border-radius: 12px;
  }

  .preview-table-wrap {
    max-height: 32rem;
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

  .preview-table-wrap th {
    position: sticky;
    top: 0;
    background: #f8fbff;
    z-index: 1;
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

  .cell-note {
    margin-top: 0.35rem;
    color: #667085;
    font-size: 0.9rem;
  }

  .empty-cell {
    color: #667085;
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
