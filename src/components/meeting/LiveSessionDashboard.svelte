<script lang="ts">
  import { DateTime } from 'luxon';
  import type {
    AliasMapping,
    AttendanceRow,
    ReconciliationDecision,
    RosterPerson,
    SessionRecord,
  } from '../../lib/models';
  import { exportSessionArtifacts } from '../../lib/repository';
  import {
    getLiveStatusLabel,
    getMatchStatusLabel,
    getParticipantLocationLabel,
    getSessionModeLabel,
  } from '../../lib/session-labels';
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

  type LiveSessionDashboardProps = {
    session: SessionRecord;
    rosterPeople: RosterPerson[];
    aliasMappings: AliasMapping[];
    isBusy?: boolean;
    onMatch: (zoomName: string, personId: string) => Promise<void>;
    onMarkGuest: (zoomName: string) => Promise<void>;
    onCreateProvisional: (zoomName: string, canonicalName: string) => Promise<void>;
    onClearDecision: (zoomName: string) => Promise<void>;
    onSplit: (zoomName: string, personIds: string[]) => Promise<void>;
  };

  const statusPriority: Record<string, number> = {
    unmatched: 0,
    missing: 1,
    late: 2,
    leftEarly: 3,
    returnedAfterLongAbsence: 4,
    guest: 5,
    present: 6,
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
  }: LiveSessionDashboardProps = $props();

  let exportMessage = $state('');
  let actionMessage = $state('');
  let pendingZoomName = $state<string | null>(null);
  let selectedPersonIds = $state<Record<string, string>>({});
  let selectedSplitPersonIds = $state<Record<string, string[]>>({});
  let provisionalNames = $state<Record<string, string>>({});

  let startTime = $derived(DateTime.fromISO(session.startedAt));
  let endTime = $derived(
    session.endedAt ? DateTime.fromISO(session.endedAt) : undefined
  );

  let duplicateCounts = $derived.by(() => {
    const counts = new Map<string, number>();
    for (const row of session.derivedRows) {
      counts.set(row.zoomName, (counts.get(row.zoomName) ?? 0) + 1);
    }
    return counts;
  });

  let summary = $derived.by(() => ({
    total: session.derivedRows.length,
    present: session.derivedRows.filter((row) => row.currentStatus === 'present').length,
    attention: session.derivedRows.filter((row) =>
      ['missing', 'late', 'leftEarly', 'returnedAfterLongAbsence', 'unmatched'].includes(
        row.currentStatus
      )
    ).length,
    unresolved: session.derivedRows.filter((row) =>
      ['unmatched', 'ambiguous'].includes(row.matchStatus)
    ).length,
    snapshots: session.manualSnapshots.length,
  }));

  let sortedRows = $derived.by(() =>
    [...session.derivedRows].sort((left, right) => {
      const priorityDiff =
        (statusPriority[left.currentStatus] ?? 99) -
        (statusPriority[right.currentStatus] ?? 99);
      if (priorityDiff !== 0) {
        return priorityDiff;
      }

      const leftLabel = left.canonicalName ?? left.zoomName;
      const rightLabel = right.canonicalName ?? right.zoomName;
      return leftLabel.localeCompare(rightLabel, 'zh-CN');
    })
  );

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
        return '已人工匹配';
      case 'guest':
        return '已标记来宾';
      case 'provisional':
        return '已新增临时人员';
      case 'split':
        return '已拆分';
      default:
        return decision.action;
    }
  }

  function getShortParticipantSuffix(participantUUID?: string) {
    if (!participantUUID) {
      return '';
    }

    const compact = participantUUID.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    return compact.slice(-4) || participantUUID.slice(-4).toLowerCase();
  }

  function formatZoomName(row: AttendanceRow) {
    const duplicateCount = duplicateCounts.get(row.zoomName) ?? 0;
    if (duplicateCount > 1 && row.participantUUID) {
      return `${row.zoomName} · ${getShortParticipantSuffix(row.participantUUID)}`;
    }
    return row.zoomNames.join(' / ') || row.zoomName;
  }

  function setSelectedPersonId(zoomName: string, value: string) {
    selectedPersonIds = {
      ...selectedPersonIds,
      [zoomName]: value,
    };
  }

  function getSelectedSplitIds(zoomName: string, fallback: string[] = []) {
    return Object.prototype.hasOwnProperty.call(selectedSplitPersonIds, zoomName)
      ? selectedSplitPersonIds[zoomName]
      : fallback;
  }

  function setSplitPersonIds(zoomName: string, values: string[]) {
    selectedSplitPersonIds = {
      ...selectedSplitPersonIds,
      [zoomName]: [...new Set(values)],
    };
  }

  function toggleSplitPersonId(zoomName: string, personId: string, checked: boolean) {
    const current = getSelectedSplitIds(zoomName);
    const next = checked
      ? [...current, personId]
      : current.filter((value) => value !== personId);
    setSplitPersonIds(zoomName, next);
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
      [zoomName]: '',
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
      actionMessage = `处理失败：${error instanceof Error ? error.message : String(error)}`;
    } finally {
      pendingZoomName = null;
    }
  }

  async function handleExport() {
    try {
      await exportSessionArtifacts(Number(session.id));
      exportMessage =
        '导出文件已生成。如果 Zoom 没有直接下载，请在页面上方的导出托盘中手动下载。';
    } catch (error) {
      console.error(error);
      exportMessage = `导出失败：${error instanceof Error ? error.message : String(error)}`;
    }
  }
</script>

<section class="dashboard-shell">
  <div class="header-row">
    <div>
      <h2>实时会务面板</h2>
      <p>会话编号：{session.sessionId}</p>
      <p>
        {getSessionModeLabel(session.mode)} ·
        {startTime.toFormat('yyyy-LL-dd HH:mm:ss')}
        {#if endTime}
          至 {endTime.toFormat('yyyy-LL-dd HH:mm:ss')}
        {/if}
      </p>
    </div>
    <button type="button" onclick={handleExport}>导出 JSON / CSV</button>
  </div>

  {#if exportMessage}
    <p class="status-message">{exportMessage}</p>
  {/if}
  {#if actionMessage}
    <p class="status-message">{actionMessage}</p>
  {/if}

  <div class="summary-grid">
    <article class="summary-card">
      <strong>已统计行</strong>
      <span>{summary.total}</span>
    </article>
    <article class="summary-card good">
      <strong>当前在会</strong>
      <span>{summary.present}</span>
    </article>
    <article class="summary-card warn">
      <strong>需要关注</strong>
      <span>{summary.attention}</span>
    </article>
    <article class="summary-card alert">
      <strong>待对照</strong>
      <span>{summary.unresolved}</span>
    </article>
    <article class="summary-card">
      <strong>手动快照</strong>
      <span>{summary.snapshots}</span>
    </article>
    <article class="summary-card">
      <strong>待导出</strong>
      <span>{session.needsExport ? '是' : '否'}</span>
    </article>
  </div>

  <section class="subpanel">
    <div class="subpanel-header">
      <h3>待处理对照</h3>
      <span>{reconciliationItems.length} 项</span>
    </div>

    {#if reconciliationItems.length > 0}
      <div class="reconciliation-list">
        {#each reconciliationItems as item}
          <article class="reconciliation-card">
            <div class="reconciliation-meta">
              <strong>{item.zoomName}</strong>
              <span>
                已出现 {item.participantCount} 次 · 当前判定
                {getMatchStatusLabel(item.match.matchStatus)}
              </span>
              {#if item.match.people?.length}
                <span>候选人：{item.match.people.map((person) => person.canonicalName).join(' / ')}</span>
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
                        `已将 ${item.zoomName} 关联到 ${person.canonicalName}。`
                      )}
                  >
                    关联到 {person.canonicalName}
                  </button>
                {/each}
              </div>
            {/if}

            {#if rosterPeople.length > 0}
              <div class="manual-match-row">
                <select
                  value={selectedPersonIds[item.zoomName] ?? ''}
                  disabled={isBusy || pendingZoomName === item.zoomName}
                  onchange={(event) =>
                    setSelectedPersonId(
                      item.zoomName,
                      (event.currentTarget as HTMLSelectElement).value
                    )}
                >
                  <option value="">选择花名册人员</option>
                  {#each rosterPeople.filter((person) => person.active) as person}
                    <option value={person.personId}>
                      {person.canonicalName}
                      {#if person.subgroup}
                        · {person.subgroup}
                      {/if}
                      {#if person.provisional}
                        · 临时
                      {/if}
                    </option>
                  {/each}
                </select>
                <button
                  type="button"
                  disabled={
                    isBusy ||
                    pendingZoomName === item.zoomName ||
                    !(selectedPersonIds[item.zoomName] ?? '')
                  }
                  onclick={() =>
                    withPendingZoomName(
                      item.zoomName,
                      () => onMatch(item.zoomName, selectedPersonIds[item.zoomName]),
                      `已保存 ${item.zoomName} 的人工匹配结果。`
                    )}
                >
                  保存匹配
                </button>
              </div>

              <div class="split-panel">
                <strong>多人共用拆分</strong>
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
                        {#if person.subgroup}
                          · {person.subgroup}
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
                      `已将 ${item.zoomName} 设为多人共用拆分。`
                    )}
                >
                  保存拆分
                </button>
              </div>
            {/if}

            <div class="manual-match-row">
              <input
                type="text"
                placeholder="新增临时姓名"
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
                    `已为 ${item.zoomName} 新增临时人员并完成关联。`
                  )}
              >
                新增临时人员
              </button>
              <button
                type="button"
                disabled={isBusy || pendingZoomName === item.zoomName}
                onclick={() =>
                  withPendingZoomName(
                    item.zoomName,
                    () => onMarkGuest(item.zoomName),
                    `已将 ${item.zoomName} 标记为来宾。`
                  )}
              >
                标记来宾
              </button>
            </div>
          </article>
        {/each}
      </div>
    {:else}
      <p>当前没有待处理的名字对照项。</p>
    {/if}
  </section>

  <section class="subpanel">
    <div class="subpanel-header">
      <h3>已处理对照</h3>
      <span>{resolvedDecisions.length} 项</span>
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
                <span>备注：{decision.notes}</span>
              {/if}
              {#if decision.splitCanonicalNames?.length}
                <span>拆分到：{decision.splitCanonicalNames.join(' / ')}</span>
              {/if}
            </div>

            {#if rosterPeople.length > 0}
              <div class="manual-match-row">
                <select
                  value={selectedPersonIds[decision.zoomName] ?? decision.personId ?? ''}
                  disabled={isBusy || pendingZoomName === decision.zoomName}
                  onchange={(event) =>
                    setSelectedPersonId(
                      decision.zoomName,
                      (event.currentTarget as HTMLSelectElement).value
                    )}
                >
                  <option value="">选择花名册人员</option>
                  {#each rosterPeople.filter((person) => person.active) as person}
                    <option value={person.personId}>
                      {person.canonicalName}
                      {#if person.subgroup}
                        · {person.subgroup}
                      {/if}
                      {#if person.provisional}
                        · 临时
                      {/if}
                    </option>
                  {/each}
                </select>
                <button
                  type="button"
                  disabled={
                    isBusy ||
                    pendingZoomName === decision.zoomName ||
                    !(selectedPersonIds[decision.zoomName] ?? decision.personId ?? '')
                  }
                  onclick={() =>
                    withPendingZoomName(
                      decision.zoomName,
                      () =>
                        onMatch(
                          decision.zoomName,
                          selectedPersonIds[decision.zoomName] ?? decision.personId ?? ''
                        ),
                      `已更新 ${decision.zoomName} 的匹配结果。`
                    )}
                >
                  改为匹配
                </button>
              </div>

              <div class="split-panel">
                <strong>多人共用拆分</strong>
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
                        {#if person.subgroup}
                          · {person.subgroup}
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
                      `已更新 ${decision.zoomName} 的多人共用拆分。`
                    )}
                >
                  改为拆分
                </button>
              </div>
            {/if}

            <div class="manual-match-row">
              <input
                type="text"
                placeholder="临时姓名"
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
                    `已将 ${decision.zoomName} 更新为临时人员方案。`
                  )}
              >
                改为临时人员
              </button>
              <button
                type="button"
                disabled={isBusy || pendingZoomName === decision.zoomName}
                onclick={() =>
                  withPendingZoomName(
                    decision.zoomName,
                    () => onMarkGuest(decision.zoomName),
                    `已将 ${decision.zoomName} 更新为来宾。`
                  )}
              >
                改为来宾
              </button>
              <button
                type="button"
                disabled={isBusy || pendingZoomName === decision.zoomName}
                onclick={() =>
                  withPendingZoomName(
                    decision.zoomName,
                    () => onClearDecision(decision.zoomName),
                    `已清除 ${decision.zoomName} 的本次判定。`
                  )}
              >
                清除判定
              </button>
            </div>

            <div class="quick-actions">
              <button
                type="button"
                disabled={isBusy || pendingZoomName === decision.zoomName}
                onclick={() => seedInputsFromDecision(decision)}
              >
                载入当前值
              </button>
            </div>
          </article>
        {/each}
      </div>
    {:else}
      <p>当前还没有已处理的人工对照记录。</p>
    {/if}
  </section>

  <section class="subpanel">
    <div class="subpanel-header">
      <h3>实时状态</h3>
      <span>会议号：{session.meetingId ?? '未知'} · 标题：{session.meetingTopic ?? '未知'}</span>
    </div>

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th scope="col">姓名</th>
            <th scope="col">Zoom 名称</th>
            <th scope="col">状态</th>
            <th scope="col">匹配</th>
            <th scope="col">位置</th>
            <th scope="col">组别</th>
            <th scope="col">首次进入</th>
            <th scope="col">最后出现</th>
            <th scope="col">在线分钟</th>
          </tr>
        </thead>
        <tbody>
          {#each sortedRows as row}
            <tr class={`status-${row.currentStatus}`}>
              <td>
                <strong>{row.canonicalName ?? '未匹配'}</strong>
                {#if row.sharedName}
                  <div class="row-note">疑似共用账号名</div>
                {/if}
              </td>
              <td>{formatZoomName(row)}</td>
              <td>{getLiveStatusLabel(row.currentStatus)}</td>
              <td>{getMatchStatusLabel(row.matchStatus)}</td>
              <td>{getParticipantLocationLabel(row.currentLocation)}</td>
              <td>{row.subgroup ?? ''}</td>
              <td>
                {row.firstJoinAt ? DateTime.fromISO(row.firstJoinAt).toFormat('HH:mm:ss') : ''}
              </td>
              <td>
                {row.lastSeenAt ? DateTime.fromISO(row.lastSeenAt).toFormat('HH:mm:ss') : ''}
              </td>
              <td>{row.totalPresenceMinutes}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>

  <section class="subpanel">
    <div class="subpanel-header">
      <h3>手动快照</h3>
      <span>{session.manualSnapshots.length} 次</span>
    </div>

    {#if session.manualSnapshots.length > 0}
      <ul class="snapshot-list">
        {#each [...session.manualSnapshots].reverse() as snapshot}
          <li>
            <strong>{DateTime.fromISO(snapshot.timestamp).toFormat('yyyy-LL-dd HH:mm:ss')}</strong>
            <span>共 {snapshot.participants.length} 人</span>
          </li>
        {/each}
      </ul>
    {:else}
      <p>暂无手动快照。</p>
    {/if}
  </section>
</section>

<style>
  .dashboard-shell {
    margin-top: 1rem;
    padding: 1rem;
    border: 1px solid #d1d9e6;
    border-radius: 18px;
    background: #fffdf7;
    color: #1f2937;
    text-align: left;
  }

  .header-row,
  .subpanel-header,
  .manual-match-row,
  .quick-actions,
  .reconciliation-meta {
    display: flex;
    gap: 0.75rem;
    flex-wrap: wrap;
  }

  .header-row,
  .subpanel-header {
    justify-content: space-between;
    align-items: flex-start;
  }

  .header-row h2,
  .header-row p,
  .subpanel-header h3,
  .subpanel-header span {
    margin: 0;
  }

  .summary-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
    gap: 0.75rem;
    margin: 1rem 0;
  }

  .summary-card,
  .subpanel,
  .reconciliation-card {
    border-radius: 14px;
    border: 1px solid #e6dcc8;
    background: #ffffff;
    color: #1f2937;
  }

  .summary-card {
    padding: 0.85rem;
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }

  .summary-card.good {
    background: #effaf3;
    border-color: #b7e1c2;
  }

  .summary-card.warn {
    background: #fff9eb;
    border-color: #edd39c;
  }

  .summary-card.alert {
    background: #fff4f4;
    border-color: #f3b2a8;
  }

  .subpanel {
    padding: 1rem;
    margin-top: 1rem;
  }

  .status-message {
    color: #0b5cab;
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

  .table-wrap {
    overflow-x: auto;
    margin-top: 0.75rem;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    background: #ffffff;
    color: #1f2937;
  }

  th,
  td {
    border: 1px solid #e5e7eb;
    padding: 0.55rem;
    vertical-align: top;
  }

  th {
    background: #f8fafc;
  }

  .status-present {
    background: #f7fff9;
  }

  .status-missing,
  .status-unmatched {
    background: #fff7f7;
  }

  .status-late,
  .status-leftEarly,
  .status-returnedAfterLongAbsence {
    background: #fffaf0;
  }

  .row-note {
    margin-top: 0.2rem;
    color: #9a3412;
    font-size: 0.84rem;
  }

  .snapshot-list {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
    list-style: none;
    padding: 0;
    margin: 0.75rem 0 0;
  }

  .snapshot-list li {
    display: flex;
    justify-content: space-between;
    gap: 1rem;
    flex-wrap: wrap;
    padding: 0.75rem;
    border-radius: 12px;
    background: #ffffff;
    border: 1px solid #e6dcc8;
    color: #1f2937;
  }
</style>
