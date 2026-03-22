<script lang="ts">
  import { NEW_APP_VIEW_REGISTRY } from '../../lib/new-app/contracts';
  import { frontendArchitecture } from '../../lib/new-app/frontend-architecture';
  import { sessionListQuery } from '../../lib/repository';

  const view = NEW_APP_VIEW_REGISTRY.find((entry) => entry.id === 'export-center');

  if (!view) {
    throw new Error('export-center view registration is missing.');
  }

  const sessionRecords = sessionListQuery;

  let selectedSessionId = $state('');
  let includeJson = $state(true);
  let includeSummaryCsv = $state(true);
  let includeSnapshotCsv = $state(true);
  let isBusy = $state(false);
  let statusMessage = $state('');
  let errorMessage = $state('');
  let generatedFiles = $state<string[]>([]);

  async function exportSelectedSession() {
    if (!selectedSessionId) {
      errorMessage = '请先选择要导出的会话。';
      statusMessage = '';
      return;
    }

    isBusy = true;
    errorMessage = '';
    statusMessage = '';

    try {
      const result = await frontendArchitecture.prepareExportPackage({
        sessionId: Number(selectedSessionId),
        includeJson,
        includeSummaryCsv,
        includeSnapshotCsv,
      });
      generatedFiles = result.filenames;
      statusMessage = '导出文件已生成，并同步加入顶部导出托盘。';
    } catch (error) {
      console.error(error);
      generatedFiles = [];
      errorMessage = `导出失败：${error instanceof Error ? error.message : String(error)}`;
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
    <label class="wide-field">
      选择会话
      <select bind:value={selectedSessionId}>
        <option value="">请选择</option>
        {#each $sessionRecords ?? [] as session}
          <option value={String(session.id)}>
            {(session.needsExport ? '待导出 / ' : '') +
              (session.meetingTopic ?? '未命名会议') +
              ' / ' +
              session.sessionId}
          </option>
        {/each}
      </select>
    </label>

    <label class="checkbox-row">
      <input bind:checked={includeJson} type="checkbox" />
      <span>JSON 档案</span>
    </label>
    <label class="checkbox-row">
      <input bind:checked={includeSummaryCsv} type="checkbox" />
      <span>汇总 CSV</span>
    </label>
    <label class="checkbox-row">
      <input bind:checked={includeSnapshotCsv} type="checkbox" />
      <span>快照 CSV</span>
    </label>

    <button type="button" onclick={exportSelectedSession} disabled={isBusy}>生成导出包</button>
  </div>

  {#if statusMessage}
    <p class="status-message">{statusMessage}</p>
  {/if}
  {#if errorMessage}
    <p class="error-message">{errorMessage}</p>
  {/if}

  {#if generatedFiles.length > 0}
    <ul class="file-list">
      {#each generatedFiles as filename}
        <li>{filename}</li>
      {/each}
    </ul>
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
  .toolbar {
    display: flex;
    gap: 0.75rem;
    flex-wrap: wrap;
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

  .toolbar {
    margin-top: 1rem;
    align-items: center;
  }

  .wide-field {
    min-width: min(100%, 280px);
    flex: 1 1 280px;
  }

  label {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }

  .checkbox-row {
    flex-direction: row;
    align-items: center;
  }

  select,
  button,
  input {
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

  .file-list {
    margin: 0.9rem 0 0;
    padding-left: 1.2rem;
    color: #475467;
  }
</style>
