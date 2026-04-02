<script lang="ts">
  import { pickText, uiLanguage } from '../../lib/i18n-core';
  import Tooltip from '../common/Tooltip.svelte';

  interface Props {
    isRecording: boolean;
    recordingStartTime: Date | null;
    recordedEventsCount: number;
    onStartRecording: () => void;
    onStopRecording: () => void;
  }

  let { isRecording, recordingStartTime, recordedEventsCount, onStartRecording, onStopRecording }: Props = $props();

  // Track elapsed time for reactive timer updates
  let elapsedSeconds = $state(0);

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  function formatDuration(startTime: Date | null): string {
    if (!startTime) return '00:00';

    const seconds = elapsedSeconds;
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }

  // Update elapsed time every second when recording
  $effect(() => {
    if (!isRecording || !recordingStartTime) {
      elapsedSeconds = 0;
      return;
    }

    // Calculate initial elapsed time
    elapsedSeconds = Math.floor((Date.now() - recordingStartTime.getTime()) / 1000);

    const interval = setInterval(() => {
      elapsedSeconds = Math.floor((Date.now() - recordingStartTime.getTime()) / 1000);
    }, 1000);

    return () => clearInterval(interval);
  });
</script>

<div class="recording-controls">
  {#if isRecording}
    <div class="recording-indicator">
      <div class="recording-dot"></div>
      <span class="recording-text">
        {t('录制中', 'Recording')} {formatDuration(recordingStartTime)}
      </span>
      <span class="events-count">
        {recordedEventsCount} {t('事件', 'events')}
      </span>
    </div>
    <Tooltip content={t('停止录制并下载', 'Stop recording and download')}>
      <button
        class="stop-button"
        onclick={onStopRecording}
      >
        ⏹️ {t('停止', 'Stop')}
      </button>
    </Tooltip>
  {:else}
    <Tooltip content={t('开始录制 Zoom SDK 事件', 'Start recording Zoom SDK events')}>
      <button
        class="start-button"
        onclick={onStartRecording}
      >
        ⏹️ {t('录制', 'Record')}
      </button>
    </Tooltip>
  {/if}
</div>

<style>
  .recording-controls {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.5rem;
    background: var(--haven-surface);
    border-radius: var(--haven-radius);
    border: 1px solid var(--haven-border);
  }

  .recording-indicator {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    color: var(--haven-danger);
    font-weight: 500;
    font-size: 0.9rem;
  }

  .recording-dot {
    width: 8px;
    height: 8px;
    background: var(--haven-danger);
    border-radius: 50%;
    animation: pulse 1s infinite;
  }

  @keyframes pulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.5; }
  }

  .recording-text {
    font-weight: 600;
  }

  .events-count {
    color: var(--haven-text-muted);
    font-size: 0.8rem;
  }

  button {
    padding: 0.375rem 0.75rem;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius);
    font-size: 0.875rem;
    font-weight: 500;
    cursor: pointer;
    transition: all var(--haven-transition);
    display: flex;
    align-items: center;
    gap: 0.25rem;
    background: var(--haven-surface);
    color: var(--haven-text);
  }

  .start-button {
    background: var(--haven-success);
    color: var(--haven-bg);
    border-color: var(--haven-success);
  }

  .start-button:hover {
    background: var(--haven-success-hover);
    border-color: var(--haven-success-hover);
  }

  .stop-button {
    background: var(--haven-danger);
    color: var(--haven-bg);
    border-color: var(--haven-danger);
  }

  .stop-button:hover {
    background: var(--haven-danger-hover);
    border-color: var(--haven-danger-hover);
  }

  button:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
</style>