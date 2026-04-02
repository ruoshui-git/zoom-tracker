<script lang="ts">
  import { pickText, uiLanguage } from '../../lib/i18n-core';

  type ToggleSwitchProps = {
    checked: boolean;
    disabled?: boolean;
    labelZh?: string;
    labelEn?: string;
    onChange?: (checked: boolean) => void;
  };

  let { checked, disabled = false, labelZh, labelEn, onChange }: ToggleSwitchProps = $props();

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  function handleToggle() {
    if (!disabled) {
      const newChecked = !checked;
      onChange?.(newChecked);
    }
  }

  function handleKeydown(event: KeyboardEvent) {
    if (disabled) return;
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      handleToggle();
    }
  }
</script>

<div class="toggle-wrapper">
  <button
    type="button"
    class="toggle-switch"
    class:toggle-checked={checked}
    class:toggle-disabled={disabled}
    role="switch"
    aria-checked={checked}
    aria-label={labelZh || labelEn || 'Toggle setting'}
    {disabled}
    onclick={handleToggle}
    onkeydown={handleKeydown}
  >
    <span class="toggle-thumb"></span>
  </button>
  {#if labelZh || labelEn}
    <span class="toggle-label">
      {t(labelZh || '', labelEn || '')}
    </span>
  {/if}
</div>

<style>
  .toggle-wrapper {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .toggle-switch {
    position: relative;
    display: inline-flex;
    align-items: center;
    width: 48px;
    height: 28px;
    padding: 0;
    border: none;
    border-radius: 9999px;
    background: var(--haven-border);
    cursor: pointer;
    transition:
      background var(--haven-transition),
      box-shadow var(--haven-transition);
    flex-shrink: 0;
  }

  .toggle-switch:hover:not(:disabled) {
    background: #d4d8e4;
  }

  .toggle-switch:focus-visible {
    outline: 2px solid var(--haven-primary);
    outline-offset: 2px;
  }

  .toggle-switch.toggle-checked {
    background: var(--haven-success);
  }

  .toggle-switch.toggle-checked:hover:not(:disabled) {
    background: #16a34a;
  }

  .toggle-switch.toggle-disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .toggle-thumb {
    position: absolute;
    left: 2px;
    width: 24px;
    height: 24px;
    border-radius: 9999px;
    background: white;
    box-shadow: 0 1px 3px rgba(26, 26, 46, 0.12);
    transition: left var(--haven-transition);
  }

  .toggle-switch.toggle-checked .toggle-thumb {
    left: 22px;
  }

  .toggle-label {
    font-size: 16px;
    font-weight: 500;
    color: var(--haven-text-secondary);
    user-select: none;
  }

  .toggle-switch.toggle-disabled ~ .toggle-label {
    opacity: 0.45;
  }
</style>
