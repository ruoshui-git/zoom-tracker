import { vi } from 'vitest';
import type {
  RecordedSession,
  ZoomEvent,
  ZoomSdkMockConfig,
  ZoomSdkMockResponses,
} from '../../lib/zoom-sdk-wrapper';
import { zoomSdkWrapper } from '../../lib/zoom-sdk-wrapper';
import { deriveMockResponsesFromRecording } from './recording-fixture';

vi.mock('@zoom/appssdk', () => ({
  default: {
    config: vi.fn().mockResolvedValue({ runningContext: 'inMeeting' }),
    connect: vi.fn().mockResolvedValue(undefined),
    getMeetingContext: vi.fn().mockResolvedValue({
      meetingID: '123-456-789',
      meetingTopic: 'Test Meeting',
    }),
    getMeetingUUID: vi.fn().mockResolvedValue({
      meetingUUID: 'test-uuid-123',
    }),
    getUserContext: vi.fn().mockResolvedValue({
      role: 'host',
      participantUUID: 'host-uuid',
    }),
    getMeetingParticipants: vi.fn().mockResolvedValue({
      participants: [],
    }),
    getWaitingRoomParticipants: vi.fn().mockResolvedValue({
      participants: [],
    }),
    onMeeting: vi.fn(),
    onParticipantChange: vi.fn(),
    onWaitingRoomParticipantJoin: vi.fn(),
    onWaitingRoomParticipantLeave: vi.fn(),
    onFeedbackReaction: vi.fn(),
    onRemoveFeedbackReaction: vi.fn(),
    onMyUserContextChange: vi.fn(),
    onConnect: vi.fn(),
    onMessage: vi.fn(),
    onExpandApp: vi.fn(),
    onAppPopout: vi.fn(),
    expandApp: vi.fn().mockResolvedValue(undefined),
    appPopout: vi.fn().mockResolvedValue(undefined),
    postMessage: vi.fn().mockResolvedValue(undefined),
    openUrl: vi.fn().mockResolvedValue(undefined),
    putParticipantToWaitingRoom: vi.fn().mockResolvedValue(undefined),
    toggleParticipantMediaAudio: vi.fn().mockResolvedValue(undefined),
    toggleParticipantMediaVideo: vi.fn().mockResolvedValue(undefined),
    removeParticipant: vi.fn().mockResolvedValue(undefined),
  },
}));

type ReplayOptions = {
  count?: number;
};

export class ZoomSdkMock {
  private recordedSession: RecordedSession | null = null;

  async loadRecording(filePath: string) {
    const fs = await import('fs');
    const path = await import('path');
    const fullPath = path.resolve(__dirname, filePath);
    const data = fs.readFileSync(fullPath, 'utf8');
    this.recordedSession = JSON.parse(data) as RecordedSession;
    return this.recordedSession;
  }

  loadInlineRecording(recording: RecordedSession) {
    this.recordedSession = JSON.parse(JSON.stringify(recording)) as RecordedSession;
    return this.recordedSession;
  }

  async setupMock(config: Omit<ZoomSdkMockConfig, 'events'> = {}) {
    if (!this.recordedSession) {
      throw new Error('No recording loaded. Call loadRecording() first.');
    }

    const derivedResponses = deriveMockResponsesFromRecording(this.recordedSession);

    zoomSdkWrapper.enableMockMode({
      events: this.recordedSession.events,
      responses: {
        ...derivedResponses,
        ...(config.responses ?? {}),
      },
    });
  }

  setMockResponses(
    responses: Partial<{
      [K in keyof ZoomSdkMockResponses]:
        | ZoomSdkMockResponses[K]
        | ZoomSdkMockResponses[K][]
        | ((
            context: { callCount: number; method: keyof ZoomSdkMockResponses }
          ) => ZoomSdkMockResponses[K] | Promise<ZoomSdkMockResponses[K]>);
    }>
  ) {
    zoomSdkWrapper.setMockResponses(responses as ZoomSdkMockConfig['responses']);
  }

  async playEvents(options: ReplayOptions = {}) {
    return zoomSdkWrapper.playMockEvents(options);
  }

  async playToEventIndex(index: number) {
    const targetCount = Math.max(0, index - zoomSdkWrapper.getMockEventIndex());
    return zoomSdkWrapper.playMockEvents({ count: targetCount });
  }

  async fireNextEvent() {
    return zoomSdkWrapper.fireNextMockEvent();
  }

  async fireSpecificEvent(event: ZoomEvent) {
    await zoomSdkWrapper.fireSpecificEvent(event);
  }

  async waitForIdle() {
    await zoomSdkWrapper.waitForMockIdle();
  }

  teardown() {
    zoomSdkWrapper.resetTestState();
    vi.clearAllMocks();
  }
}
