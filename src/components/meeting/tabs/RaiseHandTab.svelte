<script lang="ts">
  import { activeSessionQuery } from '../../../lib/repository';
  import { pickText, uiLanguage } from '../../../lib/i18n-core';
  import { toast } from '../../../stores/toast';
  import RaiseHandPanel from '../RaiseHandPanel.svelte';
  import { captureRaiseHandListAction } from '../meeting-runtime';

  const activeSession = activeSessionQuery;

  let isBusy = $state(false);

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  let session = $derived($activeSession);

  async function handleCapture() {
    isBusy = true;
    try {
      await captureRaiseHandListAction();
    } catch (error) {
      console.error(error);
      toast.error(`${t('捕捉举手记录失败：', 'Failed to capture raise hand records: ')}${
        error instanceof Error ? error.message : String(error)
      }`);
    } finally {
      isBusy = false;
    }
  }
</script>

{#if session}
  <section class="panel-shell">
    <RaiseHandPanel
      raiseHandEntries={session.raiseHandEntries ?? []}
      raiseHandCaptures={session.raiseHandCaptures ?? []}
      participants={session.latestRoster ?? []}
      {isBusy}
      onCapture={handleCapture}
    />
  </section>
{:else}
  <div class="empty-state">
    <p>
      {t(
        '当前还没有正在进行的考勤记录。',
        'There is no active attendance record yet.'
      )}
    </p>
  </div>
{/if}

<style>
  .panel-shell {
    margin-top: 0;
    padding: 0;
    border: none;
    border-radius: 0;
    background: transparent;
    color: var(--haven-text);
  }


  .empty-state {
    margin-top: 1rem;
    padding: 1rem;
    border-radius: var(--haven-radius-lg);
    border: 1px dashed var(--haven-border);
    background: var(--haven-bg);
    color: var(--haven-text-secondary);
  }
</style>
