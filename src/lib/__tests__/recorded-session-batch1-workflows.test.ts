import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../database/db';
import {
  captureManualSnapshot,
  ensureDefaultProfile,
  replaceLatestRoster,
  setSessionMode,
  startNewSession,
} from '../repository';
import {
  describeRecordingForReplay,
  deriveMockResponsesFromRecording,
} from './recording-fixture';
import {
  asSequentialResponses,
  buildRosterSnapshot,
  clearDatabase,
  loadRecordedSession,
  responseAt,
  seedRosterPeople,
} from './recording-test-helpers';
import type { ZoomSdkMockResponses } from '../zoom-sdk-wrapper';

async function createSessionFromRecording(fileName: string) {
  const recording = loadRecordedSession(fileName, 'zoomsdk-recordings-1');
  const responses = deriveMockResponsesFromRecording(recording);
  const meetingSnapshots = asSequentialResponses(
    responses.getMeetingParticipants
  );
  const waitingRoomSnapshots = asSequentialResponses(
    responses.getWaitingRoomParticipants
  );
  const session = await startNewSession({
    meetingId: String(recording.metadata.meetingId ?? ''),
    meetingTopic: String(recording.metadata.meetingTopic ?? ''),
    meetingUUID: String(recording.metadata.meetingUUID ?? ''),
  });

  return {
    recording,
    meetingSnapshots,
    waitingRoomSnapshots,
    sessionId: Number(session.id),
  };
}

async function applySnapshotAtIndex(args: {
  sessionId: number;
  meetingSnapshots: ZoomSdkMockResponses['getMeetingParticipants'][];
  waitingRoomSnapshots: ZoomSdkMockResponses['getWaitingRoomParticipants'][];
  index: number;
}) {
  await replaceLatestRoster(
    args.sessionId,
    buildRosterSnapshot({
      meeting: responseAt<ZoomSdkMockResponses['getMeetingParticipants']>(
        args.meetingSnapshots,
        args.index
      ),
      waitingRoom: responseAt<
        ZoomSdkMockResponses['getWaitingRoomParticipants']
      >(args.waitingRoomSnapshots, args.index),
    })
  );
}

async function applyAllSnapshots(args: {
  sessionId: number;
  meetingSnapshots: ZoomSdkMockResponses['getMeetingParticipants'][];
  waitingRoomSnapshots: ZoomSdkMockResponses['getWaitingRoomParticipants'][];
}) {
  const totalSnapshots = Math.max(
    args.meetingSnapshots.length,
    args.waitingRoomSnapshots.length
  );

  for (let index = 0; index < totalSnapshots; index += 1) {
    await applySnapshotAtIndex({
      sessionId: args.sessionId,
      meetingSnapshots: args.meetingSnapshots,
      waitingRoomSnapshots: args.waitingRoomSnapshots,
      index,
    });
  }
}

describe('recorded polling workflows from zoomsdk-recordings-1', () => {
  beforeEach(async () => {
    localStorage.clear();
    await clearDatabase();
    await ensureDefaultProfile();
  });

  afterEach(async () => {
    await clearDatabase();
  });

  it('keeps duplicate polling identities separate when one duplicate later renames', async () => {
    const { recording, meetingSnapshots, waitingRoomSnapshots, sessionId } =
      await createSessionFromRecording(
        'duplicate-name-then-rename-1775068283025.json'
      );

    expect(describeRecordingForReplay(recording)).toMatchObject({
      hasSdkEvents: false,
      hasSnapshotPolling: true,
    });

    await applyAllSnapshots({
      sessionId,
      meetingSnapshots,
      waitingRoomSnapshots,
    });
    const stored = await db.sessions.get(sessionId);
    const renamedParticipant = stored?.sessionParticipants.find((participant) =>
      participant.participantUUIDs.includes(
        '0241AD69-0EA1-91E8-FE52-54CB3DC68D5F'
      )
    );

    expect(stored?.sessionParticipants).toHaveLength(3);
    expect(stored?.nameChangeEvents).toHaveLength(1);
    expect(renamedParticipant?.screenNames).toEqual(
      expect.arrayContaining(['赵美玲', '赵美玲12345'])
    );
    expect(
      (stored?.latestRoster ?? []).some(
        (participant) =>
          participant.participantUUID ===
            '0241AD69-0EA1-91E8-FE52-54CB3DC68D5F' &&
          participant.screenName === '赵美玲12345'
      )
    ).toBe(true);
  });

  it('tracks a same-person rename in the meeting roster without creating a second attendee', async () => {
    const { meetingSnapshots, waitingRoomSnapshots, sessionId } =
      await createSessionFromRecording(
        'same-person-different-zoom-name-while-present-1775074147973.json'
      );

    await applyAllSnapshots({
      sessionId,
      meetingSnapshots,
      waitingRoomSnapshots,
    });
    const stored = await db.sessions.get(sessionId);
    const participant = stored?.sessionParticipants.find((candidate) =>
      candidate.participantUUIDs.includes(
        '44A5B5C1-2151-292E-51D1-9F7D2EAEB2FC'
      )
    );

    expect(stored?.nameChangeEvents).toHaveLength(1);
    expect(stored?.sessionParticipants).toHaveLength(2);
    expect(participant?.screenNames).toEqual(
      expect.arrayContaining(['Lucas Yew', 'Lucas Young'])
    );
    expect(participant?.currentScreenName).toBe('Lucas Young');
  });

  it('keeps a waiting-room participant in place while their polling name changes', async () => {
    const { meetingSnapshots, waitingRoomSnapshots, sessionId } =
      await createSessionFromRecording(
        'waiting-room-rename-1775069714314.json'
      );

    await applyAllSnapshots({
      sessionId,
      meetingSnapshots,
      waitingRoomSnapshots,
    });
    const stored = await db.sessions.get(sessionId);
    const participant = stored?.sessionParticipants.find((candidate) =>
      candidate.participantUUIDs.includes(
        'B76A058B-2786-9029-B7FC-F64658CE0369'
      )
    );

    expect(stored?.nameChangeEvents).toHaveLength(1);
    expect(participant?.currentLocation).toBe('waiting-room');
    expect(participant?.currentScreenName).toBe('赵美玲233');
    expect(
      (stored?.latestRoster ?? []).find(
        (candidate) =>
          candidate.participantUUID === 'B76A058B-2786-9029-B7FC-F64658CE0369'
      )
    ).toMatchObject({
      location: 'waiting-room',
      screenName: '赵美玲233',
    });
  });

  it('captures manual snapshots that include both meeting and waiting-room participants', async () => {
    const { meetingSnapshots, waitingRoomSnapshots, sessionId } =
      await createSessionFromRecording(
        'manual-snapshot-with-waiting-room-1775074655659.json'
      );

    await applySnapshotAtIndex({
      sessionId,
      meetingSnapshots,
      waitingRoomSnapshots,
      index: 0,
    });
    const snapshot = await captureManualSnapshot(
      sessionId,
      buildRosterSnapshot({
        meeting: responseAt(meetingSnapshots, meetingSnapshots.length - 1),
        waitingRoom: responseAt(
          waitingRoomSnapshots,
          waitingRoomSnapshots.length - 1
        ),
      })
    );
    const stored = await db.sessions.get(sessionId);

    expect(snapshot.participants).toHaveLength(4);
    expect(
      snapshot.participants.filter(
        (participant) => participant.location === 'waiting-room'
      )
    ).toHaveLength(2);
    expect(
      snapshot.participants.some(
        (participant) => participant.screenName === 'Liam Bennett'
      )
    ).toBe(true);
    expect(stored?.manualSnapshots).toHaveLength(1);
  });

  it('treats an unrostered host as ignored in roster mode snapshots', async () => {
    await seedRosterPeople([
      {
        personId: 1,
        canonicalName: 'Someone Else',
      },
    ]);
    const { meetingSnapshots, waitingRoomSnapshots, sessionId } =
      await createSessionFromRecording('host-not-in-roster-1775073255719.json');

    await setSessionMode(sessionId, 'roster');
    await applyAllSnapshots({
      sessionId,
      meetingSnapshots,
      waitingRoomSnapshots,
    });
    const stored = await db.sessions.get(sessionId);
    const adminRow = stored?.derivedRows.find(
      (row) => row.zoomName === 'Admin'
    );

    expect(adminRow?.matchStatus).toBe('unmatched');
    expect(adminRow?.isCurrentlyPresent).toBe(true);
    expect(adminRow?.currentStatus).toBe('present');
  });

  it('keeps duplicate names distinct inside a larger polling snapshot', async () => {
    const { meetingSnapshots, waitingRoomSnapshots, sessionId } =
      await createSessionFromRecording(
        'many-participants-with-one-duplicate-name-1775084609281.json'
      );

    await applyAllSnapshots({
      sessionId,
      meetingSnapshots,
      waitingRoomSnapshots,
    });
    const stored = await db.sessions.get(sessionId);
    const duplicateRows = (stored?.derivedRows ?? []).filter(
      (row) => row.zoomName === 'Mason Lee'
    );
    const participantUUIDs = new Set(
      duplicateRows.map((row) => row.participantUUID).filter(Boolean)
    );

    expect(duplicateRows).toHaveLength(2);
    expect(participantUUIDs.size).toBe(2);
    expect(stored?.latestRoster).toHaveLength(9);
  });
});
