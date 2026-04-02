<script lang="ts">
  import { DateTime } from 'luxon';
  import { pickText, uiLanguage } from '../../lib/i18n-core';
  import type { MeetingProfile, ZoomParticipantRecord } from '../../lib/models';

  type SpecialParticipantsPanelProps = {
    currentProfile?: MeetingProfile;
    participants: ZoomParticipantRecord[];
    isBusy?: boolean;
    onMuteAllExceptSP?: () => Promise<void>;
    onRequestVideoExceptSP?: () => Promise<void>;
    onMoveBlacklistToWaitingRoom?: () => Promise<void>;
    onRemoveBlacklist?: () => Promise<void>;
  };

  let {
    currentProfile,
    participants = [],
    isBusy = false,
    onMuteAllExceptSP,
    onRequestVideoExceptSP,
    onMoveBlacklistToWaitingRoom,
    onRemoveBlacklist,
  }: SpecialParticipantsPanelProps = $props();

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  const specialParticipants = $derived.by(() => {
    return currentProfile?.specialParticipants || [];
  });

  const blacklist = $derived.by(() => {
    return currentProfile?.blacklist || [];
  });

  const specialParticipantsInMeeting = $derived.by(() => {
    return participants.filter((p) =>
      specialParticipants.some((sp) => p.screenName.includes(sp))
    );
  });

  const blacklistedParticipantsInMeeting = $derived.by(() => {
    return participants.filter((p) =>
      blacklist.some((bl) => p.screenName.includes(bl)) && p.location === 'meeting'
    );
  });

  const regularParticipantsInMeeting = $derived.by(() => {
    return participants.filter(
      (p) =>
        !specialParticipants.some((sp) => p.screenName.includes(sp)) &&
        !blacklist.some((bl) => p.screenName.includes(bl)) &&
        p.location === 'meeting'
    );
  });

  // Count excludes current user (handled separately in Meeting.svelte)
  // and may exclude host/co-host depending on action type
  const actionableParticipantsCount = $derived.by(() => {
    // Subtract 1 for current user if they're in the meeting
    const count = regularParticipantsInMeeting.length;
    return count > 0 ? count - 1 : 0;
  });
</script>

<section class="special-participants-panel">
  <div class="panel-header">
    <h3>{t('特殊参与者管理', 'Special Participants Management')}</h3>
    {#if currentProfile}
      <span class="profile-chip">{currentProfile.name}</span>
    {/if}
  </div>

  <div class="section">
    <h4>{t('特殊参与者列表', 'Special Participants List')}</h4>
    {#if specialParticipants.length > 0}
      <ul class="sp-list">
        {#each specialParticipants as sp}
          <li class="sp-item">
            <span class="sp-name">{sp}</span>
            {#if specialParticipantsInMeeting.some((p) => p.screenName.includes(sp))}
              <span class="sp-status present">{t('在场', 'Present')}</span>
            {:else}
              <span class="sp-status absent">{t('缺席', 'Absent')}</span>
            {/if}
          </li>
        {/each}
      </ul>
    {:else}
      <p class="empty-note">
        {t('当前考勤配置中没有设置特殊参与者。', 'No special participants configured in current profile.')}
      </p>
    {/if}
  </div>

  <div class="section">
    <h4>{t('批量操作', 'Bulk Actions')}</h4>
    <p class="section-note">
      {t('以下操作将影响所有普通参与者（不包括特殊参与者和黑名单人员）。操作者本人不受影响，主持人/联合主持人可能在某些操作中被排除。', 'These actions affect all regular participants (excluding special participants and blacklisted users). The operator is excluded. Host/Co-Host may be excluded from certain actions.')}
    </p>
    <div class="action-grid">
      <button
        type="button"
        class="action-button"
        onclick={onMuteAllExceptSP}
        disabled={isBusy || !onMuteAllExceptSP || actionableParticipantsCount === 0}
      >
        {t('静音所有人', 'Mute All')}
        {#if actionableParticipantsCount > 0}
          <span class="count-badge">({actionableParticipantsCount})</span>
        {/if}
      </button>
      <button
        type="button"
        class="action-button"
        onclick={onRequestVideoExceptSP}
        disabled={isBusy || !onRequestVideoExceptSP || actionableParticipantsCount === 0}
      >
        {t('请求视频', 'Request Video')}
        {#if actionableParticipantsCount > 0}
          <span class="count-badge">({actionableParticipantsCount})</span>
        {/if}
      </button>
    </div>
  </div>

  <div class="section">
    <h4>{t('黑名单管理', 'Blacklist Management')}</h4>
    {#if blacklist.length > 0}
      <p class="section-note">
        {t('黑名单人员将被自动移入等候室。以下显示当前在会场的黑名单人员。', 'Blacklisted users will be automatically moved to the waiting room. Below shows blacklisted participants currently in the meeting.')}
      </p>
      {#if blacklistedParticipantsInMeeting.length > 0}
        <ul class="sp-list">
          {#each blacklistedParticipantsInMeeting as p}
            <li class="sp-item">
              <span class="sp-name">{p.screenName}</span>
              <span class="sp-status present">{t('在场', 'Present')}</span>
            </li>
          {/each}
        </ul>
      {:else}
        <p class="empty-note">
          {t('当前没有黑名单人员在会场。', 'No blacklisted participants currently in the meeting.')}
        </p>
      {/if}
      <div class="action-grid" style="margin-top: 0.75rem;">
        <button
          type="button"
          class="action-button warning"
          onclick={onMoveBlacklistToWaitingRoom}
          disabled={isBusy || !onMoveBlacklistToWaitingRoom || blacklistedParticipantsInMeeting.length === 0}
        >
          {t('将黑名单移入等候室', 'Move Blacklist to Waiting Room')}
          {#if blacklistedParticipantsInMeeting.length > 0}
            <span class="count-badge">({blacklistedParticipantsInMeeting.length})</span>
          {/if}
        </button>
        <button
          type="button"
          class="action-button danger"
          onclick={onRemoveBlacklist}
          disabled={isBusy || !onRemoveBlacklist || blacklistedParticipantsInMeeting.length === 0}
        >
          {t('移除黑名单', 'Remove Blacklist from Meeting')}
          {#if blacklistedParticipantsInMeeting.length > 0}
            <span class="count-badge">({blacklistedParticipantsInMeeting.length})</span>
          {/if}
        </button>
      </div>
    {:else}
      <p class="empty-note">
        {t('当前考勤配置中没有设置黑名单。', 'No blacklist configured in current profile.')}
      </p>
    {/if}
  </div>
</section>

<style>
  .special-participants-panel {
    margin-top: 1rem;
    padding: 1rem;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    background: var(--haven-bg);
  }

  .panel-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 1rem;
  }

  .panel-header h3 {
    margin: 0;
    font-size: 16px;
    font-weight: 600;
    color: var(--haven-text);
  }

  .profile-chip {
    padding: 0.2rem 0.6rem;
    border-radius: var(--haven-radius-pill);
    font-size: 0.75rem;
    font-weight: 500;
    background: var(--haven-primary-tint);
    color: var(--haven-primary);
  }

  .section {
    margin-top: 1rem;
  }

  .section h4 {
    margin: 0 0 0.5rem;
    font-size: 16px;
    font-weight: 600;
    color: var(--haven-text);
  }

  .section-note {
    margin: 0 0 0.75rem;
    font-size: 0.75rem;
    color: var(--haven-text-muted);
  }

  .sp-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
  }

  .sp-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    padding: 0.6rem 0.4rem;
    border-bottom: 1px solid var(--haven-border);
    background: var(--haven-bg);
  }

  .sp-item:last-child {
    border-bottom: none;
  }

  .sp-name {
    font-size: 14px;
    color: var(--haven-text);
  }

  .sp-status {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    font-size: 13px;
    padding: 0.2rem 0.5rem;
    border-radius: var(--haven-radius-pill);
    font-weight: 600;
  }

  .sp-status::before {
    content: '';
    width: 8px;
    height: 8px;
    border-radius: 50%;
    flex: 0 0 8px;
  }

  .sp-status.present {
    background: var(--haven-success-bg);
    color: var(--haven-success);
  }

  .sp-status.present::before {
    background: var(--haven-success);
  }

  .sp-status.absent {
    background: var(--haven-surface);
    color: var(--haven-text-muted);
  }

  .sp-status.absent::before {
    background: var(--haven-text-muted);
    opacity: 0.4;
  }

  .action-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
    gap: 0.5rem;
  }

  .action-button {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
    padding: 8px 14px;
    border: 1px solid var(--haven-primary);
    border-radius: var(--haven-radius);
    background: var(--haven-primary);
    color: var(--haven-bg);
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
    transition: all var(--haven-transition);
  }

  .action-button:hover:not(:disabled) {
    background: var(--haven-primary-hover);
    border-color: var(--haven-primary-hover);
  }

  .action-button:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .action-button.warning {
    background: var(--haven-warning);
    border-color: var(--haven-warning);
  }

  .action-button.warning:hover:not(:disabled) {
    background: var(--haven-warning-hover);
    border-color: var(--haven-warning-hover);
  }

  .action-button.danger {
    background: var(--haven-danger);
    border-color: var(--haven-danger);
  }

  .action-button.danger:hover:not(:disabled) {
    background: var(--haven-danger-hover);
    border-color: var(--haven-danger-hover);
  }

  .count-badge {
    font-size: 0.7rem;
    opacity: 0.9;
  }

  .empty-note {
    margin: 0;
    padding: 1rem;
    text-align: center;
    color: var(--haven-text-muted);
    font-size: 0.875rem;
  }
</style>
