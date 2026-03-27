<script lang="ts">
  import { activeSessionQuery } from '../../../lib/repository';
  import { pickText, uiLanguage } from '../../../lib/i18n';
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
      toast.error(`${t('捕捉举手列表失败：', 'Failed to capture raise hand list: ')}${
        error instanceof Error ? error.message : String(error)
      }`);
    } finally {
      isBusy = false;
    }
  }
</script>

{#if session}
  <section class="panel-shell">
    <div class="panel-header">
      <div>
        <h2>{t('举手跟踪', 'Raise Hand Tracking')}</h2>
        <p>
          {t(
            '查看当前举手、历史记录和捕捉列表。',
            'Monitor active hands, history, and captured lists.'
          )}
        </p>
        <p>
          {t(
            '因Zoom Apps SDK限制，此软件无法记录软件打开前的举手情况。',
            'Due to limitation of Zoom Apps SDK, this App cannot track hands raised before this App opened.'
          )}
        </p>
      </div>
    </div>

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
        '当前还没有正在进行的会议记录。',
        'There is no active meeting record yet.'
      )}
    </p>
  </div>
{/if}

<style>
  .panel-shell {
    margin-top: 1rem;
    padding: 1rem;
    border: 1px solid #d1d9e6;
    border-radius: 18px;
    background: #fffdf7;
    color: #1f2937;
  }

  .panel-header {
    text-align: left;
  }

  .panel-header h2,
  .panel-header p {
    margin: 0;
  }

  .empty-state {
    margin-top: 1rem;
    padding: 1rem;
    border-radius: 12px;
    border: 1px dashed #d6dfeb;
    background: #ffffff;
    color: #475467;
  }
</style>
