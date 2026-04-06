import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../../../database/db';
import { ZoomSdkMock } from '../../../lib/__tests__/zoom-sdk-mock';
import type { RaiseHandEntry } from '../../../lib/models';
import {
  mountMeetingComponent,
  type MountedMeeting,
  resetMeetingTestState,
  teardownMeetingTestState,
  waitForCondition,
  waitForMeetingReady,
} from './meeting-test-helpers';

async function waitForRaiseHandEntries(expectedCount: number) {
  await waitForCondition(async () => {
    const session = await db.sessions.toCollection().first();
    expect(session?.raiseHandEntries).toHaveLength(expectedCount);
  });
}

function getLastRaiseHandEntries(entries: RaiseHandEntry[] | undefined) {
  return [...(entries ?? [])].sort((left, right) => {
    const sequenceDelta = (left.sequence ?? 0) - (right.sequence ?? 0);
    if (sequenceDelta !== 0) {
      return sequenceDelta;
    }

    return left.timestamp.localeCompare(right.timestamp);
  });
}

describe('Meeting raise-hand replay from zoomsdk-recordings-1', () => {
  let mock: ZoomSdkMock;
  let mounted: MountedMeeting | null = null;

  beforeEach(async () => {
    mock = new ZoomSdkMock();
    await resetMeetingTestState();
  });

  afterEach(async () => {
    vi.useRealTimers();
    await teardownMeetingTestState(mounted);
    mounted = null;
    await mock.waitForIdle().catch(() => undefined);
    mock.teardown();
  });

  it('captures a single raise-hand event into the active session log', async () => {
    await mock.loadRecording(
      './zoomsdk-recordings-1/raise-hand-single-1775075517753.json'
    );
    await mock.setupMock();

    const mountedMeeting = await mountMeetingComponent();
    mounted = mountedMeeting.app;
    await waitForMeetingReady(mountedMeeting.target);

    await mock.playEvents();
    await waitForRaiseHandEntries(1);

    const session = await db.sessions.toCollection().first();
    expect(session?.raiseHandEntries[0]).toMatchObject({
      participantUUID: '694583E7-932D-1E0F-7E7F-7D82590462A1',
      action: 'raise',
      screenName: 'Admin',
    });
  });

  it('records a lower action after a raised hand is removed', async () => {
    await mock.loadRecording(
      './zoomsdk-recordings-1/raise-hand-raise-then-lower-1775075579914.json'
    );
    await mock.setupMock();

    const mountedMeeting = await mountMeetingComponent();
    mounted = mountedMeeting.app;
    await waitForMeetingReady(mountedMeeting.target);

    await mock.playEvents();
    await waitForRaiseHandEntries(2);

    const session = await db.sessions.toCollection().first();
    const entries = getLastRaiseHandEntries(session?.raiseHandEntries);

    expect(entries.map((entry) => entry.action)).toEqual(['raise', 'lower']);
    expect(
      entries.every(
        (entry) => entry.participantUUID === entries[0]?.participantUUID
      )
    ).toBe(true);
  });

  it('keeps all raised hands distinct during a multi-person burst', async () => {
    await mock.loadRecording(
      './zoomsdk-recordings-1/raise-hand-multiple-1775079006550.json'
    );
    await mock.setupMock();

    const mountedMeeting = await mountMeetingComponent();
    mounted = mountedMeeting.app;
    await waitForMeetingReady(mountedMeeting.target);

    await mock.playEvents();
    await waitForRaiseHandEntries(3);

    const session = await db.sessions.toCollection().first();
    const entries = getLastRaiseHandEntries(session?.raiseHandEntries);
    const participantUUIDs = new Set(
      entries.map((entry) => entry.participantUUID)
    );

    expect(entries.every((entry) => entry.action === 'raise')).toBe(true);
    expect(participantUUIDs.size).toBe(3);
  });
});
