import type { RecordedSession, ZoomEvent } from './zoom-sdk-wrapper';

export interface SimulatedRecordingVariant {
  name: string;
  recording: RecordedSession;
}

export interface NormalizedParticipantEvent {
  participantUUID: string;
  timestamp: number;
  eventType: string;
  state: 'meeting' | 'waiting-room' | 'left' | 'unknown';
  rawEvent: ZoomEvent;
}

export interface NormalizedParticipantScenario {
  participantUUID: string;
  eventCount: number;
  firstTimestamp: number;
  lastTimestamp: number;
  statesSeen: Array<NormalizedParticipantEvent['state']>;
  events: NormalizedParticipantEvent[];
}

export interface NormalizedRecordingScenario {
  sessionId: string;
  participantCount: number;
  participants: NormalizedParticipantScenario[];
}

export interface ConstrainedSimulationOptions {
  maxVariants?: number;
  delayMs?: number;
  seed?: number;
}

interface EventBurst {
  timestamp: number;
  entries: Array<{ event: ZoomEvent; index: number }>;
}

function cloneEvents(events: ZoomEvent[]) {
  return events.map((event) => ({
    ...event,
    data: structuredClone(event.data),
  }));
}

function resequenceEvents(events: ZoomEvent[]) {
  return events.map((event, index) => ({
    ...event,
    sequence: index + 1,
  }));
}

function getEventTimestamp(event: ZoomEvent) {
  return typeof event.data?.timestamp === 'number'
    ? event.data.timestamp
    : event.timestamp;
}

function buildBursts(recording: RecordedSession): EventBurst[] {
  const grouped = new Map<number, Array<{ event: ZoomEvent; index: number }>>();

  recording.events.forEach((event, index) => {
    const timestamp = getEventTimestamp(event);
    const existing = grouped.get(timestamp) ?? [];
    existing.push({ event, index });
    grouped.set(timestamp, existing);
  });

  return [...grouped.entries()]
    .map(([timestamp, entries]) => ({ timestamp, entries }))
    .sort((left, right) => left.timestamp - right.timestamp);
}

function createSeededRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function sortBurstsDeterministically(bursts: EventBurst[], seed: number) {
  const rng = createSeededRng(seed);
  return [...bursts]
    .map((burst) => ({
      burst,
      score: rng(),
    }))
    .sort((left, right) => {
      if (left.burst.entries.length !== right.burst.entries.length) {
        return right.burst.entries.length - left.burst.entries.length;
      }
      if (left.score !== right.score) {
        return left.score - right.score;
      }
      return left.burst.timestamp - right.burst.timestamp;
    })
    .map((entry) => entry.burst);
}

function getEventParticipants(event: ZoomEvent) {
  if (Array.isArray(event.data?.participants)) {
    return event.data.participants
      .map((participant: any) => participant?.participantUUID)
      .filter(Boolean) as string[];
  }

  if (event.data?.participant?.participantUUID) {
    return [event.data.participant.participantUUID as string];
  }

  return [];
}

function inferEventState(
  event: ZoomEvent
): NormalizedParticipantEvent['state'] {
  if (event.type === 'onWaitingRoomParticipantJoin') {
    return 'waiting-room';
  }

  if (event.type === 'onWaitingRoomParticipantLeave') {
    return 'unknown';
  }

  if (event.type === 'onParticipantChange') {
    const statuses = Array.isArray(event.data?.participants)
      ? event.data.participants.map((participant: any) => participant?.status)
      : [];
    if (statuses.includes('join')) {
      return 'meeting';
    }
    if (statuses.includes('leave')) {
      return 'left';
    }
  }

  return 'unknown';
}

function makeVariant(
  recording: RecordedSession,
  name: string,
  events: ZoomEvent[]
): SimulatedRecordingVariant {
  return {
    name,
    recording: {
      ...recording,
      sessionId: `${recording.sessionId}-${name}`,
      events: resequenceEvents(events),
    },
  };
}

export function normalizeRecordingScenario(
  recording: RecordedSession
): NormalizedRecordingScenario {
  const participants = new Map<string, NormalizedParticipantEvent[]>();

  for (const event of recording.events) {
    const participantUUIDs = getEventParticipants(event);
    const timestamp = getEventTimestamp(event);
    const state = inferEventState(event);

    for (const participantUUID of participantUUIDs) {
      const existing = participants.get(participantUUID) ?? [];
      existing.push({
        participantUUID,
        timestamp,
        eventType: event.type,
        state,
        rawEvent: event,
      });
      participants.set(participantUUID, existing);
    }
  }

  const normalizedParticipants = [...participants.entries()]
    .map(([participantUUID, events]) => {
      const orderedEvents = [...events].sort(
        (left, right) => left.timestamp - right.timestamp
      );
      return {
        participantUUID,
        eventCount: orderedEvents.length,
        firstTimestamp: orderedEvents[0]?.timestamp ?? 0,
        lastTimestamp: orderedEvents[orderedEvents.length - 1]?.timestamp ?? 0,
        statesSeen: [...new Set(orderedEvents.map((event) => event.state))],
        events: orderedEvents,
      };
    })
    .sort((left, right) => left.firstTimestamp - right.firstTimestamp);

  return {
    sessionId: recording.sessionId,
    participantCount: normalizedParticipants.length,
    participants: normalizedParticipants,
  };
}

export function generateSameTimestampOrderingVariants(
  recording: RecordedSession
): SimulatedRecordingVariant[] {
  const variants: SimulatedRecordingVariant[] = [];

  for (const burst of buildBursts(recording)) {
    if (burst.entries.length < 2) {
      continue;
    }

    const reversedEvents = cloneEvents(recording.events);
    const replacement = [...burst.entries]
      .reverse()
      .map((entry) => entry.event);
    burst.entries.forEach((entry, offset) => {
      reversedEvents[entry.index] = replacement[offset];
    });

    variants.push(
      makeVariant(recording, `reverse-burst-${burst.timestamp}`, reversedEvents)
    );
  }

  return variants;
}

export function generateConstrainedSimulationVariants(
  recording: RecordedSession,
  options: ConstrainedSimulationOptions = {}
): SimulatedRecordingVariant[] {
  const delayMs = options.delayMs ?? 500;
  const maxVariants = options.maxVariants ?? 12;
  const seed = options.seed ?? 17;
  const bursts = sortBurstsDeterministically(buildBursts(recording), seed);
  const variants: SimulatedRecordingVariant[] = [];
  const seenNames = new Set<string>();

  const addVariant = (variant: SimulatedRecordingVariant | null) => {
    if (
      !variant ||
      seenNames.has(variant.name) ||
      variants.length >= maxVariants
    ) {
      return;
    }
    seenNames.add(variant.name);
    variants.push(variant);
  };

  for (const variant of generateSameTimestampOrderingVariants(recording)) {
    addVariant(variant);
  }

  for (const burst of bursts) {
    if (variants.length >= maxVariants) {
      break;
    }

    if (burst.entries.length < 2) {
      continue;
    }

    const omissionEvents = cloneEvents(recording.events);
    omissionEvents.splice(burst.entries[0].index, 1);
    addVariant(
      makeVariant(
        recording,
        `omit-burst-event-${burst.timestamp}-0`,
        omissionEvents
      )
    );

    if (variants.length >= maxVariants) {
      break;
    }

    const duplicateEvents = cloneEvents(recording.events);
    duplicateEvents.splice(
      burst.entries[0].index,
      0,
      structuredClone(burst.entries[0].event)
    );
    addVariant(
      makeVariant(
        recording,
        `duplicate-burst-event-${burst.timestamp}-0`,
        duplicateEvents
      )
    );

    if (variants.length >= maxVariants) {
      break;
    }

    const delayedEvents = cloneEvents(recording.events);
    const delayedIndex = burst.entries[burst.entries.length - 1].index;
    const delayedEvent = delayedEvents[delayedIndex];
    delayedEvent.timestamp += delayMs;
    if (
      delayedEvent.data &&
      typeof delayedEvent.data === 'object' &&
      typeof delayedEvent.data.timestamp === 'number'
    ) {
      delayedEvent.data.timestamp += Math.round(delayMs / 1000);
    }
    addVariant(
      makeVariant(
        recording,
        `delay-burst-tail-${burst.timestamp}-${delayMs}ms`,
        delayedEvents
      )
    );
  }

  return variants.slice(0, maxVariants);
}
