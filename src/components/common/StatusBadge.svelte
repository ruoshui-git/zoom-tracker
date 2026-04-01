<script context="module" lang="ts">
  export type BadgeVariant =
    | 'success'
    | 'warning'
    | 'danger'
    | 'info'
    | 'neutral'
    | 'muted';
</script>

<script lang="ts">
  export let label: string;
  export let variant: BadgeVariant = 'neutral';
  export let dot: boolean = false;
  export let compact: boolean = false;
  /** Optional CSS custom property name for custom status color (e.g. '--haven-status-present') */
  export let colorVar: string = '';
</script>

<span
  class="status-badge {variant} {compact ? 'compact' : ''}"
  class:custom-color={!!colorVar}
  style={colorVar ? `--badge-color: var(${colorVar}); --badge-bg: var(${colorVar}-bg, color-mix(in srgb, var(${colorVar}) 12%, var(--haven-bg)))` : ''}
  role="status"
  aria-label={label}
>
  {#if dot}
    <span class="dot" aria-hidden="true"></span>
  {/if}
  <span class="text">{label}</span>
</span>

<style>
  .status-badge {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    border-radius: 9999px;
    font-weight: 600;
    font-size: 14px;
    line-height: 1;
    padding: 4px 12px;
    border: 1px solid var(--haven-border);
    color: var(--haven-text-secondary);
    background-color: var(--haven-surface);
    white-space: nowrap;
  }

  .status-badge.compact {
    font-size: 12px;
    padding: 2px 8px;
  }

  .dot {
    display: inline-block;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background-color: currentColor;
    flex-shrink: 0;
  }

  .success {
    color: var(--haven-success);
    background-color: var(--haven-success-bg);
    border-color: var(--haven-success-border);
  }

  .warning {
    color: var(--haven-warning);
    background-color: var(--haven-warning-bg);
    border-color: var(--haven-warning-border);
  }

  .danger {
    color: var(--haven-danger);
    background-color: var(--haven-danger-bg);
    border-color: var(--haven-danger-border);
  }

  .info {
    color: var(--haven-info);
    background-color: var(--haven-info-bg);
    border-color: var(--haven-info-border);
  }

  .neutral {
    color: var(--haven-text-secondary);
    background-color: var(--haven-surface);
    border-color: var(--haven-border);
  }

  .muted {
    color: var(--haven-text-muted);
    background-color: var(--haven-surface);
    border-color: var(--haven-border);
  }

  .custom-color {
    color: var(--badge-color);
    background-color: var(--badge-bg);
    border-color: color-mix(in srgb, var(--badge-color) 30%, transparent);
  }
</style>
