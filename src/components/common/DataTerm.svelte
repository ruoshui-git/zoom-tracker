<script lang="ts">
  import type { Snippet } from 'svelte';

  type Props = {
    children?: Snippet;
  };

  let { children }: Props = $props();
</script>

<span class="data-term">
  {#if children}
    {@render children()}
  {/if}
</span>

<style>
  .data-term {
    display: inline-flex;
    align-items: center;
    padding: 0.12rem 0.42rem;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-sm);
    background: var(--haven-primary-wash);
    color: var(--haven-primary);
    font-family: var(--haven-font-mono);
    font-size: var(--haven-font-caption);
    font-weight: 600;
    line-height: 1.35;
    vertical-align: middle;
    white-space: nowrap;
  }
</style>
