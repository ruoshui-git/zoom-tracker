<script lang="ts">
  import { pickText, uiLanguage, exportLanguage, setExportLanguage } from '../../lib/i18n';
  import { toast } from '../../stores/toast';
  import {
    downloadAllAppDataBackup,
    hasBlockingLiveMeetingSession,
    populateExampleConfig,
    resetAllLocalAppData,
    uploadAndImportAllAppData,
  } from '../../lib/repository';
  import ConfirmDialog from '../common/ConfirmDialog.svelte';
  import ClientSecondaryPage from './ClientSecondaryPage.svelte';

  let restoreInput: HTMLInputElement | null = null;
  let isBusy = $state(false);
  let pendingRestoreFile = $state<File | null>(null);
  let isRestoreConfirmOpen = $state(false);
  let isExampleSeedOpen = $state(false);
  let isResetConfirmOpen = $state(false);

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  function handleLanguageChange(newLanguage: 'zh-CN' | 'en') {
    setExportLanguage(newLanguage);
    toast.success(newLanguage === 'zh-CN'
      ? t('导出语言已设置为中文。', 'Export language set to Chinese.')
      : t('导出语言已设置为英文。', 'Export language set to English.')
    );
  }

  async function handleBackupDownload() {
    isBusy = true;

    try {
      const filename = await downloadAllAppDataBackup();
      toast.success(t(
        `完整备份已导出：${filename}`,
        `Full app backup exported: ${filename}`
      ));
    } catch (error) {
      console.error(error);
      const errorMsg = `${t('导出备份失败：', 'Backup export failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
      toast.error(errorMsg);
    } finally {
      isBusy = false;
    }
  }

  function handleRestoreFileSelection(files: FileList | null) {
    const file = files?.[0] ?? null;
    if (!file) {
      return;
    }

    void (async () => {
      if (await hasBlockingLiveMeetingSession()) {
        toast.error(
          t(
            'Meeting Client 当前仍有正在进行的会议，结束后才能恢复完整备份。',
            'A live Meeting Client session is still active. End it before restoring a full backup.'
          )
        );
        if (restoreInput) {
          restoreInput.value = '';
        }
        return;
      }

      pendingRestoreFile = file;
      isRestoreConfirmOpen = true;
    })();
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

    try {
      const counts = await uploadAndImportAllAppData(pendingRestoreFile);
      toast.success(t(
        `完整备份已恢复。会议记录 ${counts.sessions} 条，花名册 ${counts.rosterPeople} 条，名称匹配 ${counts.aliasMappings} 条，会议配置 ${counts.meetingProfiles} 条。`,
        `Backup restored. Sessions: ${counts.sessions}, roster: ${counts.rosterPeople}, matching: ${counts.aliasMappings}, profiles: ${counts.meetingProfiles}.`
      ));
    } catch (error) {
      console.error(error);
      const errorMsg = `${t('恢复备份失败：', 'Backup restore failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
      toast.error(errorMsg);
    } finally {
      isBusy = false;
      cancelRestore();
    }
  }

  async function seedExampleData(language: 'zh-CN' | 'en') {
    isBusy = true;

    try {
      const counts = await populateExampleConfig(language);
      toast.success(
        t(
          `示例数据已写入。花名册 ${counts.rosterPeople} 条，名称匹配 ${counts.aliasMappings} 条，会议配置 ${counts.meetingProfiles} 条。`,
          `Example data added. Roster: ${counts.rosterPeople}, matching: ${counts.aliasMappings}, profiles: ${counts.meetingProfiles}.`
        )
      );
      isExampleSeedOpen = false;
    } catch (error) {
      console.error(error);
      toast.error(
        `${t('写入示例数据失败：', 'Failed to add example data: ')}${
          error instanceof Error ? error.message : String(error)
        }`
      );
    } finally {
      isBusy = false;
    }
  }

  async function confirmResetAllData() {
    isBusy = true;

    try {
      const counts = await resetAllLocalAppData();
      toast.success(
        t(
          `本地数据已清空。会议记录 ${counts.sessions} 条，花名册 ${counts.rosterPeople} 条，名称匹配 ${counts.aliasMappings} 条，会议配置 ${counts.meetingProfiles} 条已重置。`,
          `Local data cleared. Reset ${counts.sessions} sessions, ${counts.rosterPeople} roster entries, ${counts.aliasMappings} matching rows, and ${counts.meetingProfiles} meeting profiles.`
        )
      );
      isResetConfirmOpen = false;
    } catch (error) {
      console.error(error);
      toast.error(
        `${t('清空本地数据失败：', 'Failed to clear local data: ')}${
          error instanceof Error ? error.message : String(error)
        }`
      );
    } finally {
      isBusy = false;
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
            onchange={() => handleLanguageChange('zh-CN')}
          />
          <span>中文</span>
        </label>
        <label class="radio-label">
          <input
            type="radio"
            name="export-language"
            value="en"
            checked={$exportLanguage === 'en'}
            onchange={() => handleLanguageChange('en')}
          />
          <span>English</span>
        </label>
      </div>
    </article>

    <article class="settings-card">
      <div class="card-header">
        <h3>{t('示例数据', 'Example Data')}</h3>
        <p>
          {t(
            '追加一套可立即体验的示例花名册、名称匹配和会议配置。若与现有配置冲突，系统会停止写入并保留原数据。',
            'Append a ready-to-use sample roster, Zoom name matching, and meeting profiles. If any conflicts are found, the app aborts without changing existing data.'
          )}
        </p>
      </div>

      <button
        type="button"
        class="primary-button"
        onclick={() => { isExampleSeedOpen = true; }}
        disabled={isBusy}
      >
        {t('导入示例数据', 'Load Example Data')}
      </button>
    </article>

    <article class="settings-card warn">
      <div class="card-header">
        <h3>{t('清空本地数据', 'Clear Local Data')}</h3>
        <p>
          {t(
            '删除当前设备上的会议记录、花名册、名称匹配、会议配置和同步状态，并恢复为全新空白状态。',
            'Delete meeting records, roster, Zoom name matching, meeting profiles, and sync state on this device, then reset the app to a blank-slate state.'
          )}
        </p>
      </div>

      <button
        type="button"
        class="danger-button"
        onclick={() => { isResetConfirmOpen = true; }}
        disabled={isBusy}
      >
        {t('清空并重置', 'Clear and Reset')}
      </button>
    </article>
  </section>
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

<ConfirmDialog
  isOpen={isResetConfirmOpen}
  title={t('清空本地数据', 'Clear Local Data')}
  message={t(
    '确定要清空当前设备上的所有本地数据吗？这会删除会议记录、花名册、名称匹配、会议配置和同步状态，并恢复为全新空白状态。此操作无法撤销。',
    'Are you sure you want to clear all local data on this device? This deletes meeting records, roster, Zoom name matching, meeting profiles, and sync state, then resets the app to a blank slate. This cannot be undone.'
  )}
  confirmText={t('确认清空', 'Clear Data')}
  cancelText={t('取消', 'Cancel')}
  isDestructive={true}
  onConfirm={confirmResetAllData}
  onCancel={() => { isResetConfirmOpen = false; }}
/>

{#if isExampleSeedOpen}
  <div
    class="seed-dialog-backdrop"
    role="button"
    tabindex="0"
    onclick={(event) => {
      if (event.target === event.currentTarget && !isBusy) {
        isExampleSeedOpen = false;
      }
    }}
    onkeydown={(event) => {
      if (event.key === 'Escape' && !isBusy) {
        isExampleSeedOpen = false;
      }
      if ((event.key === 'Enter' || event.key === ' ') && event.target === event.currentTarget && !isBusy) {
        event.preventDefault();
        isExampleSeedOpen = false;
      }
    }}
  >
    <div class="seed-dialog" role="dialog" aria-modal="true">
      <h3>{t('选择示例数据语言', 'Choose Example Data Language')}</h3>
      <p>
        {t(
          '点击语言按钮后会立即开始写入，这也作为确认操作。',
          'Clicking a language button immediately starts the import and acts as confirmation.'
        )}
      </p>
      <div class="seed-dialog-actions">
        <button
          type="button"
          class="primary-button"
          onclick={() => { void seedExampleData('zh-CN'); }}
          disabled={isBusy}
        >
          中文
        </button>
        <button
          type="button"
          class="primary-button alt-button"
          onclick={() => { void seedExampleData('en'); }}
          disabled={isBusy}
        >
          English
        </button>
        <button
          type="button"
          class="secondary-button"
          onclick={() => { isExampleSeedOpen = false; }}
          disabled={isBusy}
        >
          {t('取消', 'Cancel')}
        </button>
      </div>
    </div>
  </div>
{/if}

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
  .danger-button,
  .secondary-button {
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

  .secondary-button {
    border: 1px solid #cbd5e1;
    background: #ffffff;
    color: #1f2937;
  }

  .alt-button {
    border-color: #0f766e;
    background: #0f766e;
  }

  .primary-button:disabled,
  .danger-button:disabled,
  .secondary-button:disabled {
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

  .hidden-input {
    display: none;
  }

  .seed-dialog-backdrop {
    position: fixed;
    inset: 0;
    padding: 1rem;
    background: rgba(15, 23, 42, 0.45);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 1200;
  }

  .seed-dialog {
    width: min(30rem, 100%);
    padding: 1.25rem;
    border-radius: 16px;
    border: 1px solid #d6dfeb;
    background: #ffffff;
    box-shadow: 0 24px 48px rgba(15, 23, 42, 0.18);
  }

  .seed-dialog h3,
  .seed-dialog p {
    margin: 0;
  }

  .seed-dialog p {
    margin-top: 0.6rem;
    color: #667085;
    line-height: 1.5;
  }

  .seed-dialog-actions {
    margin-top: 1rem;
    display: flex;
    gap: 0.75rem;
    flex-wrap: wrap;
  }
</style>
