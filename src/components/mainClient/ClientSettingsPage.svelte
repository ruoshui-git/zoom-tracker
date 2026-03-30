<script lang="ts">
  import { pickText, uiLanguage, exportLanguage, setExportLanguage } from '../../lib/i18n';
  import { toast } from '../../stores/toast';
  import { meetingScale, type MeetingScale } from '../../stores/meeting-scale';
  import {
    downloadAllAppDataBackup,
    populateExampleConfig,
    resetAllLocalAppData,
    setMeetingScalePreference,
    uploadAndImportAllAppData,
  } from '../../lib/repository';
  import { isMeetingLiveSessionBlocking } from '../../lib/meeting-sync-state';
  import { get } from 'svelte/store';
  import Tooltip from '../common/Tooltip.svelte';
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

  const meetingScaleOptions: Array<{
    value: MeetingScale;
    zh: string;
    en: string;
  }> = [
    { value: 'compact', zh: '紧凑', en: 'Compact' },
    { value: 'medium', zh: '中等', en: 'Medium' },
    { value: 'large', zh: '大号', en: 'Large' },
    { value: 'xlarge', zh: '超大', en: 'Extra Large' },
    { value: 'xxlarge', zh: '特大', en: 'Maximum' },
  ];

  // pendingMeetingScaleIndex tracks the slider thumb position during drag (visual only, not yet saved)
  let pendingMeetingScaleIndex = $state<number | null>(null);

  let selectedMeetingScaleIndex = $derived(
    pendingMeetingScaleIndex ??
      Math.max(
        0,
        meetingScaleOptions.findIndex((option) => option.value === $meetingScale)
      )
  );

  let selectedMeetingScaleOption = $derived(
    meetingScaleOptions[selectedMeetingScaleIndex] ?? meetingScaleOptions[0]
  );

  async function handleMeetingScaleSliderInput(value: string) {
    const parsedIndex = Number(value);
    if (!Number.isInteger(parsedIndex)) {
      return;
    }

    const option = meetingScaleOptions[parsedIndex];
    if (!option || option.value === $meetingScale) {
      return;
    }

    try {
      await setMeetingScalePreference(option.value);
      pendingMeetingScaleIndex = null;
      toast.success(
        t(
          `会议界面字号已设为${option.zh}。`,
          `Meeting UI size set to ${option.en}.`
        )
      );
    } catch (error) {
      console.error(error);
      toast.error(
        `${t('保存会议界面字号失败：', 'Failed to save Meeting UI size: ')}${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }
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

    if (get(isMeetingLiveSessionBlocking)) {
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

  function openResetConfirmDialog() {
    if (get(isMeetingLiveSessionBlocking)) {
      toast.error(
        t(
          'Meeting Client 当前仍有正在进行的会议，结束后才能清空本地数据。',
          'A live Meeting Client session is still active. End it before clearing local data.'
        )
      );
      return;
    }
    isResetConfirmOpen = true;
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

    <article class="settings-card">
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

      {#if $isMeetingLiveSessionBlocking}
        <Tooltip content={t('Meeting Client 当前有正在进行的会议，无法恢复数据。请先结束会议。', 'A live meeting is in progress. End it before restoring data.')}>
          <button
            type="button"
            class="danger-button"
            onclick={() => restoreInput?.click()}
            disabled={isBusy || $isMeetingLiveSessionBlocking}
          >
            {t('选择并恢复备份', 'Choose Backup to Restore')}
          </button>
        </Tooltip>
      {:else}
        <button
          type="button"
          class="danger-button"
          onclick={() => restoreInput?.click()}
          disabled={isBusy}
        >
          {t('选择并恢复备份', 'Choose Backup to Restore')}
        </button>
      {/if}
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
        <h3>{t('会议界面字号', 'Meeting UI Size')}</h3>
        <p>
          {t(
            '设置 Meeting 界面的默认显示大小。会议中也可随时通过标题栏切换。',
            'Set the default display size for the Meeting panel. You can also change it on the fly during a meeting.'
          )}
        </p>
      </div>

      <div class="scale-selector scale-slider-block">
        <div class="scale-slider-label-row" aria-hidden="true">
          <span class="scale-slider-end scale-slider-end-small">A-</span>
          <span class="scale-slider-end scale-slider-end-large">A+</span>
        </div>

        <input
          class="scale-slider"
          type="range"
          min="0"
          max="4"
          step="1"
          value={selectedMeetingScaleIndex}
          aria-label={t('会议界面字号', 'Meeting UI size')}
          oninput={(event) => {
            pendingMeetingScaleIndex = Number((event.currentTarget as HTMLInputElement).value);
          }}
          onchange={(event) => {
            void handleMeetingScaleSliderInput((event.currentTarget as HTMLInputElement).value);
          }}
        />

        <div class="scale-slider-ticks" aria-hidden="true">
          {#each meetingScaleOptions as _, index}
            <span
              class="scale-slider-tick"
              class:scale-slider-tick-active={index <= selectedMeetingScaleIndex}
            ></span>
          {/each}
        </div>

        <p class="scale-slider-selection">
          {t('当前：', 'Current: ')}{t(selectedMeetingScaleOption.zh, selectedMeetingScaleOption.en)}
        </p>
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

    <article class="settings-card danger-zone">
      <div class="card-header">
        <h3>{t('清空本地数据', 'Clear Local Data')}</h3>
        <p>
          {t(
            '删除当前设备上的会议记录、花名册、名称匹配、会议配置和同步状态，并恢复为全新空白状态。',
            'Delete meeting records, roster, Zoom name matching, meeting profiles, and sync state on this device, then reset the app to a blank-slate state.'
          )}
        </p>
      </div>

      {#if $isMeetingLiveSessionBlocking}
        <Tooltip content={t('Meeting Client 当前有正在进行的会议，无法清空数据。请先结束会议。', 'A live meeting is in progress. End it before clearing data.')}>
          <button
            type="button"
            class="danger-button"
            onclick={() => { openResetConfirmDialog(); }}
            disabled={isBusy || $isMeetingLiveSessionBlocking}
          >
            {t('清空并重置', 'Clear and Reset')}
          </button>
        </Tooltip>
      {:else}
        <button
          type="button"
          class="danger-button"
          onclick={() => { openResetConfirmDialog(); }}
          disabled={isBusy}
        >
          {t('清空并重置', 'Clear and Reset')}
        </button>
      {/if}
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
    gap: 16px;
    align-items: start;
  }

  .settings-card {
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 20px;
    margin: 0;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    background: var(--haven-bg);
    box-shadow: var(--haven-shadow-sm);
  }

  .danger-zone {
    border: 2px solid var(--haven-danger);
    background: var(--haven-danger-bg);
  }

  .card-header h3,
  .card-header p {
    margin: 0;
  }

  .card-header h3 {
    font-size: 18px;
    font-weight: 600;
    color: var(--haven-text);
    line-height: 1.35;
  }

  .card-header p {
    margin-top: 12px;
    font-size: 14px;
    color: var(--haven-text-muted);
    line-height: 1.6;
  }

  .danger-zone .card-header h3 {
    color: var(--haven-danger);
  }

  .danger-zone .card-header p {
    color: var(--haven-text-secondary);
  }

  .primary-button,
  .danger-button,
  .secondary-button {
    width: fit-content;
    padding: 10px 20px;
    border: 1.5px solid transparent;
    border-radius: var(--haven-radius);
    font-size: 16px;
    font-weight: 600;
    line-height: 1.4;
    cursor: pointer;
    transition: background var(--haven-transition), border-color var(--haven-transition),
      color var(--haven-transition), box-shadow var(--haven-transition);
  }

  .primary-button {
    background: var(--haven-primary);
    color: var(--haven-bg);
  }

  .primary-button:hover:not(:disabled) {
    background: var(--haven-primary-hover);
  }

  .danger-button {
    border-color: var(--haven-danger);
    background: var(--haven-bg);
    color: var(--haven-danger);
  }

  .danger-button:hover:not(:disabled) {
    background: var(--haven-danger-bg);
  }

  .secondary-button {
    border-color: var(--haven-border);
    background: var(--haven-bg);
    color: var(--haven-text);
  }

  .secondary-button:hover:not(:disabled) {
    background: var(--haven-surface);
  }

  .alt-button {
    background: var(--haven-success);
    color: var(--haven-bg);
  }

  .alt-button:hover:not(:disabled) {
    background: var(--haven-success-hover);
    box-shadow: var(--haven-shadow-sm);
  }

  .danger-zone .danger-button {
    background: var(--haven-danger);
    color: var(--haven-bg);
  }

  .danger-zone .danger-button:hover:not(:disabled) {
    background: var(--haven-danger-hover);
    box-shadow: var(--haven-shadow-sm);
  }

  .primary-button:disabled,
  .danger-button:disabled,
  .secondary-button:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .primary-button:focus-visible,
  .danger-button:focus-visible,
  .secondary-button:focus-visible,
  .radio-label:focus-within {
    outline: 2px solid var(--haven-primary);
    outline-offset: 2px;
  }

  .language-selector,
  .scale-selector {
    display: flex;
    gap: 24px;
    align-items: center;
    flex-wrap: wrap;
  }

  .scale-selector {
    width: 100%;
  }

  .radio-label {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 14px;
    border: 1.5px solid var(--haven-border);
    border-radius: var(--haven-radius);
    background: var(--haven-bg);
    cursor: pointer;
    font-size: 14px;
    font-weight: 500;
    color: var(--haven-text);
    transition: border-color var(--haven-transition), box-shadow var(--haven-transition),
      background var(--haven-transition);
  }

  .radio-label:hover {
    border-color: var(--haven-primary);
    background: var(--haven-primary-wash);
  }

  .radio-label input[type="radio"] {
    width: 20px;
    height: 20px;
    margin: 0;
    cursor: pointer;
    accent-color: var(--haven-primary);
  }

  .scale-slider-block {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .scale-slider-label-row {
    width: 100%;
    display: flex;
    justify-content: space-between;
    align-items: center;
    color: var(--haven-text-secondary);
  }

  .scale-slider-end {
    font-weight: 600;
    line-height: 1;
  }

  .scale-slider-end-small {
    font-size: 14px;
    letter-spacing: -0.01em;
  }

  .scale-slider-end-large {
    font-size: 18px;
    letter-spacing: -0.01em;
  }

  .scale-slider {
    width: 100%;
    margin: 0;
    accent-color: var(--haven-primary);
    cursor: pointer;
  }

  .scale-slider-ticks {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 8px;
  }

  .scale-slider-tick {
    height: 4px;
    border-radius: var(--haven-radius-pill);
    background: var(--haven-border);
    transition: background var(--haven-transition);
  }

  .scale-slider-tick-active {
    background: var(--haven-primary);
  }

  .scale-slider-selection {
    margin: 0;
    font-size: 13px;
    color: var(--haven-text-secondary);
  }

  .hidden-input {
    display: none;
  }

  .seed-dialog-backdrop {
    position: fixed;
    inset: 0;
    padding: 16px;
    background: rgba(26, 26, 46, 0.5);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 9999;
  }

  .seed-dialog {
    width: min(30rem, 100%);
    padding: 28px;
    border-radius: var(--haven-radius-lg);
    border: 1px solid var(--haven-border);
    background: var(--haven-bg);
    box-shadow: var(--haven-shadow-lg);
  }

  .seed-dialog h3,
  .seed-dialog p {
    margin: 0;
  }

  .seed-dialog h3 {
    font-size: 18px;
    font-weight: 600;
    color: var(--haven-text);
  }

  .seed-dialog p {
    margin-top: 12px;
    font-size: 14px;
    color: var(--haven-text-secondary);
    line-height: 1.6;
  }

  .seed-dialog-actions {
    margin-top: 20px;
    display: flex;
    justify-content: flex-end;
    gap: 12px;
    flex-wrap: wrap;
  }

  @media (max-width: 640px) {
    .settings-grid {
      grid-template-columns: 1fr;
    }

    .seed-dialog {
      padding: 20px;
    }

    .seed-dialog-actions {
      justify-content: stretch;
    }

    .primary-button,
    .danger-button,
    .secondary-button {
      width: 100%;
      justify-content: center;
    }
  }
</style>
