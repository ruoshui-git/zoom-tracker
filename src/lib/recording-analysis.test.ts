import { describe, expect, it } from 'vitest';
import { createInlineRecording } from './__tests__/recording-fixture';
import { summarizeRecording, mapActionsToSdkEvents } from './recording-analysis';
import { generateSameTimestampOrderingVariants } from './recording-simulation';

describe('recording analysis helpers', () => {
  it('summarizes event bursts and timeline mappings', () => {
    const recording = createInlineRecording({
      sessionId: 'analysis-fixture',
      events: [
        {
          type: 'onWaitingRoomParticipantLeave',
          timestamp: 160000,
          data: { timestamp: 160, participant: { participantUUID: 'one' } },
        },
        {
          type: 'onParticipantChange',
          timestamp: 160000,
          data: {
            timestamp: 160,
            participants: [{ participantUUID: 'one', status: 'join' }],
          },
        },
      ],
      metadata: {},
    });

    recording.timeline = [
      {
        sequence: 1,
        timestamp: 1,
        relativeMs: 0,
        category: 'user_action',
        type: 'admit_participant',
        payload: { participantUUID: 'one' },
      },
      {
        sequence: 2,
        timestamp: 2,
        relativeMs: 1,
        category: 'sdk_call',
        type: 'getWaitingRoomParticipants',
        payload: {},
      },
      {
        sequence: 3,
        timestamp: 3,
        relativeMs: 2,
        category: 'sdk_event',
        type: 'onWaitingRoomParticipantLeave',
        payload: {},
      },
    ];

    const summary = summarizeRecording(recording);
    expect(summary.eventCount).toBe(2);
    expect(summary.bursts).toEqual([
      {
        timestamp: 160,
        count: 2,
        eventTypes: ['onWaitingRoomParticipantLeave', 'onParticipantChange'],
      },
    ]);

    const mappings = mapActionsToSdkEvents(recording);
    expect(mappings).toHaveLength(1);
    expect(mappings[0].sdkCalls.map((entry) => entry.type)).toEqual([
      'getWaitingRoomParticipants',
    ]);
    expect(mappings[0].sdkEvents.map((entry) => entry.type)).toEqual([
      'onWaitingRoomParticipantLeave',
    ]);
  });

  it('generates deterministic ordering variants for same-timestamp bursts', () => {
    const recording = createInlineRecording({
      sessionId: 'variant-fixture',
      events: [
        {
          type: 'onWaitingRoomParticipantLeave',
          timestamp: 160000,
          data: { timestamp: 160, participant: { participantUUID: 'one' } },
        },
        {
          type: 'onParticipantChange',
          timestamp: 160000,
          data: {
            timestamp: 160,
            participants: [{ participantUUID: 'one', status: 'join' }],
          },
        },
        {
          type: 'onParticipantChange',
          timestamp: 280000,
          data: {
            timestamp: 280,
            participants: [{ participantUUID: 'one', status: 'leave' }],
          },
        },
      ],
      metadata: {},
    });

    const variants = generateSameTimestampOrderingVariants(recording);
    expect(variants).toHaveLength(1);
    expect(variants[0].name).toBe('reverse-burst-160');
    expect(variants[0].recording.events.map((event) => event.type)).toEqual([
      'onParticipantChange',
      'onWaitingRoomParticipantLeave',
      'onParticipantChange',
    ]);
  });
});
