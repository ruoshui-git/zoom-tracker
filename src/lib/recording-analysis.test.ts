import { describe, expect, it } from 'vitest';
import { createInlineRecording } from './__tests__/recording-fixture';
import {
  buildRecordingReport,
  compareActionPatterns,
  detectRecordingWarnings,
  mapActionsToSdkEvents,
  summarizeRecording,
} from './recording-analysis';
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
    expect(summary.warnings).toEqual([
      {
        type: 'same_timestamp_mixed_events',
        message: 'Multiple event types share timestamp 160',
        timestamp: 160,
        eventTypes: ['onWaitingRoomParticipantLeave', 'onParticipantChange'],
      },
      {
        type: 'event_without_timeline_entry',
        message:
          'Raw event onParticipantChange appears 1 times but only 0 sdk_event timeline entries were recorded',
        eventTypes: ['onParticipantChange'],
      },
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

  it('builds a readable report and compares action patterns across recordings', () => {
    const first = createInlineRecording({
      sessionId: 'compare-one',
      events: [
        {
          type: 'onParticipantChange',
          timestamp: 1000,
          data: {
            timestamp: 1,
            participants: [{ participantUUID: 'one', status: 'join' }],
          },
        },
      ],
      metadata: {},
    });
    first.timeline = [
      {
        sequence: 1,
        timestamp: 1,
        relativeMs: 0,
        category: 'user_action',
        type: 'manual_refresh',
        payload: { source: 'header' },
      },
      {
        sequence: 2,
        timestamp: 2,
        relativeMs: 1,
        category: 'sdk_call',
        type: 'getMeetingParticipants',
        payload: { response: { participants: [{ participantUUID: 'one' }] } },
      },
      {
        sequence: 3,
        timestamp: 3,
        relativeMs: 2,
        category: 'sdk_event',
        type: 'onParticipantChange',
        payload: {
          participants: [{ participantUUID: 'one', status: 'join' }],
        },
      },
    ];

    const second = createInlineRecording({
      sessionId: 'compare-two',
      events: [
        {
          type: 'onParticipantChange',
          timestamp: 2000,
          data: {
            timestamp: 2,
            participants: [{ participantUUID: 'two', status: 'leave' }],
          },
        },
      ],
      metadata: {},
    });
    second.timeline = [
      {
        sequence: 1,
        timestamp: 10,
        relativeMs: 0,
        category: 'user_action',
        type: 'manual_refresh',
        payload: { source: 'toolbar' },
      },
      {
        sequence: 2,
        timestamp: 11,
        relativeMs: 1,
        category: 'sdk_call',
        type: 'getMeetingParticipants',
        payload: { response: { participants: [] } },
      },
      {
        sequence: 3,
        timestamp: 12,
        relativeMs: 2,
        category: 'sdk_event',
        type: 'onParticipantChange',
        payload: {
          participants: [{ participantUUID: 'two', status: 'leave' }],
          reason: 'host_removed',
        },
      },
    ];

    const report = buildRecordingReport(first);
    expect(report).toContain('Recording: compare-one');
    expect(report).toContain('Action mappings:');
    expect(report).toContain('manual_refresh');

    const patterns = compareActionPatterns([first, second]);
    expect(patterns).toEqual([
      {
        actionType: 'manual_refresh',
        recordingCount: 2,
        sdkCallTypes: ['getMeetingParticipants'],
        sdkEventTypes: ['onParticipantChange'],
        stablePayloadPaths: [
          'participants',
          'participants[]',
          'participants[].participantUUID',
          'participants[].status',
          'response',
          'response.participants',
          'response.participants[]',
        ],
        variablePayloadPaths: ['reason'],
      },
    ]);
  });

  it('flags user actions that never caused an SDK reaction', () => {
    const recording = createInlineRecording({
      sessionId: 'quiet-action',
      events: [],
      metadata: {},
    });
    recording.timeline = [
      {
        sequence: 1,
        timestamp: 1,
        relativeMs: 0,
        category: 'user_action',
        type: 'expand_app',
        payload: { expanded: true },
      },
    ];

    expect(detectRecordingWarnings(recording)).toEqual([
      {
        type: 'action_without_sdk_reaction',
        message: 'Action expand_app has no following SDK call or event',
        actionType: 'expand_app',
      },
    ]);
  });
});
