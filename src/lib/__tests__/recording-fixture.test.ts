import { describe, expect, it } from 'vitest';
import {
  createInlineRecording,
  deriveMockResponsesFromRecording,
  describeRecordingForReplay,
} from './recording-fixture';

describe('recording fixture helpers', () => {
  it('derives sequential mock responses from timeline sdk calls and metadata', () => {
    const recording = createInlineRecording({
      sessionId: 'fixture-derived-responses',
      events: [
        {
          type: 'onParticipantChange',
          timestamp: 1_000,
          data: {
            timestamp: 1_000,
            participants: [
              {
                participantUUID: 'participant-1',
                screenName: 'Mason Lee',
                status: 'join',
              },
            ],
          },
        },
      ],
      metadata: {
        meetingId: '1234509876',
        meetingTopic: 'Replay Fixture Meeting',
        meetingUUID: 'meeting-uuid-1',
      },
    });

    recording.timeline = [
      {
        sequence: 1,
        timestamp: 1,
        relativeMs: 0,
        category: 'startup',
        type: 'config_response',
        payload: {
          response: {
            runningContext: 'inMeeting',
          },
        },
      },
      {
        sequence: 2,
        timestamp: 2,
        relativeMs: 1,
        category: 'sdk_call',
        type: 'getMeetingParticipants',
        payload: {
          response: {
            participants: [],
          },
        },
      },
      {
        sequence: 3,
        timestamp: 3,
        relativeMs: 2,
        category: 'sdk_call',
        type: 'getMeetingParticipants',
        payload: {
          response: {
            participants: [
              {
                participantUUID: 'participant-1',
                screenName: 'Mason Lee',
                role: 'attendee',
              },
            ],
          },
        },
      },
      {
        sequence: 4,
        timestamp: 4,
        relativeMs: 3,
        category: 'sdk_call',
        type: 'getWaitingRoomParticipants',
        payload: {
          response: {
            participants: [],
          },
        },
      },
    ];

    const responses = deriveMockResponsesFromRecording(recording);

    expect(responses.config).toEqual({
      runningContext: 'inMeeting',
    });
    expect(responses.getMeetingContext).toEqual({
      meetingID: '1234509876',
      meetingTopic: 'Replay Fixture Meeting',
    });
    expect(responses.getMeetingUUID).toEqual({
      meetingUUID: 'meeting-uuid-1',
    });
    expect(responses.getMeetingParticipants).toEqual([
      { participants: [] },
      {
        participants: [
          {
            participantUUID: 'participant-1',
            screenName: 'Mason Lee',
            role: 'attendee',
          },
        ],
      },
    ]);
    expect(responses.getWaitingRoomParticipants).toEqual({
      participants: [],
    });
  });

  it('describes whether a recording is callback-driven or snapshot-driven', () => {
    const recording = createInlineRecording({
      sessionId: 'fixture-description',
      events: [],
      metadata: {},
    });

    recording.timeline = [
      {
        sequence: 1,
        timestamp: 1,
        relativeMs: 0,
        category: 'user_action',
        type: 'manual_snapshot',
        payload: {
          source: 'meeting',
        },
      },
      {
        sequence: 2,
        timestamp: 2,
        relativeMs: 1,
        category: 'sdk_call',
        type: 'getMeetingParticipants',
        payload: {
          response: {
            participants: [],
          },
        },
      },
    ];

    expect(describeRecordingForReplay(recording)).toEqual({
      sessionId: 'fixture-description',
      hasSdkEvents: false,
      hasSnapshotPolling: true,
      userActions: ['manual_snapshot'],
      sdkEventTypes: [],
      sdkCallTypes: ['getMeetingParticipants'],
    });
  });
});
