<script lang="ts">
  import { toggleUiLanguage, uiLanguage } from '../../lib/i18n';

  let isEnglish = $derived($uiLanguage === 'en');
</script>

<button
  type="button"
  class="language-toggle"
  aria-label={isEnglish ? 'Switch interface to Chinese' : 'Switch interface to English'}
  aria-pressed={isEnglish}
  title={isEnglish ? 'Switch interface to Chinese' : 'Switch interface to English'}
  onclick={toggleUiLanguage}
>
  <span class="toggle-copy">
    <strong>{isEnglish ? 'EN' : '中文'}</strong>
    <!-- <small>{isEnglish ? 'English' : '中文界面'}</small> -->
  </span>
  <span class={`toggle-track ${isEnglish ? 'is-english' : ''}`} aria-hidden="true">
    <span class="toggle-thumb"></span>
  </span>
</button>

<style>
  .language-toggle {
    display: inline-flex;
    align-items: center;
    gap: 0.75rem;
    min-height: 2.75rem;
    padding: 0.45rem 0.75rem;
    border-radius: 999px;
    border: 1px solid #cbd5e1;
    background: #ffffff;
    color: #1f2937;
  }

  .toggle-copy {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    line-height: 1.1;
  }

  .toggle-copy strong,
  .toggle-copy small {
    display: block;
  }

  .toggle-copy small {
    color: #667085;
  }

  .toggle-track {
    display: inline-flex;
    align-items: center;
    width: 2.8rem;
    height: 1.6rem;
    padding: 0.12rem;
    border-radius: 999px;
    background: #dbe4f0;
    transition: background-color 0.2s ease;
  }

  .toggle-track.is-english {
    background: #0b5cab;
  }

  .toggle-thumb {
    width: 1.25rem;
    height: 1.25rem;
    border-radius: 50%;
    background: #ffffff;
    box-shadow: 0 1px 3px rgba(15, 23, 42, 0.25);
    transform: translateX(0);
    transition: transform 0.2s ease;
  }

  .toggle-track.is-english .toggle-thumb {
    transform: translateX(1.2rem);
  }
</style>
