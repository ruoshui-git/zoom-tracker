import { DateTime } from 'luxon';
import type {
  AliasMapping,
  AttendanceRow,
  MatchStatus,
  MeetingProfile,
  ReconciliationDecision,
  RosterPerson,
  SessionEvent,
  SessionMode,
  SessionRecord,
  SnapshotParticipant,
  ZoomParticipantRecord,
} from './models';
import {
  DEFAULT_PROFILE,
  DEFAULT_RETURN_WINDOW_MINUTES,
  type LiveStatus,
} from './models';
import { isLikelySharedName, normalizeName } from './name-utils';

export interface NameMatchResult {
  matchStatus: MatchStatus;
  person?: RosterPerson;
  people?: RosterPerson[];
}

interface ObservedState {
  zoomName: string;
  participantUUID: string;
  participantUUIDs: string[];
  role: string;
  currentLocation?: ZoomParticipantRecord['location'];
  isPresent: boolean;
  firstJoinAt?: string;
  lastSeenAt?: string;
  lastLeaveAt?: string;
  currentPresenceStartedAt?: string;
  totalPresenceMs: number;
  absenceCount: number;
  returnedAfterLongAbsence: boolean;
}

function getDecisionForName(
  zoomName: string,
  decisions: ReconciliationDecision[]
): ReconciliationDecision | undefined {
  const key = normalizeName(zoomName);
  return [...decisions]
    .reverse()
    .find((decision) => normalizeName(decision.zoomName) === key);
}

function uniquePeopleById(people: RosterPerson[]): RosterPerson[] {
  const seen = new Set<number>();
  return people.filter((person) => {
    if (seen.has(person.personId)) {
      return false;
    }
    seen.add(person.personId);
    return true;
  });
}

function candidatePeople(
  zoomName: string,
  rosterPeople: RosterPerson[],
  aliasMappings: AliasMapping[]
): RosterPerson[] {
  const normalizedZoomName = normalizeName(zoomName);
  const aliasPersonIds = aliasMappings
    .filter((alias) => normalizeName(alias.zoomName) === normalizedZoomName)
    .map((alias) => alias.personId);

  const exactMatches = rosterPeople.filter((person) => {
    const canonicalName = normalizeName(person.canonicalName);
    const canonicalPinyin = normalizeName(person.pinyin);
    return (
      canonicalName === normalizedZoomName || canonicalPinyin === normalizedZoomName
    );
  });

  return uniquePeopleById(
    rosterPeople
      .filter((person) => aliasPersonIds.includes(person.personId))
      .concat(exactMatches)
  );
}

export function matchZoomNameToRoster(
  zoomName: string,
  rosterPeople: RosterPerson[],
  aliasMappings: AliasMapping[],
  decisions: ReconciliationDecision[]
): NameMatchResult {
  const decision = getDecisionForName(zoomName, decisions);
  if (decision?.action === 'guest') {
    return { matchStatus: 'guest' };
  }

  if (
    (decision?.action === 'match' || decision?.action === 'provisional') &&
    decision.personId
  ) {
    const person = rosterPeople.find((row) => row.personId === decision.personId);
    if (person) {
      return { matchStatus: 'matched', person };
    }
  }

  if (decision?.action === 'split' && decision.splitPersonIds?.length) {
    const people = uniquePeopleById(
      decision.splitPersonIds
        .map((personId) => rosterPeople.find((row) => row.personId === personId))
        .filter((person): person is RosterPerson => Boolean(person))
    );
    if (people.length > 0) {
      return { matchStatus: 'split', people };
    }
  }

  const candidates = candidatePeople(zoomName, rosterPeople, aliasMappings);
  if (candidates.length === 1) {
    return { matchStatus: 'matched', person: candidates[0] };
  }
  if (candidates.length > 1) {
    // This is a data validation error - roster/alias names must be unique
    throw new Error(
      `Data validation error: Multiple roster matches for Zoom name "${zoomName}". ` +
      `Candidates: ${candidates.map(c => c.canonicalName).join(', ')}. ` +
      `Please fix roster/alias data to ensure all names are unique.`
    );
  }

  return { matchStatus: 'unmatched' };
}

export function annotateSnapshotParticipants(
  participants: ZoomParticipantRecord[],
  rosterPeople: RosterPerson[],
  aliasMappings: AliasMapping[],
  decisions: ReconciliationDecision[]
): SnapshotParticipant[] {
  return participants.map((participant) => {
    const match = matchZoomNameToRoster(
      participant.screenName,
      rosterPeople,
      aliasMappings,
      decisions
    );

    return {
      ...participant,
      matchedPersonId: match.person?.personId,
      matchedCanonicalName: match.person?.canonicalName,
      matchStatus: match.matchStatus,
    };
  });
}

export function getProfileById(
  profiles: MeetingProfile[],
  profileId?: string
): MeetingProfile {
  return profiles.find((profile) => profile.id === profileId) ?? DEFAULT_PROFILE;
}

export function guessMeetingProfile(
  meetingId: string | undefined,
  meetingTopic: string | undefined,
  profiles: MeetingProfile[]
) {
  if (!profiles.length) {
    return {};
  }

  if (meetingId) {
    const exact = profiles.find(
      (profile) => profile.active && profile.meetingIds.includes(meetingId)
    );
    if (exact) {
      return { profileId: exact.id, reason: `根据会议号 ${meetingId} 自动匹配` };
    }
  }

  const normalizedTopic = (meetingTopic ?? '').toLowerCase();
  const topicMatch = profiles.find(
    (profile) =>
      profile.active &&
      profile.topicKeywords.some((keyword) =>
        normalizedTopic.includes(keyword.toLowerCase())
      )
  );

  if (topicMatch) {
    return {
      profileId: topicMatch.id,
      reason: `根据会议标题“${meetingTopic}”自动匹配`,
    };
  }

  return {};
}

function profileAppliesToPerson(profile: MeetingProfile, person: RosterPerson): boolean {
  const subgroupMatch =
    profile.includedSubgroups.length === 0 ||
    profile.includedSubgroups.includes(person.group);
  return subgroupMatch;
}

function ensureObservedState(
  states: Map<string, ObservedState>,
  event: SessionEvent
): ObservedState {
  // Use normalized name as the key so that the same person rejoining keeps their state
  const key = normalizeName(event.participant.screenName);
  const existing = states.get(key);
  if (existing) {
    return existing;
  }

  const state: ObservedState = {
    zoomName: event.participant.screenName,
    participantUUID: event.participant.participantUUID,
    participantUUIDs: [event.participant.participantUUID],
    role: event.participant.role,
    isPresent: false,
    totalPresenceMs: 0,
    absenceCount: 0,
    returnedAfterLongAbsence: false,
  };
  states.set(key, state);
  return state;
}

function applyJoinLikeEvent(
  state: ObservedState,
  event: SessionEvent,
  returnWindowMinutes: number
) {
  const previousUUID = state.participantUUID;
  state.zoomName = event.participant.screenName;
  state.participantUUID = event.participant.participantUUID;
  // Track all UUIDs seen for this name (useful for detecting name changes or shared accounts)
  if (!state.participantUUIDs.includes(event.participant.participantUUID)) {
    state.participantUUIDs.push(event.participant.participantUUID);
  }
  state.role = event.participant.role;
  state.currentLocation = event.participant.location;

  if (!state.firstJoinAt) {
    state.firstJoinAt = event.timestamp;
  }

  if (!state.isPresent && state.lastLeaveAt) {
    const absenceMs =
      DateTime.fromISO(event.timestamp).toMillis() -
      DateTime.fromISO(state.lastLeaveAt).toMillis();
    if (absenceMs > returnWindowMinutes * 60 * 1000) {
      state.returnedAfterLongAbsence = true;
    }
  }

  if (!state.isPresent) {
    state.currentPresenceStartedAt = event.timestamp;
  }

  state.isPresent = true;
  state.lastSeenAt = event.timestamp;
}

function applyLeaveLikeEvent(state: ObservedState, event: SessionEvent) {
  state.zoomName = event.participant.screenName;
  state.participantUUID = event.participant.participantUUID;
  state.role = event.participant.role;
  state.lastSeenAt = event.timestamp;

  if (state.isPresent && state.currentPresenceStartedAt) {
    state.totalPresenceMs +=
      DateTime.fromISO(event.timestamp).toMillis() -
      DateTime.fromISO(state.currentPresenceStartedAt).toMillis();
    state.absenceCount += 1;
  }

  state.isPresent = false;
  state.currentLocation = undefined;
  state.currentPresenceStartedAt = undefined;
  state.lastLeaveAt = event.timestamp;
}

function buildObservedStates(
  events: SessionEvent[],
  returnWindowMinutes: number,
  referenceTime: string
) {
  const states = new Map<string, ObservedState>();

  for (const event of [...events].sort((left, right) =>
    left.timestamp.localeCompare(right.timestamp)
  )) {
    const state = ensureObservedState(states, event);
    switch (event.type) {
      case 'joinedBefore':
      case 'join':
      case 'waitingRoomJoinFromOutside':
      case 'waitingRoomJoinFromMeeting':
      case 'waitingRoomJoinedBefore':
        applyJoinLikeEvent(state, event, returnWindowMinutes);
        break;
      case 'leave':
      case 'waitingRoomLeave':
        applyLeaveLikeEvent(state, event);
        break;
    }
  }

  const referenceMillis = DateTime.fromISO(referenceTime).toMillis();
  for (const state of states.values()) {
    if (state.isPresent && state.currentPresenceStartedAt) {
      state.totalPresenceMs +=
        referenceMillis - DateTime.fromISO(state.currentPresenceStartedAt).toMillis();
    }
  }

  return states;
}

/**
 * Reconciles observed states with the current participant snapshot.
 * This ensures status is based on ground truth from Zoom SDK, not just event summation.
 * Fixes issues with out-of-order events (e.g., waiting room leave/join firing in wrong order).
 */
function reconcileStatesWithSnapshot(
  states: Map<string, ObservedState>,
  currentParticipants: ZoomParticipantRecord[],
  returnWindowMinutes: number
) {
  const now = new Date().toISOString();
  const currentByUUID = new Map(
    currentParticipants.map(p => [p.participantUUID, p])
  );
  
  // Update states for participants currently in meeting/waiting room
  for (const [uuid, participant] of currentByUUID.entries()) {
    let state = states.get(uuid);
    
    if (state) {
      // Update existing state with ground truth
      const wasPresent = state.isPresent;
      state.isPresent = true;
      state.currentLocation = participant.location;
      
      // If they were marked as left but are actually present, they returned
      if (!wasPresent && state.lastLeaveAt) {
        const leaveTime = DateTime.fromISO(state.lastLeaveAt).toMillis();
        const nowTime = Date.now();
        const absenceMinutes = (nowTime - leaveTime) / 1000 / 60;
        
        if (absenceMinutes > returnWindowMinutes) {
          state.returnedAfterLongAbsence = true;
          state.absenceCount += 1;
        }
      }
      
      // Update presence tracking
      if (!wasPresent) {
        state.currentPresenceStartedAt = now;
        state.lastSeenAt = now;
      }
    } else {
      // Create new state for participant we didn't see events for
      // (e.g., they joined before tracking started, or events were missed)
      state = {
        zoomName: participant.screenName,
        participantUUID: uuid,
        participantUUIDs: [uuid],
        role: participant.role,
        currentLocation: participant.location,
        isPresent: true,
        firstJoinAt: now,
        lastSeenAt: now,
        currentPresenceStartedAt: now,
        totalPresenceMs: 0,
        absenceCount: 0,
        returnedAfterLongAbsence: false,
      };
      states.set(uuid, state);
    }
  }
  
  // Mark states for participants NOT currently present
  for (const [uuid, state] of states.entries()) {
    if (!currentByUUID.has(uuid)) {
      // They were seen before but not now - mark as left
      if (state.isPresent) {
        state.isPresent = false;
        state.lastLeaveAt = now;
        state.currentPresenceStartedAt = undefined;
        
        // Add final presence duration
        if (state.firstJoinAt) {
          const firstJoinMillis = DateTime.fromISO(state.firstJoinAt).toMillis();
          const lastLeaveMillis = DateTime.fromISO(state.lastLeaveAt).toMillis();
          state.totalPresenceMs += lastLeaveMillis - firstJoinMillis;
        }
      }
      state.currentLocation = undefined;
    }
  }
}

function resolveCurrentStatus(
  baseStatus: LiveStatus,
  isExpected: boolean,
  wasLate: boolean,
  isPresent: boolean,
  hasBeenSeen: boolean
): LiveStatus {
  if (isExpected && !hasBeenSeen) {
    return 'missing';
  }

  if (!isPresent && hasBeenSeen && baseStatus !== 'guest') {
    return 'leftEarly';
  }

  if (baseStatus === 'present' && wasLate) {
    return 'late';
  }

  return baseStatus;
}

function buildRowsForObservedState(args: {
  state: ObservedState;
  profile: MeetingProfile;
  mode: SessionMode;
  rosterPeople: RosterPerson[];
  aliasMappings: AliasMapping[];
  decisions: ReconciliationDecision[];
  sessionStartedAt: string;
}): AttendanceRow[] {
  const { state, profile, mode, rosterPeople, aliasMappings, decisions, sessionStartedAt } =
    args;
  const match =
    mode === 'roster'
      ? matchZoomNameToRoster(state.zoomName, rosterPeople, aliasMappings, decisions)
      : { matchStatus: 'not-applicable' as MatchStatus };

  const wasLate =
    Boolean(state.firstJoinAt) &&
    DateTime.fromISO(state.firstJoinAt as string) >
      DateTime.fromISO(sessionStartedAt).plus({ minutes: profile.lateAfterMinutes });

  const baseStatus: LiveStatus = state.isPresent
    ? state.returnedAfterLongAbsence
      ? 'returnedAfterLongAbsence'
      : 'present'
    : 'leftEarly';

  const common = {
    participantUUID: state.participantUUID,
    participantUUIDs: state.participantUUIDs,
    zoomName: state.zoomName,
    zoomNames: [state.zoomName],
    role: state.role,
    firstJoinAt: state.firstJoinAt,
    lastSeenAt: state.lastSeenAt,
    totalPresenceMinutes: Math.round(state.totalPresenceMs / 60000),
    absenceCount: state.absenceCount,
    isCurrentlyPresent: state.isPresent,
    currentLocation: state.currentLocation,
    sharedName: isLikelySharedName(state.zoomName),
  };

  if (match.matchStatus === 'split' && match.people?.length) {
    const splitIds = match.people.map((person) => person.personId);
    const splitNames = match.people.map((person) => person.canonicalName);
    return match.people.map((person) => {
      const isExpected = profileAppliesToPerson(profile, person);
      return {
        entityId: `${normalizeName(state.zoomName)}:${person.personId}`,
        personId: person.personId,
        canonicalName: person.canonicalName,
        pinyin: person.pinyin,
        group: person.group,
        matchStatus: 'split',
        isExpected,
        hasBeenSeen: true,
        currentStatus: resolveCurrentStatus(
          baseStatus,
          isExpected,
          wasLate,
          state.isPresent,
          true
        ),
        wasLate,
        splitPersonIds: splitIds,
        splitCanonicalNames: splitNames,
        ...common,
      };
    });
  }

  if (match.matchStatus === 'matched' && match.person) {
    const isExpected = profileAppliesToPerson(profile, match.person);
    return [
      {
        entityId: normalizeName(state.zoomName),
        personId: match.person.personId,
        canonicalName: match.person.canonicalName,
        pinyin: match.person.pinyin,
        group: match.person.group,
        matchStatus: 'matched',
        isExpected,
        hasBeenSeen: true,
        currentStatus: resolveCurrentStatus(
          baseStatus,
          isExpected,
          wasLate,
          state.isPresent,
          true
        ),
        wasLate,
        ...common,
      },
    ];
  }

  if (match.matchStatus === 'guest') {
    return [
      {
        entityId: `guest:${normalizeName(state.zoomName)}`,
        matchStatus: 'guest',
        isExpected: false,
        hasBeenSeen: true,
        currentStatus: 'guest',
        wasLate: false,
        ...common,
      },
    ];
  }

  return [
    {
      entityId: `zoom:${normalizeName(state.zoomName)}`,
      matchStatus: match.matchStatus,
      isExpected: false,
      hasBeenSeen: true,
      currentStatus: baseStatus,
      wasLate: false,
      ...common,
    },
  ];
}

export function deriveAttendanceRows(
  session: SessionRecord,
  rosterPeople: RosterPerson[],
  aliasMappings: AliasMapping[],
  profiles: MeetingProfile[]
): AttendanceRow[] {
  const profile = getProfileById(profiles, session.selectedProfileId);
  const referenceTime = session.endedAt ?? new Date().toISOString();
  
  // Build states from events (for audit trail and historical data)
  const states = buildObservedStates(
    session.rawEvents,
    profile.returnWindowMinutes || DEFAULT_RETURN_WINDOW_MINUTES,
    referenceTime
  );
  
  // Reconcile with current participant snapshot (ground truth)
  // This fixes issues with out-of-order events and ensures status matches reality
  if (session.latestRoster && session.latestRoster.length > 0) {
    reconcileStatesWithSnapshot(
      states,
      session.latestRoster,
      profile.returnWindowMinutes || DEFAULT_RETURN_WINDOW_MINUTES
    );
  }

  const rows = new Map<string, AttendanceRow>();
  const seenMatchedPersonIds = new Set<number>();
  for (const state of states.values()) {
    const derived = buildRowsForObservedState({
      state,
      profile,
      mode: session.mode,
      rosterPeople,
      aliasMappings,
      decisions: session.reconciliationDecisions,
      sessionStartedAt: session.startedAt,
    });

    for (const row of derived) {
      rows.set(row.entityId, row);
      if (row.personId) {
        seenMatchedPersonIds.add(row.personId);
      }
    }
  }

  if (session.mode === 'roster') {
    for (const person of rosterPeople.filter((row) => row.active)) {
      if (
        !profileAppliesToPerson(profile, person) ||
        seenMatchedPersonIds.has(person.personId)
      ) {
        continue;
      }

      rows.set(String(person.personId), {
        entityId: String(person.personId),
        zoomName: person.canonicalName,
        zoomNames: [],
        personId: person.personId,
        canonicalName: person.canonicalName,
        pinyin: person.pinyin,
        group: person.group,
        matchStatus: 'matched',
        isExpected: true,
        hasBeenSeen: false,
        isCurrentlyPresent: false,
        currentStatus: 'missing',
        wasLate: false,
        totalPresenceMinutes: 0,
        absenceCount: 0,
        sharedName: false,
      });
    }
  }

  return [...rows.values()].sort((left, right) => {
    const leftLabel = left.canonicalName ?? left.zoomName;
    const rightLabel = right.canonicalName ?? right.zoomName;
    return leftLabel.localeCompare(rightLabel, 'zh-CN');
  });
}
