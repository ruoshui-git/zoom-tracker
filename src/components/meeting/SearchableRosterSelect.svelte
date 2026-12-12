<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { pickText, uiLanguage } from '../../lib/i18n-core';
  import type { RosterPerson } from '../../lib/models';
  import { rosterGroupsQuery } from '../../lib/repository';
  import { groupMatchesSearch } from '../../lib/roster-groups';
  import GroupLabel from '../common/GroupLabel.svelte';

  export let rosterPeople: RosterPerson[] = [];
  export let value: number | undefined;
  export let placeholder = '';
  export let disabled = false;
  export let onSelect: ((personId: number) => void) | undefined;

  let query = '';
  let open = false;
  let highlightedIndex = 0;
  let hostElement: HTMLElement | null = null;
  const groups = rosterGroupsQuery;

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  const normalized = (text: string) => text.trim().toLowerCase();

  $: filteredPeople = rosterPeople
    .filter((person) => person.active)
    .filter((person) => {
      const valueText = `${person.canonicalName} ${person.pinyin}`;
      return normalized(valueText).includes(normalized(query)) ||
        groupMatchesSearch(person.group, query, $groups ?? []);
    })
    .slice(0, 6);

  $: selectedPerson = rosterPeople.find((person) => person.personId === value);

  function openDropdown() {
    if (!disabled) {
      open = true;
    }
  }

  function closeDropdown() {
    open = false;
    highlightedIndex = 0;
  }

  function choosePerson(personId: number) {
    onSelect?.(personId);
    query = rosterPeople.find((person) => person.personId === personId)?.canonicalName ?? '';
    closeDropdown();
  }

  function keyDown(event: KeyboardEvent) {
    if (!open) {
      if (event.key === 'ArrowDown' || event.key === 'Enter') {
        openDropdown();
        event.preventDefault();
      }
      return;
    }

    if (event.key === 'ArrowDown') {
      highlightedIndex = Math.min(highlightedIndex + 1, filteredPeople.length - 1);
      event.preventDefault();
    } else if (event.key === 'ArrowUp') {
      highlightedIndex = Math.max(highlightedIndex - 1, 0);
      event.preventDefault();
    } else if (event.key === 'Enter' && filteredPeople[highlightedIndex]) {
      choosePerson(filteredPeople[highlightedIndex].personId);
      event.preventDefault();
    } else if (event.key === 'Escape') {
      closeDropdown();
      event.preventDefault();
    }
  }

  function onClickOutside(event: MouseEvent) {
    if (hostElement && !hostElement.contains(event.target as Node)) {
      closeDropdown();
    }
  }

  onMount(() => {
    document.addEventListener('click', onClickOutside);
  });

  onDestroy(() => {
    document.removeEventListener('click', onClickOutside);
  });
</script>

<div class="searchable-roster-select" bind:this={hostElement}>
  <div class="control">
    <input
      type="text"
      class="input"
      placeholder={placeholder}
      readonly={false}
      disabled={disabled}
      value={open ? query : selectedPerson?.canonicalName ?? query}
      oninput={(event) => {
        query = (event.target as HTMLInputElement).value;
        openDropdown();
      }}
      onfocus={openDropdown}
      onkeydown={keyDown}
    />
    <button
      type="button"
      class="dropdown-toggle"
      onclick={() => {
        if (open) {
          closeDropdown();
        } else {
          openDropdown();
        }
      }}
      aria-label="Toggle roster dropdown"
      disabled={disabled}
    >
      ▾
    </button>
  </div>

  {#if open}
    <ul class="dropdown" role="listbox">
      {#if filteredPeople.length === 0}
        <li class="dropdown-item disabled">{placeholder ? placeholder : t('未找到结果', 'No results')}</li>
      {:else}
        {#each filteredPeople as person, index}
          <li
            class="dropdown-item {index === highlightedIndex ? 'highlighted' : ''}"
            role="option"
            aria-selected={index === highlightedIndex}
            onmousedown={(event) => event.preventDefault()}
            onclick={() => choosePerson(person.personId)}
            onkeydown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                choosePerson(person.personId);
              }
            }}
          >
            <strong>{person.canonicalName}</strong>
            <span class="muted">· <GroupLabel code={person.group} groups={$groups ?? []} /></span>
          </li>
        {/each}
      {/if}
    </ul>
  {/if}
</div>

<style>
  .searchable-roster-select {
    position: relative;
    width: 100%;
    min-width: 180px;
  }

  .control {
    display: flex;
    gap: 6px;
    align-items: center;
  }

  .input {
    width: 100%;
    font-size: 16px;
    padding: 10px 14px;
    border: 1.5px solid var(--haven-border);
    border-radius: 10px;
    background: var(--haven-bg);
    color: var(--haven-text);
  }

  .input:focus {
    border-color: var(--haven-primary);
    box-shadow: 0 0 0 3px rgba(30, 58, 95, 0.12);
    outline: none;
  }

  .dropdown-toggle {
    font-size: 14px;
    border-radius: 10px;
    border: 1.5px solid var(--haven-border);
    background: var(--haven-bg);
    color: var(--haven-text);
    width: 32px;
    height: 34px;
    cursor: pointer;
  }

  .dropdown {
    position: absolute;
    z-index: 10;
    width: 100%;
    max-height: 232px;
    margin-top: 4px;
    padding: 4px 0;
    border: 1px solid var(--haven-border);
    border-radius: 10px;
    background: var(--haven-bg);
    box-shadow: var(--haven-shadow-md);
    overflow-y: auto;
  }

  .dropdown-item {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 8px 12px;
    font-size: 14px;
    color: var(--haven-text);
    cursor: pointer;
  }

  .dropdown-item:hover,
  .dropdown-item.highlighted {
    background: var(--haven-primary-wash);
  }

  .dropdown-item.disabled {
    color: var(--haven-text-muted);
    cursor: not-allowed;
  }

  .muted {
    color: var(--haven-text-muted);
    margin-left: 4px;
  }
</style>
