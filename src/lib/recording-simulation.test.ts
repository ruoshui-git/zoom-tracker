import { describe, expect, it } from 'vitest';
import { createInlineRecording } from './__tests__/recording-fixture';
import {
  generateConstrainedSimulationVariants,
  generateSameTimestampOrderingVariants,
  normalizeRecordingScenario,
} from './recording-simulation';

describe('recording simulation helpers', () => {
  it('normalizes participant transitions from a recorded session', () => {
    const recording = createInlineRecording({
      sessionId: 'normalized-session',
      events: [
        {
          type: 'onWaitingRoomParticipantJoin',
          timestamp: 1000,
          data: {
            timestamp: 1,
            participant: { participantUUID: 'alpha' },
          },
        },
        {
          type: 'onWaitingRoomParticipantLeave',
          timestamp: 1000,
          data: {
            timestamp: 1,
            participant: { participantUUID: 'alpha' },
          },
        },
        {
          type: 'onParticipantChange',
          timestamp: 2000,
          data: {
            timestamp: 2,
            participants: [{ participantUUID: 'alpha', status: 'join' }],
          },
        },
        {
          type: 'onParticipantChange',
          timestamp: 4000,
          data: {
            timestamp: 4,
            participants: [{ participantUUID: 'alpha', status: 'leave' }],
          },
        },
      ],
      metadata: {},
    });

    const normalized = normalizeRecordingScenario(recording);
    expect(normalized.participantCount).toBe(1);
    expect(normalized.participants).toEqual([
      {
        participantUUID: 'alpha',
        eventCount: 4,
        firstTimestamp: 1,
        lastTimestamp: 4,
        statesSeen: ['waiting-room', 'unknown', 'meeting', 'left'],
        events: [
          {
            participantUUID: 'alpha',
            timestamp: 1,
            eventType: 'onWaitingRoomParticipantJoin',
            state: 'waiting-room',
            rawEvent: recording.events[0],
          },
          {
            participantUUID: 'alpha',
            timestamp: 1,
            eventType: 'onWaitingRoomParticipantLeave',
            state: 'unknown',
            rawEvent: recording.events[1],
          },
          {
            participantUUID: 'alpha',
            timestamp: 2,
            eventType: 'onParticipantChange',
            state: 'meeting',
            rawEvent: recording.events[2],
          },
          {
            participantUUID: 'alpha',
            timestamp: 4,
            eventType: 'onParticipantChange',
            state: 'left',
            rawEvent: recording.events[3],
          },
        ],
      },
    ]);
  });

  it('generates deterministic constrained variants for omission, duplication, delay, and ordering', () => {
    const recording = createInlineRecording({
      sessionId: 'variant-session',
      events: [
        {
          type: 'onWaitingRoomParticipantLeave',
          timestamp: 1000,
          data: {
            timestamp: 1,
            participant: { participantUUID: 'alpha' },
          },
        },
        {
          type: 'onParticipantChange',
          timestamp: 1000,
          data: {
            timestamp: 1,
            participants: [{ participantUUID: 'alpha', status: 'join' }],
          },
        },
        {
          type: 'onParticipantChange',
          timestamp: 4000,
          data: {
            timestamp: 4,
            participants: [{ participantUUID: 'alpha', status: 'leave' }],
          },
        },
      ],
      metadata: {},
    });

    expect(
      generateSameTimestampOrderingVariants(recording).map(
        (variant) => variant.name
      )
    ).toEqual(['reverse-burst-1']);

    const variants = generateConstrainedSimulationVariants(recording, {
      seed: 123,
      delayMs: 800,
    });

    expect(variants.map((variant) => variant.name)).toEqual([
      'reverse-burst-1',
      'omit-burst-event-1-0',
      'duplicate-burst-event-1-0',
      'delay-burst-tail-1-800ms',
    ]);

    expect(variants[1].recording.events).toHaveLength(2);
    expect(variants[2].recording.events).toHaveLength(4);
    expect(variants[3].recording.events[1].timestamp).toBe(1800);
    expect(variants[3].recording.events[1].data.timestamp).toBe(2);
  });

  it('respects maxVariants for deterministic fuzz generation', () => {
    const recording = createInlineRecording({
      sessionId: 'capped-session',
      events: [
        {
          type: 'onWaitingRoomParticipantLeave',
          timestamp: 1000,
          data: {
            timestamp: 1,
            participant: { participantUUID: 'alpha' },
          },
        },
        {
          type: 'onParticipantChange',
          timestamp: 1000,
          data: {
            timestamp: 1,
            participants: [{ participantUUID: 'alpha', status: 'join' }],
          },
        },
        {
          type: 'onWaitingRoomParticipantLeave',
          timestamp: 2000,
          data: {
            timestamp: 2,
            participant: { participantUUID: 'beta' },
          },
        },
        {
          type: 'onParticipantChange',
          timestamp: 2000,
          data: {
            timestamp: 2,
            participants: [{ participantUUID: 'beta', status: 'join' }],
          },
        },
      ],
      metadata: {},
    });

    const variants = generateConstrainedSimulationVariants(recording, {
      seed: 321,
      maxVariants: 3,
    });

    expect(variants).toHaveLength(3);
    expect(new Set(variants.map((variant) => variant.name)).size).toBe(3);
  });
});
