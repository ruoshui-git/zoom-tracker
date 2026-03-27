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
    onMatch: (zoomName: string, personId: number) => Promise<void>;
    onMarkGuest: (zoomName: string) => Promise<void>;
    onCreateProvisional: (zoomName: string, canonicalName: string) => Promise<void>;
    onClearDecision: (zoomName: string) => Promise<void>;
    onSplit: (zoomName: string, personIds: number[]) => Promise<void>;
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
  let pendingZoomName = $state<string | null>(null);
  let selectedPersonIds = $state<Record<string, number | undefined>>({});
  let selectedSplitPersonIds = $state<Record<string, number[]>>({});
  let provisionalNames = $state<Record<string, string>>({});

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  let reconciliationItems = $derived.by(() => {
    const byZoomName = new Map<string, ReconciliationItem>();
    for (const row of session.derivedRows) {
      if (!['unmatched', 'ambiguous'].includes(row.matchStatus)) {
        continue;
      }

      const existing = byZoomName.get(row.zoomName);
      if (existing) {
        existing.rows.push(row);
        existing.participantCount += 1;
        continue;
      }

      byZoomName.set(row.zoomName, {
        zoomName: row.zoomName,
        participantCount: 1,
        rows: [row],
        match: matchZoomNameToRoster(
          row.zoomName,
          rosterPeople,
          aliasMappings,
          session.reconciliationDecisions
        ),
      });
    }

    return [...byZoomName.values()].sort((left, right) =>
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

  function setSelectedPersonId(zoomName: string, value: number | undefined) {
    selectedPersonIds = {
      ...selectedPersonIds,
      [zoomName]: value,
    };
  }

  function getSelectedPersonId(zoomName: string, fallback?: number) {
    return Object.prototype.hasOwnProperty.call(selectedPersonIds, zoomName)
      ? selectedPersonIds[zoomName]
      : fallback;
  }

  function getSelectedSplitIds(zoomName: string, fallback: number[] = []) {
    return Object.prototype.hasOwnProperty.call(selectedSplitPersonIds, zoomName)
      ? selectedSplitPersonIds[zoomName]
      : fallback;
  }

  function setSplitPersonIds(zoomName: string, values: number[]) {
    selectedSplitPersonIds = {
      ...selectedSplitPersonIds,
      [zoomName]: [...new Set(values)],
    };
  }

  function toggleSplitPersonId(zoomName: string, personId: number, checked: boolean) {
    const current = getSelectedSplitIds(zoomName);
    const next = checked
      ? [...current, personId]
      : current.filter((value) => value !== personId);
    setSplitPersonIds(zoomName, next);
  }

  function readOptionalPersonId(value: string) {
    const normalized = value.trim();
    if (!normalized) {
      return undefined;
    }

    const personId = Number(normalized);
    return Number.isSafeInteger(personId) && personId > 0 ? personId : undefined;
  }

  function setProvisionalName(zoomName: string, value: string) {
    provisionalNames = {
      ...provisionalNames,
      [zoomName]: value,
    };
  }

  function clearLocalInputs(zoomName: string) {
    selectedPersonIds = {
      ...selectedPersonIds,
      [zoomName]: undefined,
    };
    selectedSplitPersonIds = {
      ...selectedSplitPersonIds,
      [zoomName]: [],
    };
    provisionalNames = {
      ...provisionalNames,
      [zoomName]: '',
    };
  }

  function seedInputsFromDecision(decision: ReconciliationDecision) {
    if (decision.personId) {
      setSelectedPersonId(decision.zoomName, decision.personId);
    }
    if (decision.splitPersonIds?.length) {
      setSplitPersonIds(decision.zoomName, decision.splitPersonIds);
    }
    if (decision.canonicalName) {
      setProvisionalName(decision.zoomName, decision.canonicalName);
    }
  }

  async function withPendingZoomName(
    zoomName: string,
    action: () => Promise<void>,
    successMessage: string
  ) {
    pendingZoomName = zoomName;
    actionMessage = '';

    try {
      await action();
      actionMessage = successMessage;
      clearLocalInputs(zoomName);
    } catch (error) {
      console.error(error);
      const errorMsg = `${t('处理失败：', 'Action failed: ')}${
        error instanceof Error ? error.message : String(error)
      }`;
      actionMessage = errorMsg;
      toast.error(errorMsg);
    } finally {
      pendingZoomName = null;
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
                  disabled={isBusy || pendingZoomName === item.zoomName}
                  onclick={() =>
                    withPendingZoomName(
                      item.zoomName,
                      () => onMatch(item.zoomName, person.personId),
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
                value={getSelectedPersonId(item.zoomName) ?? ''}
                disabled={isBusy || pendingZoomName === item.zoomName}
                onchange={(event) =>
                  setSelectedPersonId(
                    item.zoomName,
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
                  pendingZoomName === item.zoomName ||
                  getSelectedPersonId(item.zoomName) === undefined
                }
                onclick={() =>
                  withPendingZoomName(
                    item.zoomName,
                    () => onMatch(item.zoomName, getSelectedPersonId(item.zoomName)!),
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
                        item.zoomName,
                        item.match.people?.map((person) => person.personId) ?? []
                      ).includes(person.personId)}
                      disabled={isBusy || pendingZoomName === item.zoomName}
                      onchange={(event) =>
                        toggleSplitPersonId(
                          item.zoomName,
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
                  pendingZoomName === item.zoomName ||
                  getSelectedSplitIds(
                    item.zoomName,
                    item.match.people?.map((person) => person.personId) ?? []
                  ).length < 2
                }
                onclick={() =>
                  withPendingZoomName(
                    item.zoomName,
                    () =>
                      onSplit(
                        item.zoomName,
                        getSelectedSplitIds(
                          item.zoomName,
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
              value={provisionalNames[item.zoomName] ?? ''}
              disabled={isBusy || pendingZoomName === item.zoomName}
              oninput={(event) =>
                setProvisionalName(
                  item.zoomName,
                  (event.currentTarget as HTMLInputElement).value
                )}
            />
            <button
              type="button"
              disabled={
                isBusy ||
                pendingZoomName === item.zoomName ||
                !(provisionalNames[item.zoomName] ?? '').trim()
              }
              onclick={() =>
                withPendingZoomName(
                  item.zoomName,
                  () =>
                    onCreateProvisional(
                      item.zoomName,
                      (provisionalNames[item.zoomName] ?? '').trim()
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
              disabled={isBusy || pendingZoomName === item.zoomName}
              onclick={() =>
                withPendingZoomName(
                  item.zoomName,
                  () => onMarkGuest(item.zoomName),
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
                value={getSelectedPersonId(decision.zoomName, decision.personId) ?? ''}
                disabled={isBusy || pendingZoomName === decision.zoomName}
                onchange={(event) =>
                  setSelectedPersonId(
                    decision.zoomName,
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
                  pendingZoomName === decision.zoomName ||
                  getSelectedPersonId(decision.zoomName, decision.personId) === undefined
                }
                onclick={() =>
                  withPendingZoomName(
                    decision.zoomName,
                    () =>
                      onMatch(
                        decision.zoomName,
                        getSelectedPersonId(decision.zoomName, decision.personId)!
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
                        decision.zoomName,
                        decision.splitPersonIds ?? []
                      ).includes(person.personId)}
                      disabled={isBusy || pendingZoomName === decision.zoomName}
                      onchange={(event) =>
                        toggleSplitPersonId(
                          decision.zoomName,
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
                  pendingZoomName === decision.zoomName ||
                  getSelectedSplitIds(
                    decision.zoomName,
                    decision.splitPersonIds ?? []
                  ).length < 2
                }
                onclick={() =>
                  withPendingZoomName(
                    decision.zoomName,
                    () =>
                      onSplit(
                        decision.zoomName,
                        getSelectedSplitIds(
                          decision.zoomName,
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
              value={provisionalNames[decision.zoomName] ?? decision.canonicalName ?? ''}
              disabled={isBusy || pendingZoomName === decision.zoomName}
              oninput={(event) =>
                setProvisionalName(
                  decision.zoomName,
                  (event.currentTarget as HTMLInputElement).value
                )}
            />
            <button
              type="button"
              disabled={
                isBusy ||
                pendingZoomName === decision.zoomName ||
                !(provisionalNames[decision.zoomName] ?? decision.canonicalName ?? '').trim()
              }
              onclick={() =>
                withPendingZoomName(
                  decision.zoomName,
                  () =>
                    onCreateProvisional(
                      decision.zoomName,
                      (
                        provisionalNames[decision.zoomName] ??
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
              disabled={isBusy || pendingZoomName === decision.zoomName}
              onclick={() =>
                withPendingZoomName(
                  decision.zoomName,
                  () => onMarkGuest(decision.zoomName),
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
              disabled={isBusy || pendingZoomName === decision.zoomName}
              onclick={() =>
                withPendingZoomName(
                  decision.zoomName,
                  () => onClearDecision(decision.zoomName),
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
              disabled={isBusy || pendingZoomName === decision.zoomName}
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
    gap: 0.75rem;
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

  .subpanel,
  .reconciliation-card {
    border-radius: 14px;
    border: 1px solid #e6dcc8;
    background: #ffffff;
    color: #1f2937;
  }

  .subpanel {
    padding: 1rem;
    margin-top: 1rem;
  }

  .status-message {
    color: #0b5cab;
    margin-top: 0.75rem;
  }

  .reconciliation-list {
    display: grid;
    gap: 0.75rem;
    margin-top: 0.75rem;
  }

  .reconciliation-card {
    padding: 0.85rem;
  }

  .reconciliation-meta {
    flex-direction: column;
    gap: 0.25rem;
    margin-bottom: 0.75rem;
  }

  .manual-match-row select,
  .manual-match-row input,
  button {
    color: #1f2937;
    background: #ffffff;
    border: 1px solid #cbd5e1;
  }

  .manual-match-row select,
  .manual-match-row input {
    min-width: min(100%, 280px);
  }

  .split-panel {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
    margin-top: 0.75rem;
  }

  .split-options {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    gap: 0.5rem;
  }

  .split-option {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    color: #1f2937;
  }
</style>
