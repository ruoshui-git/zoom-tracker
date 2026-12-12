<script lang="ts">
  import type { RosterGroup } from '../../lib/models';
  import { pickText, uiLanguage } from '../../lib/i18n-core';
  import GroupLabel from './GroupLabel.svelte';
  import GroupPicker from './GroupPicker.svelte';

  let { value = $bindable(), groups, label, placeholder, sortable = false, disabled = false }: {
    value: string[];
    groups: RosterGroup[];
    label: string;
    placeholder: string;
    sortable?: boolean;
    disabled?: boolean;
  } = $props();

  const t = (zh: string, en: string) => pickText($uiLanguage, zh, en);
  let dragged: number | null = null;

  function reorder(from: number, to: number) {
    if (from === to || to < 0 || to >= value.length) return;
    const reordered = [...value];
    const [pattern] = reordered.splice(from, 1);
    reordered.splice(to, 0, pattern);
    value = reordered;
  }

  function add(tokens: string[]) {
    value = [...value, ...[...new Set(tokens)].filter((token) => !value.includes(token))];
  }
</script>

<div role="group" aria-label={label}>
  {#if value.length}
    <ul class="pattern-chips">
      {#each value as code, index}
        <li draggable={sortable && !disabled}
          ondragstart={(event) => {
            dragged = index;
            event.dataTransfer?.setData('text/plain', code);
          }}
          ondragend={() => { dragged = null; }}
          ondragover={(event) => { if (dragged !== null) event.preventDefault(); }}
          ondrop={(event) => {
            if (dragged === null) return;
            event.preventDefault();
            reorder(dragged, index);
            dragged = null;
          }}>
          <GroupLabel {code} {groups} pattern />
          {#if sortable}
            <button type="button" disabled={disabled || index === 0}
              aria-label={t(`上移 ${code}`, `Move ${code} up`)} onclick={() => reorder(index, index - 1)}>↑</button>
            <button type="button" disabled={disabled || index === value.length - 1}
              aria-label={t(`下移 ${code}`, `Move ${code} down`)} onclick={() => reorder(index, index + 1)}>↓</button>
          {/if}
          <button type="button" {disabled} aria-label={t(`移除 ${code}`, `Remove ${code}`)}
            onclick={() => { value = value.filter((_, item) => item !== index); }}>×</button>
        </li>
      {/each}
    </ul>
  {/if}
  <GroupPicker {groups} {label} {placeholder} {disabled} patterns
    onSelect={(code) => { if (code !== null) add([code]); }} onPastePatterns={add} />
</div>

<style>
  .pattern-chips { display: flex; flex-wrap: wrap; gap: 0.3rem; margin: 0 0 0.3rem; padding: 0; list-style: none; }
  .pattern-chips li {
    display: inline-flex; align-items: center; gap: 0.2rem;
    border: 1px solid var(--haven-border); border-radius: var(--haven-radius-sm); padding: 0.1rem 0.3rem;
  }
  .pattern-chips li[draggable="true"] { cursor: grab; }
  .pattern-chips button {
    border: 0; background: transparent; color: var(--haven-text); cursor: pointer; padding: 0 0.15rem;
  }
  .pattern-chips button:disabled { opacity: 0.4; cursor: default; }
</style>
