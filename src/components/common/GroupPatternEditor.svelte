<script lang="ts">
  import { tick, untrack } from 'svelte';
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
  const editorId = $props.id();
  type Chip = { id: number; code: string };
  let chips = $state.raw<Chip[]>([]);
  let nextId = 0;
  let dragged: number | null = null;

  function newChip(code: string): Chip {
    return { id: nextId++, code };
  }

  $effect(() => {
    const codes = [...value];
    const previous = untrack(() => chips);
    if (codes.length === previous.length && codes.every((code, index) => code === previous[index].code)) return;

    const byCode = new Map<string, Chip[]>();
    for (const chip of previous) {
      const matches = byCode.get(chip.code) ?? [];
      matches.push(chip);
      byCode.set(chip.code, matches);
    }
    chips = codes.map((code) => byCode.get(code)?.shift() ?? newChip(code));
  });

  function update(next: Chip[]) {
    chips = next;
    value = next.map((chip) => chip.code);
  }

  async function reorder(from: number, to: number, button?: HTMLButtonElement) {
    if (disabled || from === to || from < 0 || to < 0 || to >= chips.length) return;
    const reordered = [...chips];
    const [chip] = reordered.splice(from, 1);
    reordered.splice(to, 0, chip);
    const item = button?.closest('li');
    update(reordered);
    if (button && item) {
      await tick();
      if (item.isConnected) {
        const target = button.disabled ? item.querySelector<HTMLButtonElement>('button:not(:disabled)') : button;
        target?.focus();
      }
    }
  }

  function add(tokens: string[]) {
    const added = [...new Set(tokens)].filter((token) => !value.includes(token));
    if (added.length) update([...chips, ...added.map(newChip)]);
  }
</script>

<div role="group" aria-label={label}>
  {#if chips.length}
    <ul class="pattern-chips">
      {#each chips as { code, id }, index (id)}
        <li draggable={sortable && !disabled}
          ondragstart={(event) => {
            dragged = id;
            event.dataTransfer?.setData('text/plain', code);
          }}
          ondragend={() => { dragged = null; }}
          ondragover={(event) => { if (dragged !== null) event.preventDefault(); }}
          ondrop={(event) => {
            if (dragged === null) return;
            event.preventDefault();
            void reorder(chips.findIndex((chip) => chip.id === dragged), index);
            dragged = null;
          }}>
          <GroupLabel {code} {groups} pattern descriptionId={`${editorId}-rule-${id}`}>
            {#snippet controls(describedBy)}
              {#if sortable}
                <button type="button" disabled={disabled || index === 0}
                  aria-describedby={describedBy} aria-label={t(`上移 ${code}`, `Move ${code} up`)}
                  onclick={(event) => reorder(index, index - 1, event.currentTarget)}>↑</button>
                <button type="button" disabled={disabled || index === chips.length - 1}
                  aria-describedby={describedBy} aria-label={t(`下移 ${code}`, `Move ${code} down`)}
                  onclick={(event) => reorder(index, index + 1, event.currentTarget)}>↓</button>
              {/if}
              <button type="button" {disabled} aria-describedby={describedBy} aria-label={t(`移除 ${code}`, `Remove ${code}`)}
                onclick={() => update(chips.filter((chip) => chip.id !== id))}>×</button>
            {/snippet}
          </GroupLabel>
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
