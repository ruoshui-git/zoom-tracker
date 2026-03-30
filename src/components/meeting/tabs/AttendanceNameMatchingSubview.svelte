<script lang="ts">
  import { activeSessionQuery, aliasMappingsQuery, rosterPeopleQuery } from '../../../lib/repository';
  import { pickText, uiLanguage } from '../../../lib/i18n';
  import { toast } from '../../../stores/toast';
  import SessionReconciliationPanel from '../SessionReconciliationPanel.svelte';
  import {
    clearSessionReconciliationAction,
    dismissSessionParticipantNameChangeAction,
    markSessionParticipantAsGuestAction,
    matchSessionParticipantAction,
    splitSessionParticipantAction,
  } from '../meeting-runtime';

  const activeSession = activeSessionQuery;
  const rosterPeople = rosterPeopleQuery;
  const aliasMappings = aliasMappingsQuery;

  let isBusy = $state(false);

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  let session = $derived($activeSession);
  let unmatchedCount = $derived.by(() => {
    const ids = new Set<string>();
    for (const row of session?.derivedRows ?? []) {
      if (row.matchStatus !== 'unmatched') {
        continue;
      }
      ids.add(row.sessionParticipantId || row.participantUUID || row.zoomName);
    }
    return ids.size;
  });

  async function runBusy(action: () => Promise<void>) {
    isBusy = true;
    try {
      await action();
    } catch (error) {
      console.error(error);
      toast.error(`${t('操作失败：', 'Operation failed: ')}${error instanceof Error ? error.message : String(error)}`);
    } finally {
      isBusy = false;
    }
  }
</script>

{#if session}
  <SessionReconciliationPanel
    {session}
    rosterPeople={$rosterPeople ?? []}
    aliasMappings={$aliasMappings ?? []}
    {isBusy}
    onMatch={(sessionParticipantId: string, personId: number) => runBusy(() => matchSessionParticipantAction(sessionParticipantId, personId))}
    onMarkGuest={(sessionParticipantId: string) => runBusy(() => markSessionParticipantAsGuestAction(sessionParticipantId))}
    onClearDecision={(sessionParticipantId: string) => runBusy(() => clearSessionReconciliationAction(sessionParticipantId))}
    onNameChangeDismiss={(sessionParticipantId: string) => runBusy(() => dismissSessionParticipantNameChangeAction(sessionParticipantId))}
    onSplit={(sessionParticipantId: string, personIds: number[]) => runBusy(() => splitSessionParticipantAction(sessionParticipantId, personIds))}
  />
{:else}
  <div class="empty-state">
    <strong>{t('当前没有正在进行的会议会话。', 'No active meeting session available.')}</strong>
  </div>
{/if}

<style>
  .empty-state {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 12px;
    border: 1px dashed var(--haven-border);
    border-radius: var(--haven-radius-lg);
    background: var(--haven-bg);
    color: var(--haven-text-secondary);
  }

  .empty-state strong {
    font-size: 14px;
    font-weight: 600;
    color: var(--haven-text);
  }

</style>