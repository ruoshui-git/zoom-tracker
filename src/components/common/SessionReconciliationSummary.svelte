<script lang="ts">
  import type { RosterPerson, SessionRecord, ReconciliationDecision } from '../../lib/models';
  import { pickText, uiLanguage } from '../../lib/i18n-core';
  import { randomSuffix } from '../../lib/random-id';
  import StatusBadge from './StatusBadge.svelte';

  type Props = {
    session: SessionRecord;
    rosterPeople: RosterPerson[];
  };

  let { session, rosterPeople }: Props = $props();

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  function getPersonNameFromDecision(decision: ReconciliationDecision): string {
    if (decision.canonicalName) {
      return decision.canonicalName;
    }
    if (decision.personId != null) {
      return rosterPeople.find((p) => p.personId === decision.personId)?.canonicalName ?? String(decision.personId);
    }
    if (decision.splitCanonicalNames?.length) {
      return decision.splitCanonicalNames.join(', ');
    }
    return '';
  }

  function getActionDisplay(decision: ReconciliationDecision): { label: string; variant: 'success' | 'warning' | 'info' | 'neutral' | 'muted' } {
    switch (decision.action) {
      case 'match':
        return { label: t('已关联', 'Matched'), variant: 'success' };
      case 'guest':
        return { label: t('来宾', 'Guest'), variant: 'neutral' };
      case 'split':
        return { label: t('已拆分', 'Split'), variant: 'info' };
      case 'name_change_keep_match':
        return { label: t('保持匹配', 'Keep Match'), variant: 'success' };
      case 'name_change_revert_match':
        return { label: t('恢复匹配', 'Revert Match'), variant: 'warning' };
      default:
        return { label: decision.action, variant: 'muted' };
    }
  }

  const decisionSummary = $derived.by(() => {
    const decisions = [...(session.reconciliationDecisions || [])].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );

    return decisions.map((decision) => {
      const action = getActionDisplay(decision);
      let label: string;
      let target: string;

      switch (decision.action) {
        case 'match':
          target = getPersonNameFromDecision(decision) || t('未知人员', 'Unknown person');
          label = `${decision.zoomName} → ${target}`;
          break;
        case 'guest':
          label = `${decision.zoomName}`;
          break;
        case 'split': {
          const splitNames =
            decision.splitCanonicalNames?.length
              ? decision.splitCanonicalNames.join(', ')
              : decision.splitPersonIds
              ? decision.splitPersonIds
                  .map((id) => rosterPeople.find((p) => p.personId === id)?.canonicalName ?? String(id))
                  .join(', ')
              : t('未知', 'Unknown');
          label = `${decision.zoomName} → ${splitNames}`;
          break;
        }
        case 'name_change_keep_match':
          label = `${decision.zoomName} → ${getPersonNameFromDecision(decision) || t('未知人员', 'Unknown person')}`;
          break;
        case 'name_change_revert_match':
          label = `${decision.zoomName} → ${getPersonNameFromDecision(decision) || t('未知人员', 'Unknown person')}`;
          break;
        default:
          label = `${decision.zoomName}`;
      }

      return {
        id: decision.id,
        text: label,
        actionLabel: action.label,
        actionVariant: action.variant,
      };
    });
  });

  const unresolvedItems = $derived.by(() => {
    const decidedIds = new Set((session.reconciliationDecisions || []).map((d) => d.sessionParticipantId));
    const unresolved = new Map<string, string>();

    for (const row of session.derivedRows || []) {
      if (row.matchStatus !== 'unmatched') {
        continue;
      }
      const participantId = row.sessionParticipantId ?? row.participantUUID ?? `${row.zoomName}-${randomSuffix(10)}`;
      if (decidedIds.has(row.sessionParticipantId ?? '')) {
        continue;
      }
      unresolved.set(participantId, row.zoomName);
    }

    return [...unresolved.entries()].map(([_, name]) => name);
  });
</script>

<section class="reconciliation-summary">
  <h3>{t('名单匹配结果', 'Reconciliation Summary')}</h3>

  {#if decisionSummary.length === 0 && unresolvedItems.length === 0}
    <p class="empty-state">{t('此会议无手动匹配记录。', 'No manual reconciliation records for this meeting.')}</p>
  {:else}
    {#if decisionSummary.length > 0}
      <p class="summary-count">{t('共', 'Total')} {decisionSummary.length} {t('条匹配记录', 'match records')}</p>
      <div class="decision-list">
        {#each decisionSummary as item}
          <article class="decision-card">
            <div class="decision-card-body">
              <span class="decision-text">{item.text}</span>
              <StatusBadge label={item.actionLabel} variant={item.actionVariant} />
            </div>
          </article>
        {/each}
      </div>
    {/if}

    {#if unresolvedItems.length > 0}
      <p class="summary-count">{t('未处理', 'Unresolved')} {unresolvedItems.length} {t('项', 'items')}</p>
      <div class="decision-list">
        {#each unresolvedItems as name}
          <article class="decision-card">
            <div class="decision-card-body">
              <span class="decision-text">{name}</span>
              <StatusBadge label={t('未处理', 'Unresolved')} variant="warning" />
            </div>
          </article>
        {/each}
      </div>
    {/if}
  {/if}
</section>

<style>
  .reconciliation-summary {
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    padding: 20px;
    background: var(--haven-surface);
    color: var(--haven-text);
  }

  .reconciliation-summary h3 {
    margin: 0 0 12px;
    font-size: 20px;
    font-weight: 600;
  }

  .summary-count {
    margin: 0 0 10px;
    font-size: var(--haven-font-body-sm);
    color: var(--haven-text-secondary);
  }

  .decision-list {
    margin: 0;
    padding: 0;
    display: grid;
    gap: 8px;
  }

  .decision-card {
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius);
    background: var(--haven-bg);
    padding: 16px;
  }

  .decision-card-body {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
  }

  .decision-text {
    color: var(--haven-text);
    font-size: var(--haven-font-body-sm);
    line-height: 1.6;
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .empty-state {
    margin: 0;
    font-size: var(--haven-font-body-sm);
    color: var(--haven-text-secondary);
  }
</style>