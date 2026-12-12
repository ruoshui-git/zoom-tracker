<script lang="ts">
  import { DateTime } from 'luxon';
  import { activeSessionQuery, meetingProfilesQuery, rosterGroupsQuery, rosterPeopleQuery, updateSessionSettings, recomputeActiveSessionDerivedRows, getDefaultProfile } from '../../../lib/repository';
  import GroupPatternList from '../../common/GroupPatternList.svelte';
  import { pickText, uiLanguage } from '../../../lib/i18n-core';
  import { toast } from '../../../stores/toast';
  import { getSessionModeLabel } from '../../../lib/session-labels';
  import { changeModeAction } from '../meeting-runtime';

  const activeSession = activeSessionQuery;
  const meetingProfiles = meetingProfilesQuery;
  const rosterPeople = rosterPeopleQuery;
  const groups = rosterGroupsQuery;

  let isBusy = $state(false);
  
  // Staged values (form editing)
  let stagedLateThresholdMinutes = $state(0);
  let stagedReturnWindowMinutes = $state(8);
  let stagedSelectedProfileId = $state('');
  
  // Committed values (last saved to session)
  let committedLateThresholdMinutes = $state(0);
  let committedReturnWindowMinutes = $state(8);
  let committedSelectedProfileId = $state('');
  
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
    stagedLateThresholdMinutes = session.lateThresholdMinutes;
    stagedReturnWindowMinutes = session.returnWindowMinutes;
    stagedSelectedProfileId = session.selectedProfileId ?? '';
    
    committedLateThresholdMinutes = session.lateThresholdMinutes;
    committedReturnWindowMinutes = session.returnWindowMinutes;
    committedSelectedProfileId = session.selectedProfileId ?? '';
    
    initializedForSessionId = session.id ?? null;
  });

  let meetingStartTime = $derived.by(() =>
    session?.startedAt ? DateTime.fromISO(session.startedAt) : null
  );

  let lateThresholdTime = $derived.by(() => {
    if (!meetingStartTime) {
      return '';
    }
    return meetingStartTime.plus({ minutes: stagedLateThresholdMinutes }).toFormat('HH:mm');
  });

  let committedLateThresholdTime = $derived.by(() => {
    if (!meetingStartTime) {
      return '';
    }
    return meetingStartTime.plus({ minutes: committedLateThresholdMinutes }).toFormat('HH:mm');
  });

  let currentProfile = $derived.by(() => {
    return profiles.find((p) => p.id === stagedSelectedProfileId);
  });
  
  let committedProfile = $derived.by(() => {
    return profiles.find((p) => p.id === committedSelectedProfileId);
  });
  let includedGroups = $derived(committedProfile?.includedSubgroups ?? session?.selectedIncludedSubgroups);
  let groupSortOrder = $derived(committedProfile?.groupSortOrder ?? session?.selectedGroupSortOrder);
  
  // Detect if committed profile was deleted (orphaned)
  let committedProfileOrphaned = $derived.by(() => {
    return committedSelectedProfileId && !committedProfile ? true : false;
  });
  
  let hasChanges = $derived.by(() => {
    return (
      stagedLateThresholdMinutes !== committedLateThresholdMinutes ||
      stagedReturnWindowMinutes !== committedReturnWindowMinutes ||
      stagedSelectedProfileId !== committedSelectedProfileId
    );
  });

  function handleProfileChange(event: Event) {
    const nextId = (event.currentTarget as HTMLSelectElement).value;
    stagedSelectedProfileId = nextId;
    const profile = profiles.find((candidate) => candidate.id === nextId);
    if (!profile) {
      return;
    }
    stagedLateThresholdMinutes = profile.lateAfterMinutes;
    stagedReturnWindowMinutes = profile.returnWindowMinutes;
  }

  function handleTimeChange(event: Event) {
    if (!meetingStartTime) {
      return;
    }
    const [hours, minutes] = (event.currentTarget as HTMLInputElement).value.split(':').map(Number);
    if (Number.isNaN(hours) || Number.isNaN(minutes)) {
      return;
    }
    stagedLateThresholdMinutes = (hours - meetingStartTime.hour) * 60 + (minutes - meetingStartTime.minute);
  }

  function handleReset() {
    stagedLateThresholdMinutes = committedLateThresholdMinutes;
    stagedReturnWindowMinutes = committedReturnWindowMinutes;
    stagedSelectedProfileId = committedSelectedProfileId;
  }

  async function handleApply() {
    if (!session?.id) {
      return;
    }
    isBusy = true;
    try {
      await updateSessionSettings(session.id, {
        lateThresholdMinutes: stagedLateThresholdMinutes,
        returnWindowMinutes: stagedReturnWindowMinutes,
        selectedProfileId: stagedSelectedProfileId || undefined,
      });
      // Update committed values after successful save
      committedLateThresholdMinutes = stagedLateThresholdMinutes;
      committedReturnWindowMinutes = stagedReturnWindowMinutes;
      committedSelectedProfileId = stagedSelectedProfileId;
      // Refresh derived rows to reflect new thresholds
      await recomputeActiveSessionDerivedRows();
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

  async function handleRestoreDefaultProfile() {
    if (!session?.id) {
      return;
    }
    isBusy = true;
    try {
      const defaultProfile = await getDefaultProfile();
      stagedSelectedProfileId = defaultProfile.id;
      stagedLateThresholdMinutes = defaultProfile.lateAfterMinutes;
      stagedReturnWindowMinutes = defaultProfile.returnWindowMinutes;
      toast.info(t('已切换到默认配置', 'Switched to default profile'));
    } catch (error) {
      console.error(error);
      toast.error(`${t('恢复默认配置失败：', 'Failed to restore default profile: ')}${error instanceof Error ? error.message : String(error)}`);
    } finally {
      isBusy = false;
    }
  }
</script>

{#if session}
  <section class="settings-shell">
    <div class="info-card">
      <div class="info-block">
        <span class="info-label">{t('考勤记录号', 'Record ID')}</span>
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

    <div class="info-card">
      <div class="info-block">
        <span class="info-label">{t('考勤配置', 'Attendance Profile')}</span>
        {#if committedProfileOrphaned}
          <strong style="color: var(--haven-danger);">{t('已删除', 'Deleted')} {t('（使用已保存的设置）', '(using saved settings)')}</strong>
          <button type="button" class="btn btn-sm btn-secondary" onclick={handleRestoreDefaultProfile} disabled={isBusy}>
            {t('恢复默认配置', 'Restore Default')}
          </button>
        {:else}
          <strong>{committedProfile?.name ?? '--'}</strong>
        {/if}
      </div>
      <div class="info-block">
        <span class="info-label">{t('包含分组', 'Included Groups')}</span>
        <strong><GroupPatternList patterns={includedGroups} groups={$groups ?? []} empty={t('全部', 'All')} /></strong>
      </div>
      {#if groupSortOrder?.length}
        <div class="info-block">
          <span class="info-label">{t('分组排序', 'Group Sort Order')}</span>
          <GroupPatternList patterns={groupSortOrder} groups={$groups ?? []} />
        </div>
      {/if}
      <div class="info-block">
        <span class="info-label">{t('迟到判定', 'Late Threshold')}</span>
        <strong>{committedLateThresholdTime || '--:--'} ({committedLateThresholdMinutes} {t('分钟', 'min')})</strong>
      </div>
      <div class="info-block">
        <span class="info-label">{t('返回判定', 'Return Window')}</span>
        <strong>{committedReturnWindowMinutes} {t('分钟', 'min')}</strong>
      </div>
    </div>

    <div class="form-card">
      <div class="form-header">
        <div>
          <h3>{t('自动考勤设置', 'Auto Attendance Settings')}</h3>
        </div>
      </div>



      <label class="form-row form-row-stack">
        <span class="field-label">{t('考勤配置', 'Attendance Profile')}</span>
        <select value={stagedSelectedProfileId} onchange={handleProfileChange} disabled={isBusy}>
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
          <input type="number" bind:value={stagedLateThresholdMinutes} min="-60" max="120" disabled={isBusy} />
        </div>
        <span class="help-text">{t('在 {0} 之后到会，将记为迟到（从会议开始后 {1} 分钟算起）。', 'Arriving after {0} will count as late ({1} minutes after the meeting starts).').replace('{0}', lateThresholdTime || '--:--').replace('{1}', String(stagedLateThresholdMinutes))}</span>
      </label>

      <label class="form-row form-row-stack">
        <span class="field-label">{t('返回判定', 'Return Rule')}</span>
        <div class="inline-inputs single-input">
          <input type="number" bind:value={stagedReturnWindowMinutes} min="1" max="60" disabled={isBusy} />
        </div>
        <span class="help-text">{t('离开会议 {0} 分钟或更久后再回来，会显示为"返回"。', 'Leaving for {0} minutes or longer and then coming back will show a "Returned" status.').replace('{0}', String(stagedReturnWindowMinutes))}</span>
      </label>

      <div class="form-actions">
        <button type="button" class="btn btn-primary" onclick={handleApply} disabled={isBusy || !hasChanges}>
          {t('应用设置', 'Apply')}
        </button>
        <button type="button" class="btn btn-secondary" onclick={handleReset} disabled={isBusy || !hasChanges}>
          {t('清除', 'Reset')}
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

  .info-label {
    font-size: 13px;
    font-weight: 600;
    color: var(--haven-text-muted);
  }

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

  .form-header h3 {
    margin: 0;
  }

  .form-header h3 {
    font-size: 16px;
    font-weight: 600;
    color: var(--haven-text);
  }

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
    padding: 8px 12px;
    border: 1.5px solid var(--haven-border);
    border-radius: var(--haven-radius);
    background: var(--haven-bg);
    color: var(--haven-text);
    font-size: 13px;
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

  .btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
    pointer-events: none;
  }

  .btn-sm {
    min-height: 24px;
    padding: 4px 10px;
    font-size: 12px;
    margin-top: 4px;
  }
</style>
