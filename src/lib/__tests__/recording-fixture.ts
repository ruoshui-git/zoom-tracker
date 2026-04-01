import type { RecordedSession, ZoomEvent } from '../zoom-sdk-wrapper';

export function sliceRecordingEvents(
  recording: RecordedSession,
  options: { start?: number; end?: number }
): RecordedSession {
  const start = options.start ?? 0;
  const end = options.end ?? recording.events.length;

  return {
    ...recording,
    events: recording.events.slice(start, end),
    timeline: recording.timeline?.filter((entry) => {
      const firstSequence = start + 1;
      const lastSequence = end;
      return entry.sequence >= firstSequence && entry.sequence <= lastSequence;
    }),
  };
}

export function createInlineRecording(args: {
  sessionId: string;
  events: ZoomEvent[];
  metadata?: RecordedSession['metadata'];
}): RecordedSession {
  return {
    schemaVersion: 2,
    sessionId: args.sessionId,
    startedAt: new Date(0).toISOString(),
    events: args.events.map((event, index) => ({
      ...event,
      sequence: event.sequence ?? index + 1,
    })),
    timeline: [],
    metadata: args.metadata ?? {},
  };
}
