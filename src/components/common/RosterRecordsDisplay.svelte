<script lang="ts">
  import type { RosterRecord } from '../../stores/zoom';
  import RosterDisplay from './RosterDisplay.svelte';
  import { filterUsersByName } from '../../lib/zoomUser';
  import FilterInput from '../FilterInput.svelte';

  let { rosters }: { rosters: RosterRecord[] } = $props();

  let currentIndex = $state<number | undefined>(undefined);
  let isFollowingLatestRoster = $state(true);
  let filterName = $state('');

  $effect(() => {
    if (isFollowingLatestRoster) {
      if (rosters.length) {
        currentIndex = rosters.length - 1;
      }
    }
  });

  let filteredRoster = $derived.by(() =>
    currentIndex === undefined || rosters.length === 0
      ? undefined
      : ({
          timestamp: rosters[currentIndex].timestamp,
          participants: filterUsersByName(
            rosters[currentIndex].participants,
            filterName
          ),
        } as RosterRecord)
  );
</script>

<h3>人员记录列表</h3>

<FilterInput bind:filterName />

<label>
  <input
    type="checkbox"
    name="is-following-latest-roster"
    id="is-following-latest-roster"
    bind:checked={isFollowingLatestRoster}
  /> 自动显示最后名单
</label>

<div class="drawer-container">
  <div class="sidebar">
    <ul class="roster-list">
      {#each rosters as roster, i}
        <li class="roster-item">
          <button
            class="roster-button"
            class:active={currentIndex === i}
            onclick={() => {
              currentIndex = i;
            }}
          >
            {roster.timestamp}
          </button>
        </li>
      {:else}
        <p>暂无人名记录。</p>
      {/each}
    </ul>
  </div>

  <div class="app-content">
    <main class="main-content">
      {#if currentIndex !== undefined && filteredRoster !== undefined}
        <RosterDisplay roster={filteredRoster} />
      {:else if rosters.length !== 0}
        <p>暂未选择名单。</p>
      {/if}
    </main>
  </div>
</div>

<style>
  .drawer-container {
    position: relative;
    display: flex;
    border: 1px solid
      var(--mdc-theme-text-hint-on-background, rgba(0, 0, 0, 0.1));
    overflow: hidden;
    z-index: 0;
    resize: both;
    min-height: 50vh;
    max-height: 90vh;
    min-width: fit-content;
    max-width: 80vw;
    width: 75vw;
    height: 80vh;
  }

  .sidebar {
    resize: horizontal;
    overflow: auto;
    min-width: 200px;
    max-width: 400px;
    width: 250px;
    border-right: 1px solid var(--mdc-theme-text-hint-on-background, rgba(0, 0, 0, 0.1));
    background-color: var(--surface, #1c1c1c);
    color: var(--on-surface, #eeeeee);
  }

  .roster-list {
    list-style: none;
    padding: 0;
    margin: 0;
  }

  .roster-item {
    border-bottom: 1px solid var(--mdc-theme-text-hint-on-background, rgba(0, 0, 0, 0.1));
  }

  .roster-button {
    width: 100%;
    padding: 12px 16px;
    background: var(--surface, #1c1c1c);
    border: none;
    color: var(--on-surface, #eeeeee);
    text-align: left;
    cursor: pointer;
    transition: background-color 0.2s;
    font-size: inherit;
    font-family: inherit;
  }

  .roster-button:hover {
    background-color: var(--hover, rgba(255, 255, 255, 0.08));
  }

  .roster-button.active {
    background-color: var(--mdc-theme-primary, #6200ee);
    color: var(--mdc-theme-on-primary, #ffffff);
  }

  .app-content {
    flex: auto;
    overflow: auto;
    position: relative;
    flex-grow: 1;
  }

  .main-content {
    overflow: auto;
    padding: 16px;
    height: 100%;
    box-sizing: border-box;
  }
</style>
