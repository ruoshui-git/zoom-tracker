import type {
  RecordedSession,
  RecordingTimelineEntry,
  ZoomEvent,
} from './zoom-sdk-wrapper';

export interface RecordingBurstSummary {
  timestamp: number;
  count: number;
  eventTypes: string[];
}

export interface RecordingSummary {
  sessionId: string;
  eventCount: number;
  timelineCount: number;
  eventTypeCounts: Record<string, number>;
  timelineTypeCounts: Record<string, number>;
  bursts: RecordingBurstSummary[];
}

function incrementCount(bucket: Record<string, number>, key: string) {
  bucket[key] = (bucket[key] ?? 0) + 1;
}

function getEventBurstTimestamp(event: ZoomEvent) {
  return typeof event.data?.timestamp === 'number'
    ? event.data.timestamp
    : event.timestamp;
}

export function getOrderedTimeline(recording: RecordedSession) {
  return [...(recording.timeline ?? [])].sort((left, right) => {
    if (left.sequence !== right.sequence) {
      return left.sequence - right.sequence;
    }

    return left.timestamp - right.timestamp;
  });
}

export function summarizeRecording(recording: RecordedSession): RecordingSummary {
  const eventTypeCounts: Record<string, number> = {};
  const timelineTypeCounts: Record<string, number> = {};
  const burstMap = new Map<number, RecordingBurstSummary>();

  for (const event of recording.events) {
    incrementCount(eventTypeCounts, event.type);
    const burstTimestamp = getEventBurstTimestamp(event);
    const existing = burstMap.get(burstTimestamp);
    if (existing) {
      existing.count += 1;
      existing.eventTypes.push(event.type);
      continue;
    }

    burstMap.set(burstTimestamp, {
      timestamp: burstTimestamp,
      count: 1,
      eventTypes: [event.type],
    });
  }

  for (const entry of recording.timeline ?? []) {
    incrementCount(
      timelineTypeCounts,
      `${entry.category}:${entry.type}`
    );
  }

  return {
    sessionId: recording.sessionId,
    eventCount: recording.events.length,
    timelineCount: recording.timeline?.length ?? 0,
    eventTypeCounts,
    timelineTypeCounts,
    bursts: [...burstMap.values()].sort((left, right) => left.timestamp - right.timestamp),
  };
}

export function mapActionsToSdkEvents(recording: RecordedSession) {
  const orderedTimeline = getOrderedTimeline(recording);
  const mappings: Array<{
    action: RecordingTimelineEntry;
    sdkCalls: RecordingTimelineEntry[];
    sdkEvents: RecordingTimelineEntry[];
  }> = [];

  for (let index = 0; index < orderedTimeline.length; index += 1) {
    const entry = orderedTimeline[index];
    if (entry.category !== 'user_action') {
      continue;
    }

    const sdkCalls: RecordingTimelineEntry[] = [];
    const sdkEvents: RecordingTimelineEntry[] = [];
    for (let cursor = index + 1; cursor < orderedTimeline.length; cursor += 1) {
      const candidate = orderedTimeline[cursor];
      if (candidate.category === 'user_action') {
        break;
      }
      if (candidate.category === 'sdk_call') {
        sdkCalls.push(candidate);
      }
      if (candidate.category === 'sdk_event') {
        sdkEvents.push(candidate);
      }
    }

    mappings.push({
      action: entry,
      sdkCalls,
      sdkEvents,
    });
  }

  return mappings;
}
