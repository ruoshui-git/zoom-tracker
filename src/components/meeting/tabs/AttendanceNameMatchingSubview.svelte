<script lang="ts">
  import { activeSessionQuery, aliasMappingsQuery, rosterPeopleQuery } from '../../../lib/repository';
  import { pickText, uiLanguage } from '../../../lib/i18n';
  import { toast } from '../../../stores/toast';
  import SessionReconciliationPanel from '../../common/SessionReconciliationPanel.svelte';
  import {
    clearSessionReconciliationAction,
    createProvisionalPersonAndMatchAction,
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
  {#if unmatchedCount > 0}
    <SessionReconciliationPanel
      {session}
      rosterPeople={$rosterPeople ?? []}
      aliasMappings={$aliasMappings ?? []}
      {isBusy}
      onMatch={(sessionParticipantId, personId) => runBusy(() => matchSessionParticipantAction(sessionParticipantId, personId))}
      onMarkGuest={(sessionParticipantId) => runBusy(() => markSessionParticipantAsGuestAction(sessionParticipantId))}
      onCreateProvisional={(sessionParticipantId, canonicalName) => runBusy(() => createProvisionalPersonAndMatchAction(sessionParticipantId, canonicalName))}
      onClearDecision={(sessionParticipantId) => runBusy(() => clearSessionReconciliationAction(sessionParticipantId))}
      onSplit={(sessionParticipantId, personIds) => runBusy(() => splitSessionParticipantAction(sessionParticipantId, personIds))}
    />
  {:else}
    <div class="empty-state">
      <strong>{t('当前没有需要处理的姓名对照。', 'No name matching needs attention right now.')}</strong>
      <p>{t('当有未匹配成员进入会议时，这里会显示待处理项目。', 'When unmatched participants appear, the items that need review will show here.')}</p>
    </div>
  {/if}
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

  .empty-state p {
    margin: 0;
    font-size: 13px;
    color: var(--haven-text-muted);
    line-height: 1.5;
  }
</style>