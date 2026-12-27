import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../database/db';
import { buildBreakoutRounds, isBreakoutListClosed, normalizeBreakoutRooms } from './breakout-attendance';
import type { BreakoutObservation, BreakoutRoom, SessionEvent, ZoomParticipantRecord } from './models';
import { appendSessionEvents, buildSessionExportArtifactsForTest, finalizeSession, startNewSession } from './repository';

const time = (minute: number) => `2026-01-01T00:${String(minute).padStart(2, '0')}:00.000Z`;
const person: ZoomParticipantRecord = {
  participantUUID: 'stable-uuid', screenName: 'Zoom name', screenNamePinyin: 'Zoom name',
  role: 'participant', location: 'meeting',
};
const room = (status: 'assigned' | 'joined'): BreakoutRoom => ({
  id: 'configured-id', name: 'Room A',
  members: [{ displayName: person.screenName, participantUUID: person.participantUUID, status }],
});
const observation = (minute: number, state: BreakoutObservation['state'], rooms: BreakoutRoom[] = []): BreakoutObservation => ({
  timestamp: time(minute), state, rooms, meetingUUID: 'parent-meeting',
});
const event = (minute: number, type: SessionEvent['type']): SessionEvent => ({
  timestamp: time(minute), id: `${minute}-${type}`, type, participant: person,
});

describe('breakout attendance persistence', () => {
  let sessionId: number;

  beforeEach(async () => {
    await db.sessions.clear();
    sessionId = (await startNewSession({ meetingUUID: 'parent-meeting', startedAt: time(0) })).id!;
  });

  it('keeps attendance and identity through leave/join signals and exports separate rounds', async () => {
    await appendSessionEvents({ sessionId, events: [event(0, 'join')], latestRoster: [person] });
    await appendSessionEvents({
      sessionId, events: [], latestRoster: [person], breakout: observation(1, 'open', [room('assigned')]),
    });
    await appendSessionEvents({
      sessionId, events: [event(2, 'leave')], latestRoster: [], breakout: observation(2, 'open', [room('joined')]),
    });
    const inside = await appendSessionEvents({
      sessionId, events: [event(3, 'join')], latestRoster: [person],
      breakout: { ...observation(3, 'open', [room('joined')]), meetingUUID: 'room-meeting-uuid', parentUUID: 'parent-meeting' },
    });
    expect(inside?.derivedRows).toMatchObject([{ currentLocation: 'breakout-room', isCurrentlyPresent: true, absenceCount: 0 }]);
    expect(inside?.meetingUUID).toBe('parent-meeting');
    expect(inside?.sessionParticipants).toHaveLength(1);
    await appendSessionEvents({
      sessionId, events: [event(4, 'leave'), event(4, 'join')], latestRoster: [person], breakout: observation(4, 'closed'),
    });
    await appendSessionEvents({
      sessionId, events: [], latestRoster: [], breakout: observation(5, 'open', [room('joined')]),
    });
    const ended = await finalizeSession(sessionId, time(6));
    expect(ended.derivedRows).toMatchObject([{ absenceCount: 0, totalPresenceMinutes: 6 }]);
    const rounds = buildBreakoutRounds(ended.breakoutObservations!, ended.endedAt);
    expect(rounds.map((round) => round.entries.map((entry) => [entry.status, entry.startedAt, entry.endedAt]))).toEqual([
      [['assigned', time(1), time(2)], ['joined', time(2), time(4)]],
      [['joined', time(5), time(6)]],
    ]);
    const artifacts = buildSessionExportArtifactsForTest(ended, {
      includeJson: true, includeSummaryCsv: true, includeSnapshotCsv: false,
    });
    expect(JSON.parse(artifacts[0].content).session.breakoutObservations).toEqual(ended.breakoutObservations);
    const csv = artifacts.find((artifact) => artifact.filename.includes('breakout-rooms'));
    expect(csv?.content).toContain('configured-id');
    expect(csv?.content).toContain('120');
    expect(csv?.content).not.toContain('room-meeting-uuid');
  });

  it('excludes assigned-only membership and unavailable intervals from confirmed presence', async () => {
    await appendSessionEvents({ sessionId, events: [event(0, 'join')], latestRoster: [person] });
    const assigned = await appendSessionEvents({
      sessionId, events: [event(1, 'leave')], latestRoster: [], breakout: observation(1, 'open', [room('assigned')]),
    });
    expect(assigned?.derivedRows).toMatchObject([{
      currentLocation: 'unknown', totalPresenceMinutes: 1, isCurrentlyPresent: false, absenceCount: 0,
    }]);
    await appendSessionEvents({
      sessionId, events: [], latestRoster: [], breakout: observation(2, 'open', [room('joined')]),
    });
    await appendSessionEvents({
      sessionId, events: [], latestRoster: [], breakout: observation(3, 'unavailable'),
    });
    const recovered = await appendSessionEvents({
      sessionId, events: [], latestRoster: [], breakout: observation(5, 'open', [room('joined')]),
    });
    expect(recovered?.derivedRows).toMatchObject([{ isCurrentlyPresent: true, absenceCount: 0 }]);
    const ended = await finalizeSession(sessionId, time(6));
    expect(ended.derivedRows[0].totalPresenceMinutes).toBe(3);
    expect(buildBreakoutRounds(ended.breakoutObservations!, ended.endedAt)[0].entries)
      .toContainEqual(expect.objectContaining({ status: 'unknown', startedAt: time(3), endedAt: time(5) }));
  });

  it('preserves confirmed departures outside a breakout round', async () => {
    await appendSessionEvents({ sessionId, events: [event(0, 'join')], latestRoster: [person] });
    const left = await appendSessionEvents({
      sessionId, events: [event(1, 'leave')], latestRoster: [], breakout: observation(1, 'closed'),
    });
    expect(left?.derivedRows).toMatchObject([{ currentStatus: 'leftEarly', absenceCount: 1 }]);
  });

  it.each(['open', 'closed'] as const)('confirms an unresolved departure from a complete %s snapshot', async (state) => {
    const emptyRoom = { ...room('assigned'), members: [] };
    await appendSessionEvents({ sessionId, events: [event(0, 'join')], latestRoster: [person] });
    const unknown = await appendSessionEvents({
      sessionId, events: [event(1, 'leave')], latestRoster: [], breakout: observation(1, 'open', [emptyRoom]),
    });
    expect(unknown?.latestRoster).toEqual([]);
    expect(unknown?.derivedRows).toMatchObject([{
      currentLocation: 'unknown', isCurrentlyPresent: false, absenceCount: 0,
    }]);
    const incomplete = await appendSessionEvents({
      sessionId, events: [], latestRoster: [],
      breakout: observation(2, 'open', [{ ...emptyRoom, members: undefined }]),
    });
    expect(incomplete?.derivedRows[0].currentLocation).toBe('unknown');
    const complete = await appendSessionEvents({
      sessionId, events: [], latestRoster: [],
      breakout: observation(3, state, state === 'open' ? [emptyRoom] : []),
    });
    expect(complete?.derivedRows).toMatchObject([{
      currentStatus: 'leftEarly', isCurrentlyPresent: false, totalPresenceMinutes: 1, absenceCount: 1,
    }]);
    const again = await appendSessionEvents({
      sessionId, events: [], latestRoster: [],
      breakout: observation(4, state, state === 'open' ? [emptyRoom] : []),
    });
    expect(again?.movementEvents.map((movement) => movement.type)).toEqual(['join', 'presenceUnknown', 'leave']);
    expect(again?.derivedRows[0].currentLocation).toBeUndefined();
  });

  it('resolves an unknown participant who returns to main without counting a departure', async () => {
    const emptyRoom = { ...room('assigned'), members: [] };
    await appendSessionEvents({ sessionId, events: [event(0, 'join')], latestRoster: [person] });
    await appendSessionEvents({
      sessionId, events: [event(1, 'leave')], latestRoster: [], breakout: observation(1, 'open', [emptyRoom]),
    });
    const recovered = await appendSessionEvents({
      sessionId, events: [event(3, 'leave')], latestRoster: [person], breakout: observation(3, 'closed'),
    });
    expect(recovered?.derivedRows).toMatchObject([{
      participantUUID: person.participantUUID, currentLocation: 'meeting',
      isCurrentlyPresent: true, absenceCount: 0,
    }]);
    const ended = await finalizeSession(sessionId, time(4));
    expect(ended.sessionParticipants).toHaveLength(1);
    expect(ended.derivedRows[0].totalPresenceMinutes).toBe(2);
  });

  it('distinguishes an unavailable room membership list from an empty list', () => {
    const rooms = normalizeBreakoutRooms({ state: 'open', rooms: [
      { breakoutRoomId: 'a', name: 'Hidden' },
      { breakoutRoomId: 'b', name: 'Empty', participants: [] },
    ] });
    expect(rooms[0].members).toBeUndefined();
    expect(rooms[1].members).toEqual([]);
    expect(isBreakoutListClosed({ code: 10092 })).toBe(true);
    expect(isBreakoutListClosed({ code: 403 })).toBe(false);
  });

  it('records an unknown room interval when capture begins inside a breakout with no room list', () => {
    const rounds = buildBreakoutRounds([
      { ...observation(1, 'unavailable'), meetingUUID: 'active-room', parentUUID: 'parent-meeting' },
      observation(3, 'closed'),
    ]);
    expect(rounds).toMatchObject([{
      startedAt: time(1), endedAt: time(3), entries: [
        { status: 'unknown', startedAt: time(1), endedAt: time(3) },
      ],
    }]);
  });
});
