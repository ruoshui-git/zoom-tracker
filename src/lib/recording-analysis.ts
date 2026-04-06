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

export interface RecordingBurst {
  timestamp: number;
  events: ZoomEvent[];
}

export interface RecordingPatternWarning {
  type:
    | 'same_timestamp_mixed_events'
    | 'action_without_sdk_reaction'
    | 'event_without_timeline_entry';
  message: string;
  timestamp?: number;
  eventTypes?: string[];
  actionType?: string;
}

export interface RecordingActionPattern {
  actionType: string;
  recordingCount: number;
  sdkCallTypes: string[];
  sdkEventTypes: string[];
  stablePayloadPaths: string[];
  variablePayloadPaths: string[];
}

export interface RecordingSummary {
  sessionId: string;
  eventCount: number;
  timelineCount: number;
  eventTypeCounts: Record<string, number>;
  timelineTypeCounts: Record<string, number>;
  bursts: RecordingBurstSummary[];
  warnings: RecordingPatternWarning[];
}

function incrementCount(bucket: Record<string, number>, key: string) {
  bucket[key] = (bucket[key] ?? 0) + 1;
}

function getEventBurstTimestamp(event: ZoomEvent) {
  return typeof event.data?.timestamp === 'number'
    ? event.data.timestamp
    : event.timestamp;
}

function collectPayloadPaths(
  value: unknown,
  prefix = '',
  depth = 0,
  maxDepth = 2,
  paths = new Set<string>()
) {
  if (value === null || value === undefined || depth > maxDepth) {
    return paths;
  }

  if (Array.isArray(value)) {
    if (prefix) {
      paths.add(`${prefix}[]`);
    }
    const firstItem = value[0];
    if (firstItem !== undefined && depth < maxDepth) {
      collectPayloadPaths(
        firstItem,
        prefix ? `${prefix}[]` : '[]',
        depth + 1,
        maxDepth,
        paths
      );
    }
    return paths;
  }

  if (typeof value !== 'object') {
    if (prefix) {
      paths.add(prefix);
    }
    return paths;
  }

  for (const [key, nestedValue] of Object.entries(value)) {
    const nextPrefix = prefix ? `${prefix}.${key}` : key;
    paths.add(nextPrefix);
    if (depth < maxDepth) {
      collectPayloadPaths(nestedValue, nextPrefix, depth + 1, maxDepth, paths);
    }
  }

  return paths;
}

export function getOrderedTimeline(recording: RecordedSession) {
  return [...(recording.timeline ?? [])].sort((left, right) => {
    if (left.sequence !== right.sequence) {
      return left.sequence - right.sequence;
    }

    return left.timestamp - right.timestamp;
  });
}

export function getEventBursts(recording: RecordedSession): RecordingBurst[] {
  const burstMap = new Map<number, ZoomEvent[]>();

  for (const event of recording.events) {
    const timestamp = getEventBurstTimestamp(event);
    const events = burstMap.get(timestamp) ?? [];
    events.push(event);
    burstMap.set(timestamp, events);
  }

  return [...burstMap.entries()]
    .map(([timestamp, events]) => ({ timestamp, events }))
    .sort((left, right) => left.timestamp - right.timestamp);
}

export function detectRecordingWarnings(
  recording: RecordedSession
): RecordingPatternWarning[] {
  const warnings: RecordingPatternWarning[] = [];
  const orderedTimeline = getOrderedTimeline(recording);
  const sdkEventCounts = new Map<string, number>();

  for (const entry of orderedTimeline) {
    if (entry.category === 'sdk_event') {
      sdkEventCounts.set(entry.type, (sdkEventCounts.get(entry.type) ?? 0) + 1);
    }
  }

  for (const burst of getEventBursts(recording)) {
    const distinctTypes = [...new Set(burst.events.map((event) => event.type))];
    if (distinctTypes.length > 1) {
      warnings.push({
        type: 'same_timestamp_mixed_events',
        message: `Multiple event types share timestamp ${burst.timestamp}`,
        timestamp: burst.timestamp,
        eventTypes: distinctTypes,
      });
    }
  }

  const actionMappings = mapActionsToSdkEvents(recording);
  for (const mapping of actionMappings) {
    if (mapping.sdkCalls.length === 0 && mapping.sdkEvents.length === 0) {
      warnings.push({
        type: 'action_without_sdk_reaction',
        message: `Action ${mapping.action.type} has no following SDK call or event`,
        actionType: mapping.action.type,
      });
    }
  }

  const rawEventCounts = new Map<string, number>();
  for (const event of recording.events) {
    rawEventCounts.set(event.type, (rawEventCounts.get(event.type) ?? 0) + 1);
  }

  for (const [eventType, rawCount] of rawEventCounts.entries()) {
    const timelineCount = sdkEventCounts.get(eventType) ?? 0;
    if (timelineCount < rawCount) {
      warnings.push({
        type: 'event_without_timeline_entry',
        message: `Raw event ${eventType} appears ${rawCount} times but only ${timelineCount} sdk_event timeline entries were recorded`,
        eventTypes: [eventType],
      });
    }
  }

  return warnings;
}

export function summarizeRecording(
  recording: RecordedSession
): RecordingSummary {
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
    incrementCount(timelineTypeCounts, `${entry.category}:${entry.type}`);
  }

  return {
    sessionId: recording.sessionId,
    eventCount: recording.events.length,
    timelineCount: recording.timeline?.length ?? 0,
    eventTypeCounts,
    timelineTypeCounts,
    bursts: [...burstMap.values()].sort(
      (left, right) => left.timestamp - right.timestamp
    ),
    warnings: detectRecordingWarnings(recording),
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

export function compareActionPatterns(
  recordings: RecordedSession[]
): RecordingActionPattern[] {
  const grouped = new Map<
    string,
    Array<ReturnType<typeof mapActionsToSdkEvents>[number]>
  >();

  for (const recording of recordings) {
    for (const mapping of mapActionsToSdkEvents(recording)) {
      const existing = grouped.get(mapping.action.type) ?? [];
      existing.push(mapping);
      grouped.set(mapping.action.type, existing);
    }
  }

  return [...grouped.entries()]
    .map(([actionType, mappings]) => {
      const sdkCallTypes = new Set<string>();
      const sdkEventTypes = new Set<string>();
      let stablePaths: Set<string> | null = null;
      const variablePaths = new Set<string>();

      for (const mapping of mappings) {
        mapping.sdkCalls.forEach((entry) => sdkCallTypes.add(entry.type));
        mapping.sdkEvents.forEach((entry) => sdkEventTypes.add(entry.type));

        const currentPaths = new Set<string>();
        for (const entry of [...mapping.sdkCalls, ...mapping.sdkEvents]) {
          for (const path of collectPayloadPaths(entry.payload)) {
            currentPaths.add(path);
          }
        }

        if (stablePaths === null) {
          stablePaths = currentPaths;
          continue;
        }

        for (const path of stablePaths) {
          if (!currentPaths.has(path)) {
            variablePaths.add(path);
          }
        }

        for (const path of currentPaths) {
          if (!stablePaths.has(path)) {
            variablePaths.add(path);
          }
        }

        stablePaths = new Set(
          [...stablePaths].filter((path) => currentPaths.has(path))
        );
      }

      return {
        actionType,
        recordingCount: mappings.length,
        sdkCallTypes: [...sdkCallTypes].sort(),
        sdkEventTypes: [...sdkEventTypes].sort(),
        stablePayloadPaths: [...(stablePaths ?? new Set<string>())].sort(),
        variablePayloadPaths: [...variablePaths].sort(),
      };
    })
    .sort((left, right) => left.actionType.localeCompare(right.actionType));
}

export function buildRecordingReport(recording: RecordedSession) {
  const summary = summarizeRecording(recording);
  const mappings = mapActionsToSdkEvents(recording);

  const lines = [
    `Recording: ${summary.sessionId}`,
    `Events: ${summary.eventCount}`,
    `Timeline entries: ${summary.timelineCount}`,
    '',
    'Bursts:',
    ...summary.bursts.map(
      (burst) =>
        `- ${burst.timestamp}: ${burst.count} event(s) [${burst.eventTypes.join(', ')}]`
    ),
    '',
    'Action mappings:',
    ...(mappings.length > 0
      ? mappings.map(
          (mapping) =>
            `- ${mapping.action.type}: calls=[${mapping.sdkCalls.map((entry) => entry.type).join(', ')}] events=[${mapping.sdkEvents.map((entry) => entry.type).join(', ')}]`
        )
      : ['- none']),
    '',
    'Warnings:',
    ...(summary.warnings.length > 0
      ? summary.warnings.map((warning) => `- ${warning.message}`)
      : ['- none']),
  ];

  return lines.join('\n');
}
