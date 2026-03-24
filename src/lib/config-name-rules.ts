import type { AliasMapping, RosterPerson } from './models';
import { normalizeName } from './name-utils';

function normalized(value: string) {
  return normalizeName(value);
}

export function findCanonicalNameConflict(args: {
  canonicalName: string;
  roster: RosterPerson[];
  ignorePersonId?: number;
}) {
  const target = normalized(args.canonicalName);
  return args.roster.find(
    (person) =>
      person.personId !== args.ignorePersonId &&
      normalized(person.canonicalName) === target
  );
}

export function findAliasCollisionWithCanonicalName(args: {
  canonicalName: string;
  aliases: AliasMapping[];
}) {
  const target = normalized(args.canonicalName);
  return args.aliases.find((alias) => normalized(alias.zoomName) === target);
}

export function findAliasCollisionWithRoster(args: {
  zoomName: string;
  roster: RosterPerson[];
}) {
  const target = normalized(args.zoomName);
  return args.roster.find((person) => normalized(person.canonicalName) === target);
}

export function findAliasDuplicate(args: {
  zoomName: string;
  aliases: AliasMapping[];
  ignoreAliasId?: number;
}) {
  const target = normalized(args.zoomName);
  return args.aliases.find(
    (alias) => alias.id !== args.ignoreAliasId && normalized(alias.zoomName) === target
  );
}
