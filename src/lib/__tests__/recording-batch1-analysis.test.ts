import { describe, expect, it } from 'vitest';
import {
  describeRecordingForReplay,
  deriveMockResponsesFromRecording,
} from './recording-fixture';
import { loadRecordedSession } from './recording-test-helpers';
import {
  mapActionsToSdkEvents,
  summarizeRecording,
} from '../recording-analysis';

describe('recording analysis for zoomsdk-recordings-1', () => {
  it('captures the privilege-gained recording as a role-change plus later start action', () => {
    const recording = loadRecordedSession(
      'privilege-gained-mid-meeting-1775075068177.json',
      'zoomsdk-recordings-1'
    );
    const descriptor = describeRecordingForReplay(recording);
    const summary = summarizeRecording(recording);
    const responses = deriveMockResponsesFromRecording(recording);
    const actionMappings = mapActionsToSdkEvents(recording);

    expect(descriptor).toMatchObject({
      hasSdkEvents: true,
      hasSnapshotPolling: false,
      userActions: ['start_session'],
      sdkEventTypes: ['onMyUserContextChange'],
    });
    expect(summary.timelineTypeCounts['startup:config_response']).toBe(1);
    expect(responses.config).toMatchObject({
      unsupportedApis: expect.arrayContaining([
        'getMeetingParticipants',
        'getWaitingRoomParticipants',
        'onParticipantChange',
      ]),
    });
    expect(actionMappings).toHaveLength(1);
    expect(actionMappings[0]?.action.type).toBe('start_session');
    expect(actionMappings[0]?.sdkCalls).toEqual([]);
    const meetingUuidResponses = Array.isArray(responses.getMeetingUUID)
      ? responses.getMeetingUUID
      : [responses.getMeetingUUID];
    expect(meetingUuidResponses).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          meetingUUID: 'kDiF5y9ir5oxhL/2FTWt6A==',
        }),
      ])
    );
  });

  it('captures the privilege-lost recording with a later attendee role transition', () => {
    const recording = loadRecordedSession(
      'privilege-lost-mid-meeting-1775075287756.json',
      'zoomsdk-recordings-1'
    );
    const summary = summarizeRecording(recording);
    const descriptor = describeRecordingForReplay(recording);

    expect(descriptor.sdkEventTypes).toEqual(
      expect.arrayContaining(['onParticipantChange', 'onMyUserContextChange'])
    );
    expect(summary.eventTypeCounts).toMatchObject({
      onParticipantChange: 1,
      onMyUserContextChange: 1,
    });
    expect(summary.warnings).toEqual([]);
  });

  it('flags the new admit burst as ordering-sensitive mixed same-timestamp events', () => {
    const recording = loadRecordedSession(
      'waiting-room-multiple-admit-burst-1775069449381.json',
      'zoomsdk-recordings-1'
    );
    const summary = summarizeRecording(recording);

    expect(summary.eventCount).toBe(6);
    expect(summary.warnings).toContainEqual({
      type: 'same_timestamp_mixed_events',
      message: 'Multiple event types share timestamp 1775069456',
      timestamp: 1775069456,
      eventTypes: ['onWaitingRoomParticipantLeave', 'onParticipantChange'],
    });
  });
});
