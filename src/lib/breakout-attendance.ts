import type { BreakoutRoomsResponse } from '@zoom/appssdk';
import type {
  BreakoutObservation,
  BreakoutRoom,
  SessionEvent,
  ZoomParticipantRecord,
} from './models';
import { buildPinyin } from './name-utils';

export function isBreakoutListClosed(error: unknown) {
  if (!error || typeof error !== 'object') return false;
  const value = error as { code?: unknown; errorCode?: unknown; message?: string };
  return Number(value.code ?? value.errorCode) === 10092 ||
    /\b10092\b/.test(value.message ?? '');
}

export function normalizeBreakoutRooms(response: BreakoutRoomsResponse): BreakoutRoom[] {
  return response.rooms.map((room) => ({
    id: room.breakoutRoomId,
    name: room.name,
    members: room.participants
      ?.filter((member) => member.participantUUID &&
        (member.participantStatus === 'joined' || member.participantStatus === 'assigned'))
      .map((member) => ({
        participantUUID: member.participantUUID,
        displayName: member.displayName,
        status: member.participantStatus,
      }))
      .sort((left, right) => left.participantUUID.localeCompare(right.participantUUID)),
  })).sort((left, right) => left.id.localeCompare(right.id));
}

export function breakoutObservationChanged(
  previous: BreakoutObservation | undefined,
  current: BreakoutObservation
) {
  return !previous || previous.state !== current.state ||
    previous.meetingUUID !== current.meetingUUID ||
    previous.parentUUID !== current.parentUUID ||
    JSON.stringify(previous.rooms) !== JSON.stringify(current.rooms);
}

export function lastKnownBreakoutState(observations?: BreakoutObservation[]) {
  return observations?.slice().reverse().find((item) => item.state !== 'unavailable')?.state;
}

export function reconcileBreakoutAttendance(args: {
  observation: BreakoutObservation;
  previous?: BreakoutObservation;
  previousRoster: ZoomParticipantRecord[];
  unresolvedPresence: ZoomParticipantRecord[];
  localRoster?: ZoomParticipantRecord[];
  events: SessionEvent[];
  scopeChanged?: boolean;
  roomsMayBeOpen?: boolean;
}) {
  const { observation, previous, localRoster, previousRoster, scopeChanged } = args;
  const localBreakout = Boolean(observation.parentUUID);
  const roomsActive = observation.state === 'open' || args.roomsMayBeOpen ||
    localBreakout || Boolean(previous?.parentUUID) ||
    scopeChanged;
  if (!roomsActive && localRoster && !args.unresolvedPresence.length) {
    return { roster: localRoster, events: args.events };
  }

  const previousById = new Map(previousRoster.map((person) => [person.participantUUID, person]));
  const unresolvedById = new Map(args.unresolvedPresence.map((person) => [person.participantUUID, person]));
  const roster = new Map((localRoster ?? []).map((person) => [
    person.participantUUID,
    localBreakout && person.location === 'meeting'
      ? { ...person, location: 'breakout-room' as const }
      : person,
  ]));
  for (const room of observation.rooms) {
    for (const member of room.members ?? []) {
      if (member.status !== 'joined') continue;
      if (roster.get(member.participantUUID)?.location === 'waiting-room') continue;
      const known = roster.get(member.participantUUID) ??
        previousById.get(member.participantUUID) ?? unresolvedById.get(member.participantUUID);
      const screenName = roster.get(member.participantUUID)?.screenName ||
        member.displayName || known?.screenName || member.participantUUID;
      roster.set(member.participantUUID, {
        participantUUID: member.participantUUID,
        screenName,
        screenNamePinyin: buildPinyin(screenName),
        location: 'breakout-room',
        role: known?.role ?? '',
      });
    }
  }

  const complete = Boolean(localRoster) && !localBreakout && !scopeChanged &&
    (observation.state === 'closed' ||
      (observation.state === 'open' && observation.rooms.length > 0 &&
        observation.rooms.every((room) => room.members !== undefined)));
  const wasInBreakout = (uuid: string) => previousById.get(uuid)?.location === 'breakout-room';
  const attendance = (type: SessionEvent['type'], participant: ZoomParticipantRecord, timestamp = observation.timestamp): SessionEvent => ({
    id: `${type}-${participant.participantUUID}-${timestamp}`,
    timestamp,
    type,
    participant,
  });

  const events: SessionEvent[] = [];
  const handled = new Set<string>();
  for (const event of args.events) {
    const uuid = event.participant.participantUUID;
    const current = roster.get(uuid);
    if (event.type === 'join' && current?.location === 'breakout-room') {
      events.push({ ...event, type: 'breakoutPresence', participant: current });
      handled.add(uuid);
    } else if (event.type === 'leave' && (roomsActive || unresolvedById.has(uuid)) &&
      (current?.location === 'breakout-room' || !complete ||
        (current?.location === 'meeting' && (wasInBreakout(uuid) || unresolvedById.has(uuid))) ||
        (!current && observation.state === 'open' && !wasInBreakout(uuid)))) {
      if (!current && !handled.has(uuid) && !unresolvedById.has(uuid)) {
        events.push(attendance('presenceUnknown', previousById.get(uuid) ?? event.participant, event.timestamp));
        handled.add(uuid);
      }
    } else {
      events.push(event);
      handled.add(uuid);
    }
  }

  for (const [uuid, person] of roster) {
    const before = previousById.get(uuid);
    if (handled.has(uuid)) continue;
    if (unresolvedById.has(uuid) ||
      (roomsActive && person.location !== 'waiting-room' && before?.location !== person.location)) {
      events.push(attendance('breakoutPresence', person));
    }
  }
  for (const [uuid, person] of previousById) {
    if (!roomsActive || roster.has(uuid) || handled.has(uuid) || unresolvedById.has(uuid)) continue;
    events.push(attendance(complete && !previous?.parentUUID && person.location === 'breakout-room'
      ? 'leave' : 'presenceUnknown', person));
  }
  for (const [uuid, person] of unresolvedById) {
    if (complete && !roster.has(uuid) && !handled.has(uuid)) {
      events.push(attendance('leave', person));
    }
  }
  return { roster: [...roster.values()], events };
}

export interface BreakoutHistoryEntry {
  roomId: string;
  roomName: string;
  participantUUID?: string;
  displayName?: string;
  status: 'joined' | 'assigned' | 'unknown';
  startedAt: string;
  endedAt?: string;
}

export interface BreakoutRound {
  number: number;
  startedAt: string;
  endedAt?: string;
  entries: BreakoutHistoryEntry[];
}

export function buildBreakoutRounds(observations: BreakoutObservation[], endedAt?: string) {
  const rounds: BreakoutRound[] = [];
  let round: BreakoutRound | undefined;
  let openEntries = new Map<string, BreakoutHistoryEntry>();
  let lastRooms: BreakoutRoom[] = [];
  for (const observation of observations) {
    if (observation.state === 'open' || (observation.state === 'unavailable' && observation.parentUUID)) {
      if (observation.state === 'open' && observation.rooms.length > 0) lastRooms = observation.rooms;
      if (!round) {
        round = { number: rounds.length + 1, startedAt: observation.timestamp, entries: [] };
        rounds.push(round);
      }
    }
    if (!round) continue;

    const next = new Map<string, BreakoutHistoryEntry>();
    const add = (entry: Omit<BreakoutHistoryEntry, 'startedAt'>) => {
      const key = JSON.stringify([entry.roomId, entry.participantUUID, entry.status]);
      const active = openEntries.get(key);
      if (active) {
        active.roomName = entry.roomName;
        active.displayName = entry.displayName;
        next.set(key, active);
      } else {
        const started = { ...entry, startedAt: observation.timestamp };
        round?.entries.push(started);
        next.set(key, started);
      }
    };
    if (observation.state !== 'closed') {
      const hasList = observation.state === 'open' && observation.rooms.length > 0;
      const rooms = hasList ? observation.rooms : lastRooms;
      if (rooms.length === 0) add({ roomId: '', roomName: '', status: 'unknown' });
      for (const room of rooms) {
        if (!hasList || !room.members) {
          add({ roomId: room.id, roomName: room.name, status: 'unknown' });
          continue;
        }
        for (const member of room.members) {
          add({
            roomId: room.id, roomName: room.name, participantUUID: member.participantUUID,
            displayName: member.displayName, status: member.status,
          });
        }
      }
    }
    for (const [key, entry] of openEntries) {
      if (!next.has(key)) entry.endedAt = observation.timestamp;
    }
    openEntries = next;
    if (observation.state === 'closed') {
      round.endedAt = observation.timestamp;
      round = undefined;
      lastRooms = [];
    }
  }
  if (round && endedAt) {
    round.endedAt = endedAt;
    for (const entry of openEntries.values()) entry.endedAt = endedAt;
  }
  return rounds;
}

export function breakoutDurationSeconds(startedAt: string, endedAt: string) {
  const duration = (Date.parse(endedAt) - Date.parse(startedAt)) / 1000;
  return Number.isFinite(duration) ? Math.max(0, Math.floor(duration)) : 0;
}
