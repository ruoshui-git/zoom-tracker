import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount, unmount } from 'svelte';
import Meeting from '../Meeting.svelte';
import { db } from '../../../database/db';
import { userRole } from '../../../stores/zoom';
import { uiLanguage } from '../../../lib/i18n';
import { ensureDefaultProfile, setSessionMode } from '../../../lib/repository';
import { ZoomSdkMock } from '../../../lib/__tests__/zoom-sdk-mock';
import { createInlineRecording } from '../../../lib/__tests__/recording-fixture';
import type { RecordedSession } from '../../../lib/zoom-sdk-wrapper';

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
    if (mounted) {
      unmount(mounted);
      mounted = null;
    }
    vi.useRealTimers();
    mock.teardown();
    userRole.set('');
    document.body.innerHTML = '';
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
        getWaitingRoomParticipants: [{ participants: [] }, { participants: [] }],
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
    expect(mountedMeeting.target.querySelector('.mh-summary-strip')?.textContent).toContain('总计');
  });

  it('preserves duration through same-timestamp waiting-room transitions during replay', async () => {
    await mock.loadRecording('./fixtures/meeting-replay-duration.json');
    await mock.setupMock({
      responses: {
        getMeetingParticipants: [
          { participants: [] },
          { participants: [] },
        ],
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
      expect(mountedMeeting.target.textContent).toContain('不计入');
      expect(mountedMeeting.target.textContent).toContain('1 不计入');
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
    await mock.loadRecording('./zoomsdk-recordings/direct-join-then-leave.json');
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

  it.fails(
    'keeps duplicate display names as separate rows during recorded replay',
    async () => {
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
    }
  );
});
