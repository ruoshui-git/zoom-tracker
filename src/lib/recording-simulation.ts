import type { RecordedSession, ZoomEvent } from './zoom-sdk-wrapper';

export interface SimulatedRecordingVariant {
  name: string;
  recording: RecordedSession;
}

function cloneEvents(events: ZoomEvent[]) {
  return events.map((event) => ({
    ...event,
    data: structuredClone(event.data),
  }));
}

export function generateSameTimestampOrderingVariants(
  recording: RecordedSession
): SimulatedRecordingVariant[] {
  const grouped = new Map<number, Array<{ event: ZoomEvent; index: number }>>();

  recording.events.forEach((event, index) => {
    const timestamp =
      typeof event.data?.timestamp === 'number' ? event.data.timestamp : event.timestamp;
    const existing = grouped.get(timestamp) ?? [];
    existing.push({ event, index });
    grouped.set(timestamp, existing);
  });

  const variants: SimulatedRecordingVariant[] = [];
  for (const [timestamp, entries] of grouped.entries()) {
    if (entries.length < 2) {
      continue;
    }

    const reversedEvents = cloneEvents(recording.events);
    const replacement = [...entries].reverse().map((entry) => entry.event);
    entries.forEach((entry, offset) => {
      reversedEvents[entry.index] = replacement[offset];
    });

    variants.push({
      name: `reverse-burst-${timestamp}`,
      recording: {
        ...recording,
        sessionId: `${recording.sessionId}-reverse-${timestamp}`,
        events: reversedEvents.map((event, index) => ({
          ...event,
          sequence: index + 1,
        })),
      },
    });
  }

  return variants;
}
