<script lang="ts">
  import { DateTime } from 'luxon';
  import type {
    AliasMapping,
    AttendanceRow,
    ReconciliationDecision,
    RosterPerson,
    SessionRecord,
  } from '../../lib/models';
  import { pickText, uiLanguage } from '../../lib/i18n';
  import { toast } from '../../stores/toast';
  import { getMatchStatusLabel } from '../../lib/session-labels';
  import {
    type NameMatchResult,
    matchZoomNameToRoster,
  } from '../../lib/session-engine';

  interface ReconciliationItem {
    sessionParticipantId: string;
    zoomName: string;
    participantCount: number;
    rows: AttendanceRow[];
    match: NameMatchResult;
  }

  type SessionReconciliationPanelProps = {
    session: SessionRecord;
    rosterPeople: RosterPerson[];
    aliasMappings: AliasMapping[];
    isBusy?: boolean;
    onMatch: (sessionParticipantId: string, personId: number) => Promise<void>;
    onMarkGuest: (sessionParticipantId: string) => Promise<void>;
    onCreateProvisional: (
      sessionParticipantId: string,
      canonicalName: string
    ) => Promise<void>;
    onClearDecision: (sessionParticipantId: string) => Promise<void>;
    onSplit: (sessionParticipantId: string, personIds: number[]) => Promise<void>;
  };

  let {
    session,
    rosterPeople,
    aliasMappings,
    isBusy = false,
    onMatch,
    onMarkGuest,
    onCreateProvisional,
    onClearDecision,
    onSplit,
  }: SessionReconciliationPanelProps = $props();

  let actionMessage = $state('');
  let pendingParticipantId = $state<string | null>(null);
  let selectedPersonIds = $state<Record<string, number | undefined>>({});
  let selectedSplitPersonIds = $state<Record<string, number[]>>({});
  let provisionalNames = $state<Record<string, string>>({});

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  let reconciliationItems = $derived.by(() => {
    const byParticipant = new Map<string, ReconciliationItem>();
    for (const row of session.derivedRows) {
      if (!['unmatched'].includes(row.matchStatus) || !row.sessionParticipantId) {
        continue;
      }

      const existing = byParticipant.get(row.sessionParticipantId);
      if (existing) {
        existing.rows.push(row);
        existing.participantCount += 1;
        continue;
      }

      byParticipant.set(row.sessionParticipantId, {
        sessionParticipantId: row.sessionParticipantId,
        zoomName: row.zoomName,
        participantCount: 1,
        rows: [row],
        match: matchZoomNameToRoster(row.zoomName, rosterPeople, aliasMappings),
      });
    }

    return [...byParticipant.values()].sort((left, right) =>
      left.zoomName.localeCompare(right.zoomName, 'zh-CN')
    );
  });

  let resolvedDecisions = $derived.by(() =>
    [...session.reconciliationDecisions]
      .slice()
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
  );

  function getDecisionActionLabel(decision: ReconciliationDecision) {
    switch (decision.action) {
      case 'match':
        return t('已人工匹配', 'Matched Manually');
      case 'guest':
        return t('已标记来宾', 'Marked As Guest');
      case 'provisional':
        return t('已新增临时人员', 'Created Provisional Person');
      case 'split':
        return t('已拆分', 'Split Decision Saved');
      default:
        return decision.action;
    }
  }

  function setSelectedPersonId(participantKey: string, value: number | undefined) {
    selectedPersonIds = {
      ...selectedPersonIds,
      [participantKey]: value,
    };
  }

  function getSelectedPersonId(participantKey: string, fallback?: number) {
    return Object.prototype.hasOwnProperty.call(selectedPersonIds, participantKey)
      ? selectedPersonIds[participantKey]
      : fallback;
  }

  function getSelectedSplitIds(participantKey: string, fallback: number[] = []) {
    return Object.prototype.hasOwnProperty.call(selectedSplitPersonIds, participantKey)
      ? selectedSplitPersonIds[participantKey]
      : fallback;
  }

  function setSplitPersonIds(participantKey: string, values: number[]) {
    selectedSplitPersonIds = {
      ...selectedSplitPersonIds,
      [participantKey]: [...new Set(values)],
    };
  }

  function toggleSplitPersonId(participantKey: string, personId: number, checked: boolean) {
    const current = getSelectedSplitIds(participantKey);
    const next = checked
      ? [...current, personId]
      : current.filter((value) => value !== personId);
    setSplitPersonIds(participantKey, next);
  }

  function readOptionalPersonId(value: string) {
    const normalized = value.trim();
    if (!normalized) {
      return undefined;
    }

    const personId = Number(normalized);
    return Number.isSafeInteger(personId) && personId > 0 ? personId : undefined;
  }

  function setProvisionalName(participantKey: string, value: string) {
    provisionalNames = {
      ...provisionalNames,
      [participantKey]: value,
    };
  }

  function clearLocalInputs(participantKey: string) {
    selectedPersonIds = {
      ...selectedPersonIds,
      [participantKey]: undefined,
    };
    selectedSplitPersonIds = {
      ...selectedSplitPersonIds,
      [participantKey]: [],
    };
    provisionalNames = {
      ...provisionalNames,
      [participantKey]: '',
    };
  }

  function seedInputsFromDecision(decision: ReconciliationDecision) {
    if (decision.personId) {
      setSelectedPersonId(decision.sessionParticipantId, decision.personId);
    }
    if (decision.splitPersonIds?.length) {
      setSplitPersonIds(decision.sessionParticipantId, decision.splitPersonIds);
    }
    if (decision.canonicalName) {
      setProvisionalName(decision.sessionParticipantId, decision.canonicalName);
    }
  }

  async function withPendingParticipant(
    participantKey: string,
    action: () => Promise<void>,
    successMessage: string
  ) {
    pendingParticipantId = participantKey;
    actionMessage = '';

    try {
      await action();
      actionMessage = successMessage;
      clearLocalInputs(participantKey);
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
  <p class="status-message">{t('档案修正后会重新标记为“待导出”，方便重新生成最终文件。', 'Archive edits will mark the session as pending export again so final files can be regenerated.')}</p>
{/if}

<section class="subpanel">
  <div class="subpanel-header">
    <h3>{t('待处理对照', 'Pending Reconciliation')}</h3>
    <span>{reconciliationItems.length} {t('项', 'items')}</span>
  </div>

  {#if reconciliationItems.length > 0}
    <div class="reconciliation-list">
      {#each reconciliationItems as item}
        <article class="reconciliation-card">
          <div class="reconciliation-meta">
            <strong>{item.zoomName}</strong>
            <span>
              {t('已出现', 'Seen')} {item.participantCount} {t('次', 'times')} · {t('当前判定', 'Current match')}
              {getMatchStatusLabel(item.match.matchStatus, $uiLanguage)}
            </span>
            {#if item.match.people?.length}
              <span>{t('候选人：', 'Candidates: ')}{item.match.people.map((person) => person.canonicalName).join(' / ')}</span>
            {/if}
          </div>

          {#if item.match.people?.length}
            <div class="quick-actions">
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
                    )}
                >
                  {t('关联到', 'Link To')} {person.canonicalName}
                </button>
              {/each}
            </div>
          {/if}

          {#if rosterPeople.length > 0}
            <div class="manual-match-row">
              <select
                value={getSelectedPersonId(item.sessionParticipantId) ?? ''}
                disabled={isBusy || pendingParticipantId === item.sessionParticipantId}
                onchange={(event) =>
                  setSelectedPersonId(
                    item.sessionParticipantId,
                    readOptionalPersonId((event.currentTarget as HTMLSelectElement).value)
                  )}
              >
                <option value="">{t('选择花名册人员', 'Select Roster Person')}</option>
                {#each rosterPeople.filter((person) => person.active) as person}
                  <option value={person.personId}>
                    {person.canonicalName}
                    {#if person.group}
                      · {person.group}
                    {/if}
                    {#if person.provisional}
                      · {t('临时', 'Provisional')}
                    {/if}
                  </option>
                {/each}
              </select>
              <button
                type="button"
                disabled={
                  isBusy ||
                  pendingParticipantId === item.sessionParticipantId ||
                  getSelectedPersonId(item.sessionParticipantId) === undefined
                }
                onclick={() =>
                  withPendingParticipant(
                    item.sessionParticipantId,
                    () =>
                      onMatch(
                        item.sessionParticipantId,
                        getSelectedPersonId(item.sessionParticipantId)!
                      ),
                    t(
                      `已保存 ${item.zoomName} 的人工匹配结果。`,
                      `Saved the manual match for ${item.zoomName}.`
                    )
                  )}
              >
                {t('保存匹配', 'Save Match')}
              </button>
            </div>

            <div class="split-panel">
              <strong>{t('多人共用拆分', 'Shared Account Split')}</strong>
              <div class="split-options">
                {#each (item.match.people?.length ? item.match.people : rosterPeople.filter((person) => person.active)) as person}
                  <label class="split-option">
                    <input
                      type="checkbox"
                      checked={getSelectedSplitIds(
                        item.sessionParticipantId,
                        item.match.people?.map((person) => person.personId) ?? []
                      ).includes(person.personId)}
                      disabled={isBusy || pendingParticipantId === item.sessionParticipantId}
                      onchange={(event) =>
                        toggleSplitPersonId(
                          item.sessionParticipantId,
                          person.personId,
                          (event.currentTarget as HTMLInputElement).checked
                        )}
                    />
                    <span>
                      {person.canonicalName}
                      {#if person.group}
                        · {person.group}
                      {/if}
                    </span>
                  </label>
                {/each}
              </div>
              <button
                type="button"
                disabled={
                  isBusy ||
                  pendingParticipantId === item.sessionParticipantId ||
                  getSelectedSplitIds(
                    item.sessionParticipantId,
                    item.match.people?.map((person) => person.personId) ?? []
                  ).length < 2
                }
                onclick={() =>
                  withPendingParticipant(
                    item.sessionParticipantId,
                    () =>
                      onSplit(
                        item.sessionParticipantId,
                        getSelectedSplitIds(
                          item.sessionParticipantId,
                          item.match.people?.map((person) => person.personId) ?? []
                        )
                      ),
                    t(
                      `已将 ${item.zoomName} 设为多人共用拆分。`,
                      `Saved a shared-account split for ${item.zoomName}.`
                    )
                  )}
              >
                {t('保存拆分', 'Save Split')}
              </button>
            </div>
          {/if}

          <div class="manual-match-row">
            <input
              type="text"
              placeholder={t('新增临时姓名', 'New Provisional Name')}
              value={provisionalNames[item.sessionParticipantId] ?? ''}
              disabled={isBusy || pendingParticipantId === item.sessionParticipantId}
              oninput={(event) =>
                setProvisionalName(
                  item.sessionParticipantId,
                  (event.currentTarget as HTMLInputElement).value
                )}
            />
            <button
              type="button"
              disabled={
                isBusy ||
                pendingParticipantId === item.sessionParticipantId ||
                !(provisionalNames[item.sessionParticipantId] ?? '').trim()
              }
              onclick={() =>
                withPendingParticipant(
                  item.sessionParticipantId,
                  () =>
                    onCreateProvisional(
                      item.sessionParticipantId,
                      (provisionalNames[item.sessionParticipantId] ?? '').trim()
                    ),
                  t(
                    `已为 ${item.zoomName} 新增临时人员并完成关联。`,
                    `Created and linked a provisional person for ${item.zoomName}.`
                  )
                )}
            >
              {t('新增临时人员', 'Create Provisional')}
            </button>
            <button
              type="button"
              disabled={isBusy || pendingParticipantId === item.sessionParticipantId}
              onclick={() =>
                withPendingParticipant(
                  item.sessionParticipantId,
                  () => onMarkGuest(item.sessionParticipantId),
                  t(`已将 ${item.zoomName} 标记为来宾。`, `Marked ${item.zoomName} as a guest.`)
                )}
            >
              {t('标记来宾', 'Mark As Guest')}
            </button>
          </div>
        </article>
      {/each}
    </div>
  {:else}
    <p>{t('当前没有待处理的名字对照项。', 'There are no pending name reconciliation items right now.')}</p>
  {/if}
</section>

<section class="subpanel">
  <div class="subpanel-header">
    <h3>{t('已处理对照', 'Resolved Reconciliation')}</h3>
    <span>{resolvedDecisions.length} {t('项', 'items')}</span>
  </div>

  {#if resolvedDecisions.length > 0}
    <div class="reconciliation-list">
      {#each resolvedDecisions as decision}
        <article class="reconciliation-card">
          <div class="reconciliation-meta">
            <strong>{decision.zoomName}</strong>
            <span>
              {getDecisionActionLabel(decision)}
              {#if decision.canonicalName}
                · {decision.canonicalName}
              {/if}
            </span>
            <span>{DateTime.fromISO(decision.createdAt).toFormat('yyyy-LL-dd HH:mm:ss')}</span>
            {#if decision.notes}
              <span>{t('备注：', 'Notes: ')}{decision.notes}</span>
            {/if}
            {#if decision.splitCanonicalNames?.length}
              <span>{t('拆分到：', 'Split To: ')}{decision.splitCanonicalNames.join(' / ')}</span>
            {/if}
          </div>

          {#if rosterPeople.length > 0}
            <div class="manual-match-row">
              <select
                value={getSelectedPersonId(decision.sessionParticipantId, decision.personId) ?? ''}
                disabled={isBusy || pendingParticipantId === decision.sessionParticipantId}
                onchange={(event) =>
                  setSelectedPersonId(
                    decision.sessionParticipantId,
                    readOptionalPersonId((event.currentTarget as HTMLSelectElement).value)
                  )}
              >
                <option value="">{t('选择花名册人员', 'Select Roster Person')}</option>
                {#each rosterPeople.filter((person) => person.active) as person}
                  <option value={person.personId}>
                    {person.canonicalName}
                    {#if person.group}
                      · {person.group}
                    {/if}
                    {#if person.provisional}
                      · {t('临时', 'Provisional')}
                    {/if}
                  </option>
                {/each}
              </select>
              <button
                type="button"
                disabled={
                  isBusy ||
                  pendingParticipantId === decision.sessionParticipantId ||
                  getSelectedPersonId(decision.sessionParticipantId, decision.personId) === undefined
                }
                onclick={() =>
                  withPendingParticipant(
                    decision.sessionParticipantId,
                    () =>
                      onMatch(
                        decision.sessionParticipantId,
                        getSelectedPersonId(decision.sessionParticipantId, decision.personId)!
                      ),
                    t(
                      `已更新 ${decision.zoomName} 的匹配结果。`,
                      `Updated the match result for ${decision.zoomName}.`
                    )
                  )}
              >
                {t('改为匹配', 'Change To Match')}
              </button>
            </div>

            <div class="split-panel">
              <strong>{t('多人共用拆分', 'Shared Account Split')}</strong>
              <div class="split-options">
                {#each rosterPeople.filter((person) => person.active) as person}
                  <label class="split-option">
                    <input
                      type="checkbox"
                      checked={getSelectedSplitIds(
                        decision.sessionParticipantId,
                        decision.splitPersonIds ?? []
                      ).includes(person.personId)}
                      disabled={isBusy || pendingParticipantId === decision.sessionParticipantId}
                      onchange={(event) =>
                        toggleSplitPersonId(
                          decision.sessionParticipantId,
                          person.personId,
                          (event.currentTarget as HTMLInputElement).checked
                        )}
                    />
                    <span>
                      {person.canonicalName}
                      {#if person.group}
                        · {person.group}
                      {/if}
                    </span>
                  </label>
                {/each}
              </div>
              <button
                type="button"
                disabled={
                  isBusy ||
                  pendingParticipantId === decision.sessionParticipantId ||
                  getSelectedSplitIds(
                    decision.sessionParticipantId,
                    decision.splitPersonIds ?? []
                  ).length < 2
                }
                onclick={() =>
                  withPendingParticipant(
                    decision.sessionParticipantId,
                    () =>
                      onSplit(
                        decision.sessionParticipantId,
                        getSelectedSplitIds(
                          decision.sessionParticipantId,
                          decision.splitPersonIds ?? []
                        )
                      ),
                    t(
                      `已更新 ${decision.zoomName} 的多人共用拆分。`,
                      `Updated the shared-account split for ${decision.zoomName}.`
                    )
                  )}
              >
                {t('改为拆分', 'Change To Split')}
              </button>
            </div>
          {/if}

          <div class="manual-match-row">
            <input
              type="text"
              placeholder={t('临时姓名', 'Provisional Name')}
              value={provisionalNames[decision.sessionParticipantId] ?? decision.canonicalName ?? ''}
              disabled={isBusy || pendingParticipantId === decision.sessionParticipantId}
              oninput={(event) =>
                setProvisionalName(
                  decision.sessionParticipantId,
                  (event.currentTarget as HTMLInputElement).value
                )}
            />
            <button
              type="button"
              disabled={
                isBusy ||
                pendingParticipantId === decision.sessionParticipantId ||
                !(provisionalNames[decision.sessionParticipantId] ?? decision.canonicalName ?? '').trim()
              }
              onclick={() =>
                withPendingParticipant(
                  decision.sessionParticipantId,
                  () =>
                    onCreateProvisional(
                      decision.sessionParticipantId,
                      (
                        provisionalNames[decision.sessionParticipantId] ??
                        decision.canonicalName ??
                        ''
                      ).trim()
                    ),
                  t(
                    `已将 ${decision.zoomName} 更新为临时人员方案。`,
                    `Updated ${decision.zoomName} to a provisional-person decision.`
                  )
                )}
            >
              {t('改为临时人员', 'Change To Provisional')}
            </button>
            <button
              type="button"
              disabled={isBusy || pendingParticipantId === decision.sessionParticipantId}
              onclick={() =>
                withPendingParticipant(
                  decision.sessionParticipantId,
                  () => onMarkGuest(decision.sessionParticipantId),
                  t(
                    `已将 ${decision.zoomName} 更新为来宾。`,
                    `Updated ${decision.zoomName} to a guest decision.`
                  )
                )}
            >
              {t('改为来宾', 'Change To Guest')}
            </button>
            <button
              type="button"
              disabled={isBusy || pendingParticipantId === decision.sessionParticipantId}
              onclick={() =>
                withPendingParticipant(
                  decision.sessionParticipantId,
                  () => onClearDecision(decision.sessionParticipantId),
                  t(
                    `已清除 ${decision.zoomName} 的本次判定。`,
                    `Cleared the current decision for ${decision.zoomName}.`
                  )
                )}
            >
              {t('清除判定', 'Clear Decision')}
            </button>
          </div>

          <div class="quick-actions">
            <button
              type="button"
              disabled={isBusy || pendingParticipantId === decision.sessionParticipantId}
              onclick={() => seedInputsFromDecision(decision)}
            >
              {t('载入当前值', 'Load Current Values')}
            </button>
          </div>
        </article>
      {/each}
    </div>
  {:else}
    <p>{t('当前还没有已处理的人工对照记录。', 'There are no resolved reconciliation records yet.')}</p>
  {/if}
</section>

<style>
  .subpanel-header,
  .manual-match-row,
  .quick-actions,
  .reconciliation-meta {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }

  .subpanel-header {
    justify-content: space-between;
    align-items: flex-start;
  }

  .subpanel-header h3,
  .subpanel-header span {
    margin: 0;
  }

  .subpanel-header h3 {
    font-size: 15px;
    font-weight: 600;
    color: var(--haven-text);
  }

  .subpanel-header span {
    font-size: 12px;
    color: var(--haven-text-muted);
  }

  .subpanel,
  .reconciliation-card {
    border-radius: var(--haven-radius);
    border: 1px solid var(--haven-border);
    background: var(--haven-bg);
    color: var(--haven-text);
    box-shadow: none;
  }

  .subpanel {
    padding: 10px;
    margin-top: 10px;
  }

  .status-message {
    color: var(--haven-primary);
    margin-top: 8px;
    font-size: 13px;
    line-height: 1.5;
  }

  .reconciliation-list {
    display: grid;
    gap: 8px;
    margin-top: 8px;
  }

  .reconciliation-card {
    padding: 10px;
  }

  .reconciliation-meta {
    flex-direction: column;
    gap: 2px;
    margin-bottom: 8px;
  }

  .reconciliation-meta strong {
    font-size: 14px;
    font-weight: 600;
    color: var(--haven-text);
  }

  .reconciliation-meta span {
    font-size: 13px;
    color: var(--haven-text-muted);
    line-height: 1.4;
  }

  .manual-match-row select,
  .manual-match-row input,
  button {
    color: var(--haven-text);
    background: var(--haven-bg);
    border: 1.5px solid var(--haven-border);
    border-radius: var(--haven-radius);
    font-size: 14px;
    padding: 7px 14px;
    min-height: 30px;
  }

  .manual-match-row select:focus,
  .manual-match-row input:focus {
    border-color: var(--haven-primary);
    box-shadow: 0 0 0 3px rgba(30, 58, 95, 0.12);
    outline: none;
  }

  button {
    font-weight: 500;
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
    pointer-events: none;
  }

  .manual-match-row select,
  .manual-match-row input {
    min-width: min(100%, 280px);
  }

  .split-panel {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin-top: 8px;
  }

  .split-panel strong {
    font-size: 13px;
    font-weight: 600;
    color: var(--haven-text-secondary);
  }

  .split-options {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    gap: 6px;
  }

  .split-option {
    display: flex;
    align-items: center;
    gap: 6px;
    color: var(--haven-text);
    font-size: 13px;
  }
</style>
