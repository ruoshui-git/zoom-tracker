import { describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import {
  deriveAttendanceRows,
  buildRosterObservation,
  applyRosterObservationToSessionParticipants,
  resolveSessionParticipantForRecord,
} from '../session-engine';
import type { SessionRecord, MovementEvent, RosterPerson, MeetingProfile, ZoomParticipantRecord } from '../models';

// Load the recorded fixture
const recordingFixture = JSON.parse(
  readFileSync(
    join(__dirname, 'fixtures', 'recording-20260328-235314-EnterExit.json'),
    'utf-8'
  )
);

// Key timestamps from the console logs (in ISO format)
const TIMESTAMPS = {
  // Session started at 23:53:14.126Z
  SESSION_START: '2026-03-28T23:53:14.126Z',
  
  // First roster observation with 毛若水 joining
  MAO_JOIN: '2026-03-28T23:53:14.135Z',
  
  // Three participants join waiting room at 23:55:07.000Z
  WAITING_ROOM_JOIN: '2026-03-28T23:55:07.000Z',
  
  // Mason Lee joins meeting at 23:55:28.899Z (timestamp 1774742128899)
  MASON_JOIN_MEETING: '2026-03-28T23:55:28.899Z',
  
  // 李浩然 joins meeting at 23:55:28.901Z
  LI_JOIN_MEETING: '2026-03-28T23:55:28.901Z',
  
  // 陈雨桐 joins meeting at 23:55:28.902Z
  CHEN_JOIN_MEETING: '2026-03-28T23:55:28.902Z',
  
  // Mason Lee leaves at 23:56:22.737Z (timestamp 1774742182737)
  MASON_LEAVE_1: '2026-03-28T23:56:22.737Z',
  
  // 陈雨桐 leaves at 23:56:54.242Z
  CHEN_LEAVE_1: '2026-03-28T23:56:54.242Z',
  
  // 李浩然 leaves at 23:57:16.955Z
  LI_LEAVE_1: '2026-03-28T23:57:16.955Z',
  
  // All three rejoin from waiting room at 23:57:51.839Z
  ALL_REJOIN: '2026-03-28T23:57:51.839Z',
  
  // Mason Lee leaves again at 23:59:10.508Z
  MASON_LEAVE_2: '2026-03-28T23:59:10.508Z',
  
  // 陈雨桐 leaves again at 24:00:29.284Z  
  CHEN_LEAVE_2: '2026-03-28T24:00:29.284Z',
  
  // 李浩然 leaves again at 24:00:38.221Z
  LI_LEAVE_2: '2026-03-28T24:00:38.221Z',
};

// Participant UUIDs from the recording
const UUIDS = {
  MASON_1: 'B3C478B6-38E6-D772-F86E-D285DA543B3D',
  LI_1: '26D4D0F1-78AF-ABAF-079D-376F738A2F9B',
  CHEN_1: 'A0D0861E-4F7E-2353-4227-E820E6A60526',
  MASON_2: '7C7F5F42-5936-03E6-4B97-5F2935588ECC',
  LI_2: 'AE96DA58-865A-2A3E-0FF7-C40D11F034D4',
  CHEN_2: '64CEC5FE-01D8-8FBC-F398-97DBBF44E1EC',
};

function makeTestSession(): SessionRecord {
  return {
    sessionId: 'test-session',
    originSessionKey: 'test-origin',
    sessionRevision: 1,
    recordSource: 'meeting_live',
    startedAt: TIMESTAMPS.SESSION_START,
    endedAt: undefined,
    isActive: true,
    needsExport: false,
    mode: 'generic',
    privilegeAcquiredAt: TIMESTAMPS.SESSION_START,
    meetingUUID: undefined,
    meetingId: undefined,
    meetingTopic: 'Test Meeting',
    guessedProfileId: undefined,
    selectedProfileId: undefined,
    lateThresholdMinutes: 10,
    returnWindowMinutes: 8,
    movementEvents: [],
    sessionParticipants: [],
    rosterObservations: [],
    nameChangeEvents: [],
    selectedIncludedSubgroups: [],
    latestRoster: [],
    manualSnapshots: [],
    reconciliationDecisions: [],
    derivedRows: [],
    raiseHandEntries: [],
    raiseHandCaptures: [],
    exportedAt: undefined,
    lastSubmittedAt: undefined,
  };
}

function makeTestProfile(): MeetingProfile {
  return {
    id: 'test-profile',
    name: 'Test Profile',
    description: 'Test',
    includedSubgroups: [],
    lateAfterMinutes: 10,
    returnWindowMinutes: 8,
    meetingIds: [],
    topicKeywords: [],
    specialParticipants: [],
    blacklist: [],
    groupSortOrder: [],
    active: true,
    isDefault: true,
  };
}

describe('Recording Fixture - lastSeenAt Tracking', () => {
  it('should track Mason Lee lastSeenAt correctly after first join at 23:55:28.899Z', () => {
    const session = makeTestSession();
    
    // Simulate Mason Lee joining from waiting room
    const joinEvent: MovementEvent = {
      id: 'join-mason-1',
      timestamp: TIMESTAMPS.MASON_JOIN_MEETING,
      type: 'join',
      sessionParticipantId: 'participant-mason-1',
      participant: {
        participantUUID: UUIDS.MASON_1,
        screenName: 'Mason Lee',
        screenNamePinyin: 'Mason Lee',
        role: 'attendee',
        location: 'meeting',
      },
    };
    
    // Resolve participant
    const resolution = resolveSessionParticipantForRecord({
      sessionParticipants: session.sessionParticipants,
      participant: joinEvent.participant,
      timestamp: TIMESTAMPS.MASON_JOIN_MEETING,
    });
    
    session.sessionParticipants = resolution.participants;
    
    // Add movement event
    session.movementEvents.push(joinEvent);
    
    // Add roster observation (simulating the roster snapshot after join)
    const observation = buildRosterObservation(
      [joinEvent.participant],
      TIMESTAMPS.MASON_JOIN_MEETING
    );
    session.rosterObservations.push(observation);
    session.latestRoster = [joinEvent.participant];
    
    const observationResult = applyRosterObservationToSessionParticipants({
      sessionParticipants: session.sessionParticipants,
      observation,
    });
    session.sessionParticipants = observationResult.sessionParticipants;
    
    // Derive attendance rows
    const rows = deriveAttendanceRows(
      session,
      [],
      [],
      [makeTestProfile()]
    );
    
    const masonRow = rows.find(row => row.zoomName === 'Mason Lee');
    
    expect(masonRow).toBeDefined();
    expect(masonRow!.lastSeenAt).toBe(TIMESTAMPS.MASON_JOIN_MEETING);
  });

  it('should track 毛若水 lastSeenAt as 23:53:14.135Z even after other participants join at 23:55:07', () => {
    const session = makeTestSession();
    
    // 毛若水 joined at session start
    const maoParticipant: ZoomParticipantRecord = {
      participantUUID: 'MAO-UUID-1',
      screenName: '毛若水',
      screenNamePinyin: '毛若水',
      role: 'host',
      location: 'meeting',
    };
    
    const maoJoinEvent: MovementEvent = {
      id: 'join-mao',
      timestamp: TIMESTAMPS.MAO_JOIN,
      type: 'joinedBefore',
      sessionParticipantId: 'participant-mao',
      participant: maoParticipant,
    };
    
    session.movementEvents.push(maoJoinEvent);
    
    // Three participants join waiting room at 23:55:07
    const waitingRoomParticipants: ZoomParticipantRecord[] = [
      {
        participantUUID: UUIDS.MASON_1,
        screenName: 'Mason Lee',
        screenNamePinyin: 'Mason Lee',
        role: 'attendee',
        location: 'waiting-room',
      },
      {
        participantUUID: UUIDS.LI_1,
        screenName: '李浩然',
        screenNamePinyin: '李浩然',
        role: 'attendee',
        location: 'waiting-room',
      },
      {
        participantUUID: UUIDS.CHEN_1,
        screenName: '陈雨桐',
        screenNamePinyin: '陈雨桐',
        role: 'attendee',
        location: 'waiting-room',
      },
    ];
    
    // Add waiting room join events
    for (const participant of waitingRoomParticipants) {
      const wrEvent: MovementEvent = {
        id: `wr-join-${participant.screenName}`,
        timestamp: TIMESTAMPS.WAITING_ROOM_JOIN,
        type: 'waitingRoomJoinFromOutside',
        sessionParticipantId: `participant-${participant.screenName}`,
        participant,
      };
      session.movementEvents.push(wrEvent);
    }
    
    // Create roster observation at 23:55:07 with all 4 participants
    const rosterObservation = buildRosterObservation(
      [maoParticipant, ...waitingRoomParticipants],
      TIMESTAMPS.WAITING_ROOM_JOIN
    );
    session.rosterObservations.push(rosterObservation);
    session.latestRoster = [maoParticipant, ...waitingRoomParticipants];
    
    // Apply roster observation
    const observationResult = applyRosterObservationToSessionParticipants({
      sessionParticipants: session.sessionParticipants,
      observation: rosterObservation,
    });
    session.sessionParticipants = observationResult.sessionParticipants;
    
    // Derive attendance rows
    const rows = deriveAttendanceRows(
      session,
      [],
      [],
      [makeTestProfile()]
    );
    
    const maoRow = rows.find(row => row.zoomName === '毛若水');
    
    expect(maoRow).toBeDefined();
    
    // BUG: This will FAIL because buildAttendanceStates overwrites 毛若水's lastSeenAt
    // with the referenceTime (23:55:07.000Z) even though 毛若水 was last seen at 23:53:14.135Z
    expect(maoRow!.lastSeenAt).toBe(TIMESTAMPS.MAO_JOIN);
    expect(maoRow!.lastSeenAt).not.toBe(TIMESTAMPS.WAITING_ROOM_JOIN);
  });

  it('should preserve Mason Lee lastSeenAt as 23:56:22.737Z after he leaves', () => {
    const session = makeTestSession();

    // Mason Lee joins at 23:55:28.899Z
    const masonJoinEvent: MovementEvent = {
      id: 'join-mason',
      timestamp: TIMESTAMPS.MASON_JOIN_MEETING,
      type: 'join',
      sessionParticipantId: '', // Will be set after resolution
      participant: {
        participantUUID: UUIDS.MASON_1,
        screenName: 'Mason Lee',
        screenNamePinyin: 'Mason Lee',
        role: 'attendee',
        location: 'meeting',
      },
    };

    session.movementEvents.push(masonJoinEvent);

    // Resolve participant for join - this generates the actual sessionParticipantId
    const joinResolution = resolveSessionParticipantForRecord({
      sessionParticipants: session.sessionParticipants,
      participant: masonJoinEvent.participant,
      timestamp: TIMESTAMPS.MASON_JOIN_MEETING,
    });
    session.sessionParticipants = joinResolution.participants;
    
    // Update the join event with the actual sessionParticipantId
    masonJoinEvent.sessionParticipantId = joinResolution.participant.sessionParticipantId;

    // Mason Lee leaves at 23:56:22.737Z - MUST use the same sessionParticipantId
    const masonLeaveEvent: MovementEvent = {
      id: 'leave-mason',
      timestamp: TIMESTAMPS.MASON_LEAVE_1,
      type: 'leave',
      sessionParticipantId: joinResolution.participant.sessionParticipantId, // ← Use actual ID!
      participant: {
        participantUUID: UUIDS.MASON_1,
        screenName: 'Mason Lee',
        screenNamePinyin: 'Mason Lee',
        role: 'attendee',
        location: 'meeting',
      },
    };

    session.movementEvents.push(masonLeaveEvent);

    // Create roster observation AFTER Mason left (he's not in the roster)
    const rosterObservation = buildRosterObservation(
      [], // Mason is not present
      TIMESTAMPS.MASON_LEAVE_1
    );
    session.rosterObservations.push(rosterObservation);
    session.latestRoster = [];

    // Apply roster observation
    const observationResult = applyRosterObservationToSessionParticipants({
      sessionParticipants: session.sessionParticipants,
      observation: rosterObservation,
    });
    session.sessionParticipants = observationResult.sessionParticipants;

    // Derive attendance rows
    const rows = deriveAttendanceRows(
      session,
      [],
      [],
      [makeTestProfile()]
    );

    const masonRow = rows.find(row => row.zoomName === 'Mason Lee');

    expect(masonRow).toBeDefined();

    // This should PASS now that we're using the correct sessionParticipantId
    expect(masonRow!.lastSeenAt).toBe(TIMESTAMPS.MASON_LEAVE_1);
  });

  it('should correctly track multiple join/leave cycles for the same person', () => {
    const session = makeTestSession();
    
    // Mason Lee first join at 23:55:28.899Z
    const masonJoin1: MovementEvent = {
      id: 'join-mason-1',
      timestamp: TIMESTAMPS.MASON_JOIN_MEETING,
      type: 'join',
      sessionParticipantId: 'participant-mason-1',
      participant: {
        participantUUID: UUIDS.MASON_1,
        screenName: 'Mason Lee',
        screenNamePinyin: 'Mason Lee',
        role: 'attendee',
        location: 'meeting',
      },
    };
    
    // Resolve first participant
    const resolution1 = resolveSessionParticipantForRecord({
      sessionParticipants: session.sessionParticipants,
      participant: masonJoin1.participant,
      timestamp: TIMESTAMPS.MASON_JOIN_MEETING,
    });
    session.sessionParticipants = resolution1.participants;
    
    // Mason Lee first leave at 23:56:22.737Z
    const masonLeave1: MovementEvent = {
      id: 'leave-mason-1',
      timestamp: TIMESTAMPS.MASON_LEAVE_1,
      type: 'leave',
      sessionParticipantId: 'participant-mason-1',
      participant: {
        participantUUID: UUIDS.MASON_1,
        screenName: 'Mason Lee',
        screenNamePinyin: 'Mason Lee',
        role: 'attendee',
        location: 'meeting',
      },
    };
    
    session.movementEvents.push(masonJoin1, masonLeave1);
    
    // Mason Lee second join (new UUID) at 23:57:51.839Z
    const masonJoin2: MovementEvent = {
      id: 'join-mason-2',
      timestamp: TIMESTAMPS.ALL_REJOIN,
      type: 'join',
      sessionParticipantId: 'participant-mason-2',
      participant: {
        participantUUID: UUIDS.MASON_2,
        screenName: 'Mason Lee',
        screenNamePinyin: 'Mason Lee',
        role: 'attendee',
        location: 'meeting',
      },
    };
    
    // Resolve second participant
    const resolution2 = resolveSessionParticipantForRecord({
      sessionParticipants: session.sessionParticipants,
      participant: masonJoin2.participant,
      timestamp: TIMESTAMPS.ALL_REJOIN,
    });
    session.sessionParticipants = resolution2.participants;
    
    // Mason Lee second leave at 23:59:10.508Z
    const masonLeave2: MovementEvent = {
      id: 'leave-mason-2',
      timestamp: TIMESTAMPS.MASON_LEAVE_2,
      type: 'leave',
      sessionParticipantId: 'participant-mason-2',
      participant: {
        participantUUID: UUIDS.MASON_2,
        screenName: 'Mason Lee',
        screenNamePinyin: 'Mason Lee',
        role: 'attendee',
        location: 'meeting',
      },
    };
    
    session.movementEvents.push(masonJoin2, masonLeave2);
    
    // Create roster observation after second leave
    const rosterObservation = buildRosterObservation(
      [],
      TIMESTAMPS.MASON_LEAVE_2
    );
    session.rosterObservations.push(rosterObservation);
    session.latestRoster = [];
    
    // Apply roster observation
    const observationResult = applyRosterObservationToSessionParticipants({
      sessionParticipants: session.sessionParticipants,
      observation: rosterObservation,
    });
    session.sessionParticipants = observationResult.sessionParticipants;
    
    // Derive attendance rows
    const rows = deriveAttendanceRows(
      session,
      [],
      [],
      [makeTestProfile()]
    );
    
    // Find all Mason Lee rows (there should be 2 for the 2 separate sessions)
    const masonRows = rows.filter(row => row.zoomName === 'Mason Lee');
    
    expect(masonRows.length).toBeGreaterThanOrEqual(1);
    
    // The latest Mason Lee entry should have lastSeenAt = 23:59:10.508Z (second leave time)
    const latestMasonRow = masonRows[masonRows.length - 1];
    
    // BUG: This will FAIL because lastSeenAt gets overwritten with referenceTime
    expect(latestMasonRow.lastSeenAt).toBe(TIMESTAMPS.MASON_LEAVE_2);
  });

  it('should NOT overwrite lastSeenAt when participant is present during roster observation', () => {
    const session = makeTestSession();
    
    // Participant joins at 23:53:14.135Z
    const joinEvent: MovementEvent = {
      id: 'join-test',
      timestamp: TIMESTAMPS.MAO_JOIN,
      type: 'join',
      sessionParticipantId: 'participant-test',
      participant: {
        participantUUID: 'TEST-UUID',
        screenName: 'Test User',
        screenNamePinyin: 'Test User',
        role: 'attendee',
        location: 'meeting',
      } satisfies ZoomParticipantRecord,
    };
    
    session.movementEvents.push(joinEvent);
    
    // Create roster observation 2 minutes later - participant still present
    const rosterObservation = buildRosterObservation(
      [joinEvent.participant],
      TIMESTAMPS.WAITING_ROOM_JOIN // 23:55:07.000Z - almost 2 minutes after join
    );
    session.rosterObservations.push(rosterObservation);
    session.latestRoster = [joinEvent.participant];
    
    // Apply roster observation
    const observationResult = applyRosterObservationToSessionParticipants({
      sessionParticipants: session.sessionParticipants,
      observation: rosterObservation,
    });
    session.sessionParticipants = observationResult.sessionParticipants;
    
    // Derive attendance rows
    const rows = deriveAttendanceRows(
      session,
      [],
      [],
      [makeTestProfile()]
    );
    
    const testRow = rows.find(row => row.zoomName === 'Test User');
    
    expect(testRow).toBeDefined();
    
    // BUG: This will FAIL - lastSeenAt should remain 23:53:14.135Z (actual last seen time)
    // but gets overwritten to 23:55:07.000Z (roster observation time)
    expect(testRow!.lastSeenAt).toBe(TIMESTAMPS.MAO_JOIN);
    expect(testRow!.lastSeenAt).not.toBe(TIMESTAMPS.WAITING_ROOM_JOIN);
  });

  it('should track lastSeenAt correctly for participant who leaves and does not return', () => {
    const session = makeTestSession();
    
    const participant: ZoomParticipantRecord = {
      participantUUID: 'LEAVE-TEST-UUID',
      screenName: 'Leave Test',
      screenNamePinyin: 'Leave Test',
      role: 'attendee',
      location: 'meeting',
    };
    
    // Join at time T1
    const joinEvent: MovementEvent = {
      id: 'join-leave-test',
      timestamp: TIMESTAMPS.MASON_JOIN_MEETING,
      type: 'join',
      sessionParticipantId: 'participant-leave-test',
      participant,
    };
    
    // Leave at time T2 (30 seconds later)
    const leaveEvent: MovementEvent = {
      id: 'leave-leave-test',
      timestamp: TIMESTAMPS.MASON_LEAVE_1,
      type: 'leave',
      sessionParticipantId: 'participant-leave-test',
      participant,
    };
    
    session.movementEvents.push(joinEvent, leaveEvent);
    
    // Roster observation AFTER they left - they should NOT be in roster
    const rosterObservation = buildRosterObservation(
      [], // Empty - participant has left
      TIMESTAMPS.MASON_LEAVE_1
    );
    session.rosterObservations.push(rosterObservation);
    session.latestRoster = [];
    
    // Apply roster observation
    const observationResult = applyRosterObservationToSessionParticipants({
      sessionParticipants: session.sessionParticipants,
      observation: rosterObservation,
    });
    session.sessionParticipants = observationResult.sessionParticipants;
    
    // Derive attendance rows
    const rows = deriveAttendanceRows(
      session,
      [],
      [],
      [makeTestProfile()]
    );
    
    const leaveTestRow = rows.find(row => row.zoomName === 'Leave Test');
    
    expect(leaveTestRow).toBeDefined();
    expect(leaveTestRow!.isCurrentlyPresent).toBe(false);
    
    // BUG: This will FAIL - lastSeenAt should be the leave time, not overwritten
    expect(leaveTestRow!.lastSeenAt).toBe(TIMESTAMPS.MASON_LEAVE_1);
  });
});
