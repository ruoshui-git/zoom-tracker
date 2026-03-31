import { describe, expect, it, beforeEach } from 'vitest';
import { db } from '../../database/db';
import {
  queueAliasMutation,
  getPendingAliasMutationMessages,
  applyAliasMutationSubmission,
  removeSessionManagedAliasesForZoomName,
  saveAliasMappingEntry,
} from '../repository';

describe('alias mutation delete flow', () => {
  beforeEach(async () => {
    await db.aliasMappings.clear();
    await db.aliasMutationOutbox.clear();
    await db.aliasMutationReviewItems.clear();
    await db.processedAliasMutations.clear();
  });

  it('roundtrips upsert and delete via outbox and main submission', async () => {
    // Ensure roster person exists for alias mapping
    const now = new Date().toISOString();
    await db.rosterPeople.put({
      personId: 1,
      canonicalName: '张三',
      pinyin: 'zhangsan',
      group: '一组',
      active: true,
      createdAt: now,
      updatedAt: now,
    });

    // Queue an upsert
    await queueAliasMutation({
      op: 'upsert',
      zoomName: '张三 Zoom',
      personId: 1,
      notes: '测试',
    });

    let pending = await getPendingAliasMutationMessages();
    expect(pending).toHaveLength(1);
    expect(pending[0].op).toBe('upsert');

    const result = await applyAliasMutationSubmission(pending);
    expect(result[0].status).toBe('committed');

    const aliasRows = await db.aliasMappings.toArray();
    expect(aliasRows).toHaveLength(1);
    expect(aliasRows[0].zoomName).toBe('张三 Zoom');

    // Remove session-managed alias: should queue delete
    await removeSessionManagedAliasesForZoomName('张三 Zoom');

    pending = await getPendingAliasMutationMessages();
    expect(pending.length).toBe(1);
    expect(pending[0].op).toBe('delete');

    const deleteResult = await applyAliasMutationSubmission(pending);
    expect(deleteResult[0].status).toBe('committed');

    const aliasAfterDelete = await db.aliasMappings.toArray();
    expect(aliasAfterDelete).toHaveLength(0);
  });
});
