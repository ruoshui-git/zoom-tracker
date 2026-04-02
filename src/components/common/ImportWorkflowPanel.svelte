<script lang="ts">
  import { tick, type Snippet } from 'svelte';
  import SlideOverPanel from './SlideOverPanel.svelte';
  import { pickText, uiLanguage } from '../../lib/i18n-core';

  type Props = {
    isOpen: boolean;
    title: string;
    onClose?: () => void;
    introTitle?: string;
    introTitleEn?: string;
    introText?: string;
    introTextEn?: string;
    fileLabel: string;
    fileLabelEn: string;
    fileAccept: string;
    fileMultiple?: boolean;
    selectedFileNames?: string[];
    showFilenameField?: boolean;
    filenameLabel?: string;
    filenameLabelEn?: string;
    filenamePlaceholder?: string;
    filenamePlaceholderEn?: string;
    filename?: string;
    showRawTextField?: boolean;
    rawTextLabel?: string;
    rawTextLabelEn?: string;
    rawTextPlaceholder?: string;
    rawTextPlaceholderEn?: string;
    rawText?: string;
    isBusy?: boolean;
    errorMessage?: string;
    statusMessage?: string;
    showPreviewButton?: boolean;
    previewDisabled?: boolean;
    clearDisabled?: boolean;
    showCommitButton?: boolean;
    commitDisabled?: boolean;
    previewLabel?: string;
    previewLabelEn?: string;
    clearLabel?: string;
    clearLabelEn?: string;
    commitLabel?: string;
    commitLabelEn?: string;
    previewScrollToken?: number;
    onFileChange: (files: FileList | null) => void;
    onPreview?: () => void;
    onClear: () => void;
    onCommit?: () => void;
    onFilenameInput?: () => void;
    onRawTextInput?: () => void;
    rules?: Snippet;
    summary?: Snippet;
    preview?: Snippet;
  };

  let {
    isOpen,
    title,
    onClose,
    introTitle = '导入说明',
    introTitleEn = 'Import Instructions',
    introText = '',
    introTextEn = '',
    fileLabel,
    fileLabelEn,
    fileAccept,
    fileMultiple = false,
    selectedFileNames = [],
    showFilenameField = true,
    filenameLabel = '文件名',
    filenameLabelEn = 'Filename',
    filenamePlaceholder = '',
    filenamePlaceholderEn = '',
    filename = $bindable(''),
    showRawTextField = true,
    rawTextLabel = '原始文本',
    rawTextLabelEn = 'Raw Text',
    rawTextPlaceholder = '',
    rawTextPlaceholderEn = '',
    rawText = $bindable(''),
    isBusy = false,
    errorMessage = '',
    statusMessage = '',
    showPreviewButton = true,
    previewDisabled = false,
    clearDisabled = false,
    showCommitButton = false,
    commitDisabled = false,
    previewLabel = '预览变更',
    previewLabelEn = 'Preview Changes',
    clearLabel = '清空输入',
    clearLabelEn = 'Clear Input',
    commitLabel = '确认导入',
    commitLabelEn = 'Confirm Import',
    previewScrollToken = 0,
    onFileChange,
    onPreview,
    onClear,
    onCommit,
    onFilenameInput,
    onRawTextInput,
    rules,
    summary,
    preview,
  }: Props = $props();

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  let previewSectionElement = $state<HTMLDivElement | null>(null);
  let lastPreviewScrollToken = $state(0);

  $effect(() => {
    if (
      !previewSectionElement ||
      previewScrollToken <= 0 ||
      previewScrollToken === lastPreviewScrollToken
    ) {
      return;
    }

    lastPreviewScrollToken = previewScrollToken;
    void tick().then(() => {
      previewSectionElement?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
      previewSectionElement?.focus();
    });
  });
</script>

<SlideOverPanel
  {isOpen}
  {title}
  initialWidth={980}
  minWidth={520}
  maxWidth={1200}
  {onClose}
>
  <div class="import-shell">
    <div class="form-header">
      <h3>{t(introTitle, introTitleEn)}</h3>
      {#if introText || introTextEn}
        <p class="form-note">{t(introText, introTextEn)}</p>
      {/if}
    </div>

    {#if rules}
      <div class="section-block">
        {@render rules()}
      </div>
    {/if}

    <div class="control-grid">
      <label>
        <span class="field-label">{t(fileLabel, fileLabelEn)}</span>
        <input
          type="file"
          accept={fileAccept}
          multiple={fileMultiple}
          onchange={(event) =>
            onFileChange((event.currentTarget as HTMLInputElement).files)}
        />
      </label>

      {#if showFilenameField}
        <label>
          <span class="field-label">{t(filenameLabel, filenameLabelEn)}</span>
          <input
            bind:value={filename}
            type="text"
            placeholder={t(filenamePlaceholder, filenamePlaceholderEn)}
            oninput={() => { onFilenameInput?.(); }}
          />
        </label>
      {/if}
    </div>

    {#if selectedFileNames.length > 0}
      <div class="file-list-card">
        <div class="file-list-heading">
          {t('已选择文件', 'Selected Files')}
        </div>
        <ul class="file-list">
          {#each selectedFileNames as name}
            <li>{name}</li>
          {/each}
        </ul>
      </div>
    {/if}

    {#if showRawTextField}
      <label class="text-block">
        <span class="field-label">{t(rawTextLabel, rawTextLabelEn)}</span>
        <textarea
          bind:value={rawText}
          rows="10"
          placeholder={t(rawTextPlaceholder, rawTextPlaceholderEn)}
          oninput={() => { onRawTextInput?.(); }}
        ></textarea>
      </label>
    {/if}

    <div class="button-row">
      {#if showPreviewButton}
        <button
          type="button"
          class="primary-button"
          onclick={() => { onPreview?.(); }}
          disabled={isBusy || previewDisabled}
        >
          {t(previewLabel, previewLabelEn)}
        </button>
      {/if}

      <button
        type="button"
        class="secondary-button"
        onclick={onClear}
        disabled={isBusy || clearDisabled}
      >
        {t(clearLabel, clearLabelEn)}
      </button>

      {#if showCommitButton}
        <button
          type="button"
          class="confirm-button"
          onclick={() => { onCommit?.(); }}
          disabled={isBusy || commitDisabled}
        >
          {t(commitLabel, commitLabelEn)}
        </button>
      {/if}
    </div>

    {#if statusMessage}
      <div class="message-banner status-banner">{statusMessage}</div>
    {/if}

    {#if errorMessage}
      <div class="message-banner error-banner">{errorMessage}</div>
    {/if}

    {#if summary}
      <div class="section-block">
        {@render summary()}
      </div>
    {/if}

    {#if preview}
      <div class="section-block preview-section" bind:this={previewSectionElement} tabindex="-1">
        {@render preview()}
      </div>
    {/if}
  </div>
</SlideOverPanel>

<style>
  .import-shell {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
  }

  .section-block {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .preview-section {
    scroll-margin-top: 1.5rem;
    outline: none;
  }

  .form-header {
    display: flex;
    flex-direction: column;
    gap: 0.55rem;
    padding-bottom: 1rem;
    border-bottom: 1px solid var(--haven-border);
  }

  .form-header h3 {
    margin: 0;
    font-size: 1.25rem;
    font-weight: 600;
    color: var(--haven-text);
  }

  .form-note {
    margin: 0;
    color: var(--haven-text-muted);
    font-size: var(--haven-font-body-sm);
    line-height: 1.65;
  }

  .control-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 0.9rem;
  }

  label,
  .text-block {
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
  }

  .field-label {
    color: var(--haven-text-secondary);
    font-size: var(--haven-font-body-sm);
    font-weight: 600;
  }

  textarea,
  input,
  button {
    color: var(--haven-text);
    background: var(--haven-bg);
    border: 1.5px solid var(--haven-border);
    border-radius: var(--haven-radius);
  }

  textarea,
  input {
    padding: 0.75rem 0.95rem;
    font-size: var(--haven-font-body-sm);
    line-height: 1.55;
  }

  textarea {
    min-height: 12rem;
    resize: vertical;
  }

  textarea:focus,
  input:focus {
    outline: none;
    border-color: var(--haven-primary);
    box-shadow: 0 0 0 3px rgba(30, 58, 95, 0.12);
  }

  .button-row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
    align-items: center;
  }

  .primary-button,
  .secondary-button,
  .confirm-button {
    min-height: 2.85rem;
    padding: 0.72rem 1.25rem;
    font-size: var(--haven-font-body-sm);
    font-weight: 600;
    cursor: pointer;
    transition:
      background var(--haven-transition),
      border-color var(--haven-transition),
      color var(--haven-transition),
      opacity var(--haven-transition);
  }

  .primary-button {
    border-color: var(--haven-primary);
    background: var(--haven-primary);
    color: var(--haven-bg);
  }

  .primary-button:hover:not(:disabled) {
    background: var(--haven-primary-hover);
    border-color: var(--haven-primary-hover);
  }

  .secondary-button {
    border-color: var(--haven-border);
    background: var(--haven-bg);
    color: var(--haven-text-secondary);
  }

  .secondary-button:hover:not(:disabled) {
    background: var(--haven-surface);
    color: var(--haven-text);
  }

  .confirm-button {
    border-color: var(--haven-success);
    background: var(--haven-success);
    color: var(--haven-bg);
  }

  .confirm-button:hover:not(:disabled) {
    background: var(--haven-success-hover);
    border-color: var(--haven-success-hover);
  }

  .primary-button:disabled,
  .secondary-button:disabled,
  .confirm-button:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .message-banner {
    padding: 0.9rem 1rem;
    border-radius: var(--haven-radius);
    font-size: var(--haven-font-body-sm);
    line-height: 1.6;
  }

  .status-banner {
    border: 1px solid var(--haven-info-border);
    background: var(--haven-info-bg);
    color: var(--haven-info);
  }

  .error-banner {
    border: 1px solid var(--haven-danger-border);
    background: var(--haven-danger-bg);
    color: var(--haven-danger);
  }

  .file-list-card {
    padding: 0.95rem 1rem;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    background: var(--haven-surface);
    box-shadow: var(--haven-shadow-sm);
  }

  .file-list-heading {
    margin-bottom: 0.55rem;
    color: var(--haven-text-secondary);
    font-size: var(--haven-font-caption);
    font-weight: 700;
    letter-spacing: 0.03em;
    text-transform: uppercase;
  }

  .file-list {
    margin: 0;
    padding-left: 1.1rem;
    color: var(--haven-text-secondary);
    font-size: var(--haven-font-body-sm);
    line-height: 1.55;
  }
</style>
