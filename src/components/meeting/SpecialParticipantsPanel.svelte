<script module lang="ts">
  export type RaiseHandRecord = {
    id: string;
    participantUUID: string;
    screenName: string;
    timestamp: string;
    cleared?: boolean;
  };
</script>

<script lang="ts">
  import { DateTime } from 'luxon';
  import { pickText, uiLanguage } from '../../lib/i18n';
  import type { MeetingProfile, ZoomParticipantRecord } from '../../lib/models';

  type SpecialParticipantsPanelProps = {
    currentProfile?: MeetingProfile;
    participants: ZoomParticipantRecord[];
    raiseHandRecords: RaiseHandRecord[];
    isBusy?: boolean;
    onMuteAllExceptSP?: () => Promise<void>;
    onRequestVideoExceptSP?: () => Promise<void>;
    onClearRaiseHands?: () => Promise<void>;
    onSaveRaiseHandList?: () => Promise<void>;
    onMoveBlacklistToWaitingRoom?: () => Promise<void>;
    onRemoveBlacklist?: () => Promise<void>;
  };

  let {
    currentProfile,
    participants = [],
    raiseHandRecords = [],
    isBusy = false,
    onMuteAllExceptSP,
    onRequestVideoExceptSP,
    onClearRaiseHands,
    onSaveRaiseHandList,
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

  const activeRaiseHands = $derived.by(() => {
    return raiseHandRecords.filter((r) => !r.cleared);
  });

  function formatTime(timestamp: string) {
    return DateTime.fromISO(timestamp).toFormat('HH:mm:ss');
  }

  function getParticipantRaiseHandCount(uuid: string): number {
    return raiseHandRecords.filter((r) => r.participantUUID === uuid && !r.cleared).length;
  }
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
        {t('当前会议配置中没有设置特殊参与者。', 'No special participants configured in current profile.')}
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
        {t('当前会议配置中没有设置黑名单。', 'No blacklist configured in current profile.')}
      </p>
    {/if}
  </div>
</section>

<section class="raise-hand-panel">
  <div class="panel-header">
    <h3>{t('举手记录', 'Raise Hand Records')}</h3>
    <span class="count-chip">{activeRaiseHands.length} {t('个活跃举手', 'active')}</span>
  </div>

  {#if activeRaiseHands.length > 0}
    <div class="raise-hand-list">
      <table>
        <thead>
          <tr>
            <th>{t('时间', 'Time')}</th>
            <th>{t('姓名', 'Name')}</th>
            <th>{t('次数', 'Count')}</th>
          </tr>
        </thead>
        <tbody>
          {#each activeRaiseHands as record}
            <tr>
              <td>{formatTime(record.timestamp)}</td>
              <td>{record.screenName}</td>
              <td>{getParticipantRaiseHandCount(record.participantUUID)}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
    <div class="action-row">
      <button
        type="button"
        class="action-button secondary"
        onclick={onClearRaiseHands}
        disabled={isBusy || !onClearRaiseHands || activeRaiseHands.length === 0}
      >
        {t('清空举手记录', 'Clear Raise Hands')}
      </button>
      <button
        type="button"
        class="action-button primary"
        onclick={onSaveRaiseHandList}
        disabled={isBusy || !onSaveRaiseHandList || activeRaiseHands.length === 0}
      >
        {t('保存举手列表', 'Save Raise Hand List')}
      </button>
    </div>
  {:else}
    <p class="empty-note">
      {t('当前没有参与者举手。', 'No participants have raised their hands.')}
    </p>
  {/if}
</section>

<style>
  .special-participants-panel,
  .raise-hand-panel {
    margin-top: 1rem;
    padding: 1rem;
    border: 1px solid #d6dfeb;
    border-radius: 14px;
    background: #fdfefe;
  }

  .panel-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 1rem;
  }

  .panel-header h3 {
    margin: 0;
    font-size: 1rem;
    font-weight: 600;
    color: #1f2937;
  }

  .profile-chip,
  .count-chip {
    padding: 0.2rem 0.6rem;
    border-radius: 999px;
    font-size: 0.75rem;
    font-weight: 500;
  }

  .profile-chip {
    background: #e8f1ff;
    color: #0b5cab;
  }

  .count-chip {
    background: #dff5e5;
    color: #146c2e;
  }

  .section {
    margin-top: 1rem;
  }

  .section h4 {
    margin: 0 0 0.5rem;
    font-size: 0.875rem;
    font-weight: 600;
    color: #374151;
  }

  .section-note {
    margin: 0 0 0.75rem;
    font-size: 0.75rem;
    color: #667085;
  }

  .sp-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .sp-item {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.4rem 0.6rem;
    border: 1px solid #e5e7eb;
    border-radius: 6px;
    background: #f9fafb;
  }

  .sp-name {
    font-size: 0.875rem;
    color: #1f2937;
  }

  .sp-status {
    font-size: 0.7rem;
    padding: 0.15rem 0.4rem;
    border-radius: 999px;
    font-weight: 500;
  }

  .sp-status.present {
    background: #dff5e5;
    color: #146c2e;
  }

  .sp-status.absent {
    background: #f3f4f6;
    color: #6b7280;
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
    padding: 0.5rem 0.75rem;
    border: 1px solid #0b5cab;
    border-radius: 6px;
    background: #0b5cab;
    color: #ffffff;
    font-size: 0.875rem;
    font-weight: 500;
    cursor: pointer;
    transition: all 0.2s ease;
  }

  .action-button:hover:not(:disabled) {
    background: #0a4a8a;
    border-color: #0a4a8a;
  }

  .action-button:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .action-button.secondary {
    background: #f8fafc;
    color: #1f2937;
    border-color: #cbd5e1;
  }

  .action-button.secondary:hover:not(:disabled) {
    background: #f3f4f6;
    border-color: #9ca3af;
  }

  .action-button.warning {
    background: #f59e0b;
    border-color: #f59e0b;
  }

  .action-button.warning:hover:not(:disabled) {
    background: #d97706;
    border-color: #d97706;
  }

  .action-button.danger {
    background: #dc2626;
    border-color: #dc2626;
  }

  .action-button.danger:hover:not(:disabled) {
    background: #b91c1c;
    border-color: #b91c1c;
  }

  .count-badge {
    font-size: 0.7rem;
    opacity: 0.9;
  }

  .raise-hand-list {
    margin: 0.75rem 0;
    overflow: auto;
    max-height: 200px;
    border: 1px solid #e5e7eb;
    border-radius: 6px;
  }

  table {
    width: 100%;
    border-collapse: collapse;
  }

  th,
  td {
    padding: 0.5rem;
    text-align: left;
    border-bottom: 1px solid #e5e7eb;
    font-size: 0.875rem;
  }

  th {
    background: #f9fafb;
    font-weight: 600;
    color: #374151;
    position: sticky;
    top: 0;
  }

  tbody tr:last-child td {
    border-bottom: none;
  }

  .action-row {
    display: flex;
    gap: 0.5rem;
    margin-top: 0.75rem;
  }

  .empty-note {
    margin: 0;
    padding: 1rem;
    text-align: center;
    color: #667085;
    font-size: 0.875rem;
  }
</style>
