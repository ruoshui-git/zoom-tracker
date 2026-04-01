import { afterEach, describe, expect, it } from 'vitest';
import { zoomSdkWrapper } from './zoom-sdk-wrapper';

describe('zoomSdkWrapper recording schema', () => {
  afterEach(() => {
    zoomSdkWrapper.resetTestState();
  });

  it('buffers startup entries before recording and serializes timeline entries', () => {
    zoomSdkWrapper.recordStartup('config_request', {
      capabilities: ['getMeetingParticipants'],
    });

    zoomSdkWrapper.startRecording('wrapper-test', {
      meetingTopic: 'Wrapper Test',
    });
    zoomSdkWrapper.recordUserAction('trigger_sync', {
      source: 'meeting',
    });
    const recording = zoomSdkWrapper.stopRecording();

    expect(recording?.schemaVersion).toBe(2);
    expect(recording?.timeline?.map((entry) => `${entry.category}:${entry.type}`)).toEqual([
      'startup:config_request',
      'startup:recording_started',
      'user_action:trigger_sync',
    ]);
    expect(recording?.metadata.meetingTopic).toBe('Wrapper Test');
  });
});
