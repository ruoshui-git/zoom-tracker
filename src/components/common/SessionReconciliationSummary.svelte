<script lang="ts">
  import type { RosterPerson, SessionRecord, ReconciliationDecision } from '../../lib/models';
  import { pickText, uiLanguage } from '../../lib/i18n';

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

  const decisionSummary = $derived.by(() => {
    const decisions = [...(session.reconciliationDecisions || [])].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );

    return decisions.map((decision) => {
      let label: string;
      let target: string;

      switch (decision.action) {
        case 'match':
          target = getPersonNameFromDecision(decision) || t('未知人员', 'Unknown person');
          label = `${decision.zoomName} → ${target} (${t('已关联', 'Matched')})`;
          break;
        case 'guest':
          label = `${decision.zoomName} (${t('来宾', 'Guest')})`;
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
          label = `${decision.zoomName} → ${splitNames} (${t('已拆分', 'Split')})`;
          break;
        }
        case 'name_change_keep_match':
          label = `${decision.zoomName} → ${getPersonNameFromDecision(decision) || t('未知人员', 'Unknown person')} (${t('名称变更保持匹配', 'Name Change Keep Match')})`;
          break;
        default:
          label = `${decision.zoomName} (${decision.action})`;
      }

      return {
        id: decision.id,
        text: label,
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
      const participantId = row.sessionParticipantId ?? row.participantUUID ?? `${row.zoomName}-${Math.random()}`;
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
    <p class="empty-state">{t('无匹配记录', 'No matching records')}</p>
  {:else}
    {#if decisionSummary.length > 0}
      <p class="summary-count">{t('共', 'Total')} {decisionSummary.length} {t('项决定', 'decisions')}</p>
      <ul>
        {#each decisionSummary as item}
          <li class="decision-item">✓ <span>{item.text}</span></li>
        {/each}
      </ul>
    {/if}

    {#if unresolvedItems.length > 0}
      <p class="summary-count">{t('未处理', 'Unresolved')} {unresolvedItems.length} {t('项', 'items')}</p>
      <ul>
        {#each unresolvedItems as name}
          <li class="unresolved-item">⚠ {name} ({t('未处理', 'Unresolved')})</li>
        {/each}
      </ul>
    {/if}
  {/if}
</section>

<style>
  .reconciliation-summary {
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius);
    padding: 12px;
    background: var(--haven-surface);
    color: var(--haven-text);
  }

  .reconciliation-summary h3 {
    margin: 0 0 10px;
    font-size: 15px;
    font-weight: 600;
  }

  .summary-count {
    margin: 0 0 8px;
    font-size: 13px;
    color: var(--haven-text-secondary);
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .decision-item,
  .unresolved-item {
    padding: 6px 0;
    border-bottom: 1px solid var(--haven-border);
    font-size: 14px;
    line-height: 1.3;
  }

  .decision-item {
    color: var(--haven-text);
  }

  .decision-item::before {
    content: '✓ ';
    color: var(--haven-success);
  }

  .unresolved-item {
    color: var(--haven-text);
  }

  .unresolved-item::before {
    content: '⚠ ';
    color: var(--haven-warning);
  }

  .empty-state {
    margin: 0;
    color: var(--haven-text-secondary);
  }
</style>