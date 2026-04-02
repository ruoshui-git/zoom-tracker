import { readFileSync } from 'node:fs';
import path from 'node:path';
import { db } from '../../database/db';
import type { AliasMapping, RosterPerson, ZoomParticipantRecord } from '../models';
import { buildPinyin } from '../name-utils';
import type { RecordedSession, ZoomSdkMockResponses } from '../zoom-sdk-wrapper';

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

export async function clearDatabase() {
  await Promise.all(ALL_TABLES.map((table) => table.clear()));
}

export function loadRecordedSession(
  fileName: string,
  directory = 'zoomsdk-recordings'
): RecordedSession {
  const fullPath = path.resolve(__dirname, `./${directory}/${fileName}`);
  return JSON.parse(readFileSync(fullPath, 'utf8')) as RecordedSession;
}

export function asSequentialResponses<T>(value: T | T[] | undefined): T[] {
  if (value === undefined) {
    return [];
  }

  return Array.isArray(value) ? value : [value];
}

export function responseAt<T>(responses: T[], index: number) {
  return responses[Math.min(index, responses.length - 1)];
}

export function buildRosterSnapshot(args: {
  meeting:
    | ZoomSdkMockResponses['getMeetingParticipants']
    | undefined;
  waitingRoom:
    | ZoomSdkMockResponses['getWaitingRoomParticipants']
    | undefined;
}): ZoomParticipantRecord[] {
  const mapParticipants = (
    participants:
      | ZoomSdkMockResponses['getMeetingParticipants']['participants']
      | ZoomSdkMockResponses['getWaitingRoomParticipants']['participants']
      | undefined,
    location: ZoomParticipantRecord['location']
  ) =>
    (participants ?? []).map((participant, index) => {
      const screenName = participant.screenName?.trim() || `Unnamed ${location} ${index + 1}`;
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

      return left.screenNamePinyin.localeCompare(right.screenNamePinyin, 'zh-CN');
    });
}

export async function seedRosterPeople(
  people: Array<{
    personId: number;
    canonicalName: string;
    group?: string;
    pinyin?: string;
    active?: boolean;
    provisional?: boolean;
  }>
) {
  const timestamp = new Date('2026-03-31T19:40:00.000Z').toISOString();
  await db.rosterPeople.bulkPut(
    people.map(
      (person) =>
        ({
          personId: person.personId,
          canonicalName: person.canonicalName,
          pinyin: person.pinyin ?? buildPinyin(person.canonicalName),
          group: person.group ?? '测试组',
          active: person.active ?? true,
          provisional: person.provisional,
          createdAt: timestamp,
          updatedAt: timestamp,
        }) satisfies RosterPerson
    )
  );
}

export async function seedAliasMappings(
  aliases: Array<{
    zoomName: string;
    personId: number;
    notes?: string;
    lastUsedAt?: string;
  }>
) {
  await db.aliasMappings.bulkPut(
    aliases.map(
      (alias) =>
        ({
          zoomName: alias.zoomName,
          personId: alias.personId,
          notes: alias.notes ?? '',
          lastUsedAt: alias.lastUsedAt,
        }) satisfies AliasMapping
    )
  );
}
