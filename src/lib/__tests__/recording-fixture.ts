import type {
  RecordedSession,
  RecordingTimelineEntry,
  ZoomEvent,
  ZoomSdkMockResponses,
} from '../zoom-sdk-wrapper';

type ReplayResponseMethod = Exclude<keyof ZoomSdkMockResponses, 'connect'>;
type DerivedMockResponses = Partial<{
  [K in ReplayResponseMethod]:
    | ZoomSdkMockResponses[K]
    | ZoomSdkMockResponses[K][];
}>;

interface TimelineAwareSdkCall<K extends ReplayResponseMethod> {
  response: ZoomSdkMockResponses[K];
  sdkEventsSeen: number;
}

export interface ReplayRecordingDescriptor {
  sessionId: string;
  hasSdkEvents: boolean;
  hasSnapshotPolling: boolean;
  userActions: string[];
  sdkEventTypes: string[];
  sdkCallTypes: string[];
}

function getOrderedTimeline(
  recording: RecordedSession
): RecordingTimelineEntry[] {
  return [...(recording.timeline ?? [])].sort((left, right) => {
    if (left.sequence !== right.sequence) {
      return left.sequence - right.sequence;
    }

    return left.timestamp - right.timestamp;
  });
}

function collectSdkCallResponses<K extends ReplayResponseMethod>(
  recording: RecordedSession,
  method: K
): ZoomSdkMockResponses[K][] {
  return getOrderedTimeline(recording)
    .filter((entry) => entry.category === 'sdk_call' && entry.type === method)
    .map((entry) => {
      const payload = entry.payload as { response?: ZoomSdkMockResponses[K] };
      return payload.response;
    })
    .filter(
      (response): response is ZoomSdkMockResponses[K] => response !== undefined
    );
}

function getStartupConfigResponses(
  recording: RecordedSession
): ZoomSdkMockResponses['config'][] {
  return getOrderedTimeline(recording)
    .filter(
      (entry) =>
        entry.category === 'startup' && entry.type === 'config_response'
    )
    .map((entry) => {
      const payload = entry.payload as {
        response?: ZoomSdkMockResponses['config'];
      };
      return payload.response;
    })
    .filter(
      (response): response is ZoomSdkMockResponses['config'] =>
        response !== undefined
    );
}

export function getTimelineAwareSdkCallResponses<
  K extends ReplayResponseMethod,
>(recording: RecordedSession, method: K): TimelineAwareSdkCall<K>[] {
  let sdkEventsSeen = 0;

  return getOrderedTimeline(recording).flatMap((entry) => {
    if (entry.category === 'sdk_event') {
      sdkEventsSeen += 1;
      return [];
    }

    if (entry.category !== 'sdk_call' || entry.type !== method) {
      return [];
    }

    const payload = entry.payload as { response?: ZoomSdkMockResponses[K] };
    if (payload.response === undefined) {
      return [];
    }

    return [
      {
        response: payload.response,
        sdkEventsSeen,
      } satisfies TimelineAwareSdkCall<K>,
    ];
  });
}

function collapseResponses<T>(responses: T[]): T | T[] | undefined {
  if (responses.length === 0) {
    return undefined;
  }

  if (responses.length === 1) {
    return responses[0];
  }

  return responses;
}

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

export function deriveMockResponsesFromRecording(
  recording: RecordedSession
): DerivedMockResponses {
  const responses: DerivedMockResponses = {};

  const configResponses = [
    ...collectSdkCallResponses(recording, 'config'),
    ...getStartupConfigResponses(recording),
  ];
  const collapsedConfig = collapseResponses(configResponses);
  if (collapsedConfig !== undefined) {
    responses.config = collapsedConfig;
  }

  const meetingContextResponses = collectSdkCallResponses(
    recording,
    'getMeetingContext'
  );
  const metadataMeetingContext =
    recording.metadata.meetingId || recording.metadata.meetingTopic
      ? {
          meetingID:
            typeof recording.metadata.meetingId === 'string'
              ? recording.metadata.meetingId
              : undefined,
          meetingTopic:
            typeof recording.metadata.meetingTopic === 'string'
              ? recording.metadata.meetingTopic
              : undefined,
        }
      : undefined;
  const collapsedMeetingContext = collapseResponses(
    metadataMeetingContext
      ? [...meetingContextResponses, metadataMeetingContext]
      : meetingContextResponses
  );
  if (collapsedMeetingContext !== undefined) {
    responses.getMeetingContext = collapsedMeetingContext;
  }

  const meetingUuidResponses = collectSdkCallResponses(
    recording,
    'getMeetingUUID'
  );
  const metadataMeetingUuid =
    typeof recording.metadata.meetingUUID === 'string'
      ? { meetingUUID: recording.metadata.meetingUUID }
      : undefined;
  const collapsedMeetingUuid = collapseResponses(
    metadataMeetingUuid
      ? [...meetingUuidResponses, metadataMeetingUuid]
      : meetingUuidResponses
  );
  if (collapsedMeetingUuid !== undefined) {
    responses.getMeetingUUID = collapsedMeetingUuid;
  }

  const userContextResponses = collectSdkCallResponses(
    recording,
    'getUserContext'
  );
  const collapsedUserContext = collapseResponses(userContextResponses);
  if (collapsedUserContext !== undefined) {
    responses.getUserContext = collapsedUserContext;
  }

  const meetingParticipantResponses = collectSdkCallResponses(
    recording,
    'getMeetingParticipants'
  );
  const collapsedMeetingParticipants = collapseResponses(
    meetingParticipantResponses
  );
  if (collapsedMeetingParticipants !== undefined) {
    responses.getMeetingParticipants = collapsedMeetingParticipants;
  }

  const waitingRoomResponses = collectSdkCallResponses(
    recording,
    'getWaitingRoomParticipants'
  );
  const collapsedWaitingRoom = collapseResponses(waitingRoomResponses);
  if (collapsedWaitingRoom !== undefined) {
    responses.getWaitingRoomParticipants = collapsedWaitingRoom;
  }

  return responses;
}

export function describeRecordingForReplay(
  recording: RecordedSession
): ReplayRecordingDescriptor {
  const orderedTimeline = getOrderedTimeline(recording);
  const userActions = [
    ...new Set(
      orderedTimeline
        .filter((entry) => entry.category === 'user_action')
        .map((entry) => entry.type)
    ),
  ];
  const sdkEventTypes = [
    ...new Set(recording.events.map((event) => event.type)),
  ];
  const sdkCallTypes = [
    ...new Set(
      orderedTimeline
        .filter((entry) => entry.category === 'sdk_call')
        .map((entry) => entry.type)
    ),
  ];

  return {
    sessionId: recording.sessionId,
    hasSdkEvents: recording.events.length > 0,
    hasSnapshotPolling:
      sdkCallTypes.includes('getMeetingParticipants') ||
      sdkCallTypes.includes('getWaitingRoomParticipants'),
    userActions,
    sdkEventTypes,
    sdkCallTypes,
  };
}
