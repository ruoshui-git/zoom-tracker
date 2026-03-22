<script lang="ts">
  import type {
    ConfigImportPreviewRequest,
    ConfigImportPreviewResult,
  } from '../../lib/new-app/contracts';
  import { NEW_APP_VIEW_REGISTRY } from '../../lib/new-app/contracts';
  import { frontendArchitecture } from '../../lib/new-app/frontend-architecture';
  import { readTextFile } from '../../lib/file-transfer';

  const view = NEW_APP_VIEW_REGISTRY.find((entry) => entry.id === 'config-management');

  if (!view) {
    throw new Error('config-management view registration is missing.');
  }

  const importKinds: Array<{ value: ConfigImportPreviewRequest['kind']; label: string }> = [
    { value: 'roster', label: '花名册 CSV' },
    { value: 'aliases', label: '别名 CSV' },
    { value: 'profiles', label: '会议配置 JSON' },
  ];

  let selectedKind = $state<ConfigImportPreviewRequest['kind']>('roster');
  let rawText = $state('');
  let filename = $state('');
  let preview = $state<ConfigImportPreviewResult | null>(null);
  let isBusy = $state(false);
  let errorMessage = $state('');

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
      await runPreview();
    } catch (error) {
      console.error(error);
      errorMessage = `读取文件失败：${error instanceof Error ? error.message : String(error)}`;
    } finally {
      isBusy = false;
    }
  }

  async function runPreview() {
    if (!rawText.trim()) {
      preview = null;
      errorMessage = '请先粘贴内容或选择文件。';
      return;
    }

    isBusy = true;
    errorMessage = '';

    try {
      preview = await frontendArchitecture.previewConfigImport({
        kind: selectedKind,
        filename,
        rawText,
      });
    } catch (error) {
      console.error(error);
      preview = null;
      errorMessage = `预览失败：${error instanceof Error ? error.message : String(error)}`;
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

  <div class="control-grid">
    <label>
      导入类型
      <select bind:value={selectedKind}>
        {#each importKinds as kind}
          <option value={kind.value}>{kind.label}</option>
        {/each}
      </select>
    </label>

    <label>
      选择文件
      <input
        type="file"
        accept={selectedKind === 'profiles' ? '.json,application/json' : '.csv,text/csv'}
        onchange={(event) => handleFileChange((event.currentTarget as HTMLInputElement).files)}
      />
    </label>

    <label>
      文件名
      <input bind:value={filename} type="text" placeholder="可选，仅用于记录预览来源" />
    </label>
  </div>

  <label class="text-block">
    原始内容
    <textarea
      bind:value={rawText}
      rows="12"
      placeholder="把配置文件内容粘贴到这里，或直接从上方选择文件。"
    ></textarea>
  </label>

  <div class="button-row">
    <button type="button" onclick={runPreview} disabled={isBusy}>执行预览</button>
    <span class="hint">正式导入和导出仍可在上方的配置面板中完成。</span>
  </div>

  {#if errorMessage}
    <p class="error-message">{errorMessage}</p>
  {/if}

  {#if preview}
    <div class="summary-grid">
      <article class="summary-card">
        <strong>通过行数</strong>
        <span>{preview.acceptedRows}</span>
      </article>
      <article class="summary-card warn">
        <strong>拒绝行数</strong>
        <span>{preview.rejectedRows}</span>
      </article>
      <article class="summary-card">
        <strong>预警条数</strong>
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
  .button-row {
    display: flex;
    justify-content: space-between;
    gap: 1rem;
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

  .button-row {
    margin-top: 0.9rem;
  }

  .hint {
    color: #667085;
    font-size: 0.92rem;
  }

  .error-message {
    color: #b42318;
  }

  .summary-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
    gap: 0.75rem;
    margin-top: 1rem;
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

  .warning-list {
    margin: 0.85rem 0 0;
    padding-left: 1.2rem;
    color: #7a2e0b;
  }
</style>
