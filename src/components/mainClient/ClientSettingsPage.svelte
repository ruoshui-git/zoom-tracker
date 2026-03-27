<script lang="ts">
  import { pickText, uiLanguage, exportLanguage, setExportLanguage } from '../../lib/i18n';
  import {
    downloadAllAppDataBackup,
    uploadAndImportAllAppData,
  } from '../../lib/repository';
  import { toast } from '../../stores/toast';
  import ConfirmDialog from '../common/ConfirmDialog.svelte';
  import ClientSecondaryPage from './ClientSecondaryPage.svelte';

  let restoreInput: HTMLInputElement | null = null;
  let isBusy = $state(false);
  let statusMessage = $state('');
  let errorMessage = $state('');
  let pendingRestoreFile = $state<File | null>(null);
  let isRestoreConfirmOpen = $state(false);

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  async function handleBackupDownload() {
    isBusy = true;
    errorMessage = '';

    try {
      const filename = await downloadAllAppDataBackup();
      statusMessage = t(
        `已导出完整应用备份：${filename}`,
        `Full app backup exported: ${filename}`
      );
      toast.success(t('完整备份已导出。', 'Full backup exported.'));
    } catch (error) {
      console.error(error);
      errorMessage = `${t('导出备份失败：', 'Backup export failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
      toast.error(errorMessage);
    } finally {
      isBusy = false;
    }
  }

  function handleRestoreFileSelection(files: FileList | null) {
    const file = files?.[0] ?? null;
    if (!file) {
      return;
    }

    pendingRestoreFile = file;
    isRestoreConfirmOpen = true;
  }

  function cancelRestore() {
    pendingRestoreFile = null;
    isRestoreConfirmOpen = false;
    if (restoreInput) {
      restoreInput.value = '';
    }
  }

  async function confirmRestore() {
    if (!pendingRestoreFile) {
      return;
    }

    isBusy = true;
    errorMessage = '';
    statusMessage = '';

    try {
      const counts = await uploadAndImportAllAppData(pendingRestoreFile);
      statusMessage = t(
        `已恢复备份。会议记录 ${counts.sessions} 条，花名册 ${counts.rosterPeople} 条，名称匹配 ${counts.aliasMappings} 条，会议配置 ${counts.meetingProfiles} 条。`,
        `Backup restored. Sessions: ${counts.sessions}, roster: ${counts.rosterPeople}, matching: ${counts.aliasMappings}, profiles: ${counts.meetingProfiles}.`
      );
      toast.success(t('完整备份已恢复。', 'Full backup restored.'));
    } catch (error) {
      console.error(error);
      errorMessage = `${t('恢复备份失败：', 'Backup restore failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
      toast.error(errorMessage);
    } finally {
      isBusy = false;
      cancelRestore();
    }
  }
</script>

<ClientSecondaryPage
  titleZh="其他设置"
  titleEn="Other Settings"
  summaryZh="管理完整应用备份，并为后续设置项预留空间。"
  summaryEn="Manage full app backups and leave room for future settings."
>
  <section class="settings-grid">
    <article class="settings-card">
      <div class="card-header">
        <h3>{t('完整数据备份', 'Full Data Backup')}</h3>
        <p>
          {t(
            '导出包含会议记录、花名册、名称匹配、会议配置和应用元数据的 JSON 备份。',
            'Export a JSON backup containing meeting records, roster, name matching, meeting profiles, and app metadata.'
          )}
        </p>
      </div>

      <button
        type="button"
        class="primary-button"
        onclick={handleBackupDownload}
        disabled={isBusy}
      >
        {t('导出完整备份', 'Export Full Backup')}
      </button>
    </article>

    <article class="settings-card warn">
      <div class="card-header">
        <h3>{t('恢复完整备份', 'Restore Full Backup')}</h3>
        <p>
          {t(
            '恢复时会先清空当前本地数据库，再导入备份内容，请务必确认文件来源正确。',
            'Restore clears the current local database first, then imports the backup, so confirm the file source carefully.'
          )}
        </p>
      </div>

      <input
        bind:this={restoreInput}
        class="hidden-input"
        type="file"
        accept=".json,application/json"
        onchange={(event) =>
          handleRestoreFileSelection((event.currentTarget as HTMLInputElement).files)}
      />

      <button
        type="button"
        class="danger-button"
        onclick={() => restoreInput?.click()}
        disabled={isBusy}
      >
        {t('选择并恢复备份', 'Choose Backup to Restore')}
      </button>
    </article>

    <article class="settings-card">
      <div class="card-header">
        <h3>{t('导出语言', 'Export Language')}</h3>
        <p>
          {t(
            '选择导出 CSV 文件时使用的语言。导入时会自动识别中英文表头。',
            'Select the language for CSV exports. Imports automatically detect both Chinese and English headers.'
          )}
        </p>
      </div>

      <div class="language-selector">
        <label class="radio-label">
          <input
            type="radio"
            name="export-language"
            value="zh-CN"
            checked={$exportLanguage === 'zh-CN'}
            onchange={() => setExportLanguage('zh-CN')}
          />
          <span>中文</span>
        </label>
        <label class="radio-label">
          <input
            type="radio"
            name="export-language"
            value="en"
            checked={$exportLanguage === 'en'}
            onchange={() => setExportLanguage('en')}
          />
          <span>English</span>
        </label>
      </div>
    </article>

    <article class="settings-card muted">
      <div class="card-header">
        <h3>{t('更多设置', 'More Settings')}</h3>
        <p>
          {t(
            '后续的应用设置项会继续放在这里，当前先保留占位。',
            'Future app settings will be added here later; this section is intentionally reserved for now.'
          )}
        </p>
      </div>
    </article>
  </section>

  {#if statusMessage}
    <p class="status-message">{statusMessage}</p>
  {/if}

  {#if errorMessage}
    <p class="error-message">{errorMessage}</p>
  {/if}
</ClientSecondaryPage>

<ConfirmDialog
  isOpen={isRestoreConfirmOpen}
  title={t('恢复完整备份', 'Restore Full Backup')}
  message={t(
    `确定要恢复备份 "${pendingRestoreFile?.name ?? ''}" 吗？当前本地数据会被清空后再导入备份内容。`,
    `Are you sure you want to restore backup "${pendingRestoreFile?.name ?? ''}"? Current local data will be cleared before the backup is imported.`
  )}
  confirmText={t('确认恢复', 'Restore')}
  cancelText={t('取消', 'Cancel')}
  isDestructive={true}
  onConfirm={confirmRestore}
  onCancel={cancelRestore}
/>

<style>
  .settings-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
    gap: 1rem;
  }

  .settings-card {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    padding: 1rem;
    border: 1px solid #d6dfeb;
    border-radius: 16px;
    background: #ffffff;
  }

  .settings-card.warn {
    border-color: #f0b6b2;
    background: #fff8f7;
  }

  .settings-card.muted {
    background: #f8fbff;
  }

  .card-header h3,
  .card-header p {
    margin: 0;
  }

  .card-header p {
    margin-top: 0.4rem;
    color: #667085;
    line-height: 1.5;
  }

  .primary-button,
  .danger-button {
    width: fit-content;
    padding: 0.6rem 1rem;
    border-radius: 8px;
    font-weight: 600;
  }

  .primary-button {
    border: 1px solid #0b5cab;
    background: #0b5cab;
    color: #ffffff;
  }

  .danger-button {
    border: 1px solid #b42318;
    background: #ffffff;
    color: #b42318;
  }

  .primary-button:disabled,
  .danger-button:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .language-selector {
    display: flex;
    gap: 1.5rem;
    align-items: center;
  }

  .radio-label {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    cursor: pointer;
    font-size: 0.95rem;
    color: #374151;
  }

  .radio-label input[type="radio"] {
    width: 1.1rem;
    height: 1.1rem;
    cursor: pointer;
    accent-color: #0b5cab;
  }

  .status-message {
    margin: 1rem 0 0;
    color: #0b5cab;
  }

  .error-message {
    margin: 1rem 0 0;
    color: #b42318;
  }

  .hidden-input {
    display: none;
  }
</style>
