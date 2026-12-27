import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount, unmount } from 'svelte';
import Meeting from '../Meeting.svelte';
import AttendanceStatusSubview from '../tabs/AttendanceStatusSubview.svelte';
import SessionAttendanceTable from '../../mainClient/recordDetail/SessionAttendanceTable.svelte';
import { db } from '../../../database/db';
import { userRole } from '../../../stores/zoom';
import { uiLanguage } from '../../../lib/i18n-core';
import {
  appendSessionEvents, ensureDefaultProfile, finalizeSession, markSessionParticipantAsGuest,
  setSessionMode, startNewSession,
} from '../../../lib/repository';
import { computeAttendanceSummary } from '../../../lib/attendance-status';
import { ZoomSdkMock } from '../../../lib/__tests__/zoom-sdk-mock';
import { createInlineRecording } from '../../../lib/__tests__/recording-fixture';
import type { RecordedSession } from '../../../lib/zoom-sdk-wrapper';
import { zoomSdkWrapper } from '../../../lib/zoom-sdk-wrapper';
import { takeManualSnapshotAction } from '../meeting-runtime';

const ALL_TABLES = [
  db.sessions,
  db.sessionPolicies,
  db.rosterPeople,
  db.aliasMappings,
  db.meetingProfiles,
  db.aliasMutationOutbox,
  db.aliasMutationReviewItems,
  db.processedAliasMutations,
  db.sessionSyncAcks,
  db.appMeta,
] as const;

type MountedMeeting = ReturnType<typeof mount>;

async function clearDatabase() {
  await Promise.all(ALL_TABLES.map((table) => table.clear()));
}

async function flushUi(ms = 0) {
  await Promise.resolve();
  await Promise.resolve();
  if (ms > 0) {
    await new Promise((resolve) => setTimeout(resolve, ms));
  }
  await Promise.resolve();
  await Promise.resolve();
}

async function waitForCondition(
  predicate: () => Promise<void> | void,
  options: { timeoutMs?: number; stepMs?: number } = {}
) {
  const timeoutMs = options.timeoutMs ?? 4000;
  const stepMs = options.stepMs ?? 25;
  const deadline = Date.now() + timeoutMs;
  let lastError: unknown;

  while (Date.now() <= deadline) {
    try {
      await predicate();
      return;
    } catch (error) {
      lastError = error;
      await flushUi(stepMs);
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Timed out waiting for test condition');
}

async function mountMeeting() {
  const target = document.createElement('div');
  document.body.innerHTML = '';
  document.body.appendChild(target);
  const app = mount(Meeting, { target });
  await flushUi();
  return { app, target };
}

async function seedRosterForRosterMode() {
  const timestamp = new Date('2026-03-31T19:40:00.000Z').toISOString();
  await db.rosterPeople.put({
    personId: 1,
    canonicalName: '已登记成员',
    pinyin: 'yidengjichengyuan',
    group: '测试组',
    active: true,
    createdAt: timestamp,
    updatedAt: timestamp,
  });
}

async function waitForMeetingReady(target: HTMLElement) {
  await waitForCondition(() => {
    expect(target.textContent).toContain('自动考勤');
  });
}

describe('Meeting replay integration', () => {
  let mock: ZoomSdkMock;
  let mounted: MountedMeeting | null = null;

  beforeEach(async () => {
    mock = new ZoomSdkMock();
    userRole.set('host');
    uiLanguage.set('zh-CN');
    localStorage.clear();
    await clearDatabase();
    await ensureDefaultProfile();
  });

  afterEach(async () => {
    vi.useRealTimers();
    if (mounted) {
      unmount(mounted);
      mounted = null;
    }
    userRole.set('');
    document.body.innerHTML = '';
    await flushUi(300);
    await mock.waitForIdle().catch(() => undefined);
    mock.teardown();
    await clearDatabase();
  });

  it('replays waiting-room admit flow into a live Meeting session', async () => {
    await mock.loadRecording('./fixtures/meeting-replay-admit.json');
    await mock.setupMock({
      responses: {
        getMeetingParticipants: [
          { participants: [] },
          {
            participants: [
              {
                participantId: '1',
                participantUUID: 'participant-mason',
                screenName: 'Mason Lee',
                role: 'attendee',
              },
            ],
          },
        ],
        getWaitingRoomParticipants: [
          { participants: [] },
          { participants: [] },
        ],
      },
    });

    const mountedMeeting = await mountMeeting();
    mounted = mountedMeeting.app;

    await waitForMeetingReady(mountedMeeting.target);

    await mock.playEvents();
    await waitForCondition(async () => {
      const session = await db.sessions.toCollection().first();
      expect(session?.latestRoster).toHaveLength(1);
      expect(session?.latestRoster[0]).toMatchObject({
        participantUUID: 'participant-mason',
        screenName: 'Mason Lee',
        location: 'meeting',
      });
      expect(session?.derivedRows).toHaveLength(1);
      expect(session?.derivedRows[0]).toMatchObject({
        zoomName: 'Mason Lee',
        isCurrentlyPresent: true,
      });
    });
    expect(
      mountedMeeting.target.querySelector('.mh-summary-strip')?.textContent
    ).toContain('总');
  });

  it('preserves duration through same-timestamp waiting-room transitions during replay', async () => {
    await mock.loadRecording('./fixtures/meeting-replay-duration.json');
    await mock.setupMock({
      responses: {
        getMeetingParticipants: [{ participants: [] }, { participants: [] }],
        getWaitingRoomParticipants: [
          { participants: [] },
          { participants: [] },
          { participants: [] },
        ],
      },
    });

    const mountedMeeting = await mountMeeting();
    mounted = mountedMeeting.app;

    await waitForMeetingReady(mountedMeeting.target);

    await mock.playEvents();
    await waitForCondition(async () => {
      const session = await db.sessions.toCollection().first();
      const row = session?.derivedRows.find(
        (candidate) => candidate.zoomName === '刘志远 赵美玲'
      );

      expect(row).toBeDefined();
      expect(row?.totalPresenceMinutes).toBeGreaterThan(0);
      expect(row?.isCurrentlyPresent).toBe(false);
      expect(row?.currentStatus).toBe('leftEarly');
    });
  });

  it('shows only currently present ignored participants in roster-mode replay', async () => {
    await seedRosterForRosterMode();
    await mock.loadRecording('./fixtures/meeting-replay-ignored.json');
    await mock.setupMock({
      responses: {
        getMeetingParticipants: [
          { participants: [] },
          {
            participants: [
              {
                participantId: '2',
                participantUUID: 'guest-other',
                screenName: 'Another Guest',
                role: 'attendee',
              },
            ],
          },
        ],
        getWaitingRoomParticipants: [
          { participants: [] },
          { participants: [] },
        ],
      },
    });

    const mountedMeeting = await mountMeeting();
    mounted = mountedMeeting.app;

    await waitForMeetingReady(mountedMeeting.target);
    await waitForCondition(async () => {
      const session = await db.sessions.toCollection().first();
      expect(session?.id).toBeDefined();
    });
    const startedSession = await db.sessions.toCollection().first();
    await setSessionMode(Number(startedSession?.id), 'roster');
    await waitForCondition(async () => {
      const session = await db.sessions.toCollection().first();
      expect(session?.mode).toBe('roster');
    });

    await mock.playEvents();
    await waitForCondition(async () => {
      const session = await db.sessions.toCollection().first();
      expect(session?.mode).toBe('roster');

      const currentlyIgnored = (session?.derivedRows ?? []).filter(
        (row) =>
          row.isCurrentlyPresent &&
          (row.matchStatus === 'unmatched' || row.matchStatus === 'guest')
      );
      expect(currentlyIgnored).toHaveLength(1);
      expect(currentlyIgnored[0]?.zoomName).toBe('Another Guest');
      expect(mountedMeeting.target.textContent).toContain('忽');
      expect(mountedMeeting.target.textContent).toContain('1 忽');
    });
  });

  it('replays a sliced recording fixture step-by-step', async () => {
    const recording = (await mock.loadRecording(
      './fixtures/meeting-replay-admit.json'
    )) as RecordedSession;
    mock.loadInlineRecording(
      createInlineRecording({
        sessionId: `${recording.sessionId}-step`,
        events: recording.events.slice(0, 2),
        metadata: recording.metadata,
      })
    );
    await mock.setupMock({
      responses: {
        getMeetingParticipants: [{ participants: [] }, { participants: [] }],
        getWaitingRoomParticipants: [
          { participants: [] },
          {
            participants: [
              {
                participantUUID: 'participant-mason',
                screenName: 'Mason Lee',
                role: 'attendee',
              },
            ],
          },
        ],
      },
    });

    const mountedMeeting = await mountMeeting();
    mounted = mountedMeeting.app;

    await waitForMeetingReady(mountedMeeting.target);

    await mock.fireNextEvent();
    await flushUi();
    await mock.fireNextEvent();
    await waitForCondition(async () => {
      const session = await db.sessions.toCollection().first();
      expect(session?.latestRoster[0]).toMatchObject({
        participantUUID: 'participant-mason',
        location: 'waiting-room',
      });
    });
  });

  it('replays a recorded direct join and leave flow from captured Zoom events', async () => {
    await mock.loadRecording(
      './zoomsdk-recordings/direct-join-then-leave.json'
    );
    await mock.setupMock();

    const mountedMeeting = await mountMeeting();
    mounted = mountedMeeting.app;

    await waitForMeetingReady(mountedMeeting.target);

    await mock.playEvents();
    await waitForCondition(async () => {
      const session = await db.sessions.toCollection().first();
      const row = session?.derivedRows.find(
        (candidate) => candidate.zoomName === 'Liam Bennett'
      );

      expect(row).toBeDefined();
      expect(row?.isCurrentlyPresent).toBe(false);
      expect(row?.currentStatus).toBe('leftEarly');
      expect(
        (session?.latestRoster ?? []).some(
          (participant) => participant.screenName === 'Liam Bennett'
        )
      ).toBe(false);
    });
  });

  it('replays a recorded leave-then-rejoin flow under the same display name', async () => {
    await mock.loadRecording(
      './zoomsdk-recordings/leave-then-rejoin-same-name-1775009576013.json'
    );
    await mock.setupMock();

    const mountedMeeting = await mountMeeting();
    mounted = mountedMeeting.app;

    await waitForMeetingReady(mountedMeeting.target);

    await mock.playEvents();
    await waitForCondition(async () => {
      const session = await db.sessions.toCollection().first();
      const rows = (session?.derivedRows ?? []).filter(
        (candidate) => candidate.zoomName === 'Lucas Young'
      );

      expect(rows).toHaveLength(1);
      expect(rows[0]?.isCurrentlyPresent).toBe(true);
      expect(rows[0]?.currentStatus).toBe('present');
      expect(rows[0]?.participantUUID).toBe(
        'DE5339DC-9474-315D-8048-982F9A6DB25E'
      );
      expect(rows[0]?.absenceCount).toBeGreaterThanOrEqual(1);
    });
  });

  it('replays a recorded waiting-room admit transition with same-timestamp events', async () => {
    await mock.loadRecording(
      './zoomsdk-recordings/waiting-room-leave-plus-join-1775010058492.json'
    );
    await mock.setupMock();

    const mountedMeeting = await mountMeeting();
    mounted = mountedMeeting.app;

    await waitForMeetingReady(mountedMeeting.target);

    await mock.playEvents();
    await waitForCondition(async () => {
      const session = await db.sessions.toCollection().first();
      const row = session?.derivedRows.find(
        (candidate) => candidate.zoomName === '赵美玲'
      );

      expect(row).toBeDefined();
      expect(row?.isCurrentlyPresent).toBe(true);
      expect(row?.currentLocation).toBe('meeting');
      expect(
        (session?.latestRoster ?? []).find(
          (participant) => participant.screenName === '赵美玲'
        )
      ).toMatchObject({
        screenName: '赵美玲',
        location: 'meeting',
      });
    });
  });

  it('replays a recorded move-to-waiting-room transition', async () => {
    await mock.loadRecording(
      './zoomsdk-recordings/move-to-waiting-room-1775010517314.json'
    );
    await mock.setupMock();

    const mountedMeeting = await mountMeeting();
    mounted = mountedMeeting.app;

    await waitForMeetingReady(mountedMeeting.target);

    await mock.playEvents();
    await waitForCondition(async () => {
      const session = await db.sessions.toCollection().first();
      const rosterParticipant = (session?.latestRoster ?? []).find(
        (participant) => participant.screenName === 'Mason Lee'
      );
      const row = session?.derivedRows.find(
        (candidate) => candidate.zoomName === 'Mason Lee'
      );

      expect(rosterParticipant).toMatchObject({
        screenName: 'Mason Lee',
        location: 'waiting-room',
      });
      expect(row).toBeDefined();
      expect(row?.currentLocation).toBe('waiting-room');
    });
  });

  it('replays a recorded near-simultaneous join burst', async () => {
    await mock.loadRecording(
      './zoomsdk-recordings/two-joins-near-same-time-1775009780982.json'
    );
    await mock.setupMock();

    const mountedMeeting = await mountMeeting();
    mounted = mountedMeeting.app;

    await waitForMeetingReady(mountedMeeting.target);

    await mock.playEvents();
    await waitForCondition(async () => {
      const session = await db.sessions.toCollection().first();
      const rows = (session?.derivedRows ?? []).filter(
        (candidate) =>
          candidate.zoomName === '刘志远' || candidate.zoomName === '赵美玲'
      );

      expect(rows).toHaveLength(2);
      expect(rows.every((row) => row.isCurrentlyPresent)).toBe(true);
    });
  });

  it('drops the recorded guest from current ignored rows after they leave', async () => {
    await seedRosterForRosterMode();
    await mock.loadRecording(
      './zoomsdk-recordings/unmatched-guest-joins-leaves-1775010197531.json'
    );
    await mock.setupMock();

    const mountedMeeting = await mountMeeting();
    mounted = mountedMeeting.app;

    await waitForMeetingReady(mountedMeeting.target);
    await waitForCondition(async () => {
      const session = await db.sessions.toCollection().first();
      expect(session?.id).toBeDefined();
    });

    const startedSession = await db.sessions.toCollection().first();
    await setSessionMode(Number(startedSession?.id), 'roster');

    await waitForCondition(async () => {
      const session = await db.sessions.toCollection().first();
      expect(session?.mode).toBe('roster');
    });

    await mock.playEvents();
    await waitForCondition(async () => {
      const session = await db.sessions.toCollection().first();
      const guestRow = session?.derivedRows.find(
        (candidate) => candidate.zoomName === 'Random Guest'
      );
      const currentlyIgnored = (session?.derivedRows ?? []).filter(
        (row) =>
          row.isCurrentlyPresent &&
          (row.matchStatus === 'unmatched' || row.matchStatus === 'guest')
      );

      expect(guestRow).toBeDefined();
      expect(guestRow?.isCurrentlyPresent).toBe(false);
      expect(
        currentlyIgnored.some((row) => row.zoomName === 'Random Guest')
      ).toBe(false);
    });
  });

  it('keeps duplicate display names as separate rows during recorded replay', async () => {
    await mock.loadRecording(
      './zoomsdk-recordings/duplicate-display-names-1775010675841.json'
    );
    await mock.setupMock();

    const mountedMeeting = await mountMeeting();
    mounted = mountedMeeting.app;

    await waitForMeetingReady(mountedMeeting.target);

    await mock.playEvents();
    await waitForCondition(async () => {
      const session = await db.sessions.toCollection().first();
      const rows = (session?.derivedRows ?? []).filter(
        (candidate) => candidate.zoomName === '刘志远'
      );
      const participantIds = new Set(
        rows.map((row) => row.sessionParticipantId).filter(Boolean)
      );

      expect(rows).toHaveLength(2);
      expect(participantIds.size).toBe(2);
      expect(rows.every((row) => row.isCurrentlyPresent)).toBe(true);
    });
  });

  it('ends the active session when a recorded meeting-ended event is replayed', async () => {
    await mock.loadRecording(
      './zoomsdk-recordings/meeting-end-with-active-participants-1775012457780.json'
    );
    await mock.setupMock();

    const mountedMeeting = await mountMeeting();
    mounted = mountedMeeting.app;

    await waitForMeetingReady(mountedMeeting.target);

    await mock.playEvents();
    await waitForCondition(async () => {
      const session = await db.sessions.toCollection().first();

      expect(session).toBeDefined();
      expect(session?.isActive).toBe(false);
      expect(session?.endedAt).toBeDefined();
    });
  });

  it('refreshes breakout membership after a change and retries a failed read within the parent session', async () => {
    mock.loadInlineRecording(createInlineRecording({ sessionId: 'breakout-test', events: [] }));
    const participant = {
      participantUUID: 'stable-uuid',
      participantId: '1',
      screenName: 'Breakout Participant',
      role: 'attendee' as const,
    };
    await mock.setupMock({
      responses: {
        getMeetingUUID: { meetingUUID: 'parent' },
        getMeetingParticipants: { participants: [participant] },
      },
    });
    const { app, target } = await mountMeeting();
    mounted = app;
    await waitForMeetingReady(target);
    zoomSdkWrapper.startRecording('breakout-test');
    mock.setMockResponses({
      getMeetingUUID: { meetingUUID: 'active-room-uuid', parentUUID: 'parent' },
      getMeetingParticipants: { participants: [{ ...participant, participantId: '42' }] },
      getBreakoutRoomList: ({ callCount }) => {
        if (callCount === 0) throw new Error('Temporary read failure');
        return { state: 'open', rooms: [{
          breakoutRoomId: 'configured-room-id',
          name: 'Room One',
          participants: [{ participantId: 42, participantUUID: 'stable-uuid', displayName: participant.screenName, participantStatus: 'joined' }],
        }] };
      },
    });
    const timestamp = Date.now();
    await mock.fireSpecificEvent({
      type: 'onBreakoutRoomChange', timestamp,
      data: { timestamp: timestamp / 1000, action: 'join', breakoutRoomUUID: 'active-room-uuid' },
    });
    await mock.fireSpecificEvent({
      type: 'onParticipantChange', timestamp,
      data: { timestamp: timestamp / 1000, participants: [{ ...participant, status: 'leave' }] },
    });
    await waitForCondition(async () => {
      const session = await db.sessions.toCollection().first();
      expect(session?.breakoutObservations?.at(-1)?.state).toBe('unavailable');
    });
    await waitForCondition(async () => {
      const sessions = await db.sessions.toArray();
      expect(sessions).toHaveLength(1);
      expect(sessions[0].meetingUUID).toBe('parent');
      expect(sessions[0].breakoutObservations?.at(-1)?.rooms[0]?.id).toBe('configured-room-id');
      expect(sessions[0].derivedRows).toMatchObject([{
        zoomName: participant.screenName, currentLocation: 'breakout-room',
        isCurrentlyPresent: true, absenceCount: 0,
      }]);
    });
    const recording = zoomSdkWrapper.stopRecording();
    expect(recording?.timeline).toEqual(expect.arrayContaining([
      expect.objectContaining({ type: 'onBreakoutRoomChange', category: 'sdk_event' }),
      expect.objectContaining({ type: 'getBreakoutRoomList', category: 'sdk_call' }),
    ]));
  }, 10000);

  it('keeps unmatched Zoom names and distinct guest badges in live and history roster rows', async () => {
    await seedRosterForRosterMode();
    localStorage.setItem('attendflow.liveColumns.v1', JSON.stringify(['status']));
    const { id, startedAt } = await startNewSession({});
    const participants = ['Unmatched attendee', 'Named visitor'].map((screenName, index) => ({
      participantUUID: `uuid-${index}`, screenName, screenNamePinyin: screenName,
      role: 'attendee', location: 'meeting' as const,
    }));
    const session = await appendSessionEvents({
      sessionId: id!,
      latestRoster: participants,
      events: participants.map((participant) => ({
        type: 'join', participant, timestamp: startedAt, id: participant.participantUUID,
      })),
    });
    const guest = session!.derivedRows.find((row) => row.zoomName === 'Named visitor')!;
    const roster = await markSessionParticipantAsGuest({ sessionId: id!, sessionParticipantId: guest.sessionParticipantId! });
    expect(computeAttendanceSummary(roster.derivedRows, 'roster')).toMatchObject({ total: 1, ignored: 2 });

    const target = document.createElement('div');
    document.body.append(target);
    mounted = mount(AttendanceStatusSubview, { target });
    await waitForCondition(() => {
      expect(target.querySelector('.status-chip-list')).toBeNull();
      expect(target.querySelector('td.sticky-name [aria-label="未匹配"]')?.parentElement?.textContent)
        .toContain('Unmatched attendee');
      expect(target.querySelector('td.sticky-name [aria-label="来宾"]')?.parentElement?.textContent)
        .toContain('Named visitor');
    });
    await unmount(mounted);
    const ended = await finalizeSession(id!);
    uiLanguage.set('en');
    mounted = mount(SessionAttendanceTable, { target, props: { session: ended, mode: 'roster' } });
    await waitForCondition(() => {
      expect(target.querySelector('.name-cell-primary [aria-label="Unmatched"]')?.parentElement?.textContent)
        .toContain('Unmatched attendee');
      expect(target.querySelector('.name-cell-primary [aria-label="Guest"]')?.parentElement?.textContent)
        .toContain('Named visitor');
    });
  });

  it('captures a manual snapshot using recorded participant responses', async () => {
    await mock.loadRecording(
      './zoomsdk-recordings/manual-snapshot-during-meeting-1775011081473.json'
    );
    await mock.setupMock();

    const mountedMeeting = await mountMeeting();
    mounted = mountedMeeting.app;

    await waitForMeetingReady(mountedMeeting.target);
    await waitForCondition(async () => {
      const session = await db.sessions.toCollection().first();
      expect(session?.id).toBeDefined();
      expect(session?.isActive).toBe(true);
    });

    await takeManualSnapshotAction();
    await waitForCondition(async () => {
      const session = await db.sessions.toCollection().first();
      const snapshot = session?.manualSnapshots.at(-1);

      expect(snapshot).toBeDefined();
      expect(snapshot?.participants).toHaveLength(8);
      expect(
        snapshot?.participants.some((p) => p.screenName === 'Random Guest')
      ).toBe(true);
      expect(snapshot?.participants.some((p) => p.screenName === 'Admin')).toBe(
        true
      );
    });
  });
});
