<script lang="ts">
  import { DateTime } from 'luxon';
  import type { MatchStatus, SessionRecord } from '../../lib/models';
  import { exportSessionArtifacts } from '../../lib/repository';

  const liveStatusLabels: Record<string, string> = {
    present: '在会中',
    missing: '缺席',
    late: '迟到',
    leftEarly: '早退/离开',
    returnedAfterLongAbsence: '久离后返回',
    guest: '来宾',
    unmatched: '未匹配',
  };

  const matchStatusLabels: Record<MatchStatus, string> = {
    'not-applicable': '不适用',
    matched: '已匹配',
    unmatched: '未匹配',
    ambiguous: '候选过多',
    guest: '来宾',
    split: '多人共用',
  };

  let { session }: { session: SessionRecord } = $props();
  let exportMessage = $state('');

  let duplicateCounts = $derived.by(() => {
    const counts = new Map<string, number>();
    for (const row of session.derivedRows) {
      counts.set(row.zoomName, (counts.get(row.zoomName) ?? 0) + 1);
    }
    return counts;
  });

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

  function getLiveStatusLabel(value: string) {
    return liveStatusLabels[value] ?? value;
  }

  function getMatchStatusLabel(value: MatchStatus) {
    return matchStatusLabels[value] ?? value;
  }

  function getShortParticipantSuffix(participantUUID?: string) {
    if (!participantUUID) {
      return '';
    }

    const compact = participantUUID.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    return compact.slice(-4) || participantUUID.slice(-4).toLowerCase();
  }

  function formatZoomName(row: SessionRecord['derivedRows'][number]) {
    const duplicateCount = duplicateCounts.get(row.zoomName) ?? 0;
    if (duplicateCount > 1 && row.participantUUID) {
      return `${row.zoomName} · ${getShortParticipantSuffix(row.participantUUID)}`;
    }
    return row.zoomNames.join(' / ') || row.zoomName;
  }

  let startTime = $derived(DateTime.fromISO(session.startedAt));
  let endTime = $derived(
    session.endedAt ? DateTime.fromISO(session.endedAt) : undefined
  );
</script>

<section class="session-detail">
  <div class="header-row">
    <div>
      <h2>当前会话详情</h2>
      <p>会话编号：{session.sessionId}</p>
    </div>
    <button type="button" onclick={handleExport}>导出 JSON / CSV</button>
  </div>

  {#if exportMessage}
    <p class="status">{exportMessage}</p>
  {/if}

  <div class="summary-grid">
    <div><strong>模式：</strong>{session.mode === 'roster' ? '花名册模式' : '通用模式'}</div>
    <div><strong>开始时间：</strong>{startTime.toFormat('yyyy-LL-dd HH:mm:ss')}</div>
    <div><strong>结束时间：</strong>{endTime?.toFormat('yyyy-LL-dd HH:mm:ss') ?? '尚未结束'}</div>
    <div><strong>需要导出：</strong>{session.needsExport ? '是' : '否'}</div>
    <div><strong>会议号：</strong>{session.meetingId ?? '未知'}</div>
    <div><strong>会议标题：</strong>{session.meetingTopic ?? '未知'}</div>
  </div>

  <h3>出席状态</h3>
  <table>
    <thead>
      <tr>
        <th scope="col">姓名</th>
        <th scope="col">Zoom 名称</th>
        <th scope="col">位置</th>
        <th scope="col">角色</th>
        <th scope="col">首次进入</th>
        <th scope="col">状态</th>
        <th scope="col">匹配</th>
        <th scope="col">组别</th>
        <th scope="col">在线分钟</th>
      </tr>
    </thead>
    <tbody>
      {#each session.derivedRows as row}
        <tr>
          <td>{row.canonicalName ?? '未匹配'}</td>
          <td>{formatZoomName(row)}</td>
          <td>{row.currentLocation === 'waiting-room' ? '等候室' : row.currentLocation === 'meeting' ? '会议中' : ''}</td>
          <td>{row.role ?? ''}</td>
          <td>{row.firstJoinAt ? DateTime.fromISO(row.firstJoinAt).toFormat('HH:mm:ss') : ''}</td>
          <td>{getLiveStatusLabel(row.currentStatus)}</td>
          <td>{getMatchStatusLabel(row.matchStatus)}</td>
          <td>{row.subgroup ?? ''}</td>
          <td>{row.totalPresenceMinutes}</td>
        </tr>
      {/each}
    </tbody>
  </table>

  <h3>手动快照</h3>
  {#if session.manualSnapshots.length > 0}
    <ul class="snapshot-list">
      {#each session.manualSnapshots as snapshot}
        <li>
          <strong>{DateTime.fromISO(snapshot.timestamp).toFormat('yyyy-LL-dd HH:mm:ss')}</strong>
          ，共 {snapshot.participants.length} 人
        </li>
      {/each}
    </ul>
  {:else}
    <p>暂无手动快照。</p>
  {/if}
</section>

<style>
  .session-detail {
    margin-top: 1rem;
    padding: 1rem;
    border: 1px solid #d1d9e6;
    border-radius: 14px;
    text-align: left;
    background: #fffdf7;
    color: #1f2937;
  }

  .header-row {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 1rem;
  }

  .header-row h2,
  .header-row p,
  .session-detail h3 {
    margin: 0 0 0.5rem;
  }

  .summary-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 0.6rem;
    margin: 1rem 0;
  }

  .summary-grid > div {
    color: #1f2937;
  }

  table,
  th,
  td {
    border: 1px solid;
    padding: 5px;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    background: white;
    color: #1f2937;
  }

  .snapshot-list {
    margin: 0;
    padding-left: 1.25rem;
  }

  .status {
    color: #0b5cab;
  }

  button {
    color: #1f2937;
    background: #ffffff;
    border: 1px solid #cbd5e1;
  }
</style>
