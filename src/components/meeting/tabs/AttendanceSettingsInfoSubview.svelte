<script lang="ts">
  import { DateTime } from 'luxon';
  import { activeSessionQuery, meetingProfilesQuery, rosterPeopleQuery, updateSessionSettings } from '../../../lib/repository';
  import { pickText, uiLanguage } from '../../../lib/i18n';
  import { toast } from '../../../stores/toast';
  import { getSessionModeLabel } from '../../../lib/session-labels';
  import { changeModeAction } from '../meeting-runtime';

  const activeSession = activeSessionQuery;
  const meetingProfiles = meetingProfilesQuery;
  const rosterPeople = rosterPeopleQuery;

  let isBusy = $state(false);
  let lateThresholdMinutes = $state(0);
  let returnWindowMinutes = $state(8);
  let selectedProfileId = $state('');
  let initializedForSessionId = $state<number | null>(null);

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  let session = $derived($activeSession);
  let profiles = $derived($meetingProfiles ?? []);

  $effect(() => {
    if (!session || initializedForSessionId === session.id) {
      return;
    }
    lateThresholdMinutes = session.lateThresholdMinutes;
    returnWindowMinutes = session.returnWindowMinutes;
    selectedProfileId = session.selectedProfileId ?? '';
    initializedForSessionId = session.id ?? null;
  });

  let meetingStartTime = $derived.by(() =>
    session?.startedAt ? DateTime.fromISO(session.startedAt) : null
  );

  let lateThresholdTime = $derived.by(() => {
    if (!meetingStartTime) {
      return '';
    }
    return meetingStartTime.plus({ minutes: lateThresholdMinutes }).toFormat('HH:mm');
  });

  function handleProfileChange(event: Event) {
    const nextId = (event.currentTarget as HTMLSelectElement).value;
    selectedProfileId = nextId;
    const profile = profiles.find((candidate) => candidate.id === nextId);
    if (!profile) {
      return;
    }
    lateThresholdMinutes = profile.lateAfterMinutes;
    returnWindowMinutes = profile.returnWindowMinutes;
  }

  function handleTimeChange(event: Event) {
    if (!meetingStartTime) {
      return;
    }
    const [hours, minutes] = (event.currentTarget as HTMLInputElement).value.split(':').map(Number);
    if (Number.isNaN(hours) || Number.isNaN(minutes)) {
      return;
    }
    lateThresholdMinutes = (hours - meetingStartTime.hour) * 60 + (minutes - meetingStartTime.minute);
  }

  async function handleApply() {
    if (!session?.id) {
      return;
    }
    isBusy = true;
    try {
      await updateSessionSettings(session.id, {
        lateThresholdMinutes,
        returnWindowMinutes,
        selectedProfileId: selectedProfileId || undefined,
      });
      toast.success(t('设置已应用', 'Settings applied'));
    } catch (error) {
      console.error(error);
      toast.error(`${t('保存失败：', 'Save failed: ')}${error instanceof Error ? error.message : String(error)}`);
    } finally {
      isBusy = false;
    }
  }

  async function handleModeChange(mode: 'generic' | 'roster') {
    isBusy = true;
    try {
      await changeModeAction(mode);
    } catch (error) {
      console.error(error);
      toast.error(`${t('切换模式失败：', 'Failed to switch mode: ')}${error instanceof Error ? error.message : String(error)}`);
    } finally {
      isBusy = false;
    }
  }
</script>

{#if session}
  <section class="settings-shell">
    <div class="info-card">
      <div class="info-block">
        <span class="info-label">{t('会议记录号', 'Session ID')}</span>
        <strong>{session.sessionId}</strong>
      </div>
      <div class="info-block">
        <span class="info-label">{t('开始时间', 'Started')}</span>
        <strong>{meetingStartTime?.toFormat('yyyy-LL-dd HH:mm:ss') ?? '--'}</strong>
      </div>
      <div class="info-block">
        <span class="info-label">{t('当前模式', 'Current Mode')}</span>
        <strong>{getSessionModeLabel(session.mode, $uiLanguage)}</strong>
      </div>
    </div>

    <div class="form-card">
      <div class="form-header">
        <div>
          <h3>{t('设置与信息', 'Settings & Info')}</h3>
          <p>{t('使用花名册模式时会对照花名册；使用通用模式时只跟踪会议中看到的人员。', 'Tracking with roster compares against your roster; tracking without roster only follows the people seen in the meeting.')}</p>
        </div>
      </div>

      <div class="form-row form-row-stack">
        <span class="field-label">{t('考勤模式', 'Attendance Mode')}</span>
        <div class="mode-group">
          <button
            type="button"
            class="btn btn-secondary btn-sm"
            class:is-active={session.mode === 'generic'}
            onclick={() => handleModeChange('generic')}
            disabled={isBusy}
          >
            {t('普通模式', 'Generic Mode')}
          </button>
          <button
            type="button"
            class="btn btn-secondary btn-sm"
            class:is-active={session.mode === 'roster'}
            onclick={() => handleModeChange('roster')}
            disabled={isBusy || ($rosterPeople?.length ?? 0) === 0}
          >
            {t('花名册模式', 'Roster Mode')}
          </button>
        </div>
      </div>

      <label class="form-row form-row-stack">
        <span class="field-label">{t('会议配置', 'Meeting Profile')}</span>
        <select value={selectedProfileId} onchange={handleProfileChange} disabled={isBusy}>
          {#each profiles as profile}
            <option value={profile.id}>{profile.name}</option>
          {/each}
        </select>
        <span class="help-text">{t('切换配置时，会同时更新迟到和返回设置。', 'Changing the profile also updates the late and return settings.')}</span>
      </label>

      <label class="form-row form-row-stack">
        <span class="field-label">{t('迟到判定', 'Late Rule')}</span>
        <div class="inline-inputs">
          <input type="time" value={lateThresholdTime} onchange={handleTimeChange} disabled={isBusy} />
          <input type="number" bind:value={lateThresholdMinutes} min="-60" max="120" disabled={isBusy} />
        </div>
        <span class="help-text">{t('在 {0} 之后到会，将记为迟到（从会议开始后 {1} 分钟算起）。', 'Arriving after {0} will count as late ({1} minutes after the meeting starts).').replace('{0}', lateThresholdTime || '--:--').replace('{1}', String(lateThresholdMinutes))}</span>
      </label>

      <label class="form-row form-row-stack">
        <span class="field-label">{t('返回判定', 'Return Rule')}</span>
        <div class="inline-inputs single-input">
          <input type="number" bind:value={returnWindowMinutes} min="1" max="60" disabled={isBusy} />
        </div>
        <span class="help-text">{t('离开会议 {0} 分钟或更久后再回来，会显示为“返回”。', 'Leaving for {0} minutes or longer and then coming back will show a “Returned” status.').replace('{0}', String(returnWindowMinutes))}</span>
      </label>

      <div class="form-actions">
        <button type="button" class="btn btn-primary" onclick={handleApply} disabled={isBusy}>
          {t('应用设置', 'Apply')}
        </button>
      </div>
    </div>
  </section>
{/if}

<style>
  .settings-shell {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .info-card,
  .form-card {
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    background: var(--haven-bg);
    box-shadow: var(--haven-shadow-sm);
  }

  .info-card {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
    gap: 8px;
    padding: 10px;
  }

  .info-block {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .info-label,
  .field-label {
    font-size: 13px;
    font-weight: 600;
    color: var(--haven-text-secondary);
  }

  .info-block strong {
    font-size: 14px;
    color: var(--haven-text);
  }

  .form-card {
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 12px;
    text-align: left;
  }

  .form-header h3,
  .form-header p {
    margin: 0;
  }

  .form-header h3 {
    font-size: 16px;
    font-weight: 600;
    color: var(--haven-text);
  }

  .form-header p,
  .help-text {
    font-size: 13px;
    line-height: 1.5;
    color: var(--haven-text-muted);
  }

  .form-row {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .form-row-stack {
    padding-bottom: 4px;
    border-bottom: 1px solid var(--haven-border);
  }

  .mode-group,
  .inline-inputs {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }

  .single-input input {
    width: 96px;
  }

  select,
  input {
    padding: 10px 14px;
    border: 1.5px solid var(--haven-border);
    border-radius: var(--haven-radius);
    background: var(--haven-bg);
    color: var(--haven-text);
    font-size: 16px;
  }

  select:focus,
  input:focus,
  .btn:focus-visible {
    outline: none;
    border-color: var(--haven-primary);
    box-shadow: 0 0 0 3px rgba(30, 58, 95, 0.12);
  }

  .form-actions {
    display: flex;
    justify-content: flex-end;
    padding-top: 4px;
  }

  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 30px;
    padding: 7px 14px;
    border-radius: var(--haven-radius);
    border: 1.5px solid var(--haven-border);
    background: var(--haven-bg);
    color: var(--haven-text-secondary);
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
    transition: background var(--haven-transition), border-color var(--haven-transition), color var(--haven-transition);
  }

  .btn-primary {
    background: var(--haven-primary);
    border-color: var(--haven-primary);
    color: var(--haven-bg);
  }

  .btn-primary:hover:not(:disabled) {
    background: var(--haven-primary-hover);
    border-color: var(--haven-primary-hover);
  }

  .btn-secondary:hover:not(:disabled) {
    background: var(--haven-primary-wash);
    border-color: var(--haven-primary);
    color: var(--haven-primary);
  }

  .btn.is-active {
    background: var(--haven-primary-tint);
    border-color: var(--haven-primary);
    color: var(--haven-primary);
  }

  .btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
    pointer-events: none;
  }
</style>