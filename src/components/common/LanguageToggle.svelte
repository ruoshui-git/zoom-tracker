<script lang="ts">
  import { toggleUiLanguage, uiLanguage } from '../../lib/i18n-core';
  import Tooltip from './Tooltip.svelte';

  let isEnglish = $derived($uiLanguage === 'en');
</script>

<Tooltip content={isEnglish ? 'Switch interface to Chinese' : 'Switch interface to English'}>
  <button
    type="button"
    class="language-toggle"
    aria-label={isEnglish ? 'Switch interface to Chinese' : 'Switch interface to English'}
    onclick={toggleUiLanguage}
  >
    <span class="toggle-label">
      {isEnglish ? '中文' : 'EN'}
    </span>
  </button>
</Tooltip>

<style>
  .language-toggle {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 2.5rem;
    padding: 0.5rem 1rem;
    border-radius: var(--haven-radius-pill);
    border: 1px solid var(--haven-border);
    background: var(--haven-bg);
    color: var(--haven-text);
    font-weight: 500;
    cursor: pointer;
    transition: all var(--haven-transition);
  }

  .language-toggle:hover {
    background: var(--haven-surface);
    border-color: var(--haven-text-muted);
  }

  .toggle-label {
    font-size: 0.9rem;
    letter-spacing: 0.5px;
  }
</style>
