import type { AliasMapping, RosterPerson } from './models';
import { normalizeName } from './name-utils';

function normalized(value: string) {
  return normalizeName(value);
}

export interface ValidationError {
  type:
    | 'duplicate_canonical_name'
    | 'duplicate_alias'
    | 'alias_conflicts_with_canonical';
  message: string;
  value?: string;
}

/**
 * Validates that all canonical names in the roster are unique.
 * Returns an array of validation errors (empty if valid).
 */
export function validateRosterNames(roster: RosterPerson[]): ValidationError[] {
  const errors: ValidationError[] = [];

  // Check for duplicate canonical names
  const nameCounts = new Map<string, RosterPerson[]>();
  for (const person of roster) {
    const normalized = normalizeName(person.canonicalName);
    const existing = nameCounts.get(normalized);
    if (existing) {
      existing.push(person);
    } else {
      nameCounts.set(normalized, [person]);
    }
  }

  for (const [name, people] of nameCounts.entries()) {
    if (people.length > 1) {
      errors.push({
        type: 'duplicate_canonical_name',
        message: `Duplicate canonical name: "${name}" appears ${people.length} times in roster`,
        value: name,
      });
    }
  }

  return errors;
}

/**
 * Validates that all alias zoom names are unique and don't conflict with canonical names.
 * Returns an array of validation errors (empty if valid).
 */
export function validateAliasNames(
  aliases: AliasMapping[],
  roster: RosterPerson[]
): ValidationError[] {
  const errors: ValidationError[] = [];
  const canonicalNames = new Set(
    roster.map((p) => normalizeName(p.canonicalName))
  );

  // Check for duplicate alias zoom names
  const aliasCounts = new Map<string, AliasMapping[]>();
  for (const alias of aliases) {
    const normalized = normalizeName(alias.zoomName);
    const existing = aliasCounts.get(normalized);
    if (existing) {
      existing.push(alias);
    } else {
      aliasCounts.set(normalized, [alias]);
    }

    // Check if alias conflicts with canonical name
    if (canonicalNames.has(normalized)) {
      errors.push({
        type: 'alias_conflicts_with_canonical',
        message: `Alias "${alias.zoomName}" conflicts with a canonical name in roster`,
        value: alias.zoomName,
      });
    }
  }

  for (const [name, aliasList] of aliasCounts.entries()) {
    if (aliasList.length > 1) {
      errors.push({
        type: 'duplicate_alias',
        message: `Duplicate alias zoom name: "${name}" appears ${aliasList.length} times`,
        value: name,
      });
    }
  }

  return errors;
}

/**
 * Validates combined roster and alias data.
 * Checks both roster uniqueness and alias uniqueness/conflicts.
 * Returns an array of validation errors (empty if valid).
 */
export function validateConfigNames(
  roster: RosterPerson[],
  aliases: AliasMapping[]
): ValidationError[] {
  const rosterErrors = validateRosterNames(roster);
  const aliasErrors = validateAliasNames(aliases, roster);
  return [...rosterErrors, ...aliasErrors];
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
  return args.roster.find(
    (person) => normalized(person.canonicalName) === target
  );
}

export function findAliasDuplicate(args: {
  zoomName: string;
  aliases: AliasMapping[];
  ignoreAliasId?: number;
}) {
  const target = normalized(args.zoomName);
  return args.aliases.find(
    (alias) =>
      alias.id !== args.ignoreAliasId && normalized(alias.zoomName) === target
  );
}
