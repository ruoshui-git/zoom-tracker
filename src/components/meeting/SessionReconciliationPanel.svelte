<script lang="ts">
  import { DateTime } from 'luxon';
  import type {
    AliasMapping,
    AttendanceRow,
    ReconciliationDecision,
    RosterPerson,
    SessionParticipant,
    SessionRecord,
  } from '../../lib/models';
  import { pickText, uiLanguage } from '../../lib/i18n-core';
  import { randomSuffix } from '../../lib/random-id';
  import { toast } from '../../stores/toast';
  import {
    matchSessionParticipantToRoster,
    matchZoomNameToRoster,
    getSharedNameSplitCandidates,
    getNameChangeReviewParticipantIds,
    getDuplicateNameDisambiguator,
    getSplitSuggestionsForZoomName,
  } from '../../lib/session-engine';
  import SearchableRosterSelect from './SearchableRosterSelect.svelte';

  type CandidateMode =
    | 'direct_match'
    | 'shared_split_suggestion'
    | 'historical_split_suggestion';

  interface PendingReconciliationItem {
    sessionParticipantId: string;
    zoomName: string;
    rows: AttendanceRow[];
    match: { matchStatus: string; people?: RosterPerson[] };
    candidateMode: CandidateMode;
    disambiguator?: string;
    suggestedSplitPeople?: RosterPerson[];
  }

  interface NameChangeItem {
    sessionParticipantId: string;
    participant?: SessionParticipant;
    event: {
      previousScreenName: string;
      nextScreenName: string;
    };
    matchStatus: string;
    disambiguator?: string;
  }

  type SessionReconciliationPanelProps = {
    session: SessionRecord;
    rosterPeople: RosterPerson[];
    aliasMappings: AliasMapping[];
    isBusy?: boolean;
    onMatch: (sessionParticipantId: string, personId: number) => Promise<void>;
    onMarkGuest: (sessionParticipantId: string) => Promise<void>;
    onClearDecision: (sessionParticipantId: string) => Promise<void>;
    onSplit: (sessionParticipantId: string, personIds: number[]) => Promise<void>;
    onNameChangeKeepMatch: (sessionParticipantId: string) => Promise<void>;
  };

  let {
    session,
    rosterPeople,
    aliasMappings,
    isBusy = false,
    onMatch,
    onMarkGuest,
    onClearDecision,
    onSplit,
    onNameChangeKeepMatch,
  }: SessionReconciliationPanelProps = $props();

  let actionMessage = $state('');
  let pendingParticipantId = $state<string | null>(null);
  let expandedCards = $state<Set<string>>(new Set());
  let pendingMatchSelection = $state<Record<string, number | undefined>>({});
  let pendingSplitRows = $state<
    Record<
      string,
      Array<{ rowId: string; personId?: number; auto: boolean }>
    >
  >({});

  let sectionOpen = $state({
    pending: true,
    nameChanges: true,
    resolved: false,
  });

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  const pendingItems = $derived.by(() => {
    const decisions = session.reconciliationDecisions || [];
    const blockingActions = new Set([
      'match',
      'guest',
      'split',
      'name_change_keep_match',
    ]);
    const rejectedParties = new Set(
      decisions
        .filter((d) => blockingActions.has(d.action))
        .map((d) => d.sessionParticipantId)
    );

    const pendingRenameParticipantIds = getNameChangeReviewParticipantIds(session, rosterPeople, aliasMappings);

    const nameBuckets = new Map<string, string[]>();
    for (const row of session.derivedRows || []) {
      if (row.matchStatus !== 'unmatched' || !row.sessionParticipantId) {
        continue;
      }
      const entries = nameBuckets.get(row.zoomName) || [];
      entries.push(row.sessionParticipantId);
      nameBuckets.set(row.zoomName, entries);
    }

    const byParticipant = new Map<string, PendingReconciliationItem>();

    for (const row of session.derivedRows || []) {
      if (row.matchStatus !== 'unmatched') {
        continue;
      }
      if (!row.sessionParticipantId) {
        continue;
      }
      if (rejectedParties.has(row.sessionParticipantId)) {
        continue;
      }
      if (pendingRenameParticipantIds.has(row.sessionParticipantId)) {
        continue;
      }

      const existing = byParticipant.get(row.sessionParticipantId);
      if (existing) {
        existing.rows.push(row);
        continue;
      }

      const baseMatch = matchZoomNameToRoster(row.zoomName, rosterPeople, aliasMappings);
      const sharedCandidates = getSharedNameSplitCandidates(row.zoomName, rosterPeople);
      const historicalSplitCandidates = getSplitSuggestionsForZoomName(
        row.zoomName,
        session,
        rosterPeople
      );
      const suggestedSplitPeople = [
        ...sharedCandidates,
        ...historicalSplitCandidates,
      ].reduce<Record<number, RosterPerson>>((acc, person) => {
        acc[person.personId] = person;
        return acc;
      }, {} as Record<number, RosterPerson>);

      const hasSharedSplit = sharedCandidates.length >= 2;
      const hasHistoricalSplit = historicalSplitCandidates.length >= 2;

      const candidateMode:
        | 'direct_match'
        | 'shared_split_suggestion'
        | 'historical_split_suggestion' = hasSharedSplit
        ? 'shared_split_suggestion'
        : hasHistoricalSplit
        ? 'historical_split_suggestion'
        : 'direct_match';

      const match =
        candidateMode !== 'direct_match'
          ? { matchStatus: 'unmatched', people: hasSharedSplit ? sharedCandidates : historicalSplitCandidates }
          : baseMatch;

      const duplicates = nameBuckets.get(row.zoomName) || [];
      const disambiguator =
        duplicates.length > 1
          ? getDuplicateNameDisambiguator(row.sessionParticipantId)
          : undefined;

      byParticipant.set(row.sessionParticipantId, {
        sessionParticipantId: row.sessionParticipantId,
        zoomName: row.zoomName,
        rows: [row],
        match,
        candidateMode,
        disambiguator,
        suggestedSplitPeople: Object.values(suggestedSplitPeople),
      });
    }

    return [...byParticipant.values()].sort((a, b) =>
      a.zoomName.localeCompare(b.zoomName, 'zh-CN')
    );
  });

  const nameChangeItems = $derived.by(() => {
    const pendingNameChangeIds = getNameChangeReviewParticipantIds(session, rosterPeople, aliasMappings);

    const grouped = new Map<string, NameChangeItem>();
    for (const event of session.nameChangeEvents || []) {
      if (!pendingNameChangeIds.has(event.sessionParticipantId)) {
        continue;
      }

      const participant = session.sessionParticipants.find(
        (p) => p.sessionParticipantId === event.sessionParticipantId
      );
      if (!participant) {
        continue;
      }

      const match = matchSessionParticipantToRoster(
        participant,
        rosterPeople,
        aliasMappings,
        session.reconciliationDecisions
      );

      grouped.set(event.sessionParticipantId, {
        sessionParticipantId: event.sessionParticipantId,
        participant,
        event: {
          previousScreenName: event.previousScreenName,
          nextScreenName: event.nextScreenName,
        },
        matchStatus: match.matchStatus,
        disambiguator:
          match.matchStatus === 'unmatched'
            ? getDuplicateNameDisambiguator(event.sessionParticipantId)
            : undefined,
      });
    }

    return [...grouped.values()].sort((a, b) =>
      a.event.nextScreenName.localeCompare(b.event.nextScreenName, 'zh-CN')
    );
  });

  const resolvedDecisions = $derived.by(() =>
    [...(session.reconciliationDecisions || [])]
      .slice()
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
  );

  function getDecisionActionLabel(decision: ReconciliationDecision) {
    switch (decision.action) {
      case 'match':
        return t('已关联', 'Matched');
      case 'guest':
        return t('来宾', 'Guest');
      case 'split':
        return t('已拆分', 'Split');
      case 'name_change_keep_match':
        return t('名称变更保持匹配', 'Name Change Keep Match');
      default:
        return decision.action;
    }
  }

  function getActionBadgeClass(action: string) {
    switch (action) {
      case 'split':
        return 'badge-info';
      case 'guest':
        return 'badge-neutral';
      default:
        return 'badge-neutral';
    }
  }

  function isCardExpanded(participantId: string) {
    return expandedCards.has(participantId);
  }

  function toggleCard(participantId: string) {
    const next = new Set(expandedCards);
    if (next.has(participantId)) {
      next.delete(participantId);
    } else {
      next.add(participantId);
      if (!pendingSplitRows[participantId]) {
        const item = pendingItems.find((entry) => entry.sessionParticipantId === participantId);
        if (item?.match.people?.length) {
          pendingSplitRows = {
            ...pendingSplitRows,
            [participantId]: item.match.people.map((person) => ({
              rowId: `row-${Date.now()}-${randomSuffix(6)}`,
              personId: person.personId,
              auto: true,
            })),
          };
        } else if (item?.suggestedSplitPeople?.length) {
          pendingSplitRows = {
            ...pendingSplitRows,
            [participantId]: item.suggestedSplitPeople.map((person) => ({
              rowId: `row-${Date.now()}-${randomSuffix(6)}`,
              personId: person.personId,
              auto: true,
            })),
          };
        } else {
          const nameChangeItem = nameChangeItems.find(
            (entry) => entry.sessionParticipantId === participantId
          );
          if (nameChangeItem) {
            const nextName = nameChangeItem.event.nextScreenName;
            const sharedCandidates = getSharedNameSplitCandidates(nextName, rosterPeople);
            const historicalSplitCandidates = getSplitSuggestionsForZoomName(
              nextName,
              session,
              rosterPeople
            );
            const suggestedSplitPeople = [
              ...sharedCandidates,
              ...historicalSplitCandidates,
            ].reduce<Record<number, RosterPerson>>((acc, person) => {
              acc[person.personId] = person;
              return acc;
            }, {} as Record<number, RosterPerson>);

            pendingSplitRows = {
              ...pendingSplitRows,
              [participantId]: Object.values(suggestedSplitPeople).map((person) => ({
                rowId: `row-${Date.now()}-${randomSuffix(6)}`,
                personId: person.personId,
                auto: true,
              })),
            };
          } else {
            pendingSplitRows = {
              ...pendingSplitRows,
              [participantId]: [],
            };
          }
        }
      }
    }
    expandedCards = next;
  }

  function setManualMatch(personId: number | undefined, participantId: string) {
    pendingMatchSelection = {
      ...pendingMatchSelection,
      [participantId]: personId,
    };
  }

  function getManualMatch(participantId: string) {
    return pendingMatchSelection[participantId];
  }

  function getSplitRows(participantId: string) {
    return pendingSplitRows[participantId] ?? [];
  }

  function addSplitRow(participantId: string) {
    const current = getSplitRows(participantId);
    pendingSplitRows = {
      ...pendingSplitRows,
      [participantId]: [
        ...current,
        {
          rowId: `row-${Date.now()}-${randomSuffix(6)}`,
          auto: false,
        },
      ],
    };
  }

  function setSplitRowPerson(participantId: string, rowId: string, personId: number) {
    const current = getSplitRows(participantId).map((row) =>
      row.rowId === rowId ? { ...row, personId } : row
    );
    pendingSplitRows = { ...pendingSplitRows, [participantId]: current };
  }

  function removeSplitRow(participantId: string, rowId: string) {
    const current = getSplitRows(participantId).filter((row) => row.rowId !== rowId);
    pendingSplitRows = { ...pendingSplitRows, [participantId]: current };
  }

  function clearInputs(participantId: string) {
    pendingMatchSelection = { ...pendingMatchSelection, [participantId]: undefined };
    pendingSplitRows = { ...pendingSplitRows, [participantId]: [] };
  }

  async function withPendingParticipant(
    participantId: string,
    action: () => Promise<void>,
    successMessage: string
  ) {
    pendingParticipantId = participantId;
    actionMessage = '';

    try {
      await action();
      actionMessage = successMessage;
      clearInputs(participantId);
    } catch (error) {
      console.error(error);
      const errorMsg = `${t('处理失败：', 'Action failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
      actionMessage = errorMsg;
      toast.error(errorMsg);
    } finally {
      pendingParticipantId = null;
    }
  }
</script>

{#if actionMessage}
  <p class="status-message">{actionMessage}</p>
{/if}
{#if !session.isActive}
  <p class="status-message">
    {t(
      '档案修正后会重新标记为“待导出”，方便重新生成最终文件。',
      'Archive edits will mark the session as pending export again so final files can be regenerated.'
    )}
  </p>
{/if}

<section class="subpanel">
  <div
    class="subpanel-header"
    role="button"
    tabindex="0"
    onclick={() => (sectionOpen.pending = !sectionOpen.pending)}
    onkeydown={(e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        sectionOpen.pending = !sectionOpen.pending;
      }
    }}
  >
    <h3>{t('待处理', 'Pending')}</h3>
    <span class="count">{pendingItems.length} {t('项', 'items')}</span>
    <span>{sectionOpen.pending ? '▾' : '▸'}</span>
  </div>

  {#if sectionOpen.pending}
    {#if pendingItems.length > 0}
      <div class="reconciliation-list">
        {#each pendingItems as item}
          <article
            class="reconciliation-card"
            style="border-left: 3px solid {item.match.people?.length ? 'var(--haven-warning)' : 'var(--haven-danger)'}"
          >
            <div class="card-meta">
              <span class="status-dot" style="background:{item.match.people?.length ? 'var(--haven-warning)' : 'var(--haven-danger)'}"></span>
              <div>
                <strong>{item.zoomName}</strong>
                {#if item.disambiguator}
                  <span class="disambiguator">#{item.disambiguator}</span>
                {/if}
                {#if item.match.people?.length}
                  <small>{t('候选:', 'Candidates:')} {item.match.people.map(p => p.canonicalName).join(' / ')}</small>
                {:else}
                  <small>{t('未匹配', 'Unmatched')}</small>
                {/if}
              </div>
            </div>

            <div class="quick-actions">
              {#if item.candidateMode === 'shared_split_suggestion' || item.candidateMode === 'historical_split_suggestion'}
                <button
                  type="button"
                  disabled={isBusy || pendingParticipantId === item.sessionParticipantId}
                  onclick={() =>
                    withPendingParticipant(
                      item.sessionParticipantId,
                      () =>
                        onSplit(
                          item.sessionParticipantId,
                          (item.match.people || []).map((person) => person.personId)
                        ),
                      t(
                        `已将 ${item.zoomName} 标记为共用拆分。`,
                        `Split shared account for ${item.zoomName}.`
                      )
                    )
                  }
                >
                  {t('拆分共用', 'Split Shared')} ({item.match.people?.length ?? 0})
                </button>
                <button
                  type="button"
                  class="secondary"
                  disabled={isBusy || pendingParticipantId === item.sessionParticipantId}
                  onclick={() => toggleCard(item.sessionParticipantId)}
                >
                  {t('更多 ▾', 'More ▾')}
                </button>
              {:else if item.match.people?.length}
                {#each item.match.people as person}
                  <button
                    type="button"
                    disabled={isBusy || pendingParticipantId === item.sessionParticipantId}
                    onclick={() =>
                      withPendingParticipant(
                        item.sessionParticipantId,
                        () => onMatch(item.sessionParticipantId, person.personId),
                        t(
                          `已将 ${item.zoomName} 关联到 ${person.canonicalName}。`,
                          `Linked ${item.zoomName} to ${person.canonicalName}.`
                        )
                      )
                    }
                  >
                    {t('关联', 'Match')} {person.canonicalName}
                  </button>
                {/each}
                <button
                  type="button"
                  class="secondary"
                  disabled={isBusy || pendingParticipantId === item.sessionParticipantId}
                  onclick={() => toggleCard(item.sessionParticipantId)}
                >
                  {t('更多 ▾', 'More ▾')}
                </button>
              {:else}
                <button
                  type="button"
                  disabled={isBusy || pendingParticipantId === item.sessionParticipantId}
                  onclick={() =>
                    withPendingParticipant(
                      item.sessionParticipantId,
                      () => onMarkGuest(item.sessionParticipantId),
                      t(
                        `已将 ${item.zoomName} 标记为来宾。`,
                        `Marked ${item.zoomName} as guest.`
                      )
                    )
                  }
                >
                  {t('标记来宾', 'Mark Guest')}
                </button>
                <button
                  type="button"
                  disabled={isBusy || pendingParticipantId === item.sessionParticipantId}
                  onclick={() => toggleCard(item.sessionParticipantId)}
                >
                  {t('更多 ▾', 'More ▾')}
                </button>
              {/if}
            </div>

            {#if isCardExpanded(item.sessionParticipantId)}
              <div class="detail-panel">
                <div class="subsection">
                  <div class="field-label"><strong>{t('手动关联', 'Manual Match')}</strong></div>
                  <SearchableRosterSelect
                    {rosterPeople}
                    value={getManualMatch(item.sessionParticipantId)}
                    placeholder={t('搜索姓名或拼音...', 'Search name or pinyin...')}
                    disabled={isBusy || pendingParticipantId === item.sessionParticipantId}
                    onSelect={(personId: number) => setManualMatch(personId, item.sessionParticipantId)}
                  />
                  <button
                    type="button"
                    disabled={
                      isBusy ||
                      pendingParticipantId === item.sessionParticipantId ||
                      !getManualMatch(item.sessionParticipantId)
                    }
                    onclick={() =>
                      withPendingParticipant(
                        item.sessionParticipantId,
                        () => onMatch(item.sessionParticipantId, getManualMatch(item.sessionParticipantId)!),
                        t(
                          `已将 ${item.zoomName} 保存为人工匹配。`,
                          `Saved manual match for ${item.zoomName}.`
                        )
                      )
                    }
                  >
                    {t('确认关联', 'Confirm Match')}
                  </button>
                </div>

                <div class="subsection">
                  <div class="field-label"><strong>{t('共用账号拆分', 'Shared Account Split')}</strong></div>
                  {#each getSplitRows(item.sessionParticipantId) as row}
                    <div class="split-row">
                      <span>{row.auto ? t('自动匹配', 'Auto') : ''}</span>
                      <SearchableRosterSelect
                        {rosterPeople}
                        value={row.personId}
                        placeholder={t('选择人员', 'Select person')}
                        disabled={isBusy || pendingParticipantId === item.sessionParticipantId}
                        onSelect={(personId: number) =>
                          setSplitRowPerson(item.sessionParticipantId, row.rowId, personId)
                        }
                      />
                      <button
                        type="button"
                        class="remove"
                        disabled={isBusy || pendingParticipantId === item.sessionParticipantId}
                        onclick={() => removeSplitRow(item.sessionParticipantId, row.rowId)}
                      >
                        ✕
                      </button>
                    </div>
                  {/each}
                  <button
                    type="button"
                    class="ghost"
                    disabled={isBusy || pendingParticipantId === item.sessionParticipantId}
                    onclick={() => addSplitRow(item.sessionParticipantId)}
                  >
                    {t('+ 添加人员', '+ Add Person')}
                  </button>
                  <button
                    type="button"
                    disabled={
                      isBusy ||
                      pendingParticipantId === item.sessionParticipantId ||
                      new Set(getSplitRows(item.sessionParticipantId).map((row) => row.personId)).size < 2
                    }
                    onclick={() => {
                      const selected = Array.from(
                        new Set(
                          getSplitRows(item.sessionParticipantId)
                            .map((row) => row.personId)
                            .filter((v): v is number => Boolean(v))
                        )
                      );
                      withPendingParticipant(
                        item.sessionParticipantId,
                        () => onSplit(item.sessionParticipantId, selected),
                        t(
                          `已将 ${item.zoomName} 保存为拆分。`,
                          `Saved split for ${item.zoomName}.`
                        )
                      );
                    }}
                  >
                    {t('确认拆分', 'Confirm Split')} ({new Set(getSplitRows(item.sessionParticipantId).map((row) => row.personId)).size})
                  </button>
                </div>
              </div>
            {/if}
          </article>
        {/each}
      </div>
    {:else}
      <p>{t('当前没有待处理的名字对照项。', 'There are no pending reconciliation items right now.')}</p>
    {/if}
  {/if}
</section>

<section class="subpanel">
  <div
    class="subpanel-header"
    role="button"
    tabindex="0"
    onclick={() => (sectionOpen.nameChanges = !sectionOpen.nameChanges)}
    onkeydown={(e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        sectionOpen.nameChanges = !sectionOpen.nameChanges;
      }
    }}
  >
    <h3>{t('名称变更', 'Name Changes')}</h3>
    <span class="count">{nameChangeItems.length} {t('项', 'items')}</span>
    <span>{sectionOpen.nameChanges ? '▾' : '▸'}</span>
  </div>

  {#if sectionOpen.nameChanges}
    {#if nameChangeItems.length > 0}
      <div class="reconciliation-list">
        {#each nameChangeItems as item}
          <article class="reconciliation-card" style="border-left: 3px solid var(--haven-warning)">
            <div class="card-meta">
              <span class="status-dot" style="background:var(--haven-warning)"></span>
              <div>
                <strong>
                  {item.event.previousScreenName} → {item.event.nextScreenName}
                  {#if item.disambiguator}
                    <span class="disambiguator">#{item.disambiguator}</span>
                  {/if}
                </strong>
                <small>
                  {t('当前匹配:', 'Current match:')} {item.matchStatus}
                </small>
              </div>
            </div>
            <div class="quick-actions">
              <button
                type="button"
                class="secondary"
                disabled={isBusy || pendingParticipantId === item.sessionParticipantId}
                onclick={() =>
                  withPendingParticipant(
                    item.sessionParticipantId,
                    () => onNameChangeKeepMatch(item.sessionParticipantId),
                    t(
                      `已保持 ${item.event.nextScreenName} 的匹配。`,
                      `Kept match for ${item.event.nextScreenName}.`
                    )
                  )
                }
              >
                {t('保持匹配', 'Keep Match')}
              </button>
              <button
                type="button"
                class="secondary"
                disabled={isBusy || pendingParticipantId === item.sessionParticipantId}
                onclick={() => toggleCard(item.sessionParticipantId)}
              >
                {isCardExpanded(item.sessionParticipantId) ? t('收起 ▴', 'Collapse ▴') : t('更多 ▾', 'More ▾')}
              </button>
            </div>

            {#if isCardExpanded(item.sessionParticipantId)}
              <div class="detail-panel">
                <div class="subsection">
                  <div class="field-label"><strong>{t('手动关联', 'Manual Match')}</strong></div>
                  <SearchableRosterSelect
                    {rosterPeople}
                    value={getManualMatch(item.sessionParticipantId)}
                    placeholder={t('搜索姓名或拼音...', 'Search name or pinyin...')}
                    disabled={isBusy || pendingParticipantId === item.sessionParticipantId}
                    onSelect={(personId: number) => setManualMatch(personId, item.sessionParticipantId)}
                  />
                  <button
                    type="button"
                    disabled={
                      isBusy ||
                      pendingParticipantId === item.sessionParticipantId ||
                      !getManualMatch(item.sessionParticipantId)
                    }
                    onclick={() =>
                      withPendingParticipant(
                        item.sessionParticipantId,
                        () => onMatch(item.sessionParticipantId, getManualMatch(item.sessionParticipantId)!),
                        t(
                          `已将 ${item.event.nextScreenName} 保存为人工匹配。`,
                          `Saved manual match for ${item.event.nextScreenName}.`
                        )
                      )
                    }
                  >
                    {t('确认关联', 'Confirm Match')}
                  </button>
                </div>

                <div class="subsection">
                  <div class="field-label"><strong>{t('共用账号拆分', 'Shared Account Split')}</strong></div>
                  {#each getSplitRows(item.sessionParticipantId) as row}
                    <div class="split-row">
                      <span>{row.auto ? t('自动匹配', 'Auto') : ''}</span>
                      <SearchableRosterSelect
                        {rosterPeople}
                        value={row.personId}
                        placeholder={t('选择人员', 'Select person')}
                        disabled={isBusy || pendingParticipantId === item.sessionParticipantId}
                        onSelect={(personId: number) =>
                          setSplitRowPerson(item.sessionParticipantId, row.rowId, personId)
                        }
                      />
                      <button
                        type="button"
                        class="remove"
                        disabled={isBusy || pendingParticipantId === item.sessionParticipantId}
                        onclick={() => removeSplitRow(item.sessionParticipantId, row.rowId)}
                      >
                        ✕
                      </button>
                    </div>
                  {/each}
                  <button
                    type="button"
                    class="ghost"
                    disabled={isBusy || pendingParticipantId === item.sessionParticipantId}
                    onclick={() => addSplitRow(item.sessionParticipantId)}
                  >
                    {t('+ 添加人员', '+ Add Person')}
                  </button>
                  <button
                    type="button"
                    disabled={
                      isBusy ||
                      pendingParticipantId === item.sessionParticipantId ||
                      new Set(getSplitRows(item.sessionParticipantId).map((row) => row.personId)).size < 2
                    }
                    onclick={() => {
                      const selected = Array.from(
                        new Set(
                          getSplitRows(item.sessionParticipantId)
                            .map((row) => row.personId)
                            .filter((v): v is number => Boolean(v))
                        )
                      );
                      withPendingParticipant(
                        item.sessionParticipantId,
                        () => onSplit(item.sessionParticipantId, selected),
                        t(
                          `已将 ${item.event.nextScreenName} 保存为拆分。`,
                          `Saved split for ${item.event.nextScreenName}.`
                        )
                      );
                    }}
                  >
                    {t('确认拆分', 'Confirm Split')} ({new Set(getSplitRows(item.sessionParticipantId).map((row) => row.personId)).size})
                  </button>
                </div>
              </div>
            {/if}
          </article>
        {/each}
      </div>
    {:else}
      <p>{t('当前没有需要处理的名称变更。', 'There are no name changes to review.')}</p>
    {/if}
  {/if}
</section>

<section class="subpanel">
  <div
    class="subpanel-header"
    role="button"
    tabindex="0"
    onclick={() => (sectionOpen.resolved = !sectionOpen.resolved)}
    onkeydown={(e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        sectionOpen.resolved = !sectionOpen.resolved;
      }
    }}
  >
    <h3>{t('已处理', 'Resolved')}</h3>
    <span class="count">{resolvedDecisions.length} {t('项', 'items')}</span>
    <span>{sectionOpen.resolved ? '▾' : '▸'}</span>
  </div>

  {#if sectionOpen.resolved}
    {#if resolvedDecisions.length > 0}
      <div class="reconciliation-list">
        {#each resolvedDecisions as decision}
          <article class="reconciliation-card" style="border-left: 3px solid var(--haven-surface)">
            <div class="card-meta">
              <strong>{decision.zoomName}</strong>
              <div class="action-row">
                <span class="action-badge {getActionBadgeClass(decision.action)}">{getDecisionActionLabel(decision)}</span>
                {#if decision.canonicalName}
                  <small>· {decision.canonicalName}</small>
                {/if}
              </div>
              <span class="timestamp">{DateTime.fromISO(decision.createdAt).toFormat('yyyy-LL-dd HH:mm:ss')}</span>
            </div>
            <div class="quick-actions">
              <button
                type="button"
                class="secondary"
                disabled={isBusy || pendingParticipantId === decision.sessionParticipantId}
                onclick={() =>
                  withPendingParticipant(
                    decision.sessionParticipantId,
                    () => onClearDecision(decision.sessionParticipantId),
                    t(
                      `已清除 ${decision.zoomName} 的判定。`,
                      `Cleared decision for ${decision.zoomName}.`
                    )
                  )
                }
              >
                {t('撤销', 'Revert')}
              </button>
            </div>
          </article>
        {/each}
      </div>
    {:else}
      <p>{t('当前还没有已处理的记录。', 'There are no resolved records yet.')}</p>
    {/if}
  {/if}
</section>

<style>
  .subpanel {
    margin-top: 10px;
    border: none;
    border-top: 1px solid var(--haven-border);
    border-radius: 0;
    background: transparent;
    color: var(--haven-text);
    padding: 0;
  }

  .subpanel-header {
    display: flex;
    justify-content: flex-start;
    align-items: center;
    gap: 8px;
    cursor: pointer;
    margin-bottom: 0;
    padding: 8px 0;
    background: transparent;
    transition: background var(--haven-transition);
  }

  .subpanel-header > span:last-child {
    margin-left: auto;
  }

  .subpanel-header:hover {
    background: var(--haven-primary-wash);
  }

  .subpanel-header h3 {
    margin: 0;
    font-size: 15px;
    font-weight: 600;
  }

  .count {
    font-size: 12px;
    font-weight: 500;
    color: var(--haven-primary);
    background: var(--haven-primary-tint);
    border-radius: 9999px;
    padding: 2px 8px;
  }

  .reconciliation-list {
    display: grid;
    gap: 8px;
    padding: 10px;
  }

  .reconciliation-card {
    border: 1px solid var(--haven-border);
    border-radius: 14px;
    padding: 10px;
    background: var(--haven-surface);
  }

  .card-meta {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 8px;
  }

  .status-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    flex-shrink: 0;
  }

  .card-meta strong {
    font-size: 14px;
    font-weight: 600;
  }

  .card-meta small {
    font-size: 12px;
    color: var(--haven-text-secondary);
    display: block;
    margin-top: 2px;
  }

  .disambiguator {
    font-size: 10px;
    color: var(--haven-text-muted);
    border: 1px solid var(--haven-border);
    border-radius: 8px;
    padding: 0 4px;
    margin-left: 6px;
    line-height: 1.2;
    background: var(--haven-surface-2);
  }

  .card-meta span {
    font-size: 13px;
    color: var(--haven-text-muted);
  }

  .action-row {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .timestamp {
    font-size: 12px;
    color: var(--haven-text-muted);
  }

  /* Action Badges - Status Badge Style */
  .action-badge {
    display: inline-block;
    padding: 2px 8px;
    border-radius: 9999px;
    font-size: 13px;
    font-weight: 600;
    border: 1px solid;
    white-space: nowrap;
  }

  .action-badge.badge-info {
    color: var(--haven-info);
    background: var(--haven-info-bg);
    border-color: var(--haven-info-border);
  }

  .action-badge.badge-neutral {
    color: var(--haven-text-secondary);
    background: var(--haven-surface);
    border-color: var(--haven-border);
  }

  .quick-actions,
  .detail-panel {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .detail-panel {
    margin-top: 8px;
    gap: 8px;
    border-top: 1px dashed var(--haven-border);
    padding-top: 8px;
  }

  .subsection {
    display: flex;
    flex-direction: column;
    gap: 6px;
    width: 100%;
  }

  .field-label {
    font-size: 13px;
    font-weight: 600;
    color: var(--haven-text-secondary);
  }

  .split-row {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .split-row .remove {
    width: 35px;
    height: 32px;
    padding: 0;
    border-radius: 50%;
    background: var(--haven-surface);
    border: 1.5px solid var(--haven-border);
    color: var(--haven-text-secondary);
    font-size: 15px;
    cursor: pointer;
    transition: background var(--haven-transition), border-color var(--haven-transition);
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .split-row .remove:hover:not(:disabled) {
    background: var(--haven-border);
  }

  button {
    font-size: 14px;
    padding: 7px 14px;
    border-radius: 10px;
    border: 1.5px solid var(--haven-border);
    background: var(--haven-bg);
    color: var(--haven-text);
    cursor: pointer;
    transition: background var(--haven-transition), border-color var(--haven-transition), color var(--haven-transition);
  }

  button:hover:not(:disabled) {
    background: var(--haven-primary-wash);
    border-color: var(--haven-primary);
    color: var(--haven-primary);
  }

  button:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  /* Primary action buttons */
  button:not(.secondary):not(.ghost):not(.danger):not(.remove) {
    background: var(--haven-primary);
    color: white;
    border-color: var(--haven-primary);
  }

  button:not(.secondary):not(.ghost):not(.danger):not(.remove):hover:not(:disabled) {
    background: var(--haven-primary-hover);
    border-color: var(--haven-primary-hover);
    color: white;
  }

  button.secondary {
    background: var(--haven-bg);
    color: var(--haven-text-secondary);
    border-color: var(--haven-border);
    font-weight: 600;
  }

  button.secondary:hover:not(:disabled) {
    background: var(--haven-surface);
    border-color: #c8cad4;
    color: var(--haven-text-secondary);
  }

  button.ghost {
    background: var(--haven-bg);
    color: var(--haven-text-secondary);
    border-color: var(--haven-border);
    font-weight: 600;
  }

  button.ghost:hover:not(:disabled) {
    background: var(--haven-surface);
    border-color: #c8cad4;
    color: var(--haven-text-secondary);
  }


  .status-message {
    color: var(--haven-primary);
    margin-top: 8px;
    font-size: 13px;
    line-height: 1.5;
  }

  /* Empty state paragraphs */
  .subpanel > p {
    font-size: 14px;
    color: var(--haven-text-muted);
    margin: 8px 0;
    padding: 10px;
  }
</style>
