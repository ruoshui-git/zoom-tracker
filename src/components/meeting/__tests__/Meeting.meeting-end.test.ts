import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { unmount } from 'svelte';
import { get } from 'svelte/store';
import zoomSdk from '@zoom/appssdk';
import { db } from '../../../database/db';
import { startNewSession, finalizeSession } from '../../../lib/repository';
import { toast } from '../../../stores/toast';
import { userRole } from '../../../stores/zoom';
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

const HOST = {
  participantId: 'host-1',
  participantUUID: 'host-uuid',
  screenName: 'Admin',
  role: 'host',
};

describe('Meeting panel after the meeting ends', () => {
  let mock: ZoomSdkMock;
  let mounted: MountedMeeting | null = null;
  let rosterReads = 0;
  // What Zoom does with a roster read: it refuses them while the meeting is
  // closing, but that is Zoom's choice, so both answers are covered.
  let rosterReadsAllowed = true;
  let meetingUUID = 'meeting-1';

  beforeEach(async () => {
    mock = new ZoomSdkMock();
    rosterReads = 0;
    rosterReadsAllowed = true;
    meetingUUID = 'meeting-1';
    await resetMeetingTestState();
    get(toast).forEach((item) => toast.dismiss(item.id));
    mock.loadInlineRecording({ sessionId: 'end', events: [], metadata: {} });
    await mock.setupMock({
      responses: {
        getMeetingUUID: () => ({ meetingUUID }),
        getMeetingParticipants: async () => {
          rosterReads += 1;
          await new Promise((resolve) => setTimeout(resolve, 10));
          if (!rosterReadsAllowed) {
            throw new Error('require_meeting_role');
          }
          return { participants: [HOST] };
        },
      },
    });
  });

  afterEach(async () => {
    await teardownMeetingTestState(mounted);
    mounted = null;
    await mock.waitForIdle().catch(() => undefined);
    mock.teardown();
  });

  async function openPanel() {
    const { app, target } = await mountMeetingComponent();
    mounted = app;
    await waitForMeetingReady(target);
    return target;
  }

  async function endMeeting() {
    await mock.fireSpecificEvent({
      type: 'onMeeting',
      timestamp: Date.now(),
      data: { action: 'ended', timestamp: Math.floor(Date.now() / 1000) },
    });
    await waitForCondition(async () => {
      const sessions = await db.sessions.toArray();
      expect(sessions.some((session) => !session.isActive)).toBe(true);
    });
    // Closing the record is followed by a sync; leave time for any restart.
    await flushUi(500);
  }

  function errorToasts() {
    return get(toast).filter((item) => item.type === 'error');
  }

  it('does not retry or show an error while Zoom refuses roster reads', async () => {
    await openPanel();
    rosterReadsAllowed = false;
    rosterReads = 0;

    await endMeeting();

    expect(rosterReads).toBe(0);
    expect(errorToasts()).toEqual([]);
    expect(await db.sessions.count()).toBe(1);
  });

  it('does not start a phantom record when roster reads still work', async () => {
    await openPanel();

    await endMeeting();

    const sessions = await db.sessions.toArray();
    expect(sessions).toHaveLength(1);
    expect(sessions[0].isActive).toBe(false);
    expect(sessions[0].endedAt).toBeDefined();
  });

  it('still sends the ended record and older unsynced records', async () => {
    const older = await startNewSession({ meetingUUID: 'older-meeting' });
    await finalizeSession(Number(older.id));
    await openPanel();
    const current = (await db.sessions.toArray()).find(
      (session) => session.isActive
    );

    await endMeeting();

    const sent = JSON.stringify((zoomSdk.postMessage as any).mock.calls);
    expect(sent).toContain(older.originSessionKey);
    expect(sent).toContain(current?.originSessionKey);
  });

  it('records the next meeting when Zoom opens a new panel for it', async () => {
    await openPanel();
    await endMeeting();
    unmount(mounted!);
    meetingUUID = 'meeting-2';

    await openPanel();

    const sessions = await db.sessions.toArray();
    expect(
      sessions.map(({ meetingUUID, isActive }) => ({ meetingUUID, isActive }))
    ).toEqual([
      { meetingUUID: 'meeting-1', isActive: false },
      { meetingUUID: 'meeting-2', isActive: true },
    ]);
  });

  it('starts a fresh record when the panel is reopened mid-meeting', async () => {
    await openPanel();
    unmount(mounted!);

    await openPanel();

    const sessions = await db.sessions.toArray();
    expect(sessions.map((session) => session.isActive)).toEqual([false, true]);
  });

  it('keeps one record when the host role is lost and regained', async () => {
    await openPanel();

    userRole.set('attendee');
    await flushUi(100);
    userRole.set('coHost');
    await flushUi(500);

    const sessions = await db.sessions.toArray();
    expect(sessions).toHaveLength(1);
    expect(sessions[0].isActive).toBe(true);
  });

  it('records again if the role is lost and regained after an ended event', async () => {
    // Zoom giving the role back means the user is in a live meeting after all.
    await openPanel();
    await endMeeting();

    userRole.set('attendee');
    await flushUi(100);
    userRole.set('coHost');

    await waitForCondition(async () => {
      const sessions = await db.sessions.toArray();
      expect(sessions.map((session) => session.isActive)).toEqual([
        false,
        true,
      ]);
    });
  });

  it('lets the user start a record by hand after an ended event', async () => {
    const target = await openPanel();
    await endMeeting();

    target
      .querySelector<HTMLButtonElement>('.session-stopped-btn')!
      .click();

    await waitForCondition(async () => {
      expect(await db.sessions.filter((session) => session.isActive).count()).toBe(1);
    });
  });
});
