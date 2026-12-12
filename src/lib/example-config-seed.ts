import {
  findAliasCollisionWithCanonicalName,
  findAliasCollisionWithRoster,
  findAliasDuplicate,
  findCanonicalNameConflict,
  validateConfigNames,
} from './config-name-rules';
import {
  getExampleConfigBundle,
  type ExampleConfigLanguage,
} from './example-config-data';
import { translate as t } from './i18n-core';
import type { AliasMapping, MeetingProfile, RosterGroup, RosterPerson } from './models';
import { buildPinyin } from './name-utils';

export interface PreparedExampleConfigSeed {
  rosterPeople: RosterPerson[];
  rosterGroups: RosterGroup[];
  aliasMappings: AliasMapping[];
  meetingProfiles: MeetingProfile[];
  nextRosterPersonId: number;
}

function assertExampleConfigBundleIsValid(
  bundle: ReturnType<typeof getExampleConfigBundle>
) {
  const profileIds = new Set<string>();
  for (const profile of bundle.profiles) {
    if (profileIds.has(profile.id)) {
      throw new Error(`Example profile id "${profile.id}" is duplicated.`);
    }
    profileIds.add(profile.id);
  }

  const validationErrors = validateConfigNames(
    bundle.rosterPeople.map((person, index) => ({
      personId: index + 1,
      canonicalName: person.canonicalName,
      pinyin: person.pinyin,
      group: person.group,
      active: person.active,
      createdAt: '2026-03-28T00:00:00.000Z',
      updatedAt: '2026-03-28T00:00:00.000Z',
    })),
    bundle.aliasMappings.map((alias, index) => ({
      id: index + 1,
      zoomName: alias.zoomName,
      personId: index + 1,
      notes: alias.notes ?? '',
    }))
  );
  if (validationErrors.length > 0) {
    throw new Error(validationErrors[0].message);
  }

  const knownKeys = new Set(bundle.rosterPeople.map((person) => person.key));
  for (const alias of bundle.aliasMappings) {
    if (!knownKeys.has(alias.personKey)) {
      throw new Error(
        `Example alias "${alias.zoomName}" references unknown person key "${alias.personKey}".`
      );
    }
  }
}

export function prepareExampleConfigSeed(args: {
  language: ExampleConfigLanguage;
  existingRoster: RosterPerson[];
  existingGroups?: RosterGroup[];
  existingAliases: AliasMapping[];
  existingProfiles: MeetingProfile[];
  nextRosterPersonId: number;
  now: string;
}): PreparedExampleConfigSeed {
  const bundle = getExampleConfigBundle(args.language);
  assertExampleConfigBundleIsValid(bundle);

  for (const group of bundle.rosterGroups) {
    const conflict = args.existingGroups?.find((existing) =>
      existing.code !== group.code && existing.code.toLowerCase() === group.code.toLowerCase()
    );
    if (conflict) {
      throw new Error(t(
        `示例分组代码“${group.code}”与现有分组“${conflict.code}”冲突。`,
        `Example group code “${group.code}” conflicts with existing group “${conflict.code}”.`
      ));
    }
  }
  for (const person of bundle.rosterPeople) {
    const conflict = findCanonicalNameConflict({
      canonicalName: person.canonicalName,
      roster: args.existingRoster,
    });
    if (conflict) {
      throw new Error(
        `Example roster person "${person.canonicalName}" conflicts with existing roster data.`
      );
    }

    const aliasConflict = findAliasCollisionWithCanonicalName({
      canonicalName: person.canonicalName,
      aliases: args.existingAliases,
    });
    if (aliasConflict) {
      throw new Error(
        `Example roster person "${person.canonicalName}" conflicts with existing Zoom name matching.`
      );
    }
  }

  for (const alias of bundle.aliasMappings) {
    const duplicateAlias = findAliasDuplicate({
      zoomName: alias.zoomName,
      aliases: args.existingAliases,
    });
    if (duplicateAlias) {
      throw new Error(
        `Example alias "${alias.zoomName}" conflicts with existing Zoom name matching.`
      );
    }

    const canonicalConflict = findAliasCollisionWithRoster({
      zoomName: alias.zoomName,
      roster: args.existingRoster,
    });
    if (canonicalConflict) {
      throw new Error(
        `Example alias "${alias.zoomName}" conflicts with an existing canonical roster name.`
      );
    }
  }

  for (const profile of bundle.profiles) {
    const conflict = args.existingProfiles.find(
      (existing) => existing.id === profile.id
    );
    if (conflict) {
      throw new Error(
        `Example profile id "${profile.id}" already exists. Remove or rename the existing profile before seeding examples.`
      );
    }
  }

  let nextRosterPersonId = args.nextRosterPersonId;
  const personIdByKey = new Map<string, number>();
  const rosterPeople: RosterPerson[] = [];

  // Source data keeps stable symbolic keys so the sample bundle stays
  // deterministic while numeric personIds remain safe to append per install.
  for (const person of bundle.rosterPeople) {
    const personId = nextRosterPersonId;
    nextRosterPersonId += 1;
    personIdByKey.set(person.key, personId);
    rosterPeople.push({
      personId,
      canonicalName: person.canonicalName,
      pinyin: person.pinyin || buildPinyin(person.canonicalName),
      group: person.group,
      active: person.active,
      createdAt: args.now,
      updatedAt: args.now,
    });
  }

  const aliasMappings: AliasMapping[] = bundle.aliasMappings.map((alias) => {
    const personId = personIdByKey.get(alias.personKey);
    if (!personId) {
      throw new Error(
        `Example alias "${alias.zoomName}" could not resolve person key "${alias.personKey}".`
      );
    }

    return {
      zoomName: alias.zoomName,
      personId,
      notes: alias.notes ?? '',
    };
  });

  return {
    rosterPeople,
    rosterGroups: bundle.rosterGroups,
    aliasMappings,
    meetingProfiles: bundle.profiles,
    nextRosterPersonId,
  };
}
