<script lang="ts">
  import type { AliasMutationReviewItem, RosterPerson } from '../../lib/models';
  import {
    aliasMutationReviewItemsQuery,
    approveAliasMutationReview,
    dismissAliasMutationReview,
    rosterPeopleQuery,
  } from '../../lib/repository';
  import { pickText, uiLanguage } from '../../lib/i18n';
  import { toast } from '../../stores/toast';
  import DataTable from '../common/DataTable.svelte';
  import SlideOverPanel from '../common/SlideOverPanel.svelte';

  const reviewItems = aliasMutationReviewItemsQuery;
  const rosterPeople = rosterPeopleQuery;

  let selectedItem = $state<AliasMutationReviewItem | null>(null);
  let panelOpen = $state(false);
  let busy = $state(false);
  let draftZoomName = $state('');
  let draftPersonId = $state('');
  let draftNotes = $state('');

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  let pendingItems = $derived.by(() =>
    ($reviewItems ?? []).filter((item) => item.status === 'pending_review')
  );

  function openItem(item: AliasMutationReviewItem) {
    selectedItem = item;
    draftZoomName = item.zoomName;
    draftPersonId = String(item.personId);
    draftNotes = item.notes;
    panelOpen = true;
  }

  function closePanel() {
    selectedItem = null;
    panelOpen = false;
  }

  function resolvePersonLabel(personId: number) {
    return (
      ($rosterPeople ?? []).find((person) => person.personId === personId)
        ?.canonicalName ?? String(personId)
    );
  }

  async function approveSelected() {
    if (!selectedItem) return;
    const personId = Number(draftPersonId);
    if (!draftZoomName.trim() || !Number.isSafeInteger(personId) || personId <= 0) {
      toast.error(t('请填写有效的 Zoom 名称和固定编号。', 'Enter a valid Zoom name and roster ID.'));
      return;
    }

    busy = true;
    try {
      await approveAliasMutationReview({
        mutationId: selectedItem.mutationId,
        zoomName: draftZoomName.trim(),
        personId,
        notes: draftNotes.trim(),
      });
      toast.success(t('已批准并写入名称匹配。', 'Approved and saved to alias mappings.'));
      closePanel();
    } catch (error) {
      toast.error(`${t('处理失败：', 'Resolution failed: ')}${error instanceof Error ? error.message : String(error)}`);
    } finally {
      busy = false;
    }
  }

  async function dismissSelected() {
    if (!selectedItem) return;
    busy = true;
    try {
      await dismissAliasMutationReview(selectedItem.mutationId);
      toast.success(t('已忽略该待复核项。', 'Dismissed the review item.'));
      closePanel();
    } catch (error) {
      toast.error(`${t('处理失败：', 'Dismiss failed: ')}${error instanceof Error ? error.message : String(error)}`);
    } finally {
      busy = false;
    }
  }
</script>

{#snippet reviewHeader()}
  <h3>{t('同步复核', 'Sync Review')}</h3>
  <p>
    {t(
      '处理来自 Meeting Client 的被拒绝别名变更，避免同步冲突长期堆积。',
      'Resolve rejected alias changes from Meeting Client before they pile up.'
    )}
  </p>
{/snippet}

<DataTable
  header={reviewHeader}
  items={pendingItems}
  itemIdKey="mutationId"
  clickableRows={true}
  showCountBadge={true}
  totalCount={pendingItems.length}
  countLabel="条待复核"
  countLabelEn="pending items"
  emptyMessage={t('当前没有待复核的同步冲突。', 'There are no sync conflicts to review right now.')}
  onRowClick={(item) => openItem(item)}
  columns={[
    {
      key: 'zoomName',
      title: t('Zoom 名称', 'Zoom Name'),
    },
    {
      key: 'personId',
      title: t('目标人员', 'Target Person'),
      render: (item: AliasMutationReviewItem) =>
        `${resolvePersonLabel(item.personId)} (#${item.personId})`,
    },
    {
      key: 'rejectionCode',
      title: t('原因', 'Reason'),
      render: (item: AliasMutationReviewItem) => item.rejectionMessage,
    },
    {
      key: 'submittedAt',
      title: t('提交时间', 'Submitted At'),
    },
  ]}
/>

<SlideOverPanel
  isOpen={panelOpen}
  title={t('处理同步复核项', 'Resolve Sync Review Item')}
  onClose={closePanel}
>
  {#if selectedItem}
    <div class="review-form">
      <p class="review-note">
        {t('拒绝原因：', 'Rejection: ')}{selectedItem.rejectionMessage}
      </p>

      <label>
        <span>{t('Zoom 名称', 'Zoom Name')}</span>
        <input bind:value={draftZoomName} />
      </label>

      <label>
        <span>{t('固定编号', 'Roster ID')}</span>
        <select bind:value={draftPersonId}>
          <option value="">{t('请选择', 'Select')}</option>
          {#each ($rosterPeople ?? []) as person}
            <option value={String(person.personId)}>
              {person.personId} · {person.canonicalName}
            </option>
          {/each}
        </select>
      </label>

      <label>
        <span>{t('备注', 'Notes')}</span>
        <textarea bind:value={draftNotes} rows="4"></textarea>
      </label>

      <div class="actions">
        <button type="button" class="danger-button" onclick={dismissSelected} disabled={busy}>
          {t('忽略', 'Dismiss')}
        </button>
        <button type="button" class="primary-button" onclick={approveSelected} disabled={busy}>
          {t('批准并写入', 'Approve and Save')}
        </button>
      </div>
    </div>
  {/if}
</SlideOverPanel>

<style>
  .review-form {
    display: flex;
    flex-direction: column;
    gap: 0.9rem;
  }

  .review-note {
    margin: 0;
    padding: 0.75rem 0.9rem;
    border-radius: 10px;
    background: #fff7ed;
    border: 1px solid #fdba74;
    color: #9a3412;
  }

  label {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }

  input,
  select,
  textarea {
    padding: 0.55rem 0.7rem;
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    font-size: 0.95rem;
  }

  .actions {
    display: flex;
    justify-content: flex-end;
    gap: 0.75rem;
  }

  .primary-button,
  .danger-button {
    padding: 0.6rem 1rem;
    border-radius: 8px;
    font-weight: 600;
  }

  .primary-button {
    border: 1px solid #0b5cab;
    background: #0b5cab;
    color: #fff;
  }

  .danger-button {
    border: 1px solid #b42318;
    background: #fff;
    color: #b42318;
  }
</style>
