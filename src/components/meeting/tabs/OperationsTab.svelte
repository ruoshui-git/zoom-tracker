<script lang="ts">
  import { DateTime } from 'luxon';
  import {
    activeSessionQuery,
    meetingProfilesQuery,
    rosterPeopleQuery,
  } from '../../../lib/repository';
  import {
    getWorkspaceTitle,
    pickText,
    uiLanguage,
  } from '../../../lib/i18n';
  import { NEW_APP_VIEW_REGISTRY } from '../../../lib/new-app/contracts';
  import { getSessionModeLabel } from '../../../lib/session-labels';
  import SpecialParticipantsPanel from '../SpecialParticipantsPanel.svelte';
  import {
    changeProfileAction,
    endCurrentSessionAction,
    getCurrentProfileForSession,
    moveBlacklistToWaitingRoomAction,
    muteAllExceptSpecialParticipantsAction,
    refreshLatestRosterAction,
    removeBlacklistAction,
    requestVideoExceptSpecialParticipantsAction,
  } from '../meeting-runtime';

  const activeSession = activeSessionQuery;
  const meetingProfiles = meetingProfilesQuery;
  const rosterPeople = rosterPeopleQuery;
  const view = NEW_APP_VIEW_REGISTRY.find(
    (entry) => entry.id === 'meeting-operations'
  );

  let isBusy = $state(false);

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  let session = $derived($activeSession);
  let currentProfile = $derived.by(() =>
    getCurrentProfileForSession(session, $meetingProfiles ?? [])
  );
  let hasRosterLoaded = $derived(($rosterPeople?.length ?? 0) > 0);

  let summary = $derived.by(() => {
    const rows = session?.derivedRows ?? [];
    return {
      unmatched: rows.filter((row) => row.matchStatus === 'unmatched').length,
      missing: rows.filter((row) => row.currentStatus === 'missing').length,
      leftEarly: rows.filter((row) => row.currentStatus === 'leftEarly').length,
    };
  });

  let operatorAlerts = $derived.by(() => {
    if (!session) {
      return [
        t(
          '当前还没有正在进行的会议，暂时无法使用操作面板。',
          'There is no active meeting yet, so the operations panel is not available.'
        ),
      ];
    }

    const alerts: string[] = [];
    if (session.needsExport) {
      alerts.push(
        t(
          '当前会议记录已标记待下载，结束后请尽快下载 JSON/CSV 记录。',
          'This meeting record is marked for download. Download the JSON/CSV record soon after the meeting.'
        )
      );
    }
    if (!hasRosterLoaded) {
      alerts.push(
        t(
          '当前未加载花名册，会议会保持在通用模式下运行。',
          'No roster is loaded, so the meeting will stay in generic mode.'
        )
      );
    }
    if (session.mode === 'roster' && summary.unmatched > 0) {
      alerts.push(
        t(
          `当前仍有 ${summary.unmatched} 条未匹配记录，建议尽快处理。`,
          `${summary.unmatched} unmatched record(s) still need attention.`
        )
      );
    }
    if (session.mode === 'roster' && summary.missing > 0) {
      alerts.push(
        t(
          `当前有 ${summary.missing} 位应到未到。`,
          `${summary.missing} expected attendee(s) are still missing.`
        )
      );
    }
    if (summary.leftEarly > 0) {
      alerts.push(
        t(
          `当前检测到 ${summary.leftEarly} 位离开/早退。`,
          `${summary.leftEarly} attendee(s) have left early or are away.`
        )
      );
    }

    return alerts;
  });

  async function runBusy(action: () => Promise<void>) {
    isBusy = true;
    try {
      await action();
    } catch (error) {
      console.error(error);
    } finally {
      isBusy = false;
    }
  }

  function formatTimestamp(value: string) {
    return DateTime.fromISO(value).toFormat('yyyy-LL-dd HH:mm:ss');
  }
</script>

{#if session}
  <section class="workspace-card">
    <div class="workspace-header">
      <div>
        <h2>{view ? getWorkspaceTitle(view.id, $uiLanguage) : t('操作面板', 'Operations')}</h2>
        <p>{t('快捷操作、会议配置切换和特殊参与者处理。', 'Quick actions, profile switching, and special participant handling.')}</p>
      </div>
      <span>{getSessionModeLabel(session.mode, $uiLanguage)}</span>
    </div>

    <section class="command-panel">
      <div class="command-header">
        <h3>{t('快捷操作', 'Quick Actions')}</h3>
        <span>{formatTimestamp(session.startedAt)}</span>
      </div>

      <div class="button-row">
        <button type="button" onclick={() => runBusy(refreshLatestRosterAction)} disabled={isBusy}>
          {t('刷新当前名单', 'Refresh Current Roster')}
        </button>
        <button type="button" class="danger" onclick={() => runBusy(endCurrentSessionAction)} disabled={isBusy}>
          {t('结束当前会议记录', 'End Current Session')}
        </button>
      </div>

      {#if ($meetingProfiles?.length ?? 0) > 1}
        <label class="profile-select">
          {t('会议配置：', 'Meeting Profile:')}
          <select
            value={session.selectedProfileId ?? ''}
            onchange={(event) =>
              runBusy(() =>
                changeProfileAction((event.currentTarget as HTMLSelectElement).value)
              )}
            disabled={isBusy}
          >
            <option value="">{t('默认配置', 'Default Profile')}</option>
            {#each $meetingProfiles ?? [] as profile}
              <option value={profile.id}>{profile.name}</option>
            {/each}
          </select>
        </label>
      {/if}

      {#if currentProfile}
        <p class="current-profile">
          {t('当前选择：', 'Current selection: ')}{currentProfile.name}
        </p>
      {/if}
    </section>

    <section class="subpanel">
      <div class="subpanel-header">
        <h3>{t('操作提醒', 'Operator Alerts')}</h3>
        <span>{operatorAlerts.length} {t('条', 'items')}</span>
      </div>

      {#if operatorAlerts.length > 0}
        <ul class="alert-list">
          {#each operatorAlerts as alert}
            <li>{alert}</li>
          {/each}
        </ul>
      {:else}
        <p>
          {t(
            '当前没有额外提醒，可以继续观察实时状态。',
            'There are no extra alerts right now. You can continue monitoring the live state.'
          )}
        </p>
      {/if}
    </section>

    <SpecialParticipantsPanel
      currentProfile={currentProfile}
      participants={session.latestRoster || []}
      {isBusy}
      onMuteAllExceptSP={() => runBusy(muteAllExceptSpecialParticipantsAction)}
      onRequestVideoExceptSP={() => runBusy(requestVideoExceptSpecialParticipantsAction)}
      onMoveBlacklistToWaitingRoom={() => runBusy(moveBlacklistToWaitingRoomAction)}
      onRemoveBlacklist={() => runBusy(removeBlacklistAction)}
    />
  </section>
{:else}
  <div class="empty-state">
    <p>{t('当前还没有正在进行的会议记录。', 'There is no active meeting record yet.')}</p>
  </div>
{/if}

<style>
  .workspace-card {
    margin-top: 1rem;
    padding: 1rem;
    border: 1px solid #d6dfeb;
    border-radius: 16px;
    background: #ffffff;
    color: #1f2937;
    text-align: left;
  }

  .workspace-header,
  .command-header,
  .subpanel-header,
  .button-row {
    display: flex;
    gap: 0.75rem;
    flex-wrap: wrap;
  }

  .workspace-header,
  .command-header,
  .subpanel-header {
    justify-content: space-between;
    align-items: flex-start;
  }

  .workspace-header h2,
  .workspace-header p,
  .command-header h3,
  .command-header span,
  .subpanel-header h3,
  .subpanel-header span {
    margin: 0;
  }

  .command-panel,
  .subpanel,
  .empty-state {
    border: 1px solid #d6dfeb;
    border-radius: 12px;
    background: #fdfefe;
    color: #1f2937;
    margin-top: 1rem;
    padding: 1rem;
  }

  .button-row {
    margin-top: 0.9rem;
  }

  button,
  select {
    color: #1f2937;
    background: #ffffff;
    border: 1px solid #cbd5e1;
    padding: 0.5rem 0.75rem;
    border-radius: 6px;
  }

  button {
    cursor: pointer;
  }

  button:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  button.danger {
    border-color: #dc2626;
    color: #dc2626;
  }

  .profile-select {
    display: inline-flex;
    gap: 0.5rem;
    align-items: center;
    flex-wrap: wrap;
    margin-top: 0.9rem;
  }

  .current-profile {
    margin: 0.75rem 0 0;
    color: #475467;
  }

  .alert-list {
    list-style: none;
    margin: 0.8rem 0 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
  }

  .alert-list li {
    padding: 0.75rem;
    border-radius: 12px;
    background: #ffffff;
    border: 1px solid #e5e7eb;
    color: #1f2937;
  }
</style>
