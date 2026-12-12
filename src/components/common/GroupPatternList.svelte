<script lang="ts">
  import type { RosterGroup } from '../../lib/models';
  import GroupLabel from './GroupLabel.svelte';

  let { patterns, groups, empty = '—' }: {
    patterns?: string[];
    groups: RosterGroup[];
    empty?: string;
  } = $props();
</script>

{#if patterns?.length}
  <span class="group-patterns">
    {#each patterns as code}
      <span class="group-pattern"><GroupLabel {code} {groups} pattern /></span>
    {/each}
  </span>
{:else}
  {empty}
{/if}

<style>
  .group-patterns { display: inline-flex; flex-wrap: wrap; gap: 0.25rem; }
  .group-pattern {
    border-radius: var(--haven-radius-sm);
    background: var(--haven-surface);
    border: 1px solid var(--haven-border);
    padding: 0 0.35em;
    overflow-wrap: anywhere;
  }
</style>
