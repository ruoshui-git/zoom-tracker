<script lang="ts">
  import type { NewAppSurface } from '../../lib/new-app/contracts';

  type ArchitecturePlaceholderProps = {
    title: string;
    workspaceId: string;
    route: string;
    surface: NewAppSurface;
    summary: string;
    requiredFunctions: string[];
    requiredState: string[];
  };

  let {
    title,
    workspaceId,
    route,
    surface,
    summary,
    requiredFunctions,
    requiredState,
  }: ArchitecturePlaceholderProps = $props();
</script>

<section class="placeholder-shell">
  <div class="header-row">
    <div>
      <h2>{title}</h2>
      <p>工作台标识：{workspaceId}</p>
      <p>目标路由：{route}</p>
    </div>
    <span class="surface-badge">{surface === 'meeting' ? '会议端' : '主客户端'}</span>
  </div>

  <p class="summary">{summary}</p>

  <div class="grid">
    <article class="card">
      <strong>待实现函数</strong>
      <ul>
        {#each requiredFunctions as item}
          <li>{item}</li>
        {/each}
      </ul>
    </article>

    <article class="card">
      <strong>待落地状态</strong>
      <ul>
        {#each requiredState as item}
          <li>{item}</li>
        {/each}
      </ul>
    </article>
  </div>

  <p class="note">
    这是用于测试和架构对齐的占位视图。另一个 agent 可以直接围绕这里的函数名、状态名和路由名补测试。
  </p>
</section>

<style>
  .placeholder-shell {
    margin: 1rem 0;
    padding: 1rem;
    border-radius: 16px;
    border: 1px dashed #cbd5e1;
    background: #fffdf7;
    color: #1f2937;
    text-align: left;
  }

  .header-row {
    display: flex;
    justify-content: space-between;
    gap: 1rem;
    flex-wrap: wrap;
  }

  .header-row h2,
  .header-row p {
    margin: 0;
  }

  .surface-badge {
    align-self: flex-start;
    padding: 0.3rem 0.7rem;
    border-radius: 999px;
    background: #eef2ff;
    border: 1px solid #c7d2fe;
  }

  .summary,
  .note {
    margin: 0.85rem 0 0;
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 0.75rem;
    margin-top: 0.85rem;
  }

  .card {
    padding: 0.85rem;
    border-radius: 12px;
    border: 1px solid #e6dcc8;
    background: #ffffff;
  }

  .card strong {
    display: block;
    margin-bottom: 0.5rem;
  }

  .card ul {
    margin: 0;
    padding-left: 1rem;
  }
</style>
