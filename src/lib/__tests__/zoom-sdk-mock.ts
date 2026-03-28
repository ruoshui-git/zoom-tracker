// src/lib/__tests__/zoom-sdk-mock.ts
import { vi } from 'vitest';
import sinon from 'sinon';
import { Subject, from, timer } from 'rxjs';
import { concatMap } from 'rxjs/operators';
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
  private clock: sinon.SinonFakeTimers | null = null;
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

    // Use Sinon's fake timers for precise control
    this.clock = sinon.useFakeTimers();
    
    // Enable mock mode in the wrapper
    zoomSdkWrapper.enableMockMode(this.recordedSession.events);
  }

  // Enhanced replay with RxJS for better event stream control
  async playEvents(options: { speed?: number; realTime?: boolean } = {}) {
    const { speed = 1, realTime = false } = options;

    if (!this.recordedSession) return;

    const events = this.recordedSession.events;
    const startTime = events[0]?.timestamp || Date.now();

    // Create observable stream of events
    from(events).pipe(
      concatMap((event, index) => {
        const delay = index === 0 ? 0 :
          realTime ? (event.timestamp - startTime) / speed :
          10; // Fixed 10ms delay for fast testing

        return timer(delay).pipe(
          concatMap(() => [event])
        );
      })
    ).subscribe({
      next: (event) => {
        zoomSdkWrapper.fireNextMockEvent();
      },
      complete: () => {
        console.log('Event replay completed');
      }
    });

    // If using fake timers, advance time to trigger all events
    if (this.clock && !realTime) {
      // Calculate total duration and advance time
      const duration = events.length * 10;
      this.clock.tick(duration);
    }
  }

  // Utility to advance time manually in tests
  advanceTime(ms: number) {
    if (this.clock) {
      this.clock.tick(ms);
    }
  }

  teardown() {
    if (this.clock) {
      this.clock.restore();
      this.clock = null;
    }
    zoomSdkWrapper.disableMockMode();
    vi.restoreAllMocks();
    this.eventSubject.complete();
  }
}