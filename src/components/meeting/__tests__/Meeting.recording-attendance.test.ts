import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../../../database/db';
import { setSessionMode } from '../../../lib/repository';
import {
  seedAliasMappings,
  seedRosterPeople,
} from '../../../lib/__tests__/recording-test-helpers';
import { ZoomSdkMock } from '../../../lib/__tests__/zoom-sdk-mock';
import {
  mountMeetingComponent,
  type MountedMeeting,
  resetMeetingTestState,
  seedDefaultRosterMember,
  teardownMeetingTestState,
  waitForCondition,
  waitForMeetingReady,
} from './meeting-test-helpers';

async function setStartedSessionToRosterMode() {
  await waitForCondition(async () => {
    const session = await db.sessions.toCollection().first();
    expect(session?.id).toBeDefined();
  });

  const session = await db.sessions.toCollection().first();
  await setSessionMode(Number(session?.id), 'roster');

  await waitForCondition(async () => {
    const stored = await db.sessions.toCollection().first();
    expect(stored?.mode).toBe('roster');
  });
}

describe('Meeting replay integration from zoomsdk-recordings-1', () => {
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

  it('keeps a direct join active when the captured attendee stays in the meeting', async () => {
    await mock.loadRecording(
      './zoomsdk-recordings-1/direct-join-stays-1775069035231.json'
    );
    await mock.setupMock();

    const mountedMeeting = await mountMeetingComponent();
    mounted = mountedMeeting.app;
    await waitForMeetingReady(mountedMeeting.target);

    await mock.playEvents();
    await waitForCondition(async () => {
      const session = await db.sessions.toCollection().first();
      const row = session?.derivedRows.find(
        (candidate) => candidate.participantUUID === 'A15D4D81-716D-55BD-3985-EB606EBB895D'
      );

      expect(row).toMatchObject({
        zoomName: 'Lucas Young',
        isCurrentlyPresent: true,
        currentStatus: 'present',
      });
      expect(
        (session?.latestRoster ?? []).some(
          (participant) =>
            participant.participantUUID === 'A15D4D81-716D-55BD-3985-EB606EBB895D' &&
            participant.location === 'meeting'
        )
      ).toBe(true);
    });
  });

  it('preserves all three attendees from a same-second join burst', async () => {
    await mock.loadRecording(
      './zoomsdk-recordings-1/three-joins-near-same-time-1775069123713.json'
    );
    await mock.setupMock();

    const mountedMeeting = await mountMeetingComponent();
    mounted = mountedMeeting.app;
    await waitForMeetingReady(mountedMeeting.target);

    await mock.playEvents();
    await waitForCondition(async () => {
      const session = await db.sessions.toCollection().first();
      const liveRows = (session?.derivedRows ?? []).filter(
        (row) => row.isCurrentlyPresent && row.role !== 'host'
      );

      expect(liveRows).toHaveLength(3);
      expect(liveRows.map((row) => row.participantUUID).sort()).toEqual(
        [
          '0C337224-7B92-0155-660A-2F4D9BA2EC66',
          'A4E1A33C-997E-0353-9F29-B853C58C2095',
          '69926718-7A11-9899-CBD4-F0158C04A730',
        ].sort()
      );
    });
  });

  it(
    'brings a participant back from waiting room into the meeting in the same replay',
    async () => {
      await mock.loadRecording(
        './zoomsdk-recordings-1/meeting-to-waiting-room-to-meeting-1775069616835.json'
      );
      await mock.setupMock();

      const mountedMeeting = await mountMeetingComponent();
      mounted = mountedMeeting.app;
      await waitForMeetingReady(mountedMeeting.target);

      await mock.playEvents();
      await waitForCondition(async () => {
        const session = await db.sessions.toCollection().first();
        const row = session?.derivedRows.find(
          (candidate) => candidate.participantUUID === 'B76A058B-2786-9029-B7FC-F64658CE0369'
        );

        expect(row?.isCurrentlyPresent).toBe(true);
        expect(row?.currentLocation).toBe('meeting');
        expect(row?.absenceCount).toBeGreaterThanOrEqual(1);
        expect(
          (session?.latestRoster ?? []).find(
            (participant) =>
              participant.participantUUID === 'B76A058B-2786-9029-B7FC-F64658CE0369'
          )
        ).toMatchObject({
          location: 'meeting',
        });
      });
    }
  );

  it('admits a burst of waiting-room participants without dropping anyone', async () => {
    await mock.loadRecording(
      './zoomsdk-recordings-1/waiting-room-multiple-admit-burst-1775069449381.json'
    );
    await mock.setupMock();

    const mountedMeeting = await mountMeetingComponent();
    mounted = mountedMeeting.app;
    await waitForMeetingReady(mountedMeeting.target);

    await mock.playEvents();
    await waitForCondition(async () => {
      const session = await db.sessions.toCollection().first();
      const attendeeRows = (session?.derivedRows ?? []).filter(
        (row) => row.role !== 'host'
      );

      expect(attendeeRows).toHaveLength(3);
      expect(attendeeRows.every((row) => row.isCurrentlyPresent)).toBe(true);
      expect(attendeeRows.every((row) => row.currentLocation === 'meeting')).toBe(
        true
      );
    });
  });

  it(
    'separates matched and ignored attendees when a guest joins with a rostered person',
    async () => {
      await seedRosterPeople([
        {
          personId: 1,
          canonicalName: '赵美玲',
        },
      ]);
      await mock.loadRecording(
        './zoomsdk-recordings-1/guest-and-matched-same-time-1775073438144.json'
      );
      await mock.setupMock();

      const mountedMeeting = await mountMeetingComponent();
      mounted = mountedMeeting.app;
      await waitForMeetingReady(mountedMeeting.target);
      await setStartedSessionToRosterMode();

      await mock.playEvents();
      await waitForCondition(async () => {
        const session = await db.sessions.toCollection().first();
        const matchedRows = (session?.derivedRows ?? []).filter(
          (row) => row.matchStatus === 'matched' || row.matchStatus === 'split'
        );
        const ignoredRows = (session?.derivedRows ?? []).filter(
          (row) =>
            row.isCurrentlyPresent &&
            (row.matchStatus === 'unmatched' || row.matchStatus === 'guest')
        );

        expect(matchedRows).toHaveLength(1);
        expect(matchedRows[0]?.zoomName).toBe('赵美玲');
        expect(ignoredRows.map((row) => row.zoomName)).toEqual(
          expect.arrayContaining(['Admin', 'Random Guest'])
        );
      });
    }
  );

  it('keeps all unmatched guests in the ignored bucket in roster mode', async () => {
    await seedDefaultRosterMember();
    await mock.loadRecording(
      './zoomsdk-recordings-1/multiple-unmatched-guests-1775073332546.json'
    );
    await mock.setupMock();

    const mountedMeeting = await mountMeetingComponent();
    mounted = mountedMeeting.app;
    await waitForMeetingReady(mountedMeeting.target);
    await setStartedSessionToRosterMode();

    await mock.playEvents();
    await waitForCondition(async () => {
      const session = await db.sessions.toCollection().first();
      const ignoredRows = (session?.derivedRows ?? []).filter(
        (row) =>
          row.isCurrentlyPresent &&
          (row.matchStatus === 'unmatched' || row.matchStatus === 'guest')
      );

      expect(ignoredRows).toHaveLength(4);
      expect(ignoredRows.map((row) => row.zoomName).sort()).toEqual(
        ['Admin', 'Another Random Guest', 'Random Guest', '游客'].sort()
      );
    });
  });

  it('matches a rostered participant from captured join and leave events', async () => {
    await seedRosterPeople([
      {
        personId: 1,
        canonicalName: '赵一诺',
      },
    ]);
    await mock.loadRecording(
      './zoomsdk-recordings-1/matched-person-leaves-1775073162871.json'
    );
    await mock.setupMock();

    const mountedMeeting = await mountMeetingComponent();
    mounted = mountedMeeting.app;
    await waitForMeetingReady(mountedMeeting.target);
    await setStartedSessionToRosterMode();

    await mock.playEvents();
    await waitForCondition(async () => {
      const session = await db.sessions.toCollection().first();
      const row = session?.derivedRows.find(
        (candidate) => candidate.participantUUID === '67D90CCC-843A-0A65-7C39-DF7776A2EBF7'
      );

      expect(row?.matchStatus).toBe('matched');
      expect(row?.isCurrentlyPresent).toBe(false);
      expect(row?.currentStatus).toBe('leftEarly');
    });
  });

  it(
    'reuses one matched identity when a participant rejoins under an alias name',
    async () => {
      await seedRosterPeople([
        {
          personId: 1,
          canonicalName: '王晓彤',
        },
      ]);
      await seedAliasMappings([
        {
          zoomName: '王小明',
          personId: 1,
        },
      ]);
      await mock.loadRecording(
        './zoomsdk-recordings-1/same-person-different-zoom-name-rejoin-1775073913925.json'
      );
      await mock.setupMock();

      const mountedMeeting = await mountMeetingComponent();
      mounted = mountedMeeting.app;
      await waitForMeetingReady(mountedMeeting.target);
      await setStartedSessionToRosterMode();

      await mock.playEvents();
      await waitForCondition(async () => {
        const session = await db.sessions.toCollection().first();
        const matchedRows = (session?.derivedRows ?? []).filter(
          (row) => row.personId === 1
        );
        const participantIds = new Set(
          matchedRows.map((row) => row.sessionParticipantId).filter(Boolean)
        );

        expect(matchedRows).toHaveLength(1);
        expect(participantIds.size).toBe(1);
        expect(matchedRows[0]?.isCurrentlyPresent).toBe(true);
        expect(matchedRows[0]?.zoomNames).toEqual(
          expect.arrayContaining(['王晓彤', '王小明'])
        );
      });
    }
  );
});
