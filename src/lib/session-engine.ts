import { DateTime } from 'luxon';
import type {
  AliasMapping,
  AttendanceRow,
  MatchStatus,
  MeetingProfile,
  MovementEvent,
  NameChangeEvent,
  ParticipantIdentityResolution,
  ReconciliationDecision,
  RosterObservation,
  RosterPerson,
  SessionParticipant,
  SessionRecord,
  SessionMode,
  SnapshotParticipant,
  ZoomParticipantRecord,
} from './models';
import { type LiveStatus } from './models';
import {
  buildPinyin,
  isLikelySharedName,
  normalizeName,
  normalizeGroup,
  parseSharedNameTokens,
} from './name-utils';
import { profileIncludesGroup } from './profile-patterns';
import { randomSuffix } from './random-id';
import { createAppDebugLogger } from './debug-log';

const log = createAppDebugLogger('session-engine');

export interface NameMatchResult {
  matchStatus: MatchStatus;
  person?: RosterPerson;
  people?: RosterPerson[];
}

interface AttendanceState {
  participant: SessionParticipant;
  isPresent: boolean;
  firstJoinAt?: string;
  lastSeenAt?: string;
  lastLeaveAt?: string;
  currentPresenceStartedAt?: string;
  totalPresenceMs: number;
  absenceCount: number;
  returnedAfterLongAbsence: boolean;
  currentLocation?: ZoomParticipantRecord['location'];
}

function logAttendanceDebug(message: string, details: Record<string, unknown>) {
  log.debug(`[session-engine] ${message}`, details);
}

function formatMinutes(ms: number) {
  return Math.round(ms / 60000);
}

const MOVEMENT_EVENT_PRIORITY: Record<MovementEvent['type'], number> = {
  joinedBefore: 10,
  waitingRoomJoinedBefore: 10,
  waitingRoomJoinFromOutside: 10,
  waitingRoomLeave: 20,
  join: 30,
  leave: 40,
  presenceUnknown: 45,
  waitingRoomJoinFromMeeting: 50,
  breakoutPresence: 60,
};

function compareMovementEvents(left: MovementEvent, right: MovementEvent) {
  const timestampCompare = left.timestamp.localeCompare(right.timestamp);
  if (timestampCompare !== 0) {
    return timestampCompare;
  }

  const leftPriority = MOVEMENT_EVENT_PRIORITY[left.type] ?? 999;
  const rightPriority = MOVEMENT_EVENT_PRIORITY[right.type] ?? 999;
  if (leftPriority !== rightPriority) {
    return leftPriority - rightPriority;
  }

  return left.id.localeCompare(right.id);
}

function isWaitingRoomLeavePairedWithJoin(
  leaveEvent: MovementEvent,
  sortedEvents: MovementEvent[],
  leaveEventIndex: number
): boolean {
  const leaveTimestampMs = DateTime.fromISO(leaveEvent.timestamp).toMillis();
  const toleranceMs = 5000; // ±5 seconds to account for network jitter

  // Search through events to find a same-participant join within tolerance
  for (let i = 0; i < sortedEvents.length; i += 1) {
    const candidate = sortedEvents[i];

    // Must match same participant and be a join event
    if (
      candidate.type !== 'join' ||
      candidate.sessionParticipantId !== leaveEvent.sessionParticipantId
    ) {
      continue;
    }

    const joinTimestampMs = DateTime.fromISO(candidate.timestamp).toMillis();
    const timeDiffMs = Math.abs(joinTimestampMs - leaveTimestampMs);

    // Join must be within tolerance window and result in meeting location
    if (
      timeDiffMs <= toleranceMs &&
      candidate.participant.location === 'meeting'
    ) {
      return true;
    }
  }

  return false;
}

interface ParticipantResolutionResult {
  participant: SessionParticipant;
  participants: SessionParticipant[];
  resolution: ParticipantIdentityResolution;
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
      canonicalName === normalizedZoomName ||
      canonicalPinyin === normalizedZoomName
    );
  });

  return uniquePeopleById(
    rosterPeople
      .filter((person) => aliasPersonIds.includes(person.personId))
      .concat(exactMatches)
  );
}

export function getSharedNameSplitCandidates(
  zoomName: string,
  rosterPeople: RosterPerson[]
): RosterPerson[] {
  if (!isLikelySharedName(zoomName)) {
    return [];
  }

  const tokens = parseSharedNameTokens(zoomName);
  const matched: RosterPerson[] = [];
  const seen = new Set<number>();

  for (const token of tokens) {
    const normalizedToken = normalizeName(token);
    const person = rosterPeople.find(
      (row) =>
        normalizeName(row.canonicalName) === normalizedToken ||
        normalizeName(row.pinyin) === normalizedToken
    );

    if (person && !seen.has(person.personId)) {
      seen.add(person.personId);
      matched.push(person);
    }
  }

  return matched;
}

export function getNameChangeReviewParticipantIds(
  session: SessionRecord,
  rosterPeople: RosterPerson[],
  aliasMappings: AliasMapping[]
): Set<string> {
  const resolvedIds = new Set(
    (session.reconciliationDecisions || [])
      .filter((decision) =>
        ['match', 'guest', 'split', 'name_change_keep_match'].includes(
          decision.action
        )
      )
      .map((decision) => decision.sessionParticipantId)
  );

  // Imported sessions may not store renames in order, so pick the earliest by time.
  const firstEventByParticipant = new Map<string, string>();
  const orderedEvents = (session.nameChangeEvents || [])
    .map((event, index) => ({ event, index, time: Date.parse(event.timestamp || '') }))
    .sort((a, b) =>
      Number.isFinite(a.time) && Number.isFinite(b.time) && a.time !== b.time
        ? a.time - b.time
        : a.index - b.index
    );
  for (const { event } of orderedEvents) {
    if (!firstEventByParticipant.has(event.sessionParticipantId)) {
      firstEventByParticipant.set(
        event.sessionParticipantId,
        event.previousScreenName
      );
    }
  }

  const currentIdsByParticipant = new Map<string, Set<number>>();
  for (const row of session.derivedRows || []) {
    if (!row.sessionParticipantId) continue;
    const ids = currentIdsByParticipant.get(row.sessionParticipantId) || new Set<number>();
    if (typeof row.personId === 'number') ids.add(row.personId);
    for (const id of row.splitPersonIds || []) ids.add(id);
    currentIdsByParticipant.set(row.sessionParticipantId, ids);
  }

  const pendingNameChangeIds = new Set<string>();
  for (const [participantId, previousName] of firstEventByParticipant) {
    if (resolvedIds.has(participantId)) continue;
    const previousMatch = matchZoomNameToRoster(
      previousName,
      rosterPeople,
      aliasMappings
    );
    if (previousMatch.matchStatus !== 'matched' || !previousMatch.person) continue;
    const currentIds = currentIdsByParticipant.get(participantId) || new Set<number>();
    if (!currentIds.has(previousMatch.person.personId)) {
      pendingNameChangeIds.add(participantId);
    }
  }
  return pendingNameChangeIds;
}

export function getDuplicateNameDisambiguator(
  sessionParticipantId: string
): string {
  if (!sessionParticipantId) {
    return '';
  }

  const normalized = sessionParticipantId
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase();
  if (normalized.length >= 4) {
    return normalized.slice(-4);
  }

  const hash = Array.from(sessionParticipantId)
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
    .toString(36)
    .toUpperCase();
  return hash.slice(-4).padStart(4, '0');
}

export function getSplitSuggestionsForZoomName(
  zoomName: string,
  session: SessionRecord,
  rosterPeople: RosterPerson[]
): RosterPerson[] {
  const normalizedZoomName = normalizeName(zoomName);
  const splitDecisions = (session.reconciliationDecisions || [])
    .filter((d) => d.action === 'split' && d.splitPersonIds?.length)
    .filter(
      (d) =>
        normalizeName(d.zoomNameAtDecision ?? d.zoomName) === normalizedZoomName
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  if (!splitDecisions.length) {
    return [];
  }

  const candidate = splitDecisions[0];
  const people = uniquePeopleById(
    (candidate.splitPersonIds || [])
      .map((id) => rosterPeople.find((row) => row.personId === id))
      .filter((person): person is RosterPerson => Boolean(person))
  );

  return people.length >= 2 ? people : [];
}

export function matchZoomNameToRoster(
  zoomName: string,
  rosterPeople: RosterPerson[],
  aliasMappings: AliasMapping[]
): NameMatchResult {
  const candidates = candidatePeople(zoomName, rosterPeople, aliasMappings);
  if (candidates.length === 1) {
    return { matchStatus: 'matched', person: candidates[0] };
  }
  if (candidates.length > 1) {
    throw new Error(
      `Data validation error: Multiple roster matches for Zoom name "${zoomName}". ` +
        `Candidates: ${candidates.map((candidate) => candidate.canonicalName).join(', ')}.`
    );
  }
  return { matchStatus: 'unmatched' };
}

function getDecisionForParticipant(
  sessionParticipantId: string,
  decisions: ReconciliationDecision[]
): ReconciliationDecision | undefined {
  return [...decisions]
    .reverse()
    .find((decision) => decision.sessionParticipantId === sessionParticipantId);
}

export function matchSessionParticipantToRoster(
  participant: SessionParticipant,
  rosterPeople: RosterPerson[],
  aliasMappings: AliasMapping[],
  decisions: ReconciliationDecision[]
): NameMatchResult {
  const decision = getDecisionForParticipant(
    participant.sessionParticipantId,
    decisions
  );

  if (decision?.action === 'guest') {
    return { matchStatus: 'guest' };
  }

  if (decision?.action === 'match' && decision.personId) {
    const person = rosterPeople.find(
      (row) => row.personId === decision.personId
    );
    if (person) {
      return { matchStatus: 'matched', person };
    }
  }

  if (decision?.action === 'name_change_keep_match' && decision.personId) {
    const person = rosterPeople.find(
      (row) => row.personId === decision.personId
    );
    if (person) {
      return { matchStatus: 'matched', person };
    }
  }

  if (decision?.action === 'split' && decision.splitPersonIds?.length) {
    const people = uniquePeopleById(
      decision.splitPersonIds
        .map((personId) =>
          rosterPeople.find((row) => row.personId === personId)
        )
        .filter((person): person is RosterPerson => Boolean(person))
    );
    if (people.length > 0) {
      return { matchStatus: 'split', people };
    }
  }

  return matchZoomNameToRoster(
    participant.currentScreenName,
    rosterPeople,
    aliasMappings
  );
}

function makeSessionParticipantId() {
  return `participant-${Date.now()}-${randomSuffix(6)}`;
}

function cloneParticipant(participant: SessionParticipant): SessionParticipant {
  return {
    ...participant,
    participantUUIDs: [...participant.participantUUIDs],
    screenNames: [...participant.screenNames],
  };
}

function pushUnique<T>(values: T[], value: T) {
  if (!values.includes(value)) {
    values.push(value);
  }
}

function syncParticipantIdentityFromRecord(
  participant: SessionParticipant,
  record: ZoomParticipantRecord
) {
  participant.currentParticipantUUID = record.participantUUID;
  pushUnique(participant.participantUUIDs, record.participantUUID);
  participant.currentScreenName = record.screenName;
  pushUnique(participant.screenNames, record.screenName);
  participant.role = record.role;
  participant.currentLocation = record.location;
}

function findParticipantByUUID(
  participants: SessionParticipant[],
  participantUUID: string
) {
  return participants.find((candidate) =>
    candidate.participantUUIDs.includes(participantUUID)
  );
}

function resolveByUniqueInactiveName(args: {
  participants: SessionParticipant[];
  normalizedName: string;
  activeUUIDs: Set<string>;
}) {
  // Never stitch by name while another live participant already owns that name.
  // Once duplicate names exist concurrently, we stop guessing until a later
  // rename makes the identities distinguishable again.
  const hasActiveDuplicate = args.participants.some((participant) => {
    if (normalizeName(participant.currentScreenName) !== args.normalizedName) {
      return false;
    }
    return args.activeUUIDs.has(participant.currentParticipantUUID);
  });
  if (hasActiveDuplicate) {
    return undefined;
  }

  const candidates = args.participants.filter((participant) => {
    if (normalizeName(participant.currentScreenName) !== args.normalizedName) {
      return false;
    }
    return !args.activeUUIDs.has(participant.currentParticipantUUID);
  });

  return candidates.length === 1 ? candidates[0] : undefined;
}

function resolveByUniqueInactiveRosterMatch(args: {
  participants: SessionParticipant[];
  zoomName: string;
  rosterPeople?: RosterPerson[];
  aliasMappings?: AliasMapping[];
  activeUUIDs: Set<string>;
}) {
  const rosterPeople = args.rosterPeople ?? [];
  const aliasMappings = args.aliasMappings ?? [];

  if (rosterPeople.length === 0) {
    return undefined;
  }

  const incomingPeople = candidatePeople(
    args.zoomName,
    rosterPeople,
    aliasMappings
  );
  if (incomingPeople.length !== 1) {
    return undefined;
  }

  const targetPersonId = incomingPeople[0].personId;
  const matchesTargetPerson = (participant: SessionParticipant) =>
    candidatePeople(
      participant.currentScreenName,
      rosterPeople,
      aliasMappings
    ).some((person) => person.personId === targetPersonId);

  const hasActiveConflict = args.participants.some((participant) => {
    if (!args.activeUUIDs.has(participant.currentParticipantUUID)) {
      return false;
    }

    return matchesTargetPerson(participant);
  });
  if (hasActiveConflict) {
    return undefined;
  }

  const inactiveCandidates = args.participants.filter((participant) => {
    if (args.activeUUIDs.has(participant.currentParticipantUUID)) {
      return false;
    }

    return matchesTargetPerson(participant);
  });

  return inactiveCandidates.length === 1 ? inactiveCandidates[0] : undefined;
}

function updateParticipantFromRosterRecord(args: {
  participant: SessionParticipant;
  record: ZoomParticipantRecord;
  timestamp: string;
  hasAmbiguousName: boolean;
  resolution: ParticipantIdentityResolution;
}) {
  const next = cloneParticipant(args.participant);
  const previousName = next.currentScreenName;

  next.currentParticipantUUID = args.record.participantUUID;
  pushUnique(next.participantUUIDs, args.record.participantUUID);
  next.currentScreenName = args.record.screenName;
  pushUnique(next.screenNames, args.record.screenName);
  next.role = args.record.role;
  next.currentLocation = args.record.location;
  next.lastSeenAt = args.timestamp;
  next.identityResolution = args.resolution;
  next.hasAmbiguousName = next.hasAmbiguousName || args.hasAmbiguousName;

  return { next, previousName };
}

export function resolveSessionParticipantForRecord(args: {
  sessionParticipants: SessionParticipant[];
  participant: ZoomParticipantRecord;
  timestamp: string;
  activeUUIDs?: Set<string>;
  rosterPeople?: RosterPerson[];
  aliasMappings?: AliasMapping[];
}): ParticipantResolutionResult {
  const participants = args.sessionParticipants.map(cloneParticipant);
  const byUUID = findParticipantByUUID(
    participants,
    args.participant.participantUUID
  );
  const normalizedName = normalizeName(args.participant.screenName);
  const activeUUIDs = args.activeUUIDs ?? new Set<string>();
  const hasAmbiguousName =
    Array.from(activeUUIDs).filter((uuid) => {
      const candidate = findParticipantByUUID(participants, uuid);
      return (
        candidate &&
        normalizeName(candidate.currentScreenName) === normalizedName
      );
    }).length > 1;

  if (byUUID) {
    const { next } = updateParticipantFromRosterRecord({
      participant: byUUID,
      record: args.participant,
      timestamp: args.timestamp,
      hasAmbiguousName,
      resolution: 'uuid_direct',
    });
    const index = participants.findIndex(
      (candidate) =>
        candidate.sessionParticipantId === byUUID.sessionParticipantId
    );
    participants[index] = next;
    return {
      participant: next,
      participants,
      resolution: 'uuid_direct',
    };
  }

  const byName = resolveByUniqueInactiveName({
    participants,
    normalizedName,
    activeUUIDs,
  });

  if (byName) {
    const { next } = updateParticipantFromRosterRecord({
      participant: byName,
      record: args.participant,
      timestamp: args.timestamp,
      hasAmbiguousName,
      resolution: 'name_rejoin',
    });
    const index = participants.findIndex(
      (candidate) =>
        candidate.sessionParticipantId === byName.sessionParticipantId
    );
    participants[index] = next;
    return {
      participant: next,
      participants,
      resolution: 'name_rejoin',
    };
  }

  const byRosterMatch = resolveByUniqueInactiveRosterMatch({
    participants,
    zoomName: args.participant.screenName,
    rosterPeople: args.rosterPeople,
    aliasMappings: args.aliasMappings,
    activeUUIDs,
  });

  if (byRosterMatch) {
    const { next } = updateParticipantFromRosterRecord({
      participant: byRosterMatch,
      record: args.participant,
      timestamp: args.timestamp,
      hasAmbiguousName,
      resolution: 'name_rejoin',
    });
    const index = participants.findIndex(
      (candidate) =>
        candidate.sessionParticipantId === byRosterMatch.sessionParticipantId
    );
    participants[index] = next;
    return {
      participant: next,
      participants,
      resolution: 'name_rejoin',
    };
  }

  const created: SessionParticipant = {
    sessionParticipantId: makeSessionParticipantId(),
    currentParticipantUUID: args.participant.participantUUID,
    participantUUIDs: [args.participant.participantUUID],
    currentScreenName: args.participant.screenName,
    screenNames: [args.participant.screenName],
    role: args.participant.role,
    currentLocation: args.participant.location,
    firstSeenAt: args.timestamp,
    lastSeenAt: args.timestamp,
    identityResolution: hasAmbiguousName ? 'ambiguous' : 'new_identity',
    hasAmbiguousName,
  };

  participants.push(created);
  return {
    participant: created,
    participants,
    resolution: created.identityResolution,
  };
}

// We only stitch a UUID change by name when there is exactly one inactive candidate.
// Concurrent duplicate names are intentionally left ambiguous so later renames do not
// corrupt history by guessing which human the new UUID belongs to.
export function applyRosterObservationToSessionParticipants(args: {
  sessionParticipants: SessionParticipant[];
  observation: RosterObservation;
  rosterPeople?: RosterPerson[];
  aliasMappings?: AliasMapping[];
}) {
  let participants = args.sessionParticipants.map(cloneParticipant);
  const nameCounts = new Map<string, number>();

  for (const participant of args.observation.participants) {
    const key = normalizeName(participant.screenName);
    nameCounts.set(key, (nameCounts.get(key) ?? 0) + 1);
  }

  const activeUUIDs = new Set(
    args.observation.participants.map(
      (participant) => participant.participantUUID
    )
  );
  const nameChangeEvents: NameChangeEvent[] = [];
  const participantIdsByUUID = new Map<string, string>();

  for (const participant of args.observation.participants) {
    const previousParticipant = findParticipantByUUID(
      participants,
      participant.participantUUID
    );
    const resolved = resolveSessionParticipantForRecord({
      sessionParticipants: participants,
      participant,
      timestamp: args.observation.timestamp,
      activeUUIDs,
      rosterPeople: args.rosterPeople,
      aliasMappings: args.aliasMappings,
    });
    participants = resolved.participants;

    const updated = participants.find(
      (candidate) =>
        candidate.sessionParticipantId ===
        resolved.participant.sessionParticipantId
    )!;
    participantIdsByUUID.set(
      participant.participantUUID,
      updated.sessionParticipantId
    );

    if (
      previousParticipant &&
      previousParticipant.currentScreenName !== participant.screenName
    ) {
      nameChangeEvents.push({
        id: `name-change-${updated.sessionParticipantId}-${Date.now()}-${randomSuffix(4)}`,
        timestamp: args.observation.timestamp,
        sessionParticipantId: updated.sessionParticipantId,
        participantUUID: participant.participantUUID,
        previousScreenName: previousParticipant.currentScreenName,
        nextScreenName: participant.screenName,
        role: participant.role,
        location: participant.location,
        source: 'roster_observation',
      });
    }

    updated.hasAmbiguousName =
      updated.hasAmbiguousName ||
      (nameCounts.get(normalizeName(participant.screenName)) ?? 0) > 1;
  }

  for (const participant of participants) {
    if (!participantIdsByUUID.has(participant.currentParticipantUUID)) {
      participant.currentLocation = undefined;
    }
  }

  return {
    sessionParticipants: participants,
    nameChangeEvents,
    participantIdsByUUID,
  };
}

export function annotateSnapshotParticipants(args: {
  participants: ZoomParticipantRecord[];
  sessionParticipants: SessionParticipant[];
  rosterPeople: RosterPerson[];
  aliasMappings: AliasMapping[];
  decisions: ReconciliationDecision[];
}): SnapshotParticipant[] {
  return args.participants.map((participant) => {
    const sessionParticipant = findParticipantByUUID(
      args.sessionParticipants,
      participant.participantUUID
    );

    const match = sessionParticipant
      ? matchSessionParticipantToRoster(
          sessionParticipant,
          args.rosterPeople,
          args.aliasMappings,
          args.decisions
        )
      : matchZoomNameToRoster(
          participant.screenName,
          args.rosterPeople,
          args.aliasMappings
        );

    return {
      ...participant,
      sessionParticipantId: sessionParticipant?.sessionParticipantId,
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
    // Meeting IDs stay exact so operators can safely reserve a specific room
    // without broad wildcard matches catching unrelated meetings.
    const exact = profiles.find(
      (profile) => profile.active && profile.meetingIds.includes(meetingId)
    );
    if (exact) {
      return {
        profileId: exact.id,
        reason: `根据会议号 ${meetingId} 自动匹配`,
      };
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

  const defaultProfile = profiles.find((profile) => profile.isDefault);
  if (defaultProfile) {
    return {
      profileId: defaultProfile.id,
      reason: '使用默认配置',
    };
  }

  const firstActive = profiles.find((profile) => profile.active);
  if (firstActive) {
    return {
      profileId: firstActive.id,
      reason: '使用第一个可用配置',
    };
  }

  return {};
}

function profileAppliesToPerson(
  profile: MeetingProfile,
  person: RosterPerson
): boolean {
  // Meeting IDs stay exact-match only in guessMeetingProfile. Wildcard matching
  // is intentionally limited to subgroup applicability and display ordering.
  return profileIncludesGroup(profile.includedSubgroups, person.group);
}

function applyJoinLikeEvent(
  state: AttendanceState,
  event: MovementEvent,
  returnWindowMinutes: number
) {
  const before = {
    isPresent: state.isPresent,
    firstJoinAt: state.firstJoinAt,
    lastSeenAt: state.lastSeenAt,
    lastLeaveAt: state.lastLeaveAt,
    currentPresenceStartedAt: state.currentPresenceStartedAt,
    totalPresenceMs: state.totalPresenceMs,
    totalPresenceMinutes: formatMinutes(state.totalPresenceMs),
    absenceCount: state.absenceCount,
    returnedAfterLongAbsence: state.returnedAfterLongAbsence,
  };

  syncParticipantIdentityFromRecord(state.participant, event.participant);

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
  state.currentLocation = event.participant.location;

  logAttendanceDebug('applyJoinLikeEvent', {
    sessionParticipantId: state.participant.sessionParticipantId,
    participantName: state.participant.currentScreenName,
    eventType: event.type,
    eventTimestamp: event.timestamp,
    eventLocation: event.participant.location,
    returnWindowMinutes,
    before,
    after: {
      isPresent: state.isPresent,
      firstJoinAt: state.firstJoinAt,
      lastSeenAt: state.lastSeenAt,
      lastLeaveAt: state.lastLeaveAt,
      currentPresenceStartedAt: state.currentPresenceStartedAt,
      totalPresenceMs: state.totalPresenceMs,
      totalPresenceMinutes: formatMinutes(state.totalPresenceMs),
      absenceCount: state.absenceCount,
      returnedAfterLongAbsence: state.returnedAfterLongAbsence,
      currentLocation: state.currentLocation,
    },
  });
}

function applyLeaveLikeEvent(
  state: AttendanceState,
  event: MovementEvent,
  options?: { countAsAbsence?: boolean }
) {
  const before = {
    isPresent: state.isPresent,
    firstJoinAt: state.firstJoinAt,
    lastSeenAt: state.lastSeenAt,
    lastLeaveAt: state.lastLeaveAt,
    currentPresenceStartedAt: state.currentPresenceStartedAt,
    totalPresenceMs: state.totalPresenceMs,
    totalPresenceMinutes: formatMinutes(state.totalPresenceMs),
    absenceCount: state.absenceCount,
    returnedAfterLongAbsence: state.returnedAfterLongAbsence,
  };

  syncParticipantIdentityFromRecord(state.participant, event.participant);

  state.lastSeenAt = event.timestamp;
  const countAsAbsence = options?.countAsAbsence ?? true;

  if (state.isPresent && state.currentPresenceStartedAt) {
    const presenceMs = Math.max(
      0,
      DateTime.fromISO(event.timestamp).toMillis() -
        DateTime.fromISO(state.currentPresenceStartedAt).toMillis()
    );
    state.totalPresenceMs += presenceMs;
  }
  if (countAsAbsence && ((state.isPresent && state.currentPresenceStartedAt) ||
    state.currentLocation === 'unknown')) {
    state.absenceCount += 1;
  }

  state.isPresent = false;
  state.currentLocation = undefined;
  state.currentPresenceStartedAt = undefined;
  state.lastLeaveAt = event.timestamp;

  logAttendanceDebug('applyLeaveLikeEvent', {
    sessionParticipantId: state.participant.sessionParticipantId,
    participantName: state.participant.currentScreenName,
    eventType: event.type,
    eventTimestamp: event.timestamp,
    eventLocation: event.participant.location,
    before,
    after: {
      isPresent: state.isPresent,
      firstJoinAt: state.firstJoinAt,
      lastSeenAt: state.lastSeenAt,
      lastLeaveAt: state.lastLeaveAt,
      currentPresenceStartedAt: state.currentPresenceStartedAt,
      totalPresenceMs: state.totalPresenceMs,
      totalPresenceMinutes: formatMinutes(state.totalPresenceMs),
      absenceCount: state.absenceCount,
      returnedAfterLongAbsence: state.returnedAfterLongAbsence,
      currentLocation: state.currentLocation,
    },
  });
}

function buildAttendanceStates(session: SessionRecord, referenceTime: string) {
  logAttendanceDebug('buildAttendanceStates:start', {
    sessionId: session.sessionId,
    originSessionKey: session.originSessionKey,
    referenceTime,
    movementEventCount: session.movementEvents.length,
    sessionParticipantCount: session.sessionParticipants.length,
    latestRosterCount: session.latestRoster.length,
  });

  const states = new Map<string, AttendanceState>();

  for (const participant of session.sessionParticipants) {
    states.set(participant.sessionParticipantId, {
      participant,
      isPresent: false,
      firstJoinAt: participant.firstSeenAt,
      lastSeenAt: participant.lastSeenAt,
      totalPresenceMs: 0,
      absenceCount: 0,
      returnedAfterLongAbsence: false,
      currentLocation: participant.currentLocation,
    });
  }

  const sortedEvents = [...session.movementEvents].sort(compareMovementEvents);
  for (let eventIndex = 0; eventIndex < sortedEvents.length; eventIndex += 1) {
    const event = sortedEvents[eventIndex];
    if (!event.sessionParticipantId) {
      continue;
    }
    const state = states.get(event.sessionParticipantId);
    if (!state) {
      continue;
    }
    switch (event.type) {
      case 'joinedBefore':
      case 'join':
      case 'waitingRoomJoinFromOutside':
      case 'waitingRoomJoinFromMeeting':
      case 'waitingRoomJoinedBefore':
      case 'breakoutPresence':
        applyJoinLikeEvent(state, event, session.returnWindowMinutes);
        break;
      case 'presenceUnknown':
        applyLeaveLikeEvent(state, event, { countAsAbsence: false });
        state.lastLeaveAt = undefined;
        state.currentLocation = 'unknown';
        break;
      case 'leave':
        applyLeaveLikeEvent(state, event);
        break;
      case 'waitingRoomLeave':
        // waitingRoomLeave is a location transition only when paired with a same-participant
        // join within ±5 seconds (allows for network jitter in real deployments).
        const isAdmissionTransition = isWaitingRoomLeavePairedWithJoin(
          event,
          sortedEvents,
          eventIndex
        );
        applyLeaveLikeEvent(state, event, {
          countAsAbsence: !isAdmissionTransition,
        });
        break;
    }
  }

  const referenceMillis = DateTime.fromISO(referenceTime).toMillis();
  const rosterUpdates: Array<{
    sessionParticipantId: string;
    name: string;
    previousLastSeenAt: string | undefined;
    newLastSeenAt: string;
    isPresent: boolean;
    wasInLatestRoster: boolean;
  }> = [];

  for (const state of states.values()) {
    const latestRecord = session.latestRoster.find((participant) =>
      state.participant.participantUUIDs.includes(participant.participantUUID)
    );

    if (latestRecord) {
      syncParticipantIdentityFromRecord(state.participant, latestRecord);

      // Participant is currently present in the latest roster
      const previousLastSeenAt = state.lastSeenAt;
      state.isPresent = true;
      state.currentLocation = latestRecord.location;

      // Don't update lastSeenAt from roster observations - only movement events
      // should update lastSeenAt. The roster just confirms current presence.
      // lastSeenAt should reflect when they actually joined/left, not when we
      // observed them in the roster.

      if (!state.currentPresenceStartedAt) {
        state.currentPresenceStartedAt = referenceTime;
        logAttendanceDebug(
          'buildAttendanceStates:rosterMarkedPresentWithoutOpenPresenceWindow',
          {
            sessionId: session.sessionId,
            originSessionKey: session.originSessionKey,
            sessionParticipantId: state.participant.sessionParticipantId,
            participantName: state.participant.currentScreenName,
            participantUUID: state.participant.currentParticipantUUID,
            referenceTime,
            previousLastSeenAt,
            latestRosterParticipantUUID: latestRecord.participantUUID,
            movementEventsForParticipant: session.movementEvents
              .filter(
                (event) =>
                  event.sessionParticipantId ===
                  state.participant.sessionParticipantId
              )
              .map((event) => ({
                type: event.type,
                timestamp: event.timestamp,
                location: event.participant.location,
              })),
          }
        );
      }

      rosterUpdates.push({
        sessionParticipantId: state.participant.sessionParticipantId,
        name: state.participant.currentScreenName,
        previousLastSeenAt,
        newLastSeenAt: state.lastSeenAt ?? referenceTime,
        isPresent: state.isPresent,
        wasInLatestRoster: true,
      });
    } else if (state.isPresent) {
      rosterUpdates.push({
        sessionParticipantId: state.participant.sessionParticipantId,
        name: state.participant.currentScreenName,
        previousLastSeenAt: state.lastSeenAt,
        newLastSeenAt: state.lastSeenAt ?? referenceTime,
        isPresent: false,
        wasInLatestRoster: false,
      });

      state.isPresent = false;
      state.currentLocation = undefined;
    }

    if (state.isPresent && state.currentPresenceStartedAt) {
      state.totalPresenceMs += Math.max(
        0,
        referenceMillis -
          DateTime.fromISO(state.currentPresenceStartedAt).toMillis()
      );
    }
  }

  logAttendanceDebug('buildAttendanceStates:complete', {
    sessionId: session.sessionId,
    originSessionKey: session.originSessionKey,
    referenceTime,
    rosterUpdates,
    states: Array.from(states.values()).map((state) => ({
      sessionParticipantId: state.participant.sessionParticipantId,
      participantName: state.participant.currentScreenName,
      participantUUID: state.participant.currentParticipantUUID,
      isPresent: state.isPresent,
      firstJoinAt: state.firstJoinAt,
      lastSeenAt: state.lastSeenAt,
      lastLeaveAt: state.lastLeaveAt,
      currentPresenceStartedAt: state.currentPresenceStartedAt,
      totalPresenceMs: state.totalPresenceMs,
      totalPresenceMinutes: formatMinutes(state.totalPresenceMs),
      absenceCount: state.absenceCount,
      returnedAfterLongAbsence: state.returnedAfterLongAbsence,
      currentLocation: state.currentLocation,
    })),
  });

  return states;
}

function resolveCurrentStatus(
  baseStatus: LiveStatus,
  isExpected: boolean,
  wasLate: boolean,
  isCurrentlyPresent: boolean,
  hasBeenSeen: boolean
): LiveStatus {
  if (isExpected && !hasBeenSeen) {
    return 'missing';
  }

  if (!isCurrentlyPresent && hasBeenSeen && baseStatus !== 'guest') {
    return 'leftEarly';
  }

  if (baseStatus === 'present' && wasLate) {
    return 'late';
  }

  return baseStatus;
}

function buildRowsForParticipant(args: {
  participant: SessionParticipant;
  state: AttendanceState;
  profile: MeetingProfile;
  mode: SessionMode;
  rosterPeople: RosterPerson[];
  aliasMappings: AliasMapping[];
  decisions: ReconciliationDecision[];
  sessionStartedAt: string;
  lateThresholdMinutes: number;
}): AttendanceRow[] {
  const match =
    args.mode === 'roster'
      ? matchSessionParticipantToRoster(
          args.participant,
          args.rosterPeople,
          args.aliasMappings,
          args.decisions
        )
      : { matchStatus: 'not-applicable' as MatchStatus };

  const actualFirstJoin = args.state.firstJoinAt
    ? DateTime.fromISO(args.state.firstJoinAt)
    : DateTime.fromISO(args.participant.firstSeenAt);
  const sessionStart = DateTime.fromISO(args.sessionStartedAt);
  const lateThreshold = sessionStart.plus({
    minutes: args.lateThresholdMinutes,
  });
  const wasLate = actualFirstJoin > lateThreshold;
  const hasBeenSeen = Boolean(
    args.state.firstJoinAt || args.participant.lastSeenAt
  );

  const hasUnknownPresence = args.state.currentLocation === 'unknown';
  const baseStatus: LiveStatus = args.state.isPresent || hasUnknownPresence
    ? args.state.returnedAfterLongAbsence
      ? 'returnedAfterLongAbsence'
      : 'present'
    : 'leftEarly';

  const common = {
    sessionParticipantId: args.participant.sessionParticipantId,
    participantUUID: args.participant.currentParticipantUUID,
    participantUUIDs: args.participant.participantUUIDs,
    zoomName: args.participant.currentScreenName,
    zoomNames: args.participant.screenNames,
    role: args.participant.role,
    firstJoinAt: args.state.firstJoinAt ?? args.participant.firstSeenAt,
    lastSeenAt: args.state.lastSeenAt ?? args.participant.lastSeenAt,
    totalPresenceMinutes: Math.round(args.state.totalPresenceMs / 60000),
    absenceCount: args.state.absenceCount,
    isCurrentlyPresent: args.state.isPresent,
    currentLocation: args.state.currentLocation,
    sharedName:
      args.participant.hasAmbiguousName ||
      isLikelySharedName(args.participant.currentScreenName),
  };

  if (match.matchStatus === 'split' && match.people?.length) {
    const splitIds = match.people.map((person) => person.personId);
    const splitNames = match.people.map((person) => person.canonicalName);
    return match.people.map((person) => {
      const isExpected = profileAppliesToPerson(args.profile, person);
      return {
        entityId: `${args.participant.sessionParticipantId}:${person.personId}`,
        personId: person.personId,
        canonicalName: person.canonicalName,
        pinyin: person.pinyin,
        group: person.group,
        matchStatus: 'split' as MatchStatus,
        isExpected,
        hasBeenSeen,
        currentStatus: resolveCurrentStatus(
          baseStatus,
          isExpected,
          wasLate,
          args.state.isPresent || hasUnknownPresence,
          hasBeenSeen
        ),
        wasLate,
        splitPersonIds: splitIds,
        splitCanonicalNames: splitNames,
        ...common,
      } satisfies AttendanceRow;
    });
  }

  if (match.matchStatus === 'matched' && match.person) {
    const isExpected = profileAppliesToPerson(args.profile, match.person);
    return [
      {
        entityId: args.participant.sessionParticipantId,
        personId: match.person.personId,
        canonicalName: match.person.canonicalName,
        pinyin: match.person.pinyin,
        group: normalizeGroup(match.person.group),
        matchStatus: 'matched',
        isExpected,
        hasBeenSeen,
        currentStatus: resolveCurrentStatus(
          baseStatus,
          isExpected,
          wasLate,
          args.state.isPresent || hasUnknownPresence,
          hasBeenSeen
        ),
        wasLate,
        ...common,
      } satisfies AttendanceRow,
    ];
  }

  if (match.matchStatus === 'guest') {
    return [
      {
        entityId: `guest:${args.participant.sessionParticipantId}`,
        matchStatus: 'guest',
        isExpected: false,
        hasBeenSeen,
        currentStatus: 'guest',
        wasLate: false,
        ...common,
      } satisfies AttendanceRow,
    ];
  }

  return [
    {
      entityId: `participant:${args.participant.sessionParticipantId}`,
      matchStatus: match.matchStatus,
      isExpected: false,
      hasBeenSeen,
      currentStatus: baseStatus === 'present' && wasLate ? 'late' : baseStatus,
      wasLate,
      ...common,
    } satisfies AttendanceRow,
  ];
}

export function deriveAttendanceRows(
  session: SessionRecord,
  rosterPeople: RosterPerson[],
  aliasMappings: AliasMapping[],
  profiles: MeetingProfile[]
): AttendanceRow[] {
  let profile =
    getProfileById(profiles, session.selectedProfileId) ??
    profiles.find((candidate) => candidate.isDefault) ??
    profiles[0];

  if (!profile) {
    return [];
  }

  // If the original profile is missing (deleted), use cached group rules to reconstruct it
  if (
    !getProfileById(profiles, session.selectedProfileId) &&
    session.selectedIncludedSubgroups?.length
  ) {
    profile = {
      ...profile,
      includedSubgroups: session.selectedIncludedSubgroups,
      groupSortOrder: session.selectedGroupSortOrder,
    };
  }

  const referenceTime =
    session.endedAt ??
    session.rosterObservations[session.rosterObservations.length - 1]
      ?.timestamp ??
    new Date().toISOString();
  const states = buildAttendanceStates(session, referenceTime);
  const rows = new Map<string, AttendanceRow>();
  const seenMatchedPersonIds = new Set<number>();

  for (const participant of session.sessionParticipants) {
    const state = states.get(participant.sessionParticipantId);
    if (!state) {
      continue;
    }

    const derived = buildRowsForParticipant({
      participant,
      state,
      profile,
      mode: session.mode,
      rosterPeople,
      aliasMappings,
      decisions: session.reconciliationDecisions,
      sessionStartedAt: session.startedAt,
      lateThresholdMinutes: session.lateThresholdMinutes,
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
        group: normalizeGroup(person.group),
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

  const finalizedRows = [...rows.values()].sort((left, right) => {
    const leftLabel = left.canonicalName ?? left.zoomName;
    const rightLabel = right.canonicalName ?? right.zoomName;
    return leftLabel.localeCompare(rightLabel, 'zh-CN');
  });

  logAttendanceDebug('deriveAttendanceRows:rowsBuilt', {
    sessionId: session.sessionId,
    originSessionKey: session.originSessionKey,
    mode: session.mode,
    rowCount: finalizedRows.length,
    rows: finalizedRows.map((row) => ({
      entityId: row.entityId,
      sessionParticipantId: row.sessionParticipantId,
      participantUUID: row.participantUUID,
      zoomName: row.zoomName,
      canonicalName: row.canonicalName,
      matchStatus: row.matchStatus,
      currentStatus: row.currentStatus,
      isCurrentlyPresent: row.isCurrentlyPresent,
      currentLocation: row.currentLocation,
      firstJoinAt: row.firstJoinAt,
      lastSeenAt: row.lastSeenAt,
      totalPresenceMinutes: row.totalPresenceMinutes,
      absenceCount: row.absenceCount,
      wasLate: row.wasLate,
      isExpected: row.isExpected,
    })),
  });

  return finalizedRows;
}

export function buildRosterObservation(
  participants: ZoomParticipantRecord[],
  timestamp = new Date().toISOString()
): RosterObservation {
  return {
    id: `observation-${Date.now()}-${randomSuffix(4)}`,
    timestamp,
    participants,
  };
}

export function buildMovementEvent(args: {
  participant: ZoomParticipantRecord;
  type: MovementEvent['type'];
  timestamp: string;
  sessionParticipantId: string;
}): MovementEvent {
  return {
    id: `${args.type}-${args.participant.participantUUID}-${args.timestamp}-${randomSuffix(6)}`,
    timestamp: args.timestamp,
    type: args.type,
    sessionParticipantId: args.sessionParticipantId,
    participant: args.participant,
  };
}

export function describeLatestRebindingTarget(
  participant: SessionParticipant,
  rosterPeople: RosterPerson[],
  aliasMappings: AliasMapping[]
) {
  return matchZoomNameToRoster(
    participant.currentScreenName,
    rosterPeople,
    aliasMappings
  );
}

export function buildSnapshotParticipantSortLabel(
  participant: SnapshotParticipant
) {
  return participant.matchedCanonicalName ?? participant.screenName;
}

export function getPinyinForSessionParticipant(
  participant: SessionParticipant
) {
  return buildPinyin(participant.currentScreenName);
}
