// src/lib/zoom-sdk-wrapper.ts
import zoomSdk, {
  type AppPopoutOptions,
  type ExpandAppOptions,
  type GenericEventHandler,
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

export interface ZoomEvent {
  type: string;
  timestamp: number;
  data: any;
}

export interface RecordedSession {
  sessionId: string;
  events: ZoomEvent[];
  metadata: {
    meetingUUID?: string;
    meetingId?: string;
    meetingTopic?: string;
  };
}

// Feature flag for recording functionality
const ENABLE_RECORDING =
  import.meta.env.DEV || import.meta.env.VITE_ENABLE_RECORDING === 'true';

class ZoomSdkWrapper {
  private isRecording = false;
  private currentRecording: RecordedSession | null = null;
  private eventListeners: Map<string, Function[]> = new Map();
  private eventSubject = ENABLE_RECORDING ? new Subject<ZoomEvent>() : null;

  // Real SDK methods
  async config(options: any) {
    return zoomSdk.config(options);
  }

  async connect() {
    return zoomSdk.connect();
  }

  async getMeetingContext() {
    return zoomSdk.getMeetingContext();
  }

  async getMeetingUUID() {
    return zoomSdk.getMeetingUUID();
  }

  async getUserContext() {
    return zoomSdk.getUserContext();
  }

  async getMeetingParticipants() {
    return zoomSdk.getMeetingParticipants();
  }

  async getWaitingRoomParticipants(): Promise<GetWaitingRoomParticipantsResponse> {
    return zoomSdk.getWaitingRoomParticipants();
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

  // Event registration with recording capability
  onMeeting(callback: GenericEventHandler<OnMeetingEvent>) {
    this.addListener('onMeeting', callback);
    if (!this.isRecording) {
      zoomSdk.onMeeting((event) => {
        if (ENABLE_RECORDING) this.recordEvent('onMeeting', event);
        callback(event);
      });
    }
  }

  onParticipantChange(callback: GenericEventHandler<OnParticipantChangeEvent>) {
    this.addListener('onParticipantChange', callback);
    if (!this.isRecording) {
      zoomSdk.onParticipantChange((event) => {
        if (ENABLE_RECORDING) this.recordEvent('onParticipantChange', event);
        callback(event);
      });
    }
  }

  onWaitingRoomParticipantJoin(
    callback: GenericEventHandler<OnWaitingRoomParticipantJoinEvent>
  ) {
    this.addListener('onWaitingRoomParticipantJoin', callback);
    if (!this.isRecording) {
      zoomSdk.onWaitingRoomParticipantJoin((event) => {
        if (ENABLE_RECORDING)
          this.recordEvent('onWaitingRoomParticipantJoin', event);
        callback(event);
      });
    }
  }

  onWaitingRoomParticipantLeave(
    callback: GenericEventHandler<OnWaitingRoomParticipantLeaveEvent>
  ) {
    this.addListener('onWaitingRoomParticipantLeave', callback);
    if (!this.isRecording) {
      zoomSdk.onWaitingRoomParticipantLeave((event) => {
        if (ENABLE_RECORDING)
          this.recordEvent('onWaitingRoomParticipantLeave', event);
        callback(event);
      });
    }
  }

  onFeedbackReaction(callback: GenericEventHandler<OnFeedbackReactionEvent>) {
    this.addListener('onFeedbackReaction', callback);
    if (!this.isRecording) {
      zoomSdk.onFeedbackReaction((event) => {
        if (ENABLE_RECORDING) this.recordEvent('onFeedbackReaction', event);
        callback(event);
      });
    }
  }

  onRemoveFeedbackReaction(
    callback: GenericEventHandler<OnRemoveFeedbackReactionEvent>
  ) {
    this.addListener('onRemoveFeedbackReaction', callback);
    if (!this.isRecording) {
      zoomSdk.onRemoveFeedbackReaction((event) => {
        if (ENABLE_RECORDING)
          this.recordEvent('onRemoveFeedbackReaction', event);
        callback(event);
      });
    }
  }

  onMyUserContextChange(
    callback: GenericEventHandler<OnMyUserContextChangeEvent>
  ) {
    this.addListener('onMyUserContextChange', callback);
    if (!this.isRecording) {
      zoomSdk.onMyUserContextChange((event) => {
        if (ENABLE_RECORDING) this.recordEvent('onMyUserContextChange', event);
        callback(event);
      });
    }
  }

  onConnect(callback: GenericEventHandler<OnConnectEvent>) {
    this.addListener('onConnect', callback);
    if (!this.isRecording) {
      zoomSdk.onConnect((event) => {
        if (ENABLE_RECORDING) this.recordEvent('onConnect', event);
        callback(event);
      });
    }
  }

  onMessage(callback: GenericEventHandler<OnMessageEvent>) {
    this.addListener('onMessage', callback);
    if (!this.isRecording) {
      zoomSdk.onMessage((event) => {
        if (ENABLE_RECORDING) this.recordEvent('onMessage', event);
        callback(event);
      });
    }
  }

  onExpandApp(callback: GenericEventHandler<OnExpandAppEvent>) {
    this.addListener('onExpandApp', callback);
    if (!this.isRecording) {
      zoomSdk.onExpandApp((event) => {
        if (ENABLE_RECORDING) this.recordEvent('onExpandApp', event);
        callback(event);
      });
    }
  }

  onAppPopout(callback: GenericEventHandler<OnAppPopoutEvent>) {
    this.addListener('onAppPopout', callback);
    if (!this.isRecording) {
      zoomSdk.onAppPopout((event) => {
        if (ENABLE_RECORDING) this.recordEvent('onAppPopout', event);
        callback(event);
      });
    }
  }

  // Add other event listeners as needed (onConnect, onMessage, etc.)

  private addListener(eventType: string, callback: Function) {
    if (!this.eventListeners.has(eventType)) {
      this.eventListeners.set(eventType, []);
    }
    this.eventListeners.get(eventType)!.push(callback);
  }

  private recordEvent(type: string, data: any) {
    if (!ENABLE_RECORDING || !this.isRecording || !this.currentRecording)
      return;

    const event: ZoomEvent = {
      type,
      timestamp: Date.now(),
      data,
    };

    this.currentRecording.events.push(event);
    this.eventSubject?.next(event); // Emit to RxJS stream if available
  }

  // Recording control methods - only available in development or when explicitly enabled
  startRecording(
    sessionId: string,
    metadata: RecordedSession['metadata'] = {}
  ) {
    if (!ENABLE_RECORDING) {
      console.warn(
        'Recording is disabled in production. Set VITE_ENABLE_RECORDING=true to enable.'
      );
      return;
    }

    this.isRecording = true;
    this.currentRecording = {
      sessionId,
      events: [],
      metadata,
    };
    console.log(`Started recording Zoom SDK events for session: ${sessionId}`);
  }

  stopRecording(): RecordedSession | null {
    if (!ENABLE_RECORDING) return null;

    this.isRecording = false;
    const recording = this.currentRecording;
    this.currentRecording = null;
    if (recording) {
      console.log(
        `Stopped recording. Captured ${recording.events.length} events.`
      );
    }
    return recording;
  }

  // Mock mode methods (for testing)
  private mockMode = false;
  private mockEvents: ZoomEvent[] = [];
  private mockEventIndex = 0;

  enableMockMode(events: ZoomEvent[]) {
    this.mockMode = true;
    this.mockEvents = [...events];
    this.mockEventIndex = 0;
  }

  disableMockMode() {
    this.mockMode = false;
    this.mockEvents = [];
    this.mockEventIndex = 0;
  }

  // Simulate firing next mock event
  fireNextMockEvent() {
    if (!this.mockMode || this.mockEventIndex >= this.mockEvents.length) return;

    const event = this.mockEvents[this.mockEventIndex++];
    const listeners = this.eventListeners.get(event.type) || [];

    listeners.forEach((callback) => {
      setTimeout(() => callback(event.data), 0); // Async to simulate real events
    });

    if (ENABLE_RECORDING) {
      this.eventSubject?.next(event); // Also emit to RxJS stream if available
    }
  }

  // Get all mock events for testing
  getMockEvents() {
    return [...this.mockEvents];
  }

  // RxJS stream access for advanced testing - only available when recording is enabled
  getEventStream() {
    if (!ENABLE_RECORDING) {
      throw new Error('Event stream is not available in production builds');
    }
    return this.eventSubject?.asObservable() || null;
  }
}

export const zoomSdkWrapper = new ZoomSdkWrapper();
