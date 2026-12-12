<script lang="ts">
  import { tick } from 'svelte';
  import type { RosterGroup } from '../../lib/models';
  import { pickText, uiLanguage } from '../../lib/i18n-core';
  import { parseDelimitedEntries } from '../../lib/profile-patterns';
  import {
    compareGroupCodes, groupCodeError, groupIdentity, groupMatchesSearch, profileGroupPatternError,
  } from '../../lib/roster-groups';
  import Tooltip from './Tooltip.svelte';

  let {
    groups, value = null, keepCurrent = false, patterns = false, disabled = false,
    label, placeholder = '', onSelect, onCreate, onPastePatterns,
  }: {
    groups: RosterGroup[];
    value?: string | null;
    keepCurrent?: boolean;
    patterns?: boolean;
    disabled?: boolean;
    label: string;
    placeholder?: string;
    onSelect: (value: string | null) => void;
    onCreate?: (code: string) => Promise<void>;
    onPastePatterns?: (tokens: string[]) => void;
  } = $props();

  let open = $state(false);
  let query = $state('');
  let error = $state('');
  let busy = $state(false);
  let input = $state<HTMLInputElement>();
  let trigger = $state<HTMLButtonElement>();
  const panelId = $props.id();
  const t = (zh: string, en: string) => pickText($uiLanguage, zh, en);
  let code = $derived(query.trim());
  let selected = $derived(groups.find((group) => group.code === groupIdentity(value)));
  let choices = $derived(groups.filter((group) =>
    (!patterns || !group.code.includes('*')) && groupMatchesSearch(group.code, query, groups)
  ).sort((left, right) => compareGroupCodes(left.code, right.code)));
  let exact = $derived(choices.find((group) => group.code === code));
  let validation = $derived(code && !exact ?
    patterns ? profileGroupPatternError(query, groups) : groupCodeError(query, groups)
    : undefined);

  async function toggle() {
    open = !open;
    query = '';
    error = '';
    if (open) {
      await tick();
      input?.focus();
    }
  }

  function choose(next: string | null) {
    onSelect(next);
    open = false;
    trigger?.focus();
  }

  async function add() {
    if (!code || busy || validation) return;
    busy = true;
    try {
      if (!patterns && !exact) await onCreate?.(code);
      choose(code);
    } catch (failure) {
      error = (failure as Error).message;
    } finally {
      busy = false;
    }
  }

  function paste(event: ClipboardEvent) {
    const text = event.clipboardData?.getData('text') ?? '';
    if (!onPastePatterns || !/[,\n]/.test(text)) return;
    event.preventDefault();
    const tokens = parseDelimitedEntries(text);
    const issue = tokens.map((token) => profileGroupPatternError(token, groups)).find(Boolean);
    if (issue) {
      error = issue;
    } else {
      onPastePatterns(tokens);
      query = '';
      error = '';
    }
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions (Escape closes the picker from its input or options.) -->
<div class="group-picker" role="group" aria-label={label}
  onkeydown={(event) => {
    if (event.key === 'Escape' && open) {
      event.stopPropagation();
      open = false;
      trigger?.focus();
    }
  }}
  onfocusout={(event) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) open = false;
  }}>
  <Tooltip content={patterns ? '' : selected?.name ?? ''}>
    <button class="group-trigger" type="button" bind:this={trigger} {disabled}
      aria-expanded={open} aria-controls={panelId} onclick={toggle}>
      {patterns ? t('添加分组规则', 'Add group rule') :
        keepCurrent && value === null ? t('保持当前值', 'Keep current') :
        groupIdentity(value) || t('未分组', 'Ungrouped')}
      <span aria-hidden="true">▾</span>
    </button>
  </Tooltip>

  {#if open}
    <div class="group-options" id={panelId}>
      <input bind:this={input} type="text" bind:value={query}
        aria-label={t('搜索分组', 'Search groups')}
        placeholder={placeholder || t('搜索代码或名称', 'Search code or name')}
        oninput={() => { error = ''; }} onpaste={paste}
        onkeydown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            if (exact) choose(exact.code);
            else if (choices.length === 1) choose(choices[0].code);
            else if (choices.length === 0 && code && !validation) void add();
          }
        }} />
      <div class="group-list">
        {#if !patterns}
          {#if keepCurrent && !code}
            <button type="button" onclick={() => choose(null)}>{t('保持当前值', 'Keep current')}</button>
          {/if}
          {#if !code || groupMatchesSearch('', query, groups)}
            <button type="button" onclick={() => choose('')}>{t('未分组', 'Ungrouped')}</button>
          {/if}
        {/if}
        {#each choices as group (group.code)}
          <Tooltip content={group.name}>
            <button type="button" onclick={() => choose(group.code)}>
              {group.code}{group.name ? ` — ${group.name}` : ''}
            </button>
          </Tooltip>
        {/each}
        {#if code && !exact && !validation && (onCreate || patterns)}
          <button type="button" disabled={busy} onclick={add}>
            {patterns ? t(`添加规则“${code}”`, `Add rule “${code}”`) :
              t(`创建分组“${code}”`, `Create group “${code}”`)}
          </button>
        {/if}
      </div>
      {#if error || validation && !choices.length}
        <p class="group-error" role="alert">{error || validation}</p>
      {/if}
    </div>
  {/if}
</div>

<style>
  .group-picker { position: relative; }
  .group-trigger, .group-options button {
    color: var(--haven-text);
    background: var(--haven-bg);
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-sm);
    padding: 0.35rem 0.5rem;
    text-align: start;
    cursor: pointer;
  }
  .group-trigger { display: flex; justify-content: space-between; gap: 0.75rem; width: 100%; }
  .group-options {
    position: relative;
    z-index: 4;
    padding: 0.4rem;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-sm);
    background: var(--haven-bg);
    box-shadow: var(--haven-shadow-lg);
  }
  .group-options input { width: 100%; box-sizing: border-box; }
  .group-list { display: grid; overflow: auto; max-height: 13rem; }
  .group-options button { border-color: transparent; width: 100%; }
  .group-options button:hover, .group-options button:focus-visible { border-color: var(--haven-border); }
  .group-error { margin: 0.25rem 0 0; color: var(--haven-danger); }
</style>
