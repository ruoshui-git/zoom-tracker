import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { get } from 'svelte/store';
import { db } from '../../../database/db';
import { userRole } from '../../../stores/zoom';
import { zoomSdkWrapper } from '../../../lib/zoom-sdk-wrapper';
import { takeManualSnapshotAction } from '../meeting-runtime';
import { ZoomSdkMock } from '../../../lib/__tests__/zoom-sdk-mock';
import {
  flushUi,
  mountMeetingComponent,
  type MountedMeeting,
  resetMeetingTestState,
  teardownMeetingTestState,
  waitForCondition,
  waitForMeetingReady,
} from './meeting-test-helpers';

describe('Meeting privilege-transition replay from zoomsdk-recordings-1', () => {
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

  it('defers queued participant flush while role is downgraded and replays it after privilege returns', async () => {
    await mock.loadRecording(
      './zoomsdk-recordings-1/privilege-lost-mid-meeting-1775075287756.json'
    );
    await mock.setupMock({
      responses: {
        getMeetingParticipants: () => {
          const role = get(userRole);
          if (role !== 'host' && role !== 'coHost') {
            throw new Error('code:40316 unsupported API for downgraded role');
          }
          return {
            participants: [
              {
                participantId: 'host-1',
                participantUUID: 'host-uuid',
                screenName: 'Admin323',
                role: 'host',
              },
            ],
          };
        },
        getWaitingRoomParticipants: () => {
          const role = get(userRole);
          if (role !== 'host' && role !== 'coHost') {
            throw new Error('code:40316 unsupported API for downgraded role');
          }
          return {
            participants: [],
          };
        },
      },
    });

    zoomSdkWrapper.onMyUserContextChange((event) => {
      userRole.set(event.role ?? '');
    });

    const mountedMeeting = await mountMeetingComponent();
    mounted = mountedMeeting.app;
    await waitForMeetingReady(mountedMeeting.target);

    await mock.playEvents();

    await waitForCondition(() => {
      expect(get(userRole)).toBe('attendee');
    });

    await flushUi(1200);

    await waitForCondition(async () => {
      const session = await db.sessions.toCollection().first();
      expect(session).toBeDefined();
      expect(
        (session?.movementEvents ?? []).some(
          (event) =>
            event.participant.participantUUID ===
            '9A1A9EC7-FA40-303C-A249-D35DE65548F2'
        )
      ).toBe(false);
    });

    userRole.set('host');
    await takeManualSnapshotAction();

    await waitForCondition(async () => {
      const session = await db.sessions.toCollection().first();
      expect(
        (session?.movementEvents ?? []).some(
          (event) =>
            event.participant.participantUUID ===
            '9A1A9EC7-FA40-303C-A249-D35DE65548F2'
        )
      ).toBe(true);
    });
  });

  it('starts tracking when host privilege is gained mid-session replay', async () => {
    userRole.set('attendee');
    await mock.loadRecording(
      './zoomsdk-recordings-1/privilege-gained-mid-meeting-1775075068177.json'
    );
    await mock.setupMock({
      responses: {
        getMeetingParticipants: () => {
          const role = get(userRole);
          if (role !== 'host' && role !== 'coHost') {
            throw new Error('code:40316 unsupported API for downgraded role');
          }
          return {
            participants: [
              {
                participantId: 'host-1',
                participantUUID: 'host-uuid',
                screenName: 'Admin',
                role: 'host',
              },
            ],
          };
        },
        getWaitingRoomParticipants: () => {
          const role = get(userRole);
          if (role !== 'host' && role !== 'coHost') {
            throw new Error('code:40316 unsupported API for downgraded role');
          }
          return {
            participants: [],
          };
        },
      },
    });

    zoomSdkWrapper.onMyUserContextChange((event) => {
      userRole.set(event.role ?? '');
    });

    const mountedMeeting = await mountMeetingComponent();
    mounted = mountedMeeting.app;
    await waitForCondition(() => {
      expect(mountedMeeting.target.textContent).toContain('权限受限');
    });

    await waitForCondition(async () => {
      const session = await db.sessions.toCollection().first();
      expect(session).toBeUndefined();
    });

    await mock.playEvents();

    await waitForCondition(() => {
      expect(get(userRole)).toBe('host');
    });

    await waitForCondition(async () => {
      const session = await db.sessions.toCollection().first();
      expect(session?.isActive).toBe(true);
      expect(
        session?.sessionParticipants.some(
          (participant) => participant.currentParticipantUUID === 'host-uuid'
        )
      ).toBe(true);
    });
  });
});
