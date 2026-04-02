<script lang="ts">
  import type { AliasMutationReviewItem, RosterPerson } from '../../lib/models';
  import { DateTime } from 'luxon';
  import { getRejectionMessage } from '../../lib/rejection-code-messages';
  import {
    aliasMutationReviewItemsQuery,
    approveAliasMutationReview,
    dismissAliasMutationReview,
    rosterPeopleQuery,
  } from '../../lib/repository';
  import { pickText, uiLanguage } from '../../lib/i18n-core';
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
    draftPersonId = String(item.personId ?? '');
    draftNotes = item.notes ?? '';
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

  function formatTimestamp(isoString: string): string {
    try {
      const dt = DateTime.fromISO(isoString);
      return dt.toFormat('yyyy-MM-dd HH:mm:ss');
    } catch {
      return isoString;
    }
  }

  function getRejectionMessageTranslated(rejectionCode: string): string {
    return getRejectionMessage(rejectionCode, $uiLanguage);
  }

  async function approveSelected() {
    if (!selectedItem) return;
    const op = selectedItem.op ?? 'upsert';
    const personId = Number(draftPersonId);

    if (op === 'upsert' && (!draftZoomName.trim() || !Number.isSafeInteger(personId) || personId <= 0)) {
      toast.error(t('请填写有效的 Zoom 名称和固定编号。', 'Enter a valid Zoom name and roster ID.'));
      return;
    }

    if (op === 'delete' && !draftZoomName.trim()) {
      toast.error(t('请填写有效的 Zoom 名称。', 'Enter a valid Zoom name.'));
      return;
    }

    busy = true;
    try {
      await approveAliasMutationReview({
        mutationId: selectedItem.mutationId,
        op,
        zoomName: draftZoomName.trim(),
        personId: op === 'upsert' ? personId : selectedItem.personId,
        notes: draftNotes.trim(),
      });
      toast.success(op === 'delete' ? t('已批准并删除别名。', 'Approved and deleted alias.') : t('已批准并写入名称匹配。', 'Approved and saved to alias mappings.'));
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
  <span class="table-header-title">{t('同步复核', 'Sync Review')}</span>
{/snippet}

<DataTable
  header={reviewHeader}
  items={pendingItems}
  itemIdKey="mutationId"
  stickyHeader={true}
  clickableRows={true}
  showCountBadge={true}
  totalCount={pendingItems.length}
  countLabel="条待复核"
  countLabelEn="pending items"
  emptyMessage={t('当前没有待复核的同步冲突。', 'There are no sync conflicts to review right now.')}
  onRowClick={(item) => openItem(item)}
  columns={[
    {
      key: 'op',
      title: t('操作', 'Op'),
      bold: true,
      render: (item: AliasMutationReviewItem) =>
        item.op === 'delete' ? t('删除', 'Delete') : t('新增/更新', 'Upsert'),
    },
    {
      key: 'zoomName',
      title: t('Zoom 名称', 'Zoom Name'),
      bold: true,
    },
    {
      key: 'personId',
      title: t('目标人员', 'Target Person'),
      bold: true,
      render: (item: AliasMutationReviewItem) =>
        `${resolvePersonLabel(item.personId ?? 0)} (#${item.personId ?? ''})`,
    },
    {
      key: 'rejectionCode',
      title: t('原因', 'Reason'),
      render: (item: AliasMutationReviewItem) => getRejectionMessageTranslated(item.rejectionCode),
    },
    {
      key: 'submittedAt',
      title: t('提交时间', 'Submitted At'),
      render: (item: AliasMutationReviewItem) => formatTimestamp(item.submittedAt),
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
        {t('拒绝原因：', 'Rejection: ')}{getRejectionMessageTranslated(selectedItem.rejectionCode)}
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
        <button type="button" class="primary-button" onclick={approveSelected} disabled={busy}>
          {t('批准并写入', 'Approve and Save')}
        </button>
        <button type="button" class="danger-button" onclick={dismissSelected} disabled={busy}>
          {t('忽略', 'Dismiss')}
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
    border-radius: var(--haven-radius);
    background: var(--haven-warning-bg);
    border: 1px solid var(--haven-warning-border);
    color: var(--haven-warning);
  }

  label {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }

  input,
  select,
  textarea {
    padding: 10px 14px;
    border: 1.5px solid var(--haven-border);
    border-radius: var(--haven-radius);
    font-size: var(--haven-font-body-sm);
    color: var(--haven-text);
    background: var(--haven-bg);
  }

  input:focus,
  select:focus,
  textarea:focus {
    outline: none;
    border-color: var(--haven-primary);
    box-shadow: 0 0 0 3px rgba(30, 58, 95, 0.12);
  }

  .actions {
    display: flex;
    justify-content: flex-end;
    gap: 0.75rem;
  }

  .primary-button,
  .danger-button {
    padding: 0.6rem 1rem;
    border-radius: var(--haven-radius);
    font-weight: 600;
    transition: all var(--haven-transition);
    cursor: pointer;
  }

  .primary-button {
    border: 1px solid var(--haven-success);
    background: var(--haven-success);
    color: var(--haven-bg);
  }

  .primary-button:hover:not(:disabled) {
    background: #14692f;
    border-color: #14692f;
  }

  .danger-button {
    border: 1px solid var(--haven-danger);
    background: var(--haven-bg);
    color: var(--haven-danger);
  }

  .danger-button:hover:not(:disabled) {
    background: var(--haven-danger-bg);
    color: #8b1515;
  }

  .primary-button:disabled,
  .danger-button:disabled {
    cursor: not-allowed;
    opacity: 0.45;
  }
</style>
