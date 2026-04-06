import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { db } from '../../database/db';
import type { ZoomParticipantRecord } from '../models';
import { buildPinyin } from '../name-utils';
import {
  captureManualSnapshot,
  ensureDefaultProfile,
  replaceLatestRoster,
  startNewSession,
} from '../repository';
import {
  describeRecordingForReplay,
  deriveMockResponsesFromRecording,
} from './recording-fixture';
import {
  mapActionsToSdkEvents,
  summarizeRecording,
} from '../recording-analysis';
import type {
  RecordedSession,
  ZoomSdkMockResponses,
} from '../zoom-sdk-wrapper';

const ALL_TABLES = [
  db.sessions,
  db.sessionPolicies,
  db.rosterPeople,
  db.aliasMappings,
  db.meetingProfiles,
  db.aliasMutationOutbox,
  db.aliasMutationReviewItems,
  db.processedAliasMutations,
  db.sessionSyncAcks,
  db.appMeta,
] as const;

async function clearDatabase() {
  await Promise.all(ALL_TABLES.map((table) => table.clear()));
}

function loadRecording(fileName: string): RecordedSession {
  const fullPath = path.resolve(__dirname, `./zoomsdk-recordings/${fileName}`);
  return JSON.parse(readFileSync(fullPath, 'utf8')) as RecordedSession;
}

function asSequentialResponses<T>(value: T | T[] | undefined): T[] {
  if (value === undefined) {
    return [];
  }

  return Array.isArray(value) ? value : [value];
}

function responseAt<T>(responses: T[], index: number) {
  return responses[Math.min(index, responses.length - 1)];
}

function buildRosterSnapshot(args: {
  meeting: ZoomSdkMockResponses['getMeetingParticipants'] | undefined;
  waitingRoom: ZoomSdkMockResponses['getWaitingRoomParticipants'] | undefined;
}): ZoomParticipantRecord[] {
  const mapParticipants = (
    participants:
      | ZoomSdkMockResponses['getMeetingParticipants']['participants']
      | ZoomSdkMockResponses['getWaitingRoomParticipants']['participants']
      | undefined,
    location: ZoomParticipantRecord['location']
  ) =>
    (participants ?? []).map((participant, index) => {
      const screenName =
        participant.screenName?.trim() || `Unnamed ${location} ${index + 1}`;
      return {
        participantUUID:
          participant.participantUUID?.trim() ||
          `${location}-${screenName}-${index + 1}`,
        screenName,
        screenNamePinyin: buildPinyin(screenName),
        role: participant.role ?? '',
        location,
      } satisfies ZoomParticipantRecord;
    });

  return mapParticipants(args.meeting?.participants, 'meeting')
    .concat(mapParticipants(args.waitingRoom?.participants, 'waiting-room'))
    .sort((left, right) => {
      if (left.location !== right.location) {
        return left.location === 'meeting' ? -1 : 1;
      }

      return left.screenNamePinyin.localeCompare(
        right.screenNamePinyin,
        'zh-CN'
      );
    });
}

describe('recorded polling workflows', () => {
  beforeEach(async () => {
    localStorage.clear();
    await clearDatabase();
    await ensureDefaultProfile();
  });

  afterEach(async () => {
    await clearDatabase();
  });

  it('applies a recorded rename snapshot sequence without creating a second attendee', async () => {
    const recording = loadRecording('rename-while-present-1775010591362.json');
    const replayDescriptor = describeRecordingForReplay(recording);
    const responses = deriveMockResponsesFromRecording(recording);
    const meetingSnapshots = asSequentialResponses(
      responses.getMeetingParticipants
    );
    const waitingRoomSnapshots = asSequentialResponses(
      responses.getWaitingRoomParticipants
    );

    expect(replayDescriptor).toMatchObject({
      hasSdkEvents: false,
      hasSnapshotPolling: true,
      sdkCallTypes: ['getMeetingParticipants', 'getWaitingRoomParticipants'],
    });
    expect(meetingSnapshots.length).toBeGreaterThanOrEqual(2);

    const session = await startNewSession({
      meetingId: String(recording.metadata.meetingId ?? ''),
      meetingTopic: String(recording.metadata.meetingTopic ?? ''),
      meetingUUID: String(recording.metadata.meetingUUID ?? ''),
    });
    const sessionId = Number(session.id);

    await replaceLatestRoster(
      sessionId,
      buildRosterSnapshot({
        meeting: responseAt(meetingSnapshots, 0),
        waitingRoom: responseAt(waitingRoomSnapshots, 0),
      })
    );
    await replaceLatestRoster(
      sessionId,
      buildRosterSnapshot({
        meeting: responseAt(meetingSnapshots, meetingSnapshots.length - 1),
        waitingRoom: responseAt(
          waitingRoomSnapshots,
          waitingRoomSnapshots.length - 1
        ),
      })
    );

    const stored = await db.sessions.get(sessionId);
    const renamedParticipant = stored?.sessionParticipants.find((participant) =>
      participant.screenNames.includes('Mason Leonardo')
    );

    expect(stored?.nameChangeEvents).toHaveLength(1);
    expect(stored?.nameChangeEvents[0]).toMatchObject({
      previousScreenName: 'Mason Lee',
      nextScreenName: 'Mason Leonardo',
    });
    expect(renamedParticipant?.screenNames).toEqual(
      expect.arrayContaining(['Mason Lee', 'Mason Leonardo'])
    );
    expect(
      (stored?.latestRoster ?? []).some(
        (participant) => participant.screenName === 'Mason Leonardo'
      )
    ).toBe(true);
    expect(
      (stored?.latestRoster ?? []).some(
        (participant) => participant.screenName === 'Mason Lee'
      )
    ).toBe(false);
  });

  it('captures a manual snapshot from recorded snapshot responses', async () => {
    const recording = loadRecording(
      'manual-snapshot-during-meeting-1775011081473.json'
    );
    const replayDescriptor = describeRecordingForReplay(recording);
    const responses = deriveMockResponsesFromRecording(recording);
    const meetingSnapshots = asSequentialResponses(
      responses.getMeetingParticipants
    );
    const waitingRoomSnapshots = asSequentialResponses(
      responses.getWaitingRoomParticipants
    );

    expect(replayDescriptor.userActions).toEqual(['take_manual_snapshot']);
    expect(meetingSnapshots.length).toBeGreaterThanOrEqual(2);

    const session = await startNewSession({
      meetingId: String(recording.metadata.meetingId ?? ''),
      meetingTopic: String(recording.metadata.meetingTopic ?? ''),
      meetingUUID: String(recording.metadata.meetingUUID ?? ''),
    });
    const sessionId = Number(session.id);

    await replaceLatestRoster(
      sessionId,
      buildRosterSnapshot({
        meeting: responseAt(meetingSnapshots, 0),
        waitingRoom: responseAt(waitingRoomSnapshots, 0),
      })
    );

    const snapshot = await captureManualSnapshot(
      sessionId,
      buildRosterSnapshot({
        meeting: responseAt(meetingSnapshots, meetingSnapshots.length - 1),
        waitingRoom: responseAt(
          waitingRoomSnapshots,
          waitingRoomSnapshots.length - 1
        ),
      })
    );
    const stored = await db.sessions.get(sessionId);

    expect(snapshot.participants).toHaveLength(8);
    expect(
      snapshot.participants.some(
        (participant) => participant.screenName === 'Random Guest'
      )
    ).toBe(true);
    expect(
      snapshot.participants.some(
        (participant) => participant.screenName === 'Admin'
      )
    ).toBe(true);
    expect(stored?.manualSnapshots).toHaveLength(1);
    expect(stored?.latestRoster).toHaveLength(8);
  });

  it('maps the recorded manual sync action to its SDK calls and message callback', async () => {
    const recording = loadRecording(
      'manual-sync-during-meeting-1775010951353.json'
    );
    const replayDescriptor = describeRecordingForReplay(recording);
    const actionMappings = mapActionsToSdkEvents(recording);

    expect(replayDescriptor).toMatchObject({
      hasSdkEvents: true,
      hasSnapshotPolling: true,
      userActions: ['trigger_sync'],
      sdkEventTypes: ['onMessage'],
    });
    expect(actionMappings).toHaveLength(1);
    expect(actionMappings[0]?.action.type).toBe('trigger_sync');
    expect(actionMappings[0]?.sdkCalls).toHaveLength(6);
    expect([
      ...new Set(actionMappings[0]?.sdkCalls.map((entry) => entry.type)),
    ]).toEqual(['getMeetingParticipants', 'getWaitingRoomParticipants']);
    expect(actionMappings[0]?.sdkEvents.map((entry) => entry.type)).toEqual([
      'onMessage',
    ]);
  });

  it('keeps the real same-timestamp admit recording flagged for ordering-sensitive replay', () => {
    const recording = loadRecording(
      'waiting-room-leave-plus-join-1775010058492.json'
    );
    const summary = summarizeRecording(recording);

    expect(summary.eventCount).toBe(2);
    expect(summary.warnings).toContainEqual({
      type: 'same_timestamp_mixed_events',
      message: 'Multiple event types share timestamp 1775010069',
      timestamp: 1775010069,
      eventTypes: ['onWaitingRoomParticipantLeave', 'onParticipantChange'],
    });
  });
});
