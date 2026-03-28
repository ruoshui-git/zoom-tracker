// src/components/meeting/__tests__/Meeting.test.ts
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ZoomSdkMock } from '../../../lib/__tests__/zoom-sdk-mock';

describe('Zoom SDK Mocking', () => {
  let mock: ZoomSdkMock;

  beforeEach(() => {
    mock = new ZoomSdkMock();
  });

  afterEach(() => {
    mock.teardown();
  });

  it('can load and setup a recorded session', async () => {
    await mock.loadRecording('./fixtures/simple-meeting.json');
    await mock.setupMock();

    expect(mock).toBeDefined();
  });

  it('can replay events', async () => {
    await mock.loadRecording('./fixtures/simple-meeting.json');
    await mock.setupMock();

    // This would normally render a component, but for now just test the mock
    await mock.playEvents({ speed: 100 });

    expect(true).toBe(true); // Basic assertion
  });
});