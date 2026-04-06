import zoomSdk, {
  type AppPopoutOptions,
  type ExpandAppOptions,
  type GenericEventHandler,
  type GetMeetingContextResponse,
  type GetMeetingParticipantsResponse,
  type GetMeetingUUIDResponse,
  type GetUserContextResponse,
  type GetWaitingRoomParticipantsResponse,
  type JSONObject,
  type OnAppPopoutEvent,
  type OnConnectEvent,
  type OnExpandAppEvent,
  type OnFeedbackReactionEvent,
  type OnMeetingEvent,
  type OnMessageEvent,
  type OnMyUserContextChangeEvent,
  type OnParticipantChangeEvent,
  type OnRemoveFeedbackReactionEvent,
  type OnWaitingRoomParticipantJoinEvent,
  type OnWaitingRoomParticipantLeaveEvent,
  type OpenUrlOptions,
  type PutParticipantToWaitingRoomOptions,
  type RemoveParticipantOptions,
  type ToggleParticipantMediaAudioOptions,
  type ToggleParticipantMediaVideoOptions,
} from '@zoom/appssdk';
import { Subject } from 'rxjs';
import { createDebugLogger, toSerializableRecord } from './debug-log';

export interface ZoomEvent {
  type: string;
  timestamp: number;
  data: any;
  sequence?: number;
}

export type RecordingEntryCategory =
  | 'startup'
  | 'sdk_call'
  | 'sdk_event'
  | 'user_action'
  | 'app_observation';

export interface RecordingTimelineEntry {
  sequence: number;
  timestamp: number;
  relativeMs: number;
  category: RecordingEntryCategory;
  type: string;
  payload: unknown;
}

export interface RecordedSession {
  schemaVersion?: 2;
  sessionId: string;
  startedAt?: string;
  events: ZoomEvent[];
  timeline?: RecordingTimelineEntry[];
  metadata: {
    meetingUUID?: string;
    meetingId?: string;
    meetingTopic?: string;
    [key: string]: unknown;
  };
}

type MockMethodName =
  | 'config'
  | 'connect'
  | 'getMeetingContext'
  | 'getMeetingUUID'
  | 'getUserContext'
  | 'getMeetingParticipants'
  | 'getWaitingRoomParticipants';

export interface ZoomSdkMockResponses {
  config: { runningContext: string };
  connect: undefined;
  getMeetingContext: Partial<GetMeetingContextResponse> & {
    meetingID?: string;
    meetingTopic?: string;
  };
  getMeetingUUID: Partial<GetMeetingUUIDResponse> & {
    meetingUUID?: string;
  };
  getUserContext: Partial<GetUserContextResponse> & {
    role?: string;
    participantUUID?: string;
  };
  getMeetingParticipants: GetMeetingParticipantsResponse;
  getWaitingRoomParticipants: GetWaitingRoomParticipantsResponse;
}

type MockResponseValue<T> =
  | T
  | T[]
  | ((context: {
      callCount: number;
      method: MockMethodName;
    }) => T | Promise<T>);

export interface ZoomSdkMockConfig {
  events?: ZoomEvent[];
  startedAt?: string;
  responses?: Partial<{
    [K in MockMethodName]: MockResponseValue<ZoomSdkMockResponses[K]>;
  }>;
}

type PendingTimelineEntry = Omit<
  RecordingTimelineEntry,
  'sequence' | 'relativeMs'
>;

const ENABLE_RECORDING =
  import.meta.env.DEV || import.meta.env.VITE_ENABLE_RECORDING === 'true';

const log = createDebugLogger('zoom-sdk', {
  defaultLevel: 'info',
  enableDebug:
    import.meta.env.DEV ||
    import.meta.env.VITE_DEBUG_RECORDING === 'true' ||
    import.meta.env.VITE_DEBUG_REPLAY === 'true',
});

const DEFAULT_MOCK_RESPONSES: ZoomSdkMockResponses = {
  config: { runningContext: 'inMeeting' },
  connect: undefined,
  getMeetingContext: {
    meetingID: 'test-session',
    meetingTopic: 'Test Meeting',
  },
  getMeetingUUID: {
    meetingUUID: 'test-uuid',
  },
  getUserContext: {
    role: 'host',
    participantUUID: 'host-uuid',
  },
  getMeetingParticipants: {
    participants: [],
  },
  getWaitingRoomParticipants: {
    participants: [],
  },
};

class ZoomSdkWrapper {
  private isRecording = false;
  private currentRecording: RecordedSession | null = null;
  private eventListeners: Map<string, Function[]> = new Map();
  private eventSubject = ENABLE_RECORDING ? new Subject<ZoomEvent>() : null;
  private mockMode = false;
  private mockEvents: ZoomEvent[] = [];
  private mockEventIndex = 0;
  private mockSessionStartedAt?: string;
  private mockResponses: Partial<{
    [K in MockMethodName]: MockResponseValue<ZoomSdkMockResponses[K]>;
  }> = {};
  private mockCallCounts: Record<MockMethodName, number> = {
    config: 0,
    connect: 0,
    getMeetingContext: 0,
    getMeetingUUID: 0,
    getUserContext: 0,
    getMeetingParticipants: 0,
    getWaitingRoomParticipants: 0,
  };
  private pendingTimelineEntries: PendingTimelineEntry[] = [];
  private recordingStartTimestamp = 0;
  private nextTimelineSequence = 1;

  async config(options: any) {
    this.recordStartup('config_request', { options });

    try {
      const response = this.mockMode
        ? await this.resolveMockResponse('config')
        : await zoomSdk.config(options);
      this.recordStartup('config_response', { response });
      this.recordSdkCall('config', { options }, response);
      return response;
    } catch (error) {
      this.recordStartup('config_error', { error, options });
      log.warn('zoomSdk.config failed', { error, options });
      throw error;
    }
  }

  async connect() {
    if (this.mockMode) {
      const response = await this.resolveMockResponse('connect');
      this.recordSdkCall('connect', undefined, response);
      return response;
    }

    const response = await zoomSdk.connect();
    this.recordSdkCall('connect', undefined, response);
    return response;
  }

  async getMeetingContext() {
    if (this.mockMode) {
      const response = await this.resolveMockResponse('getMeetingContext');
      this.recordSdkCall('getMeetingContext', undefined, response);
      return response;
    }

    const response = await zoomSdk.getMeetingContext();
    this.recordSdkCall('getMeetingContext', undefined, response);
    return response;
  }

  async getMeetingUUID() {
    if (this.mockMode) {
      const response = await this.resolveMockResponse('getMeetingUUID');
      this.recordSdkCall('getMeetingUUID', undefined, response);
      return response;
    }

    const response = await zoomSdk.getMeetingUUID();
    this.recordSdkCall('getMeetingUUID', undefined, response);
    return response;
  }

  async getUserContext() {
    if (this.mockMode) {
      const response = await this.resolveMockResponse('getUserContext');
      this.recordSdkCall('getUserContext', undefined, response);
      return response;
    }

    const response = await zoomSdk.getUserContext();
    this.recordSdkCall('getUserContext', undefined, response);
    return response;
  }

  async getMeetingParticipants() {
    if (this.mockMode) {
      const response = await this.resolveMockResponse('getMeetingParticipants');
      this.recordSdkCall('getMeetingParticipants', undefined, response);
      return response;
    }

    const response = await zoomSdk.getMeetingParticipants();
    this.recordSdkCall('getMeetingParticipants', undefined, response);
    return response;
  }

  async getWaitingRoomParticipants(): Promise<GetWaitingRoomParticipantsResponse> {
    if (this.mockMode) {
      const response = await this.resolveMockResponse(
        'getWaitingRoomParticipants'
      );
      this.recordSdkCall('getWaitingRoomParticipants', undefined, response);
      return response;
    }

    const response = await zoomSdk.getWaitingRoomParticipants();
    this.recordSdkCall('getWaitingRoomParticipants', undefined, response);
    return response;
  }

  async expandApp(options: ExpandAppOptions) {
    return zoomSdk.expandApp(options);
  }

  async appPopout(options: AppPopoutOptions) {
    return zoomSdk.appPopout(options);
  }

  async postMessage(options: JSONObject) {
    return zoomSdk.postMessage(options);
  }

  async openUrl(options: OpenUrlOptions) {
    return zoomSdk.openUrl(options);
  }

  async putParticipantToWaitingRoom(
    options: PutParticipantToWaitingRoomOptions
  ) {
    return zoomSdk.putParticipantToWaitingRoom(options);
  }

  async toggleParticipantMediaAudio(
    options: ToggleParticipantMediaAudioOptions
  ) {
    return zoomSdk.toggleParticipantMediaAudio(options);
  }

  async toggleParticipantMediaVideo(
    options: ToggleParticipantMediaVideoOptions
  ) {
    return zoomSdk.toggleParticipantMediaVideo(options);
  }

  async removeParticipant(options: RemoveParticipantOptions) {
    return zoomSdk.removeParticipant(options);
  }

  onMeeting(callback: GenericEventHandler<OnMeetingEvent>) {
    this.addListener('onMeeting', callback);
    if (!this.mockMode) {
      zoomSdk.onMeeting((event) => {
        this.recordEvent('onMeeting', event);
        callback(event);
      });
    }
  }

  onParticipantChange(callback: GenericEventHandler<OnParticipantChangeEvent>) {
    this.addListener('onParticipantChange', callback);
    if (!this.mockMode) {
      zoomSdk.onParticipantChange((event) => {
        this.recordEvent('onParticipantChange', event);
        callback(event);
      });
    }
  }

  onWaitingRoomParticipantJoin(
    callback: GenericEventHandler<OnWaitingRoomParticipantJoinEvent>
  ) {
    this.addListener('onWaitingRoomParticipantJoin', callback);
    if (!this.mockMode) {
      zoomSdk.onWaitingRoomParticipantJoin((event) => {
        this.recordEvent('onWaitingRoomParticipantJoin', event);
        callback(event);
      });
    }
  }

  onWaitingRoomParticipantLeave(
    callback: GenericEventHandler<OnWaitingRoomParticipantLeaveEvent>
  ) {
    this.addListener('onWaitingRoomParticipantLeave', callback);
    if (!this.mockMode) {
      zoomSdk.onWaitingRoomParticipantLeave((event) => {
        this.recordEvent('onWaitingRoomParticipantLeave', event);
        callback(event);
      });
    }
  }

  onFeedbackReaction(callback: GenericEventHandler<OnFeedbackReactionEvent>) {
    this.addListener('onFeedbackReaction', callback);
    if (!this.mockMode) {
      zoomSdk.onFeedbackReaction((event) => {
        this.recordEvent('onFeedbackReaction', event);
        callback(event);
      });
    }
  }

  onRemoveFeedbackReaction(
    callback: GenericEventHandler<OnRemoveFeedbackReactionEvent>
  ) {
    this.addListener('onRemoveFeedbackReaction', callback);
    if (!this.mockMode) {
      zoomSdk.onRemoveFeedbackReaction((event) => {
        this.recordEvent('onRemoveFeedbackReaction', event);
        callback(event);
      });
    }
  }

  onMyUserContextChange(
    callback: GenericEventHandler<OnMyUserContextChangeEvent>
  ) {
    this.addListener('onMyUserContextChange', callback);
    if (!this.mockMode) {
      zoomSdk.onMyUserContextChange((event) => {
        this.recordEvent('onMyUserContextChange', event);
        callback(event);
      });
    }
  }

  onConnect(callback: GenericEventHandler<OnConnectEvent>) {
    this.addListener('onConnect', callback);
    if (!this.mockMode) {
      zoomSdk.onConnect((event) => {
        this.recordEvent('onConnect', event);
        callback(event);
      });
    }
  }

  onMessage(callback: GenericEventHandler<OnMessageEvent>) {
    this.addListener('onMessage', callback);
    if (!this.mockMode) {
      zoomSdk.onMessage((event) => {
        this.recordEvent('onMessage', event);
        callback(event);
      });
    }
  }

  onExpandApp(callback: GenericEventHandler<OnExpandAppEvent>) {
    this.addListener('onExpandApp', callback);
    if (!this.mockMode) {
      zoomSdk.onExpandApp((event) => {
        this.recordEvent('onExpandApp', event);
        callback(event);
      });
    }
  }

  onAppPopout(callback: GenericEventHandler<OnAppPopoutEvent>) {
    this.addListener('onAppPopout', callback);
    if (!this.mockMode) {
      zoomSdk.onAppPopout((event) => {
        this.recordEvent('onAppPopout', event);
        callback(event);
      });
    }
  }

  recordStartup(type: string, payload: unknown) {
    this.bufferOrRecordTimelineEntry('startup', type, payload);
  }

  recordUserAction(type: string, payload: unknown) {
    this.appendTimelineEntry('user_action', type, payload);
  }

  recordObservation(type: string, payload: unknown) {
    this.appendTimelineEntry('app_observation', type, payload);
  }

  startRecording(
    sessionId: string,
    metadata: RecordedSession['metadata'] = {}
  ) {
    if (!ENABLE_RECORDING) {
      log.warn(
        'Recording is disabled in production. Set VITE_ENABLE_RECORDING=true to enable.'
      );
      return;
    }

    this.isRecording = true;
    this.recordingStartTimestamp = Date.now();
    this.nextTimelineSequence = 1;
    this.currentRecording = {
      schemaVersion: 2,
      sessionId,
      startedAt: new Date(this.recordingStartTimestamp).toISOString(),
      events: [],
      timeline: [],
      metadata: toSerializableRecord(metadata) as RecordedSession['metadata'],
    };

    for (const entry of this.pendingTimelineEntries) {
      this.writeTimelineEntry(entry);
    }
    this.pendingTimelineEntries = [];
    this.appendTimelineEntry('startup', 'recording_started', {
      sessionId,
      metadata,
    });
    log.info('Started recording Zoom SDK session', {
      sessionId,
      metadata,
    });
  }

  stopRecording(): RecordedSession | null {
    if (!ENABLE_RECORDING) {
      return null;
    }

    this.isRecording = false;
    const recording = this.currentRecording;
    this.currentRecording = null;
    this.recordingStartTimestamp = 0;
    this.nextTimelineSequence = 1;
    if (recording) {
      log.info('Stopped recording Zoom SDK session', {
        sessionId: recording.sessionId,
        eventCount: recording.events.length,
        timelineCount: recording.timeline?.length ?? 0,
      });
    }
    return recording;
  }

  getIsRecording(): boolean {
    return this.isRecording;
  }

  getCurrentRecording(): RecordedSession | null {
    return this.currentRecording;
  }

  getEventsCount(): number {
    return this.currentRecording?.events.length ?? 0;
  }

  enableMockMode(configOrEvents: ZoomEvent[] | ZoomSdkMockConfig) {
    const config = Array.isArray(configOrEvents)
      ? { events: configOrEvents }
      : configOrEvents;

    this.mockMode = true;
    this.mockEvents = (config.events ?? []).map((event, index) => ({
      ...event,
      sequence: event.sequence ?? index + 1,
    }));
    this.mockEventIndex = 0;
    this.mockSessionStartedAt = config.startedAt;
    this.mockResponses = config.responses ?? {};
    this.resetMockCallCounts();
    log.debug('Enabled mock mode', {
      eventCount: this.mockEvents.length,
      responseOverrides: Object.keys(this.mockResponses),
    });
  }

  setMockResponses(responses: ZoomSdkMockConfig['responses']) {
    this.mockResponses = responses ?? {};
    this.resetMockCallCounts();
  }

  disableMockMode() {
    this.mockMode = false;
    this.mockEvents = [];
    this.mockEventIndex = 0;
    this.mockSessionStartedAt = undefined;
    this.mockResponses = {};
    this.resetMockCallCounts();
  }

  getMockEventIndex() {
    return this.mockEventIndex;
  }

  getMockEvents() {
    return [...this.mockEvents];
  }

  getReplayReferenceTime() {
    return this.mockSessionStartedAt;
  }

  async playMockEvents(options: { count?: number } = {}) {
    const count =
      typeof options.count === 'number'
        ? Math.max(0, options.count)
        : this.mockEvents.length - this.mockEventIndex;

    const played: ZoomEvent[] = [];
    for (let index = 0; index < count; index += 1) {
      const event = await this.fireNextMockEvent();
      if (!event) {
        break;
      }
      played.push(event);
    }
    return played;
  }

  async fireNextMockEvent() {
    if (!this.mockMode || this.mockEventIndex >= this.mockEvents.length) {
      return null;
    }

    const event = this.mockEvents[this.mockEventIndex++];
    await this.fireEventToListeners(event);
    return event;
  }

  async fireSpecificEvent(event: ZoomEvent) {
    if (!this.mockMode) {
      return;
    }
    await this.fireEventToListeners(event);
  }

  async waitForMockIdle() {
    await Promise.resolve();
    await Promise.resolve();
  }

  getEventStream() {
    if (!ENABLE_RECORDING) {
      throw new Error('Event stream is not available in production builds');
    }
    return this.eventSubject?.asObservable() || null;
  }

  resetTestState() {
    this.disableMockMode();
    this.eventListeners.clear();
    this.pendingTimelineEntries = [];
    this.currentRecording = null;
    this.isRecording = false;
    this.recordingStartTimestamp = 0;
    this.nextTimelineSequence = 1;
  }

  private addListener(eventType: string, callback: Function) {
    if (!this.eventListeners.has(eventType)) {
      this.eventListeners.set(eventType, []);
    }
    this.eventListeners.get(eventType)!.push(callback);
  }

  private recordEvent(type: string, data: any) {
    const timestamp =
      typeof data?.timestamp === 'number' ? data.timestamp * 1000 : Date.now();
    const event: ZoomEvent = {
      type,
      timestamp,
      data: toSerializableRecord(data),
      sequence: (this.currentRecording?.events.length ?? 0) + 1,
    };

    if (this.isRecording && this.currentRecording) {
      this.currentRecording.events.push(event);
      this.appendTimelineEntry('sdk_event', type, event.data);
    }
    this.eventSubject?.next(event);
  }

  private recordSdkCall(method: string, request: unknown, response: unknown) {
    this.appendTimelineEntry('sdk_call', method, {
      request: toSerializableRecord(request),
      response: toSerializableRecord(response),
    });
  }

  private bufferOrRecordTimelineEntry(
    category: RecordingEntryCategory,
    type: string,
    payload: unknown
  ) {
    const entry: PendingTimelineEntry = {
      category,
      type,
      payload: toSerializableRecord(payload),
      timestamp: Date.now(),
    };

    if (!ENABLE_RECORDING) {
      return;
    }

    if (this.isRecording && this.currentRecording) {
      this.writeTimelineEntry(entry);
      return;
    }

    this.pendingTimelineEntries.push(entry);
  }

  private appendTimelineEntry(
    category: RecordingEntryCategory,
    type: string,
    payload: unknown
  ) {
    if (!ENABLE_RECORDING || !this.isRecording || !this.currentRecording) {
      return;
    }

    this.writeTimelineEntry({
      category,
      type,
      payload: toSerializableRecord(payload),
      timestamp: Date.now(),
    });
  }

  private writeTimelineEntry(entry: PendingTimelineEntry) {
    if (!this.currentRecording) {
      return;
    }

    const timelineEntry: RecordingTimelineEntry = {
      sequence: this.nextTimelineSequence++,
      timestamp: entry.timestamp,
      relativeMs: this.recordingStartTimestamp
        ? entry.timestamp - this.recordingStartTimestamp
        : 0,
      category: entry.category,
      type: entry.type,
      payload: entry.payload,
    };

    this.currentRecording.timeline ??= [];
    this.currentRecording.timeline.push(timelineEntry);
    log.debug('Recorded timeline entry', timelineEntry);
  }

  private async fireEventToListeners(event: ZoomEvent) {
    const normalizedEvent = {
      ...event,
      data: toSerializableRecord(event.data),
    };
    const listeners = this.eventListeners.get(event.type) || [];

    this.appendTimelineEntry(
      'sdk_event',
      normalizedEvent.type,
      normalizedEvent.data
    );
    this.eventSubject?.next(normalizedEvent);

    for (const callback of listeners) {
      await Promise.resolve(callback(normalizedEvent.data));
    }
  }

  private async resolveMockResponse<K extends MockMethodName>(
    method: K
  ): Promise<ZoomSdkMockResponses[K]> {
    const callCount = this.mockCallCounts[method];
    this.mockCallCounts[method] += 1;

    const configured = this.mockResponses[method];
    if (configured === undefined) {
      return toSerializableRecord(
        DEFAULT_MOCK_RESPONSES[method]
      ) as ZoomSdkMockResponses[K];
    }

    if (typeof configured === 'function') {
      const resolved = await configured({ method, callCount });
      return toSerializableRecord(resolved) as ZoomSdkMockResponses[K];
    }

    if (Array.isArray(configured)) {
      const nextValue =
        configured.length > callCount
          ? configured[callCount]
          : configured[configured.length - 1];
      return toSerializableRecord(nextValue) as ZoomSdkMockResponses[K];
    }

    return toSerializableRecord(configured) as ZoomSdkMockResponses[K];
  }

  private resetMockCallCounts() {
    this.mockCallCounts = {
      config: 0,
      connect: 0,
      getMeetingContext: 0,
      getMeetingUUID: 0,
      getUserContext: 0,
      getMeetingParticipants: 0,
      getWaitingRoomParticipants: 0,
    };
  }
}

export const zoomSdkWrapper = new ZoomSdkWrapper();
