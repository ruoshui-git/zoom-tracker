import { describe, expect, it } from 'vitest';

import type { RaiseHandEntry, ZoomParticipantRecord } from './models';
import {
  hasActiveRaisedHand,
  resolveRaiseHandParticipantName,
} from './raise-hand-utils';

function makeEntry(
  overrides: Partial<RaiseHandEntry> &
    Pick<RaiseHandEntry, 'participantUUID' | 'action'>
): RaiseHandEntry {
  return {
    id: overrides.id ?? crypto.randomUUID(),
    participantUUID: overrides.participantUUID,
    screenName: overrides.screenName ?? '张三',
    timestamp: overrides.timestamp ?? '2026-03-30T10:00:00.000Z',
    action: overrides.action,
    sequence: overrides.sequence ?? 1,
    receivedAt: overrides.receivedAt ?? 1,
  };
}

function makeParticipant(
  participantUUID: string,
  screenName: string
): ZoomParticipantRecord {
  return {
    participantUUID,
    screenName,
    screenNamePinyin: screenName,
    role: 'participant',
    location: 'meeting',
  };
}

describe('raise-hand-utils', () => {
  it('treats a non-lowered raise as active', () => {
    const entries = [
      makeEntry({ participantUUID: 'uuid-1', action: 'raise' }),
    ];

    expect(hasActiveRaisedHand(entries, 'uuid-1')).toBe(true);
  });

  it('treats a lowered raise as inactive', () => {
    const entries = [
      makeEntry({ participantUUID: 'uuid-1', action: 'raise', sequence: 1 }),
      makeEntry({ participantUUID: 'uuid-1', action: 'lower', sequence: 2 }),
    ];

    expect(hasActiveRaisedHand(entries, 'uuid-1')).toBe(false);
  });

  it('resolves the current participant name before falling back to history', () => {
    const entries = [
      makeEntry({
        participantUUID: 'uuid-1',
        action: 'raise',
        screenName: '旧名字',
      }),
    ];
    const participants = [makeParticipant('uuid-1', '新名字')];

    expect(
      resolveRaiseHandParticipantName({
        participantUUID: 'uuid-1',
        raiseHandEntries: entries,
        participants,
      })
    ).toBe('新名字');
  });

  it('falls back to the latest stored raise-hand name when roster data is missing', () => {
    const entries = [
      makeEntry({
        participantUUID: 'uuid-1',
        action: 'raise',
        screenName: '张三',
        sequence: 1,
      }),
      makeEntry({
        participantUUID: 'uuid-1',
        action: 'lower',
        screenName: '',
        sequence: 2,
      }),
    ];

    expect(
      resolveRaiseHandParticipantName({
        participantUUID: 'uuid-1',
        raiseHandEntries: entries,
      })
    ).toBe('张三');
  });
});
