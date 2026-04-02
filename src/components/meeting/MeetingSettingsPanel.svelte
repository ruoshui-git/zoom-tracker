<script lang="ts">
  import { DateTime } from 'luxon';
  import type { MeetingProfile, SessionRecord } from '../../lib/models';
  import { updateSessionSettings, meetingProfilesQuery } from '../../lib/repository';
  import { toast } from '../../stores/toast';
  import { pickText, uiLanguage } from '../../lib/i18n-core';

  type MeetingSettingsPanelProps = {
    session: SessionRecord;
    onClose: () => void;
  };

  let { session, onClose }: MeetingSettingsPanelProps = $props();

  const meetingProfiles = meetingProfilesQuery;

  // Local state for editing
  // svelte-ignore state_referenced_locally
  let lateThresholdMinutes = $state(session.lateThresholdMinutes);
  // svelte-ignore state_referenced_locally
  let returnWindowMinutes = $state(session.returnWindowMinutes);
  // svelte-ignore state_referenced_locally
  let selectedProfileId = $state(session.selectedProfileId ?? '');
  let isBusy = $state(false);
  let fieldErrors = $state<Record<string, string>>({});
  let triedToSave = $state(false);

  let profiles = $derived(($meetingProfiles ?? []));

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  function validateFields(): boolean {
    const errors: Record<string, string> = {};

    // Validate late threshold
    if (lateThresholdMinutes === undefined || lateThresholdMinutes === null || isNaN(lateThresholdMinutes)) {
      errors.lateThresholdMinutes = t('迟到阈值必须设置', 'Late threshold must be set');
    } 
    // else if (lateThresholdMinutes < -60 || lateThresholdMinutes > 120) {
    //   errors.lateThresholdMinutes = t('迟到阈值必须在 -60 到 120 分钟之间', 'Late threshold must be between -60 and 120 minutes');
    // }

    // Validate return window
    if (returnWindowMinutes === undefined || returnWindowMinutes === null || isNaN(returnWindowMinutes)) {
      errors.returnWindowMinutes = t('返回时间窗口必须设置', 'Return window must be set');
    } 
    // else if (returnWindowMinutes < 1 || returnWindowMinutes > 60) {
    //   errors.returnWindowMinutes = t('返回时间窗口必须在 1 到 60 分钟之间', 'Return window must be between 1 and 60 minutes');
    // }

    fieldErrors = errors;
    return Object.keys(errors).length === 0;
  }

  async function handleProfileChange(event: Event) {
    const select = event.currentTarget as HTMLSelectElement;
    const newProfileId = select.value;
    
    // Find the new profile to get its settings
    const newProfile = profiles.find(p => p.id === newProfileId);
    
    // Only update settings if profile is actually different
    if (newProfile && newProfileId !== selectedProfileId) {
      selectedProfileId = newProfileId;
      // Update local settings to reflect the new profile
      lateThresholdMinutes = newProfile.lateAfterMinutes;
      returnWindowMinutes = newProfile.returnWindowMinutes;
    }
  }

  // Calculate meeting start time
  let meetingStartTime = $derived.by(() => {
    return session.startedAt ? DateTime.fromISO(session.startedAt) : null;
  });

  // Calculate late threshold time based on minutes
  let lateThresholdTime = $derived.by(() => {
    if (!meetingStartTime) return '';
    const lateTime = meetingStartTime.plus({ minutes: lateThresholdMinutes });
    return lateTime.toFormat('HH:mm');
  });

  // Convert time string (HH:mm) to minutes offset from meeting start
  function timeToMinutes(timeStr: string): number | null {
    if (!meetingStartTime || !timeStr) return null;
    const [hours, minutes] = timeStr.split(':').map(Number);
    if (isNaN(hours) || isNaN(minutes)) return null;
    const timeOffset = (hours - meetingStartTime.hour) * 60 + (minutes - meetingStartTime.minute);
    return timeOffset;
  }

  // Convert minutes to time string (HH:mm)
  function minutesToTime(mins: number): string {
    if (!meetingStartTime) return '00:00';
    const lateTime = meetingStartTime.plus({ minutes: mins });
    return lateTime.toFormat('HH:mm');
  }

  // Handle minutes input change
  function handleMinutesChange(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const mins = parseInt(input.value, 10);
    if (!isNaN(mins)) {
      lateThresholdMinutes = mins;
    }
  }

  // Handle time input change
  function handleTimeChange(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const mins = timeToMinutes(input.value);
    if (mins !== null) {
      lateThresholdMinutes = mins;
    }
  }

  async function handleSave() {
    triedToSave = true;
    
    if (!validateFields()) {
      toast.error(t('请修正表单中的错误后再保存', 'Please fix the errors in the form before saving'));
      return;
    }
    
    isBusy = true;
    try {
      // Update both profile and settings in one call
      await updateSessionSettings(session.id!, {
        lateThresholdMinutes,
        returnWindowMinutes,
        selectedProfileId: selectedProfileId || undefined,
      });
      toast.success(t('设置已保存', 'Settings saved'));
      onClose();
    } catch (error) {
      toast.error(`${t('保存失败：', 'Save failed: ')}${error instanceof Error ? error.message : String(error)}`);
    } finally {
      isBusy = false;
    }
  }
</script>

<section class="meeting-settings">
  {#if triedToSave && Object.keys(fieldErrors).length > 0}
    <div class="error-summary">
      <strong>⚠️ {t('请修正以下错误：', 'Please fix the following errors:')}</strong>
      <ul>
        {#each Object.entries(fieldErrors) as [field, error]}
          <li>{error}</li>
        {/each}
      </ul>
    </div>
  {/if}

  <div class="form-group">
    <label>
      <span class="field-label">{t('考勤配置', 'Attendance Profile')}</span>
      <select
        value={selectedProfileId}
        onchange={handleProfileChange}
        disabled={isBusy}
        class="profile-select"
      >
        {#each profiles as profile}
          <option value={profile.id}>{profile.name}</option>
        {/each}
      </select>
      <span class="help-text">
        {t('切换配置将更新迟到阈值和返回时间窗口', 'Changing profile will update late threshold and return window')}
      </span>
    </label>
  </div>

  <div class="form-group">
    <label>
      <span class="field-label">{t('迟到阈值', 'Late Threshold')}</span>
      <div class="input-row">
        <div class="input-with-label">
          <input
            type="number"
            value={lateThresholdMinutes}
            oninput={handleMinutesChange}
            min="-60"
            max="120"
            disabled={isBusy}
            required
            class:error={triedToSave && fieldErrors.lateThresholdMinutes}
          />
          <span class="input-suffix">{t('分钟', 'min')}</span>
        </div>
        <span class="input-divider">{t('或', 'or')}</span>
        <div class="input-with-label">
          <input
            type="time"
            value={lateThresholdTime}
            onchange={handleTimeChange}
            disabled={isBusy}
            required
            class:error={triedToSave && fieldErrors.lateThresholdMinutes}
          />
        </div>
      </div>
      {#if triedToSave && fieldErrors.lateThresholdMinutes}
        <span class="field-error">{fieldErrors.lateThresholdMinutes}</span>
      {/if}
      <span class="help-text">
        {lateThresholdMinutes >= 0
          ? t('会议开始后 {0} 分钟标记为迟到（{1}）', 'Mark as late {0} minutes after meeting start ({1})').replace('{0}', String(lateThresholdMinutes)).replace('{1}', lateThresholdTime)
          : t('会议开始前 {0} 分钟标记为迟到（{1}）', 'Mark as late {0} minutes before meeting start ({1})').replace('{0}', String(Math.abs(lateThresholdMinutes))).replace('{1}', lateThresholdTime)
        }
      </span>
    </label>
  </div>

  <div class="form-group">
    <label>
      <span class="field-label">{t('返回时间窗口', 'Return Window')}</span>
      <div class="input-row">
        <div class="input-with-label">
          <input
            type="number"
            bind:value={returnWindowMinutes}
            min="1"
            max="60"
            disabled={isBusy}
            class:error={triedToSave && fieldErrors.returnWindowMinutes}
          />
          <span class="input-suffix">{t('分钟', 'min')}</span>
        </div>
      </div>
      {#if triedToSave && fieldErrors.returnWindowMinutes}
        <span class="field-error">{fieldErrors.returnWindowMinutes}</span>
      {/if}
      <span class="help-text">
        {returnWindowMinutes !== null ? t('离开后 {0} 分钟内返回不算缺席', 'Return within {0} minutes after leaving is not considered absent').replace('{0}', String(returnWindowMinutes)) : ''}
      </span>
    </label>
  </div>

  <div class="form-actions">
    <button type="button" class="btn-primary" onclick={handleSave} disabled={isBusy}>
      💾 {t('保存', 'Save')}
    </button>
    <button type="button" class="btn-cancel" onclick={onClose} disabled={isBusy}>
      {t('取消', 'Cancel')}
    </button>
  </div>
</section>

<style>
  .meeting-settings {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
    padding: 1rem 0;
    color: var(--haven-text);
  }

  .form-group {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .field-label {
    font-weight: 500;
    font-size: 14px;
    color: var(--haven-text);
  }

  .profile-select,
  input[type="number"],
  input[type="time"] {
    padding: 10px 14px;
    border: 1.5px solid var(--haven-border);
    border-radius: var(--haven-radius);
    font-size: 16px;
    color: var(--haven-text);
    background: var(--haven-bg);
  }

  .profile-select:focus,
  input[type="number"]:focus,
  input[type="time"]:focus {
    border-color: var(--haven-primary);
    box-shadow: 0 0 0 3px rgba(30, 58, 95, 0.12);
    outline: none;
  }

  .profile-select:disabled,
  input[type="number"]:disabled,
  input[type="time"]:disabled {
    background: var(--haven-surface);
    color: var(--haven-text-muted);
    cursor: not-allowed;
  }

  .help-text {
    font-size: 13px;
    color: var(--haven-text-muted);
  }

  .input-row {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    flex-wrap: wrap;
  }

  .input-with-label {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .input-with-label input {
    min-width: 120px;
  }

  .input-with-label input:disabled {
    cursor: not-allowed;
  }

  .input-suffix {
    font-size: 0.95rem;
    color: var(--haven-text-secondary);
    white-space: nowrap;
  }

  .input-divider {
    font-size: 0.9rem;
    color: var(--haven-text-muted);
  }

  .form-actions {
    display: flex;
    gap: 0.75rem;
    justify-content: flex-end;
    padding-top: 1rem;
    border-top: 1px solid var(--haven-border);
  }

  .btn-primary {
    padding: 10px 20px;
    border-radius: var(--haven-radius);
    border: 1px solid var(--haven-primary);
    background: var(--haven-primary);
    color: var(--haven-bg);
    font-size: 1rem;
    font-weight: 600;
    cursor: pointer;
    transition: all var(--haven-transition);
  }

  .btn-primary:hover:not(:disabled) {
    background: var(--haven-primary-hover);
    border-color: var(--haven-primary-hover);
  }

  .btn-primary:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .btn-cancel {
    padding: 10px 20px;
    border-radius: var(--haven-radius);
    border: 1px solid var(--haven-border);
    background: var(--haven-bg);
    color: var(--haven-text);
    font-size: 1rem;
    font-weight: 500;
    cursor: pointer;
    transition: all var(--haven-transition);
  }

  .btn-cancel:hover:not(:disabled) {
    background: var(--haven-surface);
  }

  .btn-cancel:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .profile-select {
    cursor: pointer;
    transition: all var(--haven-transition);
    min-width: 200px;
  }

  .error-summary {
    background: var(--haven-danger-bg);
    border: 1px solid var(--haven-danger-border);
    border-radius: var(--haven-radius);
    padding: 0.75rem 1rem;
    color: var(--haven-danger);
  }

  .error-summary strong {
    display: block;
    margin-bottom: 0.5rem;
    font-size: 0.95rem;
  }

  .error-summary ul {
    margin: 0;
    padding-left: 1.25rem;
  }

  .error-summary li {
    font-size: 0.9rem;
    margin-top: 0.25rem;
  }

  .field-error {
    font-size: 0.85rem;
    color: var(--haven-danger);
    margin-top: 0.25rem;
    display: block;
    font-weight: 500;
  }

  input.error {
    border-color: var(--haven-danger);
    background: var(--haven-danger-bg);
    color: var(--haven-text);
  }

  input.error:focus {
    border-color: var(--haven-danger);
    box-shadow: 0 0 0 3px rgba(185, 28, 28, 0.15);
    outline: none;
  }
</style>
