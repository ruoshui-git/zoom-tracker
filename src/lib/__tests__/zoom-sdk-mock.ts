// src/lib/__tests__/zoom-sdk-mock.ts
import { vi } from 'vitest';
import { Subject } from 'rxjs';
import type { RecordedSession, ZoomEvent } from '../../lib/zoom-sdk-wrapper';
import { zoomSdkWrapper } from '../../lib/zoom-sdk-wrapper';

// Mock the Zoom SDK at the top level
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
  },
}));

export class ZoomSdkMock {
  private recordedSession: RecordedSession | null = null;
  private eventSubject = new Subject<ZoomEvent>();

  async loadRecording(filePath: string) {
    // In Node.js test environment, read the file
    const fs = await import('fs');
    const path = await import('path');
    const fullPath = path.resolve(__dirname, filePath);
    const data = fs.readFileSync(fullPath, 'utf8');
    this.recordedSession = JSON.parse(data);
    return this.recordedSession;
  }

  async setupMock() {
    if (!this.recordedSession) {
      throw new Error('No recording loaded. Call loadRecording() first.');
    }

    // Enable mock mode in the wrapper (no more Sinon fake timers needed)
    zoomSdkWrapper.enableMockMode(this.recordedSession.events);
  }

  // Enhanced replay with simple async/await pattern
  async playEvents(options: { speed?: number; realTime?: boolean } = {}) {
    const { speed = 1 } = options;

    if (!this.recordedSession) return;

    const events = this.recordedSession.events;
    const minDelayMs = Math.max(1, Math.round(1000 / speed)); // Minimum delay between events

    // Fire each event sequentially with appropriate delays
    for (let i = 0; i < events.length; i++) {
      zoomSdkWrapper.fireNextMockEvent();
      
      // Small delay between events to allow async handlers to process
      if (i < events.length - 1) {
        await new Promise(resolve => setTimeout(resolve, minDelayMs));
      }
    }
  }

  // Utility to advance time manually in tests (kept for backward compatibility)
  advanceTime(ms: number) {
    // With simple async/await pattern, manual time advancement isn't needed
    // This method is kept for backward compatibility but is now a no-op
  }

  // Fire a specific event (used for step-by-step testing)
  fireSpecificEvent(event: ZoomEvent) {
    zoomSdkWrapper.fireSpecificEvent(event);
  }

  teardown() {
    zoomSdkWrapper.disableMockMode();
    vi.restoreAllMocks();
    this.eventSubject.complete();
  }
}