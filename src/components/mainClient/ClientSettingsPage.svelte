<script lang="ts">
  import { pickText, uiLanguage, exportLanguage, setExportLanguage } from '../../lib/i18n-core';
  import { toast } from '../../stores/toast';
  import { meetingScale, type MeetingScale } from '../../stores/meeting-scale';
  import { clientScale, type ClientScale } from '../../stores/client-scale';
  import {
    commitAppDataRestore,
    type BackupRestorePreviewResult,
    downloadAllAppDataBackup,
    populateExampleConfig,
    previewAppDataRestore,
    resetAllLocalAppData,
    setClientScalePreference,
    setMeetingScalePreference,
  } from '../../lib/repository';
  import { isMeetingLiveSessionBlocking } from '../../lib/meeting-sync-state';
  import { filterDefaults } from '../../lib/filter-defaults-store';
  import { get } from 'svelte/store';
  import ImportWorkflowPanel from '../common/ImportWorkflowPanel.svelte';
  import Tooltip from '../common/Tooltip.svelte';
  import ConfirmDialog from '../common/ConfirmDialog.svelte';
  import ToggleSwitch from '../common/ToggleSwitch.svelte';
  import ClientSecondaryPage from './ClientSecondaryPage.svelte';

  let isBusy = $state(false);
  let restoreRawText = $state('');
  let restoreFile = $state<File | null>(null);
  let restorePreview = $state<BackupRestorePreviewResult | null>(null);
  let restoreErrorMessage = $state('');
  let restoreStatusMessage = $state('');
  let previewScrollToken = $state(0);
  let isRestorePanelOpen = $state(false);
  let isExampleSeedOpen = $state(false);
  let isResetConfirmOpen = $state(false);

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  function getRestoreSectionLabel(key: BackupRestorePreviewResult['sections'][number]['key']) {
    switch (key) {
      case 'sessions':
        return t('考勤记录', 'Attendance Records');
      case 'sessionPolicies':
        return t('归档策略', 'Archive Policy');
      case 'rosterPeople':
        return t('花名册', 'Roster');
      case 'rosterGroups':
        return t('分组', 'Groups');
      case 'aliasMappings':
        return t('名称匹配', 'Name Matching');
      case 'attendanceProfiles':
        return t('考勤配置', 'Attendance Profiles');
      case 'aliasMutationReviewItems':
        return t('同步复核项', 'Review Queue');
      case 'processedAliasMutations':
        return t('已处理别名请求', 'Processed Alias Requests');
      case 'appMeta':
        return t('应用设置', 'App Settings');
    }
  }

  function getRestoreSectionDescription(key: BackupRestorePreviewResult['sections'][number]['key']) {
    switch (key) {
      case 'sessions':
        return t('已保存的考勤记录，包括参与者、进出记录和手动考勤记录。', 'Saved attendance records, including participants, entry/exit logs, and manual attendance records.');
      case 'sessionPolicies':
        return t('控制哪些考勤记录被接受、抑制或视为主档。', 'Rules that decide which attendance records are accepted, suppressed, or treated as the authoritative archive.');
      case 'rosterPeople':
        return t('花名册中的人员主数据。', 'The people list used by the roster.');
      case 'rosterGroups':
        return t('花名册分组的代码和名称。', 'Group codes and names for the roster.');
      case 'aliasMappings':
        return t('昵称与花名册实名之间的匹配关系。', 'The matching rules between nicknames and roster names.');
      case 'attendanceProfiles':
        return t('用于自动识别会议和控制显示范围的配置。', 'Profiles used to identify meetings and control attendance scope.');
      case 'aliasMutationReviewItems':
        return t('来自会议端的名称匹配请求，等待确认。', 'Name matching requests from Meeting panel, awaiting confirmation.');
      case 'processedAliasMutations':
        return t('已处理的名称匹配请求记录。', 'Processed name matching request history.');
      case 'appMeta':
        return t('导出语言、下一个 roster ID 等本地应用设置。', 'Local app settings such as export language and the next roster ID.');
    }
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

  const clientScaleOptions: Array<{
    value: ClientScale;
    zh: string;
    en: string;
  }> = [
    { value: 'compact', zh: '紧凑', en: 'Compact' },
    { value: 'medium', zh: '中等', en: 'Medium' },
    { value: 'large', zh: '大号', en: 'Large' },
    { value: 'xlarge', zh: '超大', en: 'Extra Large' },
    { value: 'xxlarge', zh: '特大', en: 'Maximum' },
  ];

  let pendingClientScaleIndex = $state<number | null>(null);

  let selectedClientScaleIndex = $derived(
    pendingClientScaleIndex ??
      Math.max(
        0,
        clientScaleOptions.findIndex((option) => option.value === $clientScale)
      )
  );

  let selectedClientScaleOption = $derived(
    clientScaleOptions[selectedClientScaleIndex] ?? clientScaleOptions[0]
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

  async function handleClientScaleSliderInput(value: string) {
    const parsedIndex = Number(value);
    if (!Number.isInteger(parsedIndex)) {
      return;
    }

    const option = clientScaleOptions[parsedIndex];
    if (!option || option.value === $clientScale) {
      return;
    }

    try {
      await setClientScalePreference(option.value);
      pendingClientScaleIndex = null;
      toast.success(
        t(
          `设置端界面字号已设为${option.zh}。`,
          `Settings panel UI size set to ${option.en}.`
        )
      );
    } catch (error) {
      console.error(error);
      toast.error(
        `${t('保存设置端界面字号失败：', 'Failed to save Settings panel UI size: ')}${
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

  function handleFilterDefaultsToggle(newState: boolean) {
    // Toggle ON (true) = open filters (allClosed = false)
    // Toggle OFF (false) = closed filters (allClosed = true)
    filterDefaults.setAllClosed(!newState);
    toast.success(newState
      ? t('筛选器默认打开。', 'Filters default to open.')
      : t('筛选器默认关闭。', 'Filters default to closed.')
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
          '会议端当前仍在记录考勤，请结束后再恢复备份。',
          'Meeting panel is still capturing attendance. End the attendance record before restoring a full backup.'
        )
      );
      return;
    }

    restoreFile = file;
    restorePreview = null;
    restoreErrorMessage = '';
    restoreStatusMessage = t(
      '备份文件已选择，请先预览恢复结果。',
      'Backup file selected. Preview the restore result before confirming.'
    );
  }

  function invalidateRestorePreview() {
    restorePreview = null;
    restoreErrorMessage = '';
    restoreStatusMessage = '';
  }

  function clearRestoreInput() {
    restoreRawText = '';
    restoreFile = null;
    restorePreview = null;
    restoreErrorMessage = '';
    restoreStatusMessage = '';
  }

  async function runRestorePreview() {
    isBusy = true;
    restoreErrorMessage = '';
    restoreStatusMessage = '';

    try {
      restorePreview = await previewAppDataRestore({
        rawText: restoreRawText,
        file: restoreFile,
      });
      previewScrollToken += 1;
      restoreStatusMessage = t(
        '预览已生成。请确认备份内容与当前本地数据的替换范围，再恢复。',
        'Preview generated. Confirm the replacement scope between backup data and current local data before restoring.'
      );
    } catch (error) {
      console.error(error);
      restorePreview = null;
      restoreErrorMessage = `${t('预览失败：', 'Preview failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
    } finally {
      isBusy = false;
    }
  }

  async function confirmRestore() {
    if (!restorePreview?.commitPlan) {
      restoreErrorMessage = t(
        '当前没有可恢复的备份内容，请先运行预览。',
        'There is no reviewed backup content to restore yet. Run preview first.'
      );
      return;
    }

    isBusy = true;

    try {
      const counts = await commitAppDataRestore(restorePreview.commitPlan);
      toast.success(t(
        `完整备份已恢复。考勤记录 ${counts.sessions} 条，花名册 ${counts.rosterPeople} 条，分组 ${counts.rosterGroups} 个，名称匹配 ${counts.aliasMappings} 条，考勤配置 ${counts.attendanceProfiles} 条。`,
        `Backup restored. Records: ${counts.sessions}, roster: ${counts.rosterPeople}, groups: ${counts.rosterGroups}, matching: ${counts.aliasMappings}, profiles: ${counts.attendanceProfiles}.`
      ));
      clearRestoreInput();
      isRestorePanelOpen = false;
    } catch (error) {
      console.error(error);
      restoreErrorMessage = `${t('恢复备份失败：', 'Backup restore failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
      toast.error(restoreErrorMessage);
    } finally {
      isBusy = false;
    }
  }

  async function seedExampleData(language: 'zh-CN' | 'en') {
    isBusy = true;

    try {
      const counts = await populateExampleConfig(language);
      toast.success(
        t(
          `示例数据已写入。花名册 ${counts.rosterPeople} 条，分组 ${counts.rosterGroups} 个，名称匹配 ${counts.aliasMappings} 条，考勤配置 ${counts.meetingProfiles} 条。`,
          `Example data added. Roster: ${counts.rosterPeople}, groups: ${counts.rosterGroups}, matching: ${counts.aliasMappings}, profiles: ${counts.meetingProfiles}.`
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
          `本地数据已清空。考勤记录 ${counts.sessions} 条，花名册 ${counts.rosterPeople} 条，分组 ${counts.rosterGroups} 个，名称匹配 ${counts.aliasMappings} 条，考勤配置 ${counts.attendanceProfiles} 条已重置。`,
          `Local data cleared. Reset ${counts.sessions} attendance records, ${counts.rosterPeople} roster entries, ${counts.rosterGroups} groups, ${counts.aliasMappings} matching rows, and ${counts.attendanceProfiles} attendance profiles.`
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
          '会议端当前仍在记录考勤，请结束后再清空本地数据。',
          'Meeting panel is still capturing attendance. End the attendance record before clearing local data.'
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
  summaryZh="管理导出、界面偏好和本地数据操作。"
  summaryEn="Manage export behavior, UI preferences, and local data operations."
>
  <section class="settings-grid">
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
            '设置会议端界面的默认显示大小。会议中也可随时通过标题栏切换。',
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
        <h3>{t('设置端界面字号', 'Settings Panel UI Size')}</h3>
        <p>
          {t(
            '设置设置端界面的默认显示大小。',
            'Set the default display size for the Settings panel.'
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
          value={selectedClientScaleIndex}
          aria-label={t('设置端界面字号', 'Settings panel UI size')}
          oninput={(event) => {
            pendingClientScaleIndex = Number((event.currentTarget as HTMLInputElement).value);
          }}
          onchange={(event) => {
            void handleClientScaleSliderInput((event.currentTarget as HTMLInputElement).value);
          }}
        />

        <div class="scale-slider-ticks" aria-hidden="true">
          {#each clientScaleOptions as _, index}
            <span
              class="scale-slider-tick"
              class:scale-slider-tick-active={index <= selectedClientScaleIndex}
            ></span>
          {/each}
        </div>

        <p class="scale-slider-selection">
          {t('当前：', 'Current: ')}{t(selectedClientScaleOption.zh, selectedClientScaleOption.en)}
        </p>
      </div>
    </article>

    <article class="settings-card">
      <div class="card-header">
        <h3>{t('会议筛选器默认', 'Meeting Filter Defaults')}</h3>
        <p>
          {t(
            '在会议界面中，控制筛选容器（范围筛选、分组筛选等）是否默认处于展开状态。',
            'In the Meeting panel, control whether filter containers (Roster Scope, Groups, etc.) are expanded by default.'
          )}
        </p>
      </div>

      <div class="filter-defaults-toggle">
        <ToggleSwitch
          checked={!$filterDefaults.allClosed}
          onChange={handleFilterDefaultsToggle}
          labelZh="筛选器默认打开"
          labelEn="Filters start open"
        />
      </div>
    </article>

    <article class="settings-card">
      <div class="card-header">
        <h3>{t('示例数据', 'Example Data')}</h3>
        <p>
          {t(
            '追加一套可立即体验的示例花名册、名称匹配和考勤配置。若与现有配置冲突，系统会停止写入并保留原数据。',
            'Append a ready-to-use sample roster, Zoom name matching, and attendance profiles. If any conflicts are found, the app aborts without changing existing data.'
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

    <article class="settings-card">
      <div class="card-header">
        <h3>{t('完整数据备份', 'Full Data Backup')}</h3>
        <p>
          {t(
            '导出包含考勤记录、花名册、名称匹配、考勤配置和应用元数据的 JSON 备份。',
            'Export a JSON backup containing attendance records, roster, name matching, attendance profiles, and app metadata.'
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

      {#if $isMeetingLiveSessionBlocking}
        <Tooltip content={t('会议端当前正在记录考勤，无法恢复数据。请先结束考勤。', 'Meeting panel is still capturing attendance. End the attendance record before restoring data.')}>
          <button
            type="button"
            class="danger-button"
            onclick={() => { isRestorePanelOpen = true; }}
            disabled={isBusy || $isMeetingLiveSessionBlocking}
          >
            {t('打开恢复面板', 'Open Restore Panel')}
          </button>
        </Tooltip>
      {:else}
        <button
          type="button"
          class="danger-button"
          onclick={() => { isRestorePanelOpen = true; }}
          disabled={isBusy}
        >
          {t('打开恢复面板', 'Open Restore Panel')}
        </button>
      {/if}
    </article>

    <article class="settings-card danger-zone">
      <div class="card-header">
        <h3>{t('清空本地数据', 'Clear Local Data')}</h3>
        <p>
          {t(
            '删除当前设备上的考勤记录、花名册、名称匹配、考勤配置和同步状态，并恢复为全新空白状态。',
            'Delete attendance records, roster, Zoom name matching, attendance profiles, and sync state on this device, then reset the app to a blank-slate state.'
          )}
        </p>
      </div>

      {#if $isMeetingLiveSessionBlocking}
        <Tooltip content={t('会议端当前正在记录考勤，无法清空数据。请先结束考勤。', 'Meeting panel is still capturing attendance. End the attendance record before clearing data.')}>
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

<ImportWorkflowPanel
  bind:rawText={restoreRawText}
  isOpen={isRestorePanelOpen}
  title={t('恢复完整备份', 'Restore Full Backup')}
  introText={t(
    '恢复完整备份是一次全量替换操作。先预览备份版本、时间戳，以及各数据表“当前数量 -> 备份数量”的变化，再确认恢复。',
    'Full backup restore is a full replacement. Preview the backup version, timestamp, and each dataset count "current -> incoming" before confirming.'
  )}
  fileLabel="选择完整备份 JSON"
  fileLabelEn="Choose Full Backup JSON"
  fileAccept=".json,application/json"
  selectedFileNames={restoreFile ? [restoreFile.name] : []}
  showFilenameField={false}
  rawTextLabel="备份 JSON 原始文本"
  rawTextLabelEn="Raw Backup JSON Text"
  rawTextPlaceholder="把完整备份 JSON 粘贴到这里，或从上方选择备份文件。"
  rawTextPlaceholderEn="Paste the full backup JSON here, or choose a backup file above."
  {isBusy}
  errorMessage={restoreErrorMessage}
  statusMessage={restoreStatusMessage}
  {previewScrollToken}
  previewLabel="预览恢复"
  previewLabelEn="Preview Restore"
  commitLabel="确认恢复"
  commitLabelEn="Confirm Restore"
  previewDisabled={!restoreFile && !restoreRawText.trim()}
  clearDisabled={!restoreFile && !restoreRawText && !restorePreview}
  showCommitButton={!!restorePreview}
  commitDisabled={!restorePreview?.commitPlan}
  onFileChange={handleRestoreFileSelection}
  onPreview={runRestorePreview}
  onClear={clearRestoreInput}
  onCommit={confirmRestore}
  onRawTextInput={invalidateRestorePreview}
  onClose={() => {
    clearRestoreInput();
    isRestorePanelOpen = false;
  }}
>
  {#snippet summary()}
    {#if restorePreview}
      <div class="restore-meta-grid">
        <article class="restore-meta-card">
          <strong>{t('备份版本', 'Backup Version')}</strong>
          <span>{restorePreview.metadata.version}</span>
        </article>
        <article class="restore-meta-card">
          <strong>{t('备份时间', 'Backed Up At')}</strong>
          <span>{restorePreview.metadata.backedUpAt}</span>
        </article>
      </div>

      {#if restorePreview.warnings.length > 0}
        <ul class="restore-warning-list">
          {#each restorePreview.warnings as warning}
            <li>{warning}</li>
          {/each}
        </ul>
      {/if}
    {/if}
  {/snippet}

  {#snippet preview()}
    {#if restorePreview}
      <div class="restore-table-wrap">
        <table class="restore-table">
          <thead>
            <tr>
              <th scope="col">{t('数据区域', 'Data Area')}</th>
              <th scope="col">{t('当前本地', 'Current Local')}</th>
              <th scope="col">{t('备份内容', 'Backup Content')}</th>
              <th scope="col">{t('内容说明', 'What This Contains')}</th>
            </tr>
          </thead>
          <tbody>
            {#each restorePreview.sections as section}
              <tr>
                <td class="restore-dataset-cell">{getRestoreSectionLabel(section.key)}</td>
                <td>{section.currentCount}</td>
                <td>{section.incomingCount}</td>
                <td class="restore-description-cell">{getRestoreSectionDescription(section.key)}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
  {/snippet}
</ImportWorkflowPanel>

<ConfirmDialog
  isOpen={isResetConfirmOpen}
  title={t('清空本地数据', 'Clear Local Data')}
  message={t(
    '确定要清空当前设备上的所有本地数据吗？这会删除考勤记录、花名册、名称匹配、考勤配置和同步状态，并恢复为全新空白状态。此操作无法撤销。',
    'Are you sure you want to clear all local data on this device? This deletes attendance records, roster, Zoom name matching, attendance profiles, and sync state, then resets the app to a blank slate. This cannot be undone.'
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
    gap: 4px;
    align-items: center;
    flex-wrap: nowrap;
  }

  .language-selector {
    overflow-x: auto;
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
    flex-shrink: 0;
    cursor: pointer;
    accent-color: var(--haven-primary);
  }

  .radio-label span {
    white-space: nowrap;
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

  .filter-defaults-toggle {
    display: flex;
    gap: 16px;
    align-items: center;
  }

  .restore-meta-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    gap: 12px;
  }

  .restore-meta-card {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 14px 16px;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    background: var(--haven-surface);
    box-shadow: var(--haven-shadow-sm);
  }

  .restore-meta-card strong {
    font-size: 13px;
    color: var(--haven-text-secondary);
    letter-spacing: 0.02em;
  }

  .restore-meta-card span {
    font-size: 16px;
    color: var(--haven-text);
    line-height: 1.5;
    overflow-wrap: anywhere;
  }

  .restore-warning-list {
    margin: 0;
    padding-left: 18px;
    color: var(--haven-warning);
    font-size: 15px;
    line-height: 1.6;
  }

  .restore-table-wrap {
    overflow: auto;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    box-shadow: var(--haven-shadow-sm);
    max-height: min(68vh, 64rem);
  }

  .restore-table {
    width: 100%;
    min-width: 760px;
    border-collapse: collapse;
    background: var(--haven-bg);
  }

  .restore-table th,
  .restore-table td {
    padding: 12px 14px;
    border-bottom: 1px solid var(--haven-border);
    text-align: left;
    vertical-align: top;
    font-size: 15px;
    line-height: 1.55;
  }

  .restore-table th {
    position: sticky;
    top: 0;
    background: var(--haven-surface);
    color: var(--haven-text-secondary);
    font-size: 13px;
    font-weight: 600;
    letter-spacing: 0.03em;
    text-transform: uppercase;
    z-index: 1;
  }

  .restore-table tbody tr:last-child td {
    border-bottom: none;
  }

  .restore-dataset-cell {
    font-weight: 600;
    color: var(--haven-text);
  }

  .restore-description-cell {
    color: var(--haven-text-secondary);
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

    .language-selector {
      gap: 12px;
    }

    .radio-label {
      padding: 8px 12px;
      gap: 8px;
      font-size: 13px;
    }
  }
</style>
