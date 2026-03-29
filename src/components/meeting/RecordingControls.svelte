<script lang="ts">
  import { pickText, uiLanguage } from '../../lib/i18n';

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
    <button
      class="stop-button"
      onclick={onStopRecording}
      title={t('停止录制并下载', 'Stop recording and download')}
    >
      ⏹️ {t('停止', 'Stop')}
    </button>
  {:else}
    <button
      class="start-button"
      onclick={onStartRecording}
      title={t('开始录制 Zoom SDK 事件', 'Start recording Zoom SDK events')}
    >
      ⏺️ {t('录制', 'Record')}
    </button>
  {/if}
</div>

<style>
  .recording-controls {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.5rem;
    background: #f8f9fa;
    border-radius: 6px;
    border: 1px solid #e9ecef;
  }

  .recording-indicator {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    color: #dc3545;
    font-weight: 500;
    font-size: 0.9rem;
  }

  .recording-dot {
    width: 8px;
    height: 8px;
    background: #dc3545;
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
    color: #6c757d;
    font-size: 0.8rem;
  }

  button {
    padding: 0.375rem 0.75rem;
    border: 1px solid transparent;
    border-radius: 4px;
    font-size: 0.875rem;
    font-weight: 500;
    cursor: pointer;
    transition: all 0.15s ease;
    display: flex;
    align-items: center;
    gap: 0.25rem;
  }

  .start-button {
    background: #28a745;
    color: white;
    border-color: #28a745;
  }

  .start-button:hover {
    background: #218838;
    border-color: #1e7e34;
  }

  .stop-button {
    background: #dc3545;
    color: white;
    border-color: #dc3545;
  }

  .stop-button:hover {
    background: #c82333;
    border-color: #bd2130;
  }

  button:active {
    transform: translateY(1px);
  }

  button:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
</style>