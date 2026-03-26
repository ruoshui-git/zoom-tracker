<script lang="ts">
  import { toggleUiLanguage, uiLanguage } from '../../lib/i18n';

  let isEnglish = $derived($uiLanguage === 'en');
</script>

<button
  type="button"
  class="language-toggle"
  aria-label={isEnglish ? 'Switch interface to Chinese' : 'Switch interface to English'}
  title={isEnglish ? 'Switch interface to Chinese' : 'Switch interface to English'}
  onclick={toggleUiLanguage}
>
  <span class="toggle-label">
    {isEnglish ? '中文' : 'EN'}
  </span>
</button>

<style>
  .language-toggle {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 2.5rem;
    padding: 0.5rem 1rem;
    border-radius: 999px;
    border: 1px solid #cbd5e1;
    background: #ffffff;
    color: #1f2937;
    font-weight: 500;
    cursor: pointer;
    transition: all 0.2s ease;
  }

  .language-toggle:hover {
    background: #f8fafc;
    border-color: #94a3b8;
  }

  .toggle-label {
    font-size: 0.9rem;
    letter-spacing: 0.5px;
  }
</style>
