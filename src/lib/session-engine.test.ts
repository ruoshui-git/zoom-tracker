import { describe, expect, it } from 'vitest';

import type {
  MeetingProfile,
  RosterPerson,
  SessionParticipant,
  SessionRecord,
  ZoomParticipantRecord,
} from './models';
import {
  applyRosterObservationToSessionParticipants,
  buildMovementEvent,
  buildRosterObservation,
  deriveAttendanceRows,
  guessMeetingProfile,
  matchZoomNameToRoster,
  matchSessionParticipantToRoster,
  getNameChangeReviewParticipantIds,
  getSharedNameSplitCandidates,
  getDuplicateNameDisambiguator,
  getSplitSuggestionsForZoomName,
} from './session-engine';
import { GROUP_UNGROUPED } from './name-utils';
import { sortGroupsByProfilePatterns } from './profile-patterns';

function makeProfile(overrides: Partial<MeetingProfile> = {}): MeetingProfile {
  return {
    id: 'default-profile',
    name: 'Default',
    includedSubgroups: [],
    lateAfterMinutes: 10,
    returnWindowMinutes: 8,
    meetingIds: [],
    topicKeywords: [],
    specialParticipants: [],
    blacklist: [],
    active: true,
    isDefault: true,
    ...overrides,
  };
}

function makeRosterPerson(
  personId: number,
  canonicalName: string,
  group = '一组'
): RosterPerson {
  return {
    personId,
    canonicalName,
    pinyin: canonicalName,
    group,
    active: true,
    createdAt: '2026-03-27T09:00:00.000Z',
    updatedAt: '2026-03-27T09:00:00.000Z',
  };
}

function makeParticipant(
  participantUUID: string,
  screenName: string,
  location: ZoomParticipantRecord['location'] = 'meeting'
): ZoomParticipantRecord {
  return {
    participantUUID,
    screenName,
    screenNamePinyin: screenName,
    role: 'participant',
    location,
  };
}

function makeSessionRecord(
  overrides: Partial<SessionRecord> = {}
): SessionRecord {
  return {
    sessionId: 'session-test',
    originSessionKey: 'origin-test',
    sessionRevision: 1,
    recordSource: 'meeting_live',
    startedAt: '2026-03-27T10:00:00.000Z',
    endedAt: undefined,
    isActive: true,
    needsExport: false,
    mode: 'generic',
    privilegeAcquiredAt: '2026-03-27T10:00:00.000Z',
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
    lateThresholdMinutes: 10,
    returnWindowMinutes: 8,
    ...overrides,
  };
}

function makeDerivedRow(sessionParticipantId: string, personId?: number, splitPersonIds?: number[]) {
  return {
    entityId: `row-${sessionParticipantId}`,
    sessionParticipantId,
    zoomName: 'current name',
    zoomNames: ['current name'],
    personId,
    splitPersonIds,
    matchStatus: personId || splitPersonIds?.length ? 'matched' : 'unmatched',
    isExpected: false,
    hasBeenSeen: true,
    isCurrentlyPresent: true,
    currentStatus: 'present',
    wasLate: false,
    totalPresenceMinutes: 1,
    absenceCount: 0,
    sharedName: false,
  } as SessionRecord['derivedRows'][number];
}

function findParticipantByUUID(
  participants: SessionParticipant[],
  participantUUID: string
) {
  return participants.find((participant) =>
    participant.participantUUIDs.includes(participantUUID)
  );
}

describe('session-engine participant identity', () => {
  it('records a UUID-stable rename without creating a fake second attendee', () => {
    const initialParticipant = makeParticipant('uuid-1', '张三');
    const initialObservation = buildRosterObservation(
      [initialParticipant],
      '2026-03-27T10:00:00.000Z'
    );
    const initialApplied = applyRosterObservationToSessionParticipants({
      sessionParticipants: [],
      observation: initialObservation,
    });
    const sessionParticipantId =
      initialApplied.sessionParticipants[0].sessionParticipantId;

    const renamedParticipant = makeParticipant('uuid-1', '张三改名后');
    const renamedObservation = buildRosterObservation(
      [renamedParticipant],
      '2026-03-27T10:05:00.000Z'
    );
    const renamedApplied = applyRosterObservationToSessionParticipants({
      sessionParticipants: initialApplied.sessionParticipants,
      observation: renamedObservation,
    });

    const session = makeSessionRecord({
      movementEvents: [
        buildMovementEvent({
          participant: initialParticipant,
          type: 'join',
          timestamp: '2026-03-27T10:00:00.000Z',
          sessionParticipantId,
        }),
      ],
      sessionParticipants: renamedApplied.sessionParticipants,
      rosterObservations: [initialObservation, renamedObservation],
      nameChangeEvents: renamedApplied.nameChangeEvents,
      latestRoster: renamedObservation.participants,
    });

    const rows = deriveAttendanceRows(session, [], [], [makeProfile()]);

    expect(renamedApplied.nameChangeEvents).toHaveLength(1);
    expect(renamedApplied.nameChangeEvents[0]).toMatchObject({
      previousScreenName: '张三',
      nextScreenName: '张三改名后',
      sessionParticipantId,
    });
    expect(rows).toHaveLength(1);
    expect(rows[0].sessionParticipantId).toBe(sessionParticipantId);
    expect(rows[0].zoomName).toBe('张三改名后');
    expect(rows[0].zoomNames).toEqual(['张三', '张三改名后']);
    expect(rows[0].absenceCount).toBe(0);
    expect(rows[0].currentStatus).toBe('present');
  });

  it('normalizes empty roster groups to ungrouped sentinel in derived rows', () => {
    const roster = [makeRosterPerson(1, '张三', '')];
    const session = makeSessionRecord({
      mode: 'roster',
      sessionParticipants: [],
      rosterObservations: [],
      latestRoster: [],
      movementEvents: [],
    });

    const rows = deriveAttendanceRows(
      session,
      roster,
      [],
      [makeProfile({ includedSubgroups: ['*'], groupSortOrder: ['*'] })]
    );

    expect(rows).toHaveLength(1);
    expect(rows[0].group).toBe(GROUP_UNGROUPED);
    expect(rows[0].canonicalName).toBe('张三');
    expect(rows[0].currentStatus).toBe('missing');
  });

  it('does not repeat a prior rename on later roster observations', () => {
    const initialObservation = buildRosterObservation(
      [makeParticipant('uuid-1', '张三')],
      '2026-03-27T10:00:00.000Z'
    );
    const initialApplied = applyRosterObservationToSessionParticipants({
      sessionParticipants: [],
      observation: initialObservation,
    });

    const renamedObservation = buildRosterObservation(
      [makeParticipant('uuid-1', '张三改名后')],
      '2026-03-27T10:05:00.000Z'
    );
    const renamedApplied = applyRosterObservationToSessionParticipants({
      sessionParticipants: initialApplied.sessionParticipants,
      observation: renamedObservation,
    });

    const laterObservation = buildRosterObservation(
      [
        makeParticipant('uuid-1', '张三改名后'),
        makeParticipant('uuid-2', '李四'),
      ],
      '2026-03-27T10:08:00.000Z'
    );
    const laterApplied = applyRosterObservationToSessionParticipants({
      sessionParticipants: renamedApplied.sessionParticipants,
      observation: laterObservation,
    });

    expect(renamedApplied.nameChangeEvents).toHaveLength(1);
    expect(laterApplied.nameChangeEvents).toHaveLength(0);
  });

  it('reuses the same session participant when a unique inactive name rejoins with a new UUID', () => {
    const firstObservation = buildRosterObservation(
      [makeParticipant('uuid-1', '李四')],
      '2026-03-27T10:00:00.000Z'
    );
    const firstApplied = applyRosterObservationToSessionParticipants({
      sessionParticipants: [],
      observation: firstObservation,
    });
    const sessionParticipantId =
      firstApplied.sessionParticipants[0].sessionParticipantId;

    const leaveObservation = buildRosterObservation(
      [],
      '2026-03-27T10:04:00.000Z'
    );
    const afterLeave = applyRosterObservationToSessionParticipants({
      sessionParticipants: firstApplied.sessionParticipants,
      observation: leaveObservation,
    });

    const rejoinObservation = buildRosterObservation(
      [makeParticipant('uuid-2', '李四')],
      '2026-03-27T10:08:00.000Z'
    );
    const afterRejoin = applyRosterObservationToSessionParticipants({
      sessionParticipants: afterLeave.sessionParticipants,
      observation: rejoinObservation,
    });

    expect(afterRejoin.sessionParticipants).toHaveLength(1);
    expect(afterRejoin.participantIdsByUUID.get('uuid-2')).toBe(
      sessionParticipantId
    );
    expect(afterRejoin.sessionParticipants[0]).toMatchObject({
      sessionParticipantId,
      currentParticipantUUID: 'uuid-2',
      participantUUIDs: ['uuid-1', 'uuid-2'],
      identityResolution: 'name_rejoin',
    });
  });

  it('reuses the same session participant when an alias rejoins after the canonical name leaves', () => {
    const rosterPeople = [makeRosterPerson(1, '王晓彤')];
    const aliasMappings = [
      { id: 1, zoomName: '王小明', personId: 1, notes: 'alias' },
    ];

    const firstObservation = buildRosterObservation(
      [makeParticipant('uuid-1', '王晓彤')],
      '2026-03-27T10:00:00.000Z'
    );
    const firstApplied = applyRosterObservationToSessionParticipants({
      sessionParticipants: [],
      observation: firstObservation,
      rosterPeople,
      aliasMappings,
    });
    const sessionParticipantId =
      firstApplied.sessionParticipants[0].sessionParticipantId;

    const afterLeave = applyRosterObservationToSessionParticipants({
      sessionParticipants: firstApplied.sessionParticipants,
      observation: buildRosterObservation([], '2026-03-27T10:04:00.000Z'),
      rosterPeople,
      aliasMappings,
    });

    const afterAliasRejoin = applyRosterObservationToSessionParticipants({
      sessionParticipants: afterLeave.sessionParticipants,
      observation: buildRosterObservation(
        [makeParticipant('uuid-2', '王小明')],
        '2026-03-27T10:08:00.000Z'
      ),
      rosterPeople,
      aliasMappings,
    });

    expect(afterAliasRejoin.sessionParticipants).toHaveLength(1);
    expect(afterAliasRejoin.participantIdsByUUID.get('uuid-2')).toBe(
      sessionParticipantId
    );
    expect(afterAliasRejoin.sessionParticipants[0]).toMatchObject({
      sessionParticipantId,
      currentParticipantUUID: 'uuid-2',
      participantUUIDs: ['uuid-1', 'uuid-2'],
      screenNames: ['王晓彤', '王小明'],
      identityResolution: 'name_rejoin',
    });
  });

  it('does not rebind an alias rejoin onto an inactive participant when that roster person is already active', () => {
    const rosterPeople = [makeRosterPerson(1, '王晓彤')];
    const aliasMappings = [
      { id: 1, zoomName: '王小明', personId: 1, notes: 'alias' },
    ];

    const initialObservation = buildRosterObservation(
      [
        makeParticipant('uuid-old', '王晓彤'),
        makeParticipant('uuid-live', '王小明'),
      ],
      '2026-03-27T10:00:00.000Z'
    );
    const initialApplied = applyRosterObservationToSessionParticipants({
      sessionParticipants: [],
      observation: initialObservation,
      rosterPeople,
      aliasMappings,
    });
    const inactiveParticipantId =
      initialApplied.participantIdsByUUID.get('uuid-old') ?? '';

    const afterCanonicalLeaves = applyRosterObservationToSessionParticipants({
      sessionParticipants: initialApplied.sessionParticipants,
      observation: buildRosterObservation(
        [makeParticipant('uuid-live', '王小明')],
        '2026-03-27T10:05:00.000Z'
      ),
      rosterPeople,
      aliasMappings,
    });

    const afterAmbiguousAliasJoin = applyRosterObservationToSessionParticipants(
      {
        sessionParticipants: afterCanonicalLeaves.sessionParticipants,
        observation: buildRosterObservation(
          [
            makeParticipant('uuid-live', '王小明'),
            makeParticipant('uuid-new', '王小明'),
          ],
          '2026-03-27T10:08:00.000Z'
        ),
        rosterPeople,
        aliasMappings,
      }
    );

    expect(afterAmbiguousAliasJoin.sessionParticipants).toHaveLength(3);
    expect(
      afterAmbiguousAliasJoin.participantIdsByUUID.get('uuid-new')
    ).not.toBe(inactiveParticipantId);
  });

  it('does not stitch a new UUID onto an inactive duplicate when the same name is already active', () => {
    const duplicateObservation = buildRosterObservation(
      [
        makeParticipant('uuid-old', 'Alex'),
        makeParticipant('uuid-active', 'Alex'),
      ],
      '2026-03-27T10:00:00.000Z'
    );
    const duplicateApplied = applyRosterObservationToSessionParticipants({
      sessionParticipants: [],
      observation: duplicateObservation,
    });
    const oldParticipantId =
      duplicateApplied.participantIdsByUUID.get('uuid-old') ?? '';

    const afterOneLeavesObservation = buildRosterObservation(
      [makeParticipant('uuid-active', 'Alex')],
      '2026-03-27T10:03:00.000Z'
    );
    const afterOneLeaves = applyRosterObservationToSessionParticipants({
      sessionParticipants: duplicateApplied.sessionParticipants,
      observation: afterOneLeavesObservation,
    });

    const ambiguousRejoinObservation = buildRosterObservation(
      [
        makeParticipant('uuid-active', 'Alex'),
        makeParticipant('uuid-new', 'Alex'),
      ],
      '2026-03-27T10:06:00.000Z'
    );
    const ambiguousRejoin = applyRosterObservationToSessionParticipants({
      sessionParticipants: afterOneLeaves.sessionParticipants,
      observation: ambiguousRejoinObservation,
    });

    expect(ambiguousRejoin.sessionParticipants).toHaveLength(3);
    expect(ambiguousRejoin.participantIdsByUUID.get('uuid-new')).not.toBe(
      oldParticipantId
    );
    expect(
      findParticipantByUUID(ambiguousRejoin.sessionParticipants, 'uuid-new')
    ).toMatchObject({ hasAmbiguousName: true });
  });

  it('keeps tracking stable after an initially duplicated name later becomes unique', () => {
    const duplicateObservation = buildRosterObservation(
      [makeParticipant('uuid-1', 'Alex'), makeParticipant('uuid-2', 'Alex')],
      '2026-03-27T10:00:00.000Z'
    );
    const duplicateApplied = applyRosterObservationToSessionParticipants({
      sessionParticipants: [],
      observation: duplicateObservation,
    });

    const renamedObservation = buildRosterObservation(
      [makeParticipant('uuid-1', 'Alex'), makeParticipant('uuid-2', 'Ben')],
      '2026-03-27T10:05:00.000Z'
    );
    const renamedApplied = applyRosterObservationToSessionParticipants({
      sessionParticipants: duplicateApplied.sessionParticipants,
      observation: renamedObservation,
    });

    const benParticipantId =
      renamedApplied.participantIdsByUUID.get('uuid-2') ?? '';
    const session = makeSessionRecord({
      movementEvents: renamedObservation.participants.map((participant) =>
        buildMovementEvent({
          participant:
            participant.participantUUID === 'uuid-2'
              ? makeParticipant('uuid-2', 'Alex')
              : participant,
          type: 'join',
          timestamp: '2026-03-27T10:00:00.000Z',
          sessionParticipantId:
            renamedApplied.participantIdsByUUID.get(
              participant.participantUUID
            ) ?? '',
        })
      ),
      sessionParticipants: renamedApplied.sessionParticipants,
      rosterObservations: [duplicateObservation, renamedObservation],
      nameChangeEvents: renamedApplied.nameChangeEvents,
      latestRoster: renamedObservation.participants,
    });

    const rows = deriveAttendanceRows(session, [], [], [makeProfile()]);
    const benRow = rows.find(
      (row) => row.sessionParticipantId === benParticipantId
    );

    expect(renamedApplied.nameChangeEvents).toHaveLength(1);
    expect(benRow).toBeDefined();
    expect(benRow?.zoomName).toBe('Ben');
    expect(benRow?.zoomNames).toEqual(['Alex', 'Ben']);
    expect(rows).toHaveLength(2);
  });

  it('rebinds the participant history to the roster person matched by the current name', () => {
    const rosterPeople = [
      makeRosterPerson(1, '张三'),
      makeRosterPerson(2, '李四'),
    ];
    const initialParticipant = makeParticipant('uuid-1', '张三');
    const initialObservation = buildRosterObservation(
      [initialParticipant],
      '2026-03-27T10:00:00.000Z'
    );
    const initialApplied = applyRosterObservationToSessionParticipants({
      sessionParticipants: [],
      observation: initialObservation,
    });
    const sessionParticipantId =
      initialApplied.sessionParticipants[0].sessionParticipantId;

    const renamedParticipant = makeParticipant('uuid-1', '李四');
    const renamedObservation = buildRosterObservation(
      [renamedParticipant],
      '2026-03-27T10:05:00.000Z'
    );
    const renamedApplied = applyRosterObservationToSessionParticipants({
      sessionParticipants: initialApplied.sessionParticipants,
      observation: renamedObservation,
    });

    const session = makeSessionRecord({
      mode: 'roster',
      movementEvents: [
        buildMovementEvent({
          participant: initialParticipant,
          type: 'join',
          timestamp: '2026-03-27T10:00:00.000Z',
          sessionParticipantId,
        }),
      ],
      sessionParticipants: renamedApplied.sessionParticipants,
      rosterObservations: [initialObservation, renamedObservation],
      nameChangeEvents: renamedApplied.nameChangeEvents,
      latestRoster: renamedObservation.participants,
    });

    const rows = deriveAttendanceRows(
      session,
      rosterPeople,
      [],
      [makeProfile()]
    );
    const matchedRow = rows.find(
      (row) => row.sessionParticipantId === sessionParticipantId
    );
    const missingOldPersonRow = rows.find((row) => row.personId === 1);

    expect(matchedRow).toMatchObject({
      personId: 2,
      canonicalName: '李四',
      zoomName: '李四',
      currentStatus: 'present',
      matchStatus: 'matched',
    });
    expect(missingOldPersonRow).toMatchObject({
      personId: 1,
      canonicalName: '张三',
      currentStatus: 'missing',
    });
  });

  it('treats wildcard subgroup rules as expected roster coverage', () => {
    const rosterPeople = [
      makeRosterPerson(1, 'Emma Reed', 'Staff-Admin'),
      makeRosterPerson(2, 'Ava Johnson', 'Students-HighSchool'),
    ];
    const session = makeSessionRecord({
      mode: 'roster',
      selectedProfileId: 'staff-only',
    });

    const rows = deriveAttendanceRows(
      session,
      rosterPeople,
      [],
      [
        makeProfile({
          id: 'staff-only',
          includedSubgroups: ['Staff-*'],
        }),
      ]
    );

    expect(rows.map((row) => row.canonicalName)).toEqual(['Emma Reed']);
  });

  it('supports wildcard subgroup rules with middle segments', () => {
    const rosterPeople = [
      makeRosterPerson(1, 'Alex', 'Group-Blue-Section2'),
      makeRosterPerson(2, 'Casey', 'Group-Blue-Section3'),
    ];
    const session = makeSessionRecord({
      mode: 'roster',
      selectedProfileId: 'section-two',
    });

    const rows = deriveAttendanceRows(
      session,
      rosterPeople,
      [],
      [
        makeProfile({
          id: 'section-two',
          includedSubgroups: ['Group-*-Section2'],
        }),
      ]
    );

    expect(rows.map((row) => row.canonicalName)).toEqual(['Alex']);
  });

  it('keeps meeting id matching exact while topic keywords remain substring-based', () => {
    const exactMeetingId = guessMeetingProfile(
      '7492058316',
      'Weekly Staff Sync',
      [
        makeProfile({
          id: 'meeting-id-exact',
          meetingIds: ['7492058316'],
          topicKeywords: [],
          isDefault: false,
        }),
        makeProfile({ id: 'fallback', isDefault: true }),
      ]
    );
    const wildcardLikeMeetingId = guessMeetingProfile(
      '7492058316',
      'No Topic Match',
      [
        makeProfile({
          id: 'not-allowed-pattern',
          meetingIds: ['8491*'],
          topicKeywords: [],
          isDefault: false,
        }),
        makeProfile({ id: 'fallback', isDefault: true }),
      ]
    );
    const topicMatch = guessMeetingProfile(
      undefined,
      'April Town Hall Meeting',
      [
        makeProfile({
          id: 'topic-match',
          meetingIds: [],
          topicKeywords: ['Town Hall'],
          isDefault: false,
        }),
        makeProfile({ id: 'fallback', isDefault: true }),
      ]
    );

    expect(exactMeetingId.profileId).toBe('meeting-id-exact');
    expect(wildcardLikeMeetingId.profileId).toBe('fallback');
    expect(topicMatch.profileId).toBe('topic-match');
  });

  it('keeps correct roster matching behavior from alias and canonical', () => {
    const rosterPeople = [
      makeRosterPerson(1, '张三'),
      makeRosterPerson(2, '李四'),
    ];
    const aliasMappings = [
      { id: 1, zoomName: 'zs', personId: 1, notes: 'alias' },
      { id: 2, zoomName: 'Lisa', personId: 2, notes: 'alias' },
    ];

    const exact = matchZoomNameToRoster('张三', rosterPeople, aliasMappings);
    const alias = matchZoomNameToRoster('zs', rosterPeople, aliasMappings);
    const unfamiliar = matchZoomNameToRoster(
      'unknown',
      rosterPeople,
      aliasMappings
    );

    expect(exact.matchStatus).toBe('matched');
    expect(exact.person?.personId).toBe(1);
    expect(alias.matchStatus).toBe('matched');
    expect(alias.person?.personId).toBe(1);
    expect(unfamiliar.matchStatus).toBe('unmatched');
  });

  it('orders groups by the first matching wildcard sort rule', () => {
    expect(
      sortGroupsByProfilePatterns(
        ['Students-MiddleSchool', 'Staff-Support', 'Guests', 'Staff-Admin'],
        ['Staff-*', 'Students-*']
      )
    ).toEqual([
      'Staff-Admin',
      'Staff-Support',
      'Students-MiddleSchool',
      'Guests',
    ]);
  });

  it('parses shared-name tokens and suggests roster candidates', () => {
    const rosterPeople = [
      makeRosterPerson(1, '张三'),
      makeRosterPerson(2, '李四'),
      makeRosterPerson(3, 'Grace Morgan'),
      makeRosterPerson(4, 'Ethan Miller'),
    ];

    const sharedTokens = getSharedNameSplitCandidates(
      '张三、李四',
      rosterPeople
    );
    expect(sharedTokens.map((p) => p.personId)).toEqual([1, 2]);

    const chineseSpaceTokens = getSharedNameSplitCandidates(
      '张三 李四',
      rosterPeople
    );
    expect(chineseSpaceTokens.map((p) => p.personId)).toEqual([1, 2]);

    const backfill = getSharedNameSplitCandidates(
      'Grace Morgan and Ethan Miller',
      rosterPeople
    );
    expect(backfill.map((p) => p.personId)).toEqual([3, 4]);

    const englishNoSplit = getSharedNameSplitCandidates(
      'Grace Morgan',
      rosterPeople
    );
    expect(englishNoSplit).toEqual([]);
  });

  it('identifies pending name changes from events and manual resolutions', () => {
    const session = makeSessionRecord({
      nameChangeEvents: [
        {
          sessionParticipantId: 'p1',
          previousScreenName: '张三',
          nextScreenName: '张三改名',
          participantUUID: 'uuid-1',
          role: 'participant',
          timestamp: '2026-01-01T00:00:00.000Z',
          location: 'meeting',
          source: 'roster_observation',
          id: 'e1',
        },
        {
          sessionParticipantId: 'p2',
          previousScreenName: '李四',
          nextScreenName: '李四改名',
          participantUUID: 'uuid-2',
          role: 'participant',
          timestamp: '2026-01-01T00:01:00.000Z',
          location: 'meeting',
          source: 'roster_observation',
          id: 'e2',
        },
      ],
      reconciliationDecisions: [
        {
          id: 'd1',
          sessionParticipantId: 'p2',
          zoomName: '李四改名',
          zoomNameAtDecision: '李四改名',
          action: 'guest',
          createdAt: '2026-01-01T00:02:00.000Z',
        },
      ],
    });

    const pending = getNameChangeReviewParticipantIds(
      session,
      [makeRosterPerson(1, '张三'), makeRosterPerson(2, '李四')],
      []
    );
    expect(Array.from(pending)).toEqual(['p1']);
  });

  it('treats keep and manual decisions as resolved in name change review', () => {
    const session = makeSessionRecord({
      nameChangeEvents: [
        {
          sessionParticipantId: 'p1',
          previousScreenName: '张三',
          nextScreenName: '张三改名',
          participantUUID: 'uuid-1',
          role: 'participant',
          timestamp: '2026-01-01T00:00:00.000Z',
          location: 'meeting',
          source: 'roster_observation',
          id: 'e1',
        },
        {
          sessionParticipantId: 'p2',
          previousScreenName: '李四',
          nextScreenName: '李四改名',
          participantUUID: 'uuid-2',
          role: 'participant',
          timestamp: '2026-01-01T00:01:00.000Z',
          location: 'meeting',
          source: 'roster_observation',
          id: 'e2',
        },
      ],
      reconciliationDecisions: [
        {
          id: 'd1',
          sessionParticipantId: 'p1',
          zoomName: '张三改名',
          zoomNameAtDecision: '张三改名',
          action: 'name_change_keep_match',
          personId: 1,
          canonicalName: '张三',
          createdAt: '2026-01-01T00:02:00.000Z',
        },
        {
          id: 'd2',
          sessionParticipantId: 'p2',
          zoomName: '李四改名',
          zoomNameAtDecision: '李四改名',
          action: 'split',
          splitPersonIds: [1, 2],
          createdAt: '2026-01-01T00:02:00.000Z',
        },
      ],
    });

    const pending = getNameChangeReviewParticipantIds(
      session,
      [makeRosterPerson(1, '张三'), makeRosterPerson(2, '李四')],
      []
    );
    expect(Array.from(pending)).toEqual([]);
  });

  it('does not review an unmatched to matched rename', () => {
    const session = makeSessionRecord({
      nameChangeEvents: [{ sessionParticipantId: 'p1', previousScreenName: '许根生 许', nextScreenName: '许根生', participantUUID: 'u1', role: 'participant', timestamp: '2026-01-01T00:00:00.000Z', location: 'meeting', source: 'roster_observation', id: 'e1' }],
      derivedRows: [makeDerivedRow('p1', 1)],
    });
    expect(getNameChangeReviewParticipantIds(session, [makeRosterPerson(1, '许根生')], []).size).toBe(0);
  });

  it('reviews a rename from roster person A to roster person B', () => {
    const session = makeSessionRecord({
      nameChangeEvents: [{ sessionParticipantId: 'p1', previousScreenName: '张三', nextScreenName: '李四', participantUUID: 'u1', role: 'participant', timestamp: '2026-01-01T00:00:00.000Z', location: 'meeting', source: 'roster_observation', id: 'e1' }],
      derivedRows: [makeDerivedRow('p1', 2)],
    });
    expect(getNameChangeReviewParticipantIds(session, [makeRosterPerson(1, '张三'), makeRosterPerson(2, '李四')], []).has('p1')).toBe(true);
  });

  it('reviews a rename to an unmatched name and counts the participant once', () => {
    const session = makeSessionRecord({
      nameChangeEvents: [{ sessionParticipantId: 'p1', previousScreenName: '张三', nextScreenName: 'Zoom User', participantUUID: 'u1', role: 'participant', timestamp: '2026-01-01T00:00:00.000Z', location: 'meeting', source: 'roster_observation', id: 'e1' }],
      derivedRows: [makeDerivedRow('p1')],
    });
    const pending = getNameChangeReviewParticipantIds(session, [makeRosterPerson(1, '张三')], []);
    expect(pending.has('p1')).toBe(true);
    expect(new Set([...pending, 'p1']).size).toBe(1);
  });

  it('uses roster pinyin and aliases when matching the previous name', () => {
    const person = { ...makeRosterPerson(1, '张三'), pinyin: 'zhang san' };
    for (const [previousScreenName, aliases] of [
      ['zhang san', []],
      ['A alias', [{ id: 1, zoomName: 'A alias', personId: 1, notes: '', lastUsedAt: undefined }]],
    ] as const) {
      const session = makeSessionRecord({
        nameChangeEvents: [{ sessionParticipantId: 'p1', previousScreenName, nextScreenName: 'new name', participantUUID: 'u1', role: 'participant', timestamp: '2026-01-01T00:00:00.000Z', location: 'meeting', source: 'roster_observation', id: 'e1' }],
        derivedRows: [makeDerivedRow('p1', 1)],
      });
      expect(getNameChangeReviewParticipantIds(session, [person], [...aliases]).size).toBe(0);
    }
  });

  it('does not review a rename resolved with name_change_keep_match', () => {
    const session = makeSessionRecord({
      nameChangeEvents: [{ sessionParticipantId: 'p1', previousScreenName: '张三', nextScreenName: '李四', participantUUID: 'u1', role: 'participant', timestamp: '2026-01-01T00:00:00.000Z', location: 'meeting', source: 'roster_observation', id: 'e1' }],
      derivedRows: [makeDerivedRow('p1', 2)],
      reconciliationDecisions: [{ id: 'd1', sessionParticipantId: 'p1', zoomName: '李四', zoomNameAtDecision: '李四', action: 'name_change_keep_match', personId: 1, createdAt: '2026-01-01T00:01:00.000Z' }],
    });
    expect(getNameChangeReviewParticipantIds(session, [makeRosterPerson(1, '张三'), makeRosterPerson(2, '李四')], []).size).toBe(0);
  });

  it('uses the first rename event previous name', () => {
    const session = makeSessionRecord({
      nameChangeEvents: [
        { sessionParticipantId: 'p1', previousScreenName: '张三', nextScreenName: 'temp', participantUUID: 'u1', role: 'participant', timestamp: '2026-01-01T00:00:00.000Z', location: 'meeting', source: 'roster_observation', id: 'e1' },
        { sessionParticipantId: 'p1', previousScreenName: '李四', nextScreenName: 'final', participantUUID: 'u1', role: 'participant', timestamp: '2026-01-01T00:01:00.000Z', location: 'meeting', source: 'roster_observation', id: 'e2' },
      ],
      derivedRows: [makeDerivedRow('p1', 1)],
    });
    expect(getNameChangeReviewParticipantIds(session, [makeRosterPerson(1, '张三'), makeRosterPerson(2, '李四')], []).size).toBe(0);
  });

  it('picks the earliest rename by timestamp when events are stored out of order', () => {
    const session = makeSessionRecord({
      nameChangeEvents: [
        { sessionParticipantId: 'p1', previousScreenName: '李四', nextScreenName: 'final', participantUUID: 'u1', role: 'participant', timestamp: '2026-01-01T00:01:00.000Z', location: 'meeting', source: 'roster_observation', id: 'e2' },
        { sessionParticipantId: 'p1', previousScreenName: '张三', nextScreenName: 'temp', participantUUID: 'u1', role: 'participant', timestamp: '2026-01-01T00:00:00.000Z', location: 'meeting', source: 'roster_observation', id: 'e1' },
      ],
      derivedRows: [makeDerivedRow('p1', 1)],
    });
    expect(getNameChangeReviewParticipantIds(session, [makeRosterPerson(1, '张三'), makeRosterPerson(2, '李四')], []).size).toBe(0);
  });

  it('respects name_change_keep_match in participant matching', () => {
    const participant: SessionParticipant = {
      sessionParticipantId: 'p1',
      currentParticipantUUID: 'uuid-1',
      participantUUIDs: ['uuid-1'],
      currentScreenName: '张三改名',
      screenNames: ['张三', '张三改名'],
      role: 'participant',
      firstSeenAt: '2026-01-01T00:00:00.000Z',
      lastSeenAt: '2026-01-01T00:05:00.000Z',
      identityResolution: 'uuid_direct',
      hasAmbiguousName: false,
    };
    const rosterPeople = [
      makeRosterPerson(1, '张三'),
      makeRosterPerson(2, '李四'),
    ];

    const keepMatch = matchSessionParticipantToRoster(
      participant,
      rosterPeople,
      [],
      [
        {
          id: 'd1',
          sessionParticipantId: 'p1',
          zoomName: '张三改名',
          zoomNameAtDecision: '张三改名',
          action: 'name_change_keep_match',
          personId: 1,
          canonicalName: '张三',
          createdAt: '2026-01-01T00:02:00.000Z',
        },
      ]
    );
    expect(keepMatch.matchStatus).toBe('matched');
    expect(keepMatch.person?.personId).toBe(1);
  });

  it('generates stable disambiguator from sessionParticipantId', () => {
    expect(getDuplicateNameDisambiguator('participant-1234-abcd')).toBe('ABCD');
    const fallback = getDuplicateNameDisambiguator('participant-1');
    expect(fallback).toHaveLength(4);
    expect(fallback).toMatch(/^[A-Z0-9]{4}$/);
    expect(getDuplicateNameDisambiguator('')).toBe('');
  });

  it('reuses prior split decision candidates for shared names', () => {
    const rosterPeople = [
      makeRosterPerson(1, '张三'),
      makeRosterPerson(2, '李四'),
      makeRosterPerson(3, '王五'),
    ];

    const session = makeSessionRecord({
      reconciliationDecisions: [
        {
          id: 'd1',
          sessionParticipantId: 'p1',
          zoomName: '张三、李四',
          zoomNameAtDecision: '张三、李四',
          action: 'split',
          splitPersonIds: [1, 2],
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ],
    });

    const suggestions = getSplitSuggestionsForZoomName(
      '张三、李四',
      session,
      rosterPeople
    );
    expect(suggestions.map((p) => p.personId)).toEqual([1, 2]);

    const none = getSplitSuggestionsForZoomName('王五', session, rosterPeople);
    expect(none).toEqual([]);
  });

  it('preserves presence time when waiting-room leave and join share the same timestamp', () => {
    const rosterPeople = [
      makeRosterPerson(1, '刘志远'),
      makeRosterPerson(2, '赵美玲'),
    ];

    const sessionParticipant: SessionParticipant = {
      sessionParticipantId: 'p-shared',
      currentParticipantUUID: 'uuid-shared',
      participantUUIDs: ['uuid-shared'],
      currentScreenName: '刘志远 赵美玲',
      screenNames: ['刘志远 赵美玲'],
      role: 'participant',
      firstSeenAt: '2026-03-27T10:00:00.000Z',
      lastSeenAt: '2026-03-27T10:12:00.000Z',
      identityResolution: 'uuid_direct',
      hasAmbiguousName: false,
    };

    const session = makeSessionRecord({
      mode: 'roster',
      endedAt: '2026-03-27T10:12:00.000Z',
      sessionParticipants: [sessionParticipant],
      reconciliationDecisions: [
        {
          id: 'split-shared',
          sessionParticipantId: 'p-shared',
          zoomName: '刘志远 赵美玲',
          zoomNameAtDecision: '刘志远 赵美玲',
          action: 'split',
          splitPersonIds: [1, 2],
          createdAt: '2026-03-27T10:00:00.000Z',
        },
      ],
      movementEvents: [
        buildMovementEvent({
          participant: makeParticipant(
            'uuid-shared',
            '刘志远 赵美玲',
            'waiting-room'
          ),
          type: 'waitingRoomJoinFromOutside',
          timestamp: '2026-03-27T10:00:00.000Z',
          sessionParticipantId: 'p-shared',
        }),
        buildMovementEvent({
          participant: makeParticipant(
            'uuid-shared',
            '刘志远 赵美玲',
            'meeting'
          ),
          type: 'join',
          timestamp: '2026-03-27T10:00:03.000Z',
          sessionParticipantId: 'p-shared',
        }),
        buildMovementEvent({
          participant: makeParticipant(
            'uuid-shared',
            '刘志远 赵美玲',
            'waiting-room'
          ),
          type: 'waitingRoomLeave',
          timestamp: '2026-03-27T10:00:03.000Z',
          sessionParticipantId: 'p-shared',
        }),
        buildMovementEvent({
          participant: makeParticipant(
            'uuid-shared',
            '刘志远 赵美玲',
            'meeting'
          ),
          type: 'leave',
          timestamp: '2026-03-27T10:05:00.000Z',
          sessionParticipantId: 'p-shared',
        }),
        buildMovementEvent({
          participant: makeParticipant(
            'uuid-shared',
            '刘志远 赵美玲',
            'waiting-room'
          ),
          type: 'waitingRoomJoinFromMeeting',
          timestamp: '2026-03-27T10:05:00.000Z',
          sessionParticipantId: 'p-shared',
        }),
        buildMovementEvent({
          participant: makeParticipant(
            'uuid-shared',
            '刘志远 赵美玲',
            'meeting'
          ),
          type: 'join',
          timestamp: '2026-03-27T10:05:10.000Z',
          sessionParticipantId: 'p-shared',
        }),
        buildMovementEvent({
          participant: makeParticipant(
            'uuid-shared',
            '刘志远 赵美玲',
            'waiting-room'
          ),
          type: 'waitingRoomLeave',
          timestamp: '2026-03-27T10:05:10.000Z',
          sessionParticipantId: 'p-shared',
        }),
        buildMovementEvent({
          participant: makeParticipant(
            'uuid-shared',
            '刘志远 赵美玲',
            'meeting'
          ),
          type: 'leave',
          timestamp: '2026-03-27T10:12:00.000Z',
          sessionParticipantId: 'p-shared',
        }),
      ],
    });

    const rows = deriveAttendanceRows(
      session,
      rosterPeople,
      [],
      [makeProfile({ includedSubgroups: ['*'] })]
    );

    expect(rows).toHaveLength(2);
    expect(rows.map((row) => row.matchStatus)).toEqual(['split', 'split']);
    expect(rows.map((row) => row.totalPresenceMinutes)).toEqual([12, 12]);
    // Waiting-room leave during admission should not count as a true absence.
    expect(rows.map((row) => row.absenceCount)).toEqual([2, 2]);
  });

  it('keeps absenceCount at zero for waiting-room admission transitions', () => {
    const participant = makeParticipant(
      'uuid-admit',
      'Admission User',
      'waiting-room'
    );
    const sessionParticipant: SessionParticipant = {
      sessionParticipantId: 'p-admit',
      currentParticipantUUID: 'uuid-admit',
      participantUUIDs: ['uuid-admit'],
      currentScreenName: 'Admission User',
      screenNames: ['Admission User'],
      role: 'participant',
      firstSeenAt: '2026-04-02T19:37:34.000Z',
      lastSeenAt: '2026-04-02T19:38:13.000Z',
      identityResolution: 'uuid_direct',
      hasAmbiguousName: false,
    };

    const latestRosterParticipant = makeParticipant(
      'uuid-admit',
      'Admission User',
      'meeting'
    );

    const session = makeSessionRecord({
      startedAt: '2026-04-02T19:34:17.441Z',
      sessionParticipants: [sessionParticipant],
      latestRoster: [latestRosterParticipant],
      movementEvents: [
        buildMovementEvent({
          participant,
          type: 'waitingRoomJoinFromOutside',
          timestamp: '2026-04-02T19:37:34.000Z',
          sessionParticipantId: 'p-admit',
        }),
        buildMovementEvent({
          participant,
          type: 'waitingRoomLeave',
          timestamp: '2026-04-02T19:38:13.000Z',
          sessionParticipantId: 'p-admit',
        }),
        buildMovementEvent({
          participant: latestRosterParticipant,
          type: 'join',
          timestamp: '2026-04-02T19:38:13.000Z',
          sessionParticipantId: 'p-admit',
        }),
      ],
    });

    const rows = deriveAttendanceRows(session, [], [], [makeProfile()]);

    expect(rows).toHaveLength(1);
    expect(rows[0].absenceCount).toBe(0);
    expect(rows[0].isCurrentlyPresent).toBe(true);
    expect(rows[0].currentStatus).toBe('present');
  });

  it('counts waitingRoomLeave as absence when user is not admitted', () => {
    const sessionParticipant: SessionParticipant = {
      sessionParticipantId: 'p-not-admitted',
      currentParticipantUUID: 'uuid-not-admitted',
      participantUUIDs: ['uuid-not-admitted'],
      currentScreenName: 'Waiting Room User',
      screenNames: ['Waiting Room User'],
      role: 'participant',
      firstSeenAt: '2026-04-02T19:37:34.000Z',
      lastSeenAt: '2026-04-02T19:38:13.000Z',
      identityResolution: 'uuid_direct',
      hasAmbiguousName: false,
    };

    const waitingRoomParticipant = makeParticipant(
      'uuid-not-admitted',
      'Waiting Room User',
      'waiting-room'
    );

    const session = makeSessionRecord({
      startedAt: '2026-04-02T19:34:17.441Z',
      endedAt: '2026-04-02T19:38:13.000Z',
      isActive: false,
      sessionParticipants: [sessionParticipant],
      latestRoster: [],
      movementEvents: [
        buildMovementEvent({
          participant: waitingRoomParticipant,
          type: 'waitingRoomJoinFromOutside',
          timestamp: '2026-04-02T19:37:34.000Z',
          sessionParticipantId: 'p-not-admitted',
        }),
        buildMovementEvent({
          participant: waitingRoomParticipant,
          type: 'waitingRoomLeave',
          timestamp: '2026-04-02T19:38:13.000Z',
          sessionParticipantId: 'p-not-admitted',
        }),
      ],
    });

    const rows = deriveAttendanceRows(session, [], [], [makeProfile()]);

    expect(rows).toHaveLength(1);
    expect(rows[0].absenceCount).toBe(1);
    expect(rows[0].isCurrentlyPresent).toBe(false);
  });

  it('tolerates delayed admission join within ±5 second window', () => {
    const participant = makeParticipant(
      'uuid-delayed',
      'Delayed Admit User',
      'waiting-room'
    );
    const sessionParticipant: SessionParticipant = {
      sessionParticipantId: 'p-delayed',
      currentParticipantUUID: 'uuid-delayed',
      participantUUIDs: ['uuid-delayed'],
      currentScreenName: 'Delayed Admit User',
      screenNames: ['Delayed Admit User'],
      role: 'participant',
      firstSeenAt: '2026-04-02T19:37:34.000Z',
      lastSeenAt: '2026-04-02T19:38:16.000Z',
      identityResolution: 'uuid_direct',
      hasAmbiguousName: false,
    };

    const meetingParticipant = makeParticipant(
      'uuid-delayed',
      'Delayed Admit User',
      'meeting'
    );

    const session = makeSessionRecord({
      startedAt: '2026-04-02T19:34:17.441Z',
      sessionParticipants: [sessionParticipant],
      latestRoster: [meetingParticipant],
      movementEvents: [
        buildMovementEvent({
          participant,
          type: 'waitingRoomJoinFromOutside',
          timestamp: '2026-04-02T19:37:34.000Z',
          sessionParticipantId: 'p-delayed',
        }),
        buildMovementEvent({
          participant,
          type: 'waitingRoomLeave',
          timestamp: '2026-04-02T19:38:13.000Z',
          sessionParticipantId: 'p-delayed',
        }),
        // Join fires 3 seconds later (within 5 second tolerance)
        buildMovementEvent({
          participant: meetingParticipant,
          type: 'join',
          timestamp: '2026-04-02T19:38:16.000Z',
          sessionParticipantId: 'p-delayed',
        }),
      ],
    });

    const rows = deriveAttendanceRows(session, [], [], [makeProfile()]);

    expect(rows).toHaveLength(1);
    // Despite the timing gap, this is still an admission transition, so absenceCount stays 0
    expect(rows[0].absenceCount).toBe(0);
    expect(rows[0].isCurrentlyPresent).toBe(true);
  });

  it('counts join as true absence when delayed beyond tolerance window', () => {
    const participant = makeParticipant(
      'uuid-very-delayed',
      'Very Delayed User',
      'waiting-room'
    );
    const sessionParticipant: SessionParticipant = {
      sessionParticipantId: 'p-very-delayed',
      currentParticipantUUID: 'uuid-very-delayed',
      participantUUIDs: ['uuid-very-delayed'],
      currentScreenName: 'Very Delayed User',
      screenNames: ['Very Delayed User'],
      role: 'participant',
      firstSeenAt: '2026-04-02T19:37:34.000Z',
      lastSeenAt: '2026-04-02T19:38:45.000Z',
      identityResolution: 'uuid_direct',
      hasAmbiguousName: false,
    };

    const meetingParticipant = makeParticipant(
      'uuid-very-delayed',
      'Very Delayed User',
      'meeting'
    );

    const session = makeSessionRecord({
      startedAt: '2026-04-02T19:34:17.441Z',
      sessionParticipants: [sessionParticipant],
      latestRoster: [meetingParticipant],
      movementEvents: [
        buildMovementEvent({
          participant,
          type: 'waitingRoomJoinFromOutside',
          timestamp: '2026-04-02T19:37:34.000Z',
          sessionParticipantId: 'p-very-delayed',
        }),
        buildMovementEvent({
          participant,
          type: 'waitingRoomLeave',
          timestamp: '2026-04-02T19:38:13.000Z',
          sessionParticipantId: 'p-very-delayed',
        }),
        // Join fires 32 seconds later (outside 5 second tolerance)
        buildMovementEvent({
          participant: meetingParticipant,
          type: 'join',
          timestamp: '2026-04-02T19:38:45.000Z',
          sessionParticipantId: 'p-very-delayed',
        }),
      ],
    });

    const rows = deriveAttendanceRows(session, [], [], [makeProfile()]);

    expect(rows).toHaveLength(1);
    // Beyond tolerance, treated as separate leave + new join, so absenceCount = 1
    expect(rows[0].absenceCount).toBe(1);
    expect(rows[0].isCurrentlyPresent).toBe(true);
  });

  it('pairs admission correctly when join precedes waitingRoomLeave in global sort', () => {
    const participant = makeParticipant(
      'uuid-order',
      'Order Test User',
      'waiting-room'
    );
    const sessionParticipant: SessionParticipant = {
      sessionParticipantId: 'p-order',
      currentParticipantUUID: 'uuid-order',
      participantUUIDs: ['uuid-order'],
      currentScreenName: 'Order Test User',
      screenNames: ['Order Test User'],
      role: 'participant',
      firstSeenAt: '2026-04-02T19:37:34.000Z',
      lastSeenAt: '2026-04-02T19:38:13.000Z',
      identityResolution: 'uuid_direct',
      hasAmbiguousName: false,
    };

    const meetingParticipant = makeParticipant(
      'uuid-order',
      'Order Test User',
      'meeting'
    );

    const session = makeSessionRecord({
      startedAt: '2026-04-02T19:34:17.441Z',
      sessionParticipants: [sessionParticipant],
      latestRoster: [meetingParticipant],
      movementEvents: [
        buildMovementEvent({
          participant,
          type: 'waitingRoomJoinFromOutside',
          timestamp: '2026-04-02T19:37:34.000Z',
          sessionParticipantId: 'p-order',
        }),
        // Insert join BEFORE waitingRoomLeave in the event array
        buildMovementEvent({
          participant: meetingParticipant,
          type: 'join',
          timestamp: '2026-04-02T19:38:13.000Z',
          sessionParticipantId: 'p-order',
        }),
        buildMovementEvent({
          participant,
          type: 'waitingRoomLeave',
          timestamp: '2026-04-02T19:38:13.000Z',
          sessionParticipantId: 'p-order',
        }),
      ],
    });

    const rows = deriveAttendanceRows(session, [], [], [makeProfile()]);

    expect(rows).toHaveLength(1);
    // Despite join appearing before leave in input, pairing still succeeds
    expect(rows[0].absenceCount).toBe(0);
    expect(rows[0].isCurrentlyPresent).toBe(true);
  });

  it('pairs admission correctly with interleaved unrelated participant events', () => {
    const participantA = makeParticipant('uuid-a', 'User A', 'waiting-room');
    const participantB = makeParticipant('uuid-b', 'User B', 'meeting');

    const sessionParticipantA: SessionParticipant = {
      sessionParticipantId: 'p-a',
      currentParticipantUUID: 'uuid-a',
      participantUUIDs: ['uuid-a'],
      currentScreenName: 'User A',
      screenNames: ['User A'],
      role: 'participant',
      firstSeenAt: '2026-04-02T19:37:34.000Z',
      lastSeenAt: '2026-04-02T19:38:13.000Z',
      identityResolution: 'uuid_direct',
      hasAmbiguousName: false,
    };

    const sessionParticipantB: SessionParticipant = {
      sessionParticipantId: 'p-b',
      currentParticipantUUID: 'uuid-b',
      participantUUIDs: ['uuid-b'],
      currentScreenName: 'User B',
      screenNames: ['User B'],
      role: 'participant',
      firstSeenAt: '2026-04-02T19:37:00.000Z',
      lastSeenAt: '2026-04-02T19:38:14.000Z',
      identityResolution: 'uuid_direct',
      hasAmbiguousName: false,
    };

    const meetingA = makeParticipant('uuid-a', 'User A', 'meeting');

    const session = makeSessionRecord({
      startedAt: '2026-04-02T19:34:17.441Z',
      sessionParticipants: [sessionParticipantA, sessionParticipantB],
      latestRoster: [meetingA, participantB],
      movementEvents: [
        buildMovementEvent({
          participant: participantA,
          type: 'waitingRoomJoinFromOutside',
          timestamp: '2026-04-02T19:37:34.000Z',
          sessionParticipantId: 'p-a',
        }),
        buildMovementEvent({
          participant: participantA,
          type: 'waitingRoomLeave',
          timestamp: '2026-04-02T19:38:13.000Z',
          sessionParticipantId: 'p-a',
        }),
        // Unrelated participant B events interleaved
        buildMovementEvent({
          participant: participantB,
          type: 'leave',
          timestamp: '2026-04-02T19:38:13.500Z',
          sessionParticipantId: 'p-b',
        }),
        buildMovementEvent({
          participant: participantB,
          type: 'join',
          timestamp: '2026-04-02T19:38:14.000Z',
          sessionParticipantId: 'p-b',
        }),
        // User A's join after other participant events
        buildMovementEvent({
          participant: meetingA,
          type: 'join',
          timestamp: '2026-04-02T19:38:13.000Z',
          sessionParticipantId: 'p-a',
        }),
      ],
    });

    const rows = deriveAttendanceRows(session, [], [], [makeProfile()]);

    expect(rows).toHaveLength(2);
    // User A should still be correctly paired despite interleaving
    const rowA = rows.find((r) => r.sessionParticipantId === 'p-a');
    expect(rowA?.absenceCount).toBe(0);
    expect(rowA?.isCurrentlyPresent).toBe(true);
  });
});
