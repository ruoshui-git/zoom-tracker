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
  let activeOptionKey = $state<string | null>(null);
  let interaction = 0;
  const panelId = $props.id();
  const listId = `${panelId}-list`;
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
  type Option = { key: string; label: string; value: string | null; tooltip?: string; create?: boolean };
  let options = $derived.by(() => {
    const available: Option[] = [];
    if (!patterns && keepCurrent && !code) {
      available.push({ key: 'keep', label: t('保持当前值', 'Keep current'), value: null });
    }
    if (!patterns && (!code || groupMatchesSearch('', query, groups))) {
      available.push({ key: 'ungrouped', label: t('未分组', 'Ungrouped'), value: '' });
    }
    for (const group of choices) {
      available.push({
        key: `group:${group.code}`,
        label: group.name ? `${group.code} — ${group.name}` : group.code,
        value: group.code,
        tooltip: group.name,
      });
    }
    if (code && !exact && !validation && (onCreate || patterns)) {
      available.push({
        key: 'create', value: code, create: true,
        label: patterns ? t(`添加规则“${code}”`, `Add rule “${code}”`) :
          t(`创建分组“${code}”`, `Create group “${code}”`),
      });
    }
    return available;
  });
  let activeIndex = $derived(options.findIndex(({ key }) => key === activeOptionKey));
  let highlightedIndex = $derived(activeIndex >= 0 ? activeIndex :
    exact ? options.findIndex(({ value }) => value === exact.code) : code && options.length ? 0 : -1);

  function close(refocus = false) {
    interaction += 1;
    open = false;
    if (refocus) trigger?.focus();
  }

  $effect(() => {
    if (disabled && open) close();
  });

  async function toggle() {
    if (open) {
      close();
      return;
    }
    const opening = ++interaction;
    open = true;
    query = '';
    error = '';
    activeOptionKey = null;
    await tick();
    if (open && interaction === opening) input?.focus();
  }

  function choose(next: string | null) {
    onSelect(next);
    close(true);
  }

  async function submit(option: Option) {
    if (disabled) return;
    if (!option.create || patterns) {
      choose(option.value);
      return;
    }
    if (busy || !onCreate || !option.value) return;
    const submittedCode = option.value;
    const submittedValue = value;
    const submittedInteraction = interaction;
    const submittedInput = input;
    const isCurrent = () => open && !disabled && interaction === submittedInteraction &&
      value === submittedValue && !!submittedInput?.isConnected;

    busy = true;
    try {
      await onCreate(submittedCode);
      if (isCurrent()) choose(submittedCode);
    } catch (failure) {
      if (isCurrent()) error = (failure as Error).message;
    } finally {
      busy = false;
    }
  }

  function handleSearchKey(event: KeyboardEvent) {
    if (event.isComposing) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      const option = options[highlightedIndex];
      if (option) void submit(option);
    } else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && options.length) {
      event.preventDefault();
      interaction += 1;
      const index = event.key === 'ArrowDown'
        ? (highlightedIndex + 1) % options.length
        : (highlightedIndex > 0 ? highlightedIndex - 1 : options.length - 1);
      activeOptionKey = options[index].key;
      document.getElementById(`${listId}-${index}`)?.scrollIntoView?.({ block: 'nearest' });
    }
  }

  function searchChanged() {
    interaction += 1;
    activeOptionKey = null;
    error = '';
  }

  function paste(event: ClipboardEvent) {
    const text = event.clipboardData?.getData('text') ?? '';
    if (!onPastePatterns || !/[,\n]/.test(text)) return;
    event.preventDefault();
    searchChanged();
    const tokens = parseDelimitedEntries(text);
    const issue = tokens.map((token) => profileGroupPatternError(token, groups)).find(Boolean);
    if (issue) {
      error = issue;
    } else {
      onPastePatterns(tokens);
      query = '';
    }
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions (Escape closes the picker from its input or options.) -->
<div class="group-picker" role="group" aria-label={label}
  onkeydown={(event) => {
    if (event.key === 'Escape' && open && !event.isComposing) {
      event.stopPropagation();
      close(true);
    }
  }}
  onfocusout={(event) => {
    if (open && !event.currentTarget.contains(event.relatedTarget as Node | null)) close();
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
        role="combobox" aria-expanded="true" aria-controls={listId} aria-autocomplete="list"
        aria-activedescendant={highlightedIndex >= 0 ? `${listId}-${highlightedIndex}` : undefined}
        aria-label={t('搜索分组', 'Search groups')}
        placeholder={placeholder || t('搜索代码或名称', 'Search code or name')}
        oninput={searchChanged} onpaste={paste} onkeydown={handleSearchKey} />
      <div class="group-list" id={listId} role="listbox" aria-label={label}>
        {#each options as option, index (option.key)}
          <Tooltip content={option.tooltip ?? ''}>
            <button type="button" role="option" tabindex="-1" id={`${listId}-${index}`}
              aria-selected={index === highlightedIndex} disabled={option.create && busy}
              onmousedown={(event) => event.preventDefault()} onclick={() => submit(option)}>
              {option.label}
            </button>
          </Tooltip>
        {/each}
      </div>
      {#if error || validation && !choices.length}
        <p class="group-error" role="alert">{error || validation}</p>
      {/if}
    </div>
  {/if}
</div>

<style>
  .group-picker { position: relative; }
  .group-trigger, .group-options input, .group-options button {
    box-sizing: border-box;
    font: inherit;
    font-size: var(--group-picker-font-size, 1rem);
    line-height: normal;
    color: var(--haven-text);
    background: var(--haven-bg);
    border: 1.5px solid var(--haven-border);
    border-radius: var(--haven-radius);
    padding: var(--group-picker-padding, 0.5rem 0.625rem);
    min-height: 2.25rem;
    text-align: start;
  }
  .group-trigger, .group-options button {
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
  .group-options input { width: 100%; }
  .group-options input:focus-visible, .group-trigger:focus-visible {
    outline: 2px solid var(--haven-primary);
    outline-offset: -1px;
  }
  .group-list { display: grid; overflow: auto; max-height: 13rem; }
  .group-options button { border-color: transparent; width: 100%; }
  .group-options button:hover { border-color: var(--haven-border); }
  .group-options button[aria-selected="true"] {
    background: var(--haven-primary-wash);
    border-color: var(--haven-primary);
  }
  .group-error { margin: 0.25rem 0 0; color: var(--haven-danger); }
</style>
