import type {
  AliasMapping,
  AliasMutationMessage,
  RosterPerson,
  SessionCleanupEligibleMessage,
  SessionPolicy,
  SessionRecord,
  SessionUpsertMessage,
} from './models';
import { normalizeName } from './name-utils';

export function shouldApplySessionUpsert(args: {
  policy?: SessionPolicy;
  existingSession?: SessionRecord;
  incoming: SessionUpsertMessage;
}): boolean {
  if (args.policy?.effectiveDisposition === 'suppressed') {
    return false;
  }

  if (args.policy?.effectiveDisposition === 'imported_authoritative') {
    return false;
  }

  const baselineRevision = Math.max(
    args.policy?.lastAcceptedRevision ?? -1,
    args.existingSession?.sessionRevision ?? -1
  );
  return args.incoming.session.sessionRevision > baselineRevision;
}

export function shouldBlockSessionDelete(session: SessionRecord): boolean {
  return session.isActive && session.recordSource === 'meeting_live';
}

export function isCleanupEligible(args: {
  session: SessionRecord;
  ack?: SessionCleanupEligibleMessage;
}): boolean {
  if (args.session.isActive) {
    return false;
  }

  if (!args.ack) {
    return false;
  }

  return args.ack.ackedRevision >= args.session.sessionRevision;
}

export function validateAliasMutation(args: {
  mutation: AliasMutationMessage;
  rosterPeople: RosterPerson[];
  aliasMappings: AliasMapping[];
}):
  | { ok: true }
  | { ok: false; rejectionCode: string; rejectionMessage: string } {
  const person = args.rosterPeople.find(
    (entry) => entry.personId === args.mutation.personId
  );
  if (!person) {
    return {
      ok: false,
      rejectionCode: 'person_missing',
      rejectionMessage: '目标花名册人员不存在。',
    };
  }

  const normalizedZoomName = normalizeName(args.mutation.zoomName);
  const canonicalCollision = args.rosterPeople.some(
    (entry) => normalizeName(entry.canonicalName) === normalizedZoomName
  );
  if (canonicalCollision) {
    return {
      ok: false,
      rejectionCode: 'canonical_name_conflict',
      rejectionMessage: 'Zoom 名称与花名册姓名冲突。',
    };
  }

  const aliasCollision = args.aliasMappings.find(
    (entry) => normalizeName(entry.zoomName) === normalizedZoomName
  );
  if (aliasCollision && aliasCollision.personId !== args.mutation.personId) {
    return {
      ok: false,
      rejectionCode: 'alias_name_conflict',
      rejectionMessage: 'Zoom 名称已关联到其他人员。',
    };
  }

  return { ok: true };
}
