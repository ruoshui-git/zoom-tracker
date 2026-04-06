import { describe, expect, it } from 'vitest';

import type {
  AliasMapping,
  AliasMutationMessage,
  RosterPerson,
  SessionPolicy,
  SessionRecord,
  SessionUpsertMessage,
} from './models';
import {
  isCleanupEligible,
  shouldApplySessionUpsert,
  shouldBlockSessionDelete,
  validateAliasMutation,
} from './sync-policy';

function makeRosterPerson(overrides: Partial<RosterPerson> = {}): RosterPerson {
  return {
    personId: 1,
    canonicalName: '张三',
    pinyin: 'zhangsan',
    group: '一组',
    active: true,
    createdAt: '2026-03-26T00:00:00.000Z',
    updatedAt: '2026-03-26T00:00:00.000Z',
    ...overrides,
  };
}

function makeAlias(overrides: Partial<AliasMapping> = {}): AliasMapping {
  return {
    id: 1,
    zoomName: '张三 Zoom',
    personId: 1,
    notes: '',
    ...overrides,
  };
}

function makeSession(overrides: Partial<SessionRecord> = {}): SessionRecord {
  return {
    id: 1,
    sessionId: 'session-1',
    originSessionKey: 'origin-1',
    sessionRevision: 1,
    recordSource: 'meeting_live',
    startedAt: '2026-03-26T10:00:00.000Z',
    isActive: false,
    needsExport: false,
    mode: 'generic',
    privilegeAcquiredAt: '2026-03-26T10:00:00.000Z',
    movementEvents: [],
    sessionParticipants: [],
    rosterObservations: [],
    nameChangeEvents: [],
    selectedIncludedSubgroups: [],
    latestRoster: [],
    manualSnapshots: [],
    reconciliationDecisions: [],
    derivedRows: [],
    raiseHandEntries: [],
    raiseHandCaptures: [],
    lateThresholdMinutes: 10,
    returnWindowMinutes: 8,
    ...overrides,
  };
}

function makeUpsert(
  overrides: Partial<SessionRecord> = {}
): SessionUpsertMessage {
  return {
    session: makeSession(overrides),
  };
}

describe('sync-policy', () => {
  it('applies newer accepted meeting revisions', () => {
    const policy: SessionPolicy = {
      originSessionKey: 'origin-1',
      effectiveDisposition: 'accepted',
      lastAcceptedRevision: 2,
      updatedAt: '2026-03-26T00:00:00.000Z',
    };

    expect(
      shouldApplySessionUpsert({
        policy,
        incoming: makeUpsert({ sessionRevision: 3 }),
      })
    ).toBe(true);
  });

  it('rejects suppressed session updates', () => {
    const policy: SessionPolicy = {
      originSessionKey: 'origin-1',
      effectiveDisposition: 'suppressed',
      lastAcceptedRevision: 2,
      updatedAt: '2026-03-26T00:00:00.000Z',
    };

    expect(
      shouldApplySessionUpsert({
        policy,
        incoming: makeUpsert({ sessionRevision: 99 }),
      })
    ).toBe(false);
  });

  it('rejects imported authoritative session updates', () => {
    const policy: SessionPolicy = {
      originSessionKey: 'origin-1',
      effectiveDisposition: 'imported_authoritative',
      lastAcceptedRevision: 2,
      updatedAt: '2026-03-26T00:00:00.000Z',
    };

    expect(
      shouldApplySessionUpsert({
        policy,
        incoming: makeUpsert({ sessionRevision: 99 }),
      })
    ).toBe(false);
  });

  it('blocks deleting live meeting sessions', () => {
    expect(shouldBlockSessionDelete(makeSession({ isActive: true }))).toBe(
      true
    );
    expect(
      shouldBlockSessionDelete(
        makeSession({ isActive: false, recordSource: 'main_import' })
      )
    ).toBe(false);
  });

  it('only prunes cleanup eligible revisions', () => {
    expect(
      isCleanupEligible({
        session: makeSession({ sessionRevision: 3 }),
        ack: { originSessionKey: 'origin-1', ackedRevision: 3 },
      })
    ).toBe(true);

    expect(
      isCleanupEligible({
        session: makeSession({ sessionRevision: 3 }),
        ack: { originSessionKey: 'origin-1', ackedRevision: 2 },
      })
    ).toBe(false);
  });

  it('validates alias mutation against current roster and aliases', () => {
    const mutation: AliasMutationMessage = {
      mutationId: 'm1',
      op: 'upsert',
      zoomName: '新名字',
      personId: 1,
      notes: '',
      baseConfigVersion: 1,
      createdAt: '2026-03-26T00:00:00.000Z',
    };

    expect(
      validateAliasMutation({
        mutation,
        rosterPeople: [makeRosterPerson()],
        aliasMappings: [],
      })
    ).toEqual({ ok: true });

    expect(
      validateAliasMutation({
        mutation: { ...mutation, zoomName: '张三' },
        rosterPeople: [makeRosterPerson()],
        aliasMappings: [],
      })
    ).toMatchObject({ ok: false, rejectionCode: 'canonical_name_conflict' });

    expect(
      validateAliasMutation({
        mutation,
        rosterPeople: [makeRosterPerson()],
        aliasMappings: [makeAlias({ zoomName: '新名字', personId: 2 })],
      })
    ).toMatchObject({ ok: false, rejectionCode: 'alias_name_conflict' });
  });

  it('validates delete alias mutation', () => {
    const deleteMutation: AliasMutationMessage = {
      mutationId: 'm2',
      op: 'delete',
      zoomName: '新名字',
      personId: 1,
      notes: '',
      baseConfigVersion: 1,
      createdAt: '2026-03-26T00:00:00.000Z',
    };

    expect(
      validateAliasMutation({
        mutation: deleteMutation,
        rosterPeople: [makeRosterPerson()],
        aliasMappings: [makeAlias({ zoomName: '新名字', personId: 1 })],
      })
    ).toEqual({ ok: true });

    expect(
      validateAliasMutation({
        mutation: { ...deleteMutation, personId: 2 },
        rosterPeople: [makeRosterPerson()],
        aliasMappings: [makeAlias({ zoomName: '新名字', personId: 1 })],
      })
    ).toMatchObject({ ok: false, rejectionCode: 'alias_person_mismatch' });

    expect(
      validateAliasMutation({
        mutation: deleteMutation,
        rosterPeople: [makeRosterPerson()],
        aliasMappings: [],
      })
    ).toEqual({ ok: true });
  });
});
