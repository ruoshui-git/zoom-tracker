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
  participantUUID: string;  // Current UUID (updated on rejoin)
  participantUUIDs: string[];  // All UUIDs seen for this participant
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
): MeetingProfile | undefined {
  return profiles.find((profile) => profile.id === profileId);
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
      reason: `根据会议标题"${meetingTopic}"自动匹配`,
    };
  }

  // No specific match found - return default profile from DB
  const defaultProfile = profiles.find(p => p.isDefault);
  if (defaultProfile) {
    return {
      profileId: defaultProfile.id,
      reason: `使用默认配置`,
    };
  }

  // Fallback: return first active profile
  const firstActive = profiles.find(p => p.active);
  if (firstActive) {
    return {
      profileId: firstActive.id,
      reason: `使用第一个可用配置`,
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

  console.debug(`[session-engine] applyJoinLikeEvent for ${state.zoomName}:`, {
    eventType: event.type,
    timestamp: event.timestamp,
    firstJoinAtBefore: state.firstJoinAt,
    isPresentBefore: state.isPresent,
    lastLeaveAtBefore: state.lastLeaveAt,
  });

  if (!state.firstJoinAt) {
    state.firstJoinAt = event.timestamp;
    console.debug(`[session-engine] Setting firstJoinAt to ${event.timestamp}`);
  }

  if (!state.isPresent && state.lastLeaveAt) {
    const absenceMs =
      DateTime.fromISO(event.timestamp).toMillis() -
      DateTime.fromISO(state.lastLeaveAt).toMillis();
    const absenceMinutes = absenceMs / 60000;
    console.debug(`[session-engine] Absence duration: ${absenceMinutes.toFixed(2)} min, returnWindow: ${returnWindowMinutes} min`);
    if (absenceMs > returnWindowMinutes * 60 * 1000) {
      state.returnedAfterLongAbsence = true;
      console.debug(`[session-engine] Marked as returnedAfterLongAbsence (absence ${absenceMinutes.toFixed(2)} > ${returnWindowMinutes} min)`);
    } else {
      console.debug(`[session-engine] Short absence - NOT marking as returnedAfterLongAbsence`);
    }
  }

  if (!state.isPresent) {
    state.currentPresenceStartedAt = event.timestamp;
    console.debug(`[session-engine] Setting currentPresenceStartedAt to ${event.timestamp}`);
  }

  state.isPresent = true;
  state.lastSeenAt = event.timestamp;
  console.debug(`[session-engine] After join: isPresent=${state.isPresent}, lastSeenAt=${state.lastSeenAt}, returnedAfterLongAbsence=${state.returnedAfterLongAbsence}`);
}

function applyLeaveLikeEvent(state: ObservedState, event: SessionEvent) {
  console.debug(`[session-engine] applyLeaveLikeEvent for ${state.zoomName}:`, {
    eventType: event.type,
    timestamp: event.timestamp,
    isPresentBefore: state.isPresent,
    firstJoinAt: state.firstJoinAt,
    lastSeenAt: state.lastSeenAt,
    currentPresenceStartedAt: state.currentPresenceStartedAt,
  });

  state.zoomName = event.participant.screenName;
  state.participantUUID = event.participant.participantUUID;
  state.role = event.participant.role;
  state.lastSeenAt = event.timestamp;

  if (state.isPresent && state.currentPresenceStartedAt) {
    const presenceMs =
      DateTime.fromISO(event.timestamp).toMillis() -
      DateTime.fromISO(state.currentPresenceStartedAt).toMillis();
    state.totalPresenceMs += presenceMs;
    state.absenceCount += 1;
    console.debug(`[session-engine] Added ${Math.round(presenceMs/1000)}s presence, total now ${Math.round(state.totalPresenceMs/60000)}min, absenceCount=${state.absenceCount}`);
  }

  state.isPresent = false;
  state.currentLocation = undefined;
  state.currentPresenceStartedAt = undefined;
  state.lastLeaveAt = event.timestamp;
  console.debug(`[session-engine] After leave: isPresent=${state.isPresent}, lastLeaveAt=${state.lastLeaveAt}, firstJoinAt preserved=${state.firstJoinAt}`);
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
  returnWindowMinutes: number,
  mode: SessionMode
) {
  const now = new Date().toISOString();
  const currentByUUID = new Map(
    currentParticipants.map(p => [p.participantUUID, p])
  );

  console.debug('[session-engine] reconcileStatesWithSnapshot called');
  console.debug('[session-engine] mode:', mode);
  console.debug('[session-engine] currentParticipants count:', currentParticipants.length);
  console.debug('[session-engine] currentParticipants:', currentParticipants.map(p => ({
    screenName: p.screenName,
    participantUUID: p.participantUUID,
    location: p.location,
  })));
  console.debug('[session-engine] existing states count:', states.size);
  console.debug('[session-engine] existing state keys:', Array.from(states.keys()));

  // Update states for participants currently in meeting/waiting room
  for (const [uuid, participant] of currentByUUID.entries()) {
    console.debug('[session-engine] Processing participant:', {
      screenName: participant.screenName,
      uuid: uuid,
      location: participant.location,
    });
    
    let state = states.get(uuid);
    console.debug('[session-engine] Initial state lookup by UUID:', uuid, '->', state ? 'FOUND' : 'NOT FOUND');

    // Generic mode: also search by name for rejoin with new UUID
    if (!state && mode === 'generic') {
      const normalizedName = normalizeName(participant.screenName);
      console.debug('[session-engine] Generic mode - searching by normalized name:', normalizedName);
      
      // Search for a state that was previously present (not a new participant)
      state = Array.from(states.values()).find(
        s => normalizeName(s.zoomName) === normalizedName && s.absenceCount > 0
      );
      console.debug('[session-engine] Search by name with absenceCount > 0:', state ? 'FOUND' : 'NOT FOUND');

      // If not found by absence, search for any name match (including currently present)
      if (!state) {
        state = Array.from(states.values()).find(
          s => normalizeName(s.zoomName) === normalizedName
        );
        console.debug('[session-engine] Search by name (any):', state ? 'FOUND' : 'NOT FOUND');
      }

      // Update UUID tracking if found by name
      if (state && !state.participantUUIDs.includes(uuid)) {
        console.debug('[session-engine] Adding UUID to state.participantUUIDs:', uuid);
        state.participantUUIDs.push(uuid);
      }
    }

    if (state) {
      // Update existing state with ground truth
      const wasPresent = state.isPresent;
      console.debug('[session-engine] Updating existing state - wasPresent:', wasPresent, 'now setting isPresent: true');
      console.debug('[session-engine] State before update:', {
        zoomName: state.zoomName,
        participantUUID: state.participantUUID,
        participantUUIDs: state.participantUUIDs,
        firstJoinAt: state.firstJoinAt,
        lastSeenAt: state.lastSeenAt,
        lastLeaveAt: state.lastLeaveAt,
        returnedAfterLongAbsence: state.returnedAfterLongAbsence,
      });
      state.isPresent = true;
      state.currentLocation = participant.location;
      state.participantUUID = uuid;  // Update to current UUID

      // If they were marked as left but are actually present, they returned
      // Note: returnedAfterLongAbsence is set in applyJoinLikeEvent, not here
      if (!wasPresent && state.lastLeaveAt) {
        console.debug('[session-engine] Participant returned, incrementing absenceCount');
        state.absenceCount += 1;
      }

      // Update presence tracking
      if (!wasPresent) {
        console.debug('[session-engine] Setting currentPresenceStartedAt to now');
        state.currentPresenceStartedAt = now;
        // Don't update lastSeenAt here - only set in event handlers
      }
      console.debug('[session-engine] State after update:', {
        zoomName: state.zoomName,
        participantUUID: state.participantUUID,
        isPresent: state.isPresent,
        absenceCount: state.absenceCount,
        currentLocation: state.currentLocation,
        firstJoinAt: state.firstJoinAt,  // Should be preserved!
        lastSeenAt: state.lastSeenAt,
      });
    } else {
      console.debug('[session-engine] Creating NEW state for participant');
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

  // Mark states for participants NOT currently present (neither meeting nor waiting room)
  for (const [stateKey, state] of states.entries()) {
    // Check if this state's UUID(s) are in the current roster
    // The state key is normalized name, not UUID, so we need to check state.participantUUIDs
    const current = currentByUUID.get(state.participantUUID) || 
                    state.participantUUIDs.some(uuid => currentByUUID.has(uuid));

    if (!current) {
      console.debug('[session-engine] Participant NOT in current roster:', state.zoomName, '- marking as left');
      // Truly not in meeting or waiting room - mark as left
      if (state.isPresent) {
        state.isPresent = false;
        state.lastLeaveAt = now;
        state.currentPresenceStartedAt = undefined;
        state.currentLocation = undefined;

        // Add final presence duration
        if (state.currentPresenceStartedAt) {
          const startMillis = DateTime.fromISO(state.currentPresenceStartedAt).toMillis();
          const nowMillis = DateTime.fromISO(now).toMillis();
          state.totalPresenceMs += nowMillis - startMillis;
        }
      }
    } else {
      console.debug('[session-engine] Participant IS in current roster:', state.zoomName, '- keeping as present');
    }
    // If current exists, they're present (either in meeting or waiting room)
    // Don't touch any timestamps here!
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
  lateThresholdMinutes: number;
  sessionEvents: SessionEvent[];
}): AttendanceRow[] {
  const { state, profile, mode, rosterPeople, aliasMappings, decisions, sessionStartedAt, lateThresholdMinutes, sessionEvents } =
    args;
  
  console.debug('[session-engine] buildRowsForObservedState called for:', state.zoomName);
  console.debug('[session-engine] mode:', mode, 'state.isPresent:', state.isPresent, 'state.absenceCount:', state.absenceCount);
  console.debug('[session-engine] state.firstJoinAt:', state.firstJoinAt, 'state.lastSeenAt:', state.lastSeenAt, 'state.lastLeaveAt:', state.lastLeaveAt);
  console.debug('[session-engine] state.returnedAfterLongAbsence:', state.returnedAfterLongAbsence);
  
  const match =
    mode === 'roster'
      ? matchZoomNameToRoster(state.zoomName, rosterPeople, aliasMappings, decisions)
      : { matchStatus: 'not-applicable' as MatchStatus };

  console.debug('[session-engine] match result:', match.matchStatus);

  // Find earliest join event for this participant
  // Priority 1: Match by UUID (most reliable)
  // Priority 2: Match by name (generic mode fallback)
  const joinEvents = sessionEvents.filter(e => {
    // UUID match (current or historical)
    if (e.participant.participantUUID === state.participantUUID ||
        state.participantUUIDs.includes(e.participant.participantUUID)) {
      return true;
    }
    // Name match (generic mode fallback)
    if (mode === 'generic' &&
        normalizeName(e.participant.screenName) === normalizeName(state.zoomName)) {
      return true;
    }
    return false;
  });

  console.debug('[session-engine] joinEvents found:', joinEvents.length);
  if (joinEvents.length > 0) {
    console.debug('[session-engine] joinEvents timestamps:', joinEvents.map(e => e.timestamp));
  }

  const actualFirstJoin = joinEvents.length > 0
    ? DateTime.fromISO(joinEvents[0].timestamp)
    : (state.firstJoinAt ? DateTime.fromISO(state.firstJoinAt) : DateTime.fromISO(sessionStartedAt));

  const sessionStart = DateTime.fromISO(sessionStartedAt);
  const lateThreshold = sessionStart.plus({ minutes: lateThresholdMinutes });
  const wasLate = actualFirstJoin > lateThreshold;

  console.debug('[session-engine] actualFirstJoin:', actualFirstJoin.toISO());
  console.debug('[session-engine] sessionStartedAt:', sessionStartedAt);
  console.debug('[session-engine] lateThresholdMinutes:', lateThresholdMinutes);
  console.debug('[session-engine] lateThreshold time:', lateThreshold.toISO());
  console.debug('[session-engine] wasLate:', wasLate, '(actualFirstJoin > lateThreshold)');

  const baseStatus: LiveStatus = state.isPresent
    ? state.returnedAfterLongAbsence
      ? 'returnedAfterLongAbsence'
      : 'present'
    : 'leftEarly';

  console.debug('[session-engine] baseStatus (before resolve):', baseStatus);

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
      const finalStatus = resolveCurrentStatus(
        baseStatus,
        isExpected,
        wasLate,
        state.isPresent,
        true
      );
      console.debug('[session-engine] SPLIT finalStatus:', finalStatus, 'isExpected:', isExpected, 'baseStatus:', baseStatus);
      return {
        entityId: `${normalizeName(state.zoomName)}:${person.personId}`,
        personId: person.personId,
        canonicalName: person.canonicalName,
        pinyin: person.pinyin,
        group: person.group,
        matchStatus: 'split',
        isExpected,
        hasBeenSeen: true,
        currentStatus: finalStatus,
        wasLate,
        splitPersonIds: splitIds,
        splitCanonicalNames: splitNames,
        ...common,
      };
    });
  }

  if (match.matchStatus === 'matched' && match.person) {
    const isExpected = profileAppliesToPerson(profile, match.person);
    const finalStatus = resolveCurrentStatus(
      baseStatus,
      isExpected,
      wasLate,
      state.isPresent,
      true
    );
    console.debug('[session-engine] MATCHED finalStatus:', finalStatus, 'isExpected:', isExpected, 'baseStatus:', baseStatus, 'state.isPresent:', state.isPresent);
    console.debug('[session-engine] MATCHED row times:', {
      firstJoinAt: state.firstJoinAt,
      lastSeenAt: state.lastSeenAt,
      wasLate: wasLate,
      totalPresenceMinutes: Math.round(state.totalPresenceMs / 60000),
      absenceCount: state.absenceCount,
    });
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
        currentStatus: finalStatus,
        wasLate,
        ...common,
      },
    ];
  }

  if (match.matchStatus === 'guest') {
    console.debug('[session-engine] GUEST status');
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

  console.debug('[session-engine] FALLBACK (unmatched/not-applicable) currentStatus:', baseStatus);
  
  // In generic mode, also apply late status resolution
  const finalStatus = baseStatus === 'present' && wasLate ? 'late' : baseStatus;
  
  console.debug('[session-engine] FALLBACK row times:', {
    firstJoinAt: state.firstJoinAt,
    lastSeenAt: state.lastSeenAt,
    wasLate: wasLate,
    totalPresenceMinutes: Math.round(state.totalPresenceMs / 60000),
    absenceCount: state.absenceCount,
    finalStatus: finalStatus,
  });
  return [
    {
      entityId: `zoom:${normalizeName(state.zoomName)}`,
      matchStatus: match.matchStatus,
      isExpected: false,
      hasBeenSeen: true,
      currentStatus: finalStatus,
      wasLate,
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
  const profile = getProfileById(profiles, session.selectedProfileId) ?? profiles.find(p => p.isDefault) ?? profiles[0];
  const referenceTime = session.endedAt ?? new Date().toISOString();

  // Use session-specific settings (copied from profile at bootstrap, can be customized)
  const lateThresholdMinutes = session.lateThresholdMinutes;
  const returnWindowMinutes = session.returnWindowMinutes;

  console.debug('[session-engine] deriveAttendanceRows called');
  console.debug('[session-engine] Session mode:', session.mode);
  console.debug('[session-engine] Session startedAt:', session.startedAt);
  console.debug('[session-engine] Profile:', profile?.name);
  console.debug('[session-engine] lateThresholdMinutes:', lateThresholdMinutes);
  console.debug('[session-engine] returnWindowMinutes:', returnWindowMinutes);
  console.debug('[session-engine] rawEvents count:', session.rawEvents.length);
  console.debug('[session-engine] latestRoster count:', session.latestRoster?.length ?? 0);
  console.debug('[session-engine] latestRoster:', session.latestRoster);

  // Build states from events (for audit trail and historical data)
  const states = buildObservedStates(
    session.rawEvents,
    returnWindowMinutes,
    referenceTime
  );

  console.debug('[session-engine] States after buildObservedStates:', states.size);
  for (const [key, state] of states.entries()) {
    console.debug(`[session-engine] State[${key}]:`, {
      zoomName: state.zoomName,
      participantUUID: state.participantUUID,
      isPresent: state.isPresent,
      absenceCount: state.absenceCount,
      returnedAfterLongAbsence: state.returnedAfterLongAbsence,
      firstJoinAt: state.firstJoinAt,
      lastSeenAt: state.lastSeenAt,
      lastLeaveAt: state.lastLeaveAt,
      totalPresenceMs: state.totalPresenceMs,
    });
  }

  // Reconcile with current participant snapshot (ground truth)
  // This fixes issues with out-of-order events and ensures status matches reality
  if (session.latestRoster && session.latestRoster.length > 0) {
    console.debug('[session-engine] Calling reconcileStatesWithSnapshot');
    reconcileStatesWithSnapshot(
      states,
      session.latestRoster,
      returnWindowMinutes,
      session.mode
    );
    
    console.debug('[session-engine] States after reconcileStatesWithSnapshot:', states.size);
    for (const [key, state] of states.entries()) {
      console.debug(`[session-engine] State[${key}]:`, {
        zoomName: state.zoomName,
        participantUUID: state.participantUUID,
        isPresent: state.isPresent,
        absenceCount: state.absenceCount,
        returnedAfterLongAbsence: state.returnedAfterLongAbsence,
        currentLocation: state.currentLocation,
      });
    }
  } else {
    console.debug('[session-engine] Skipping reconciliation - latestRoster is empty');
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
      lateThresholdMinutes,
      sessionEvents: session.rawEvents,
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
