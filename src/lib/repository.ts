import { liveQuery } from 'dexie';
import { DateTime } from 'luxon';
import { db } from '../database/db';
import { serializeCsv } from './csv';
import {
  findAliasCollisionWithCanonicalName,
  findAliasCollisionWithRoster,
  findAliasDuplicate,
  findCanonicalNameConflict,
} from './config-name-rules';
import { downloadTextFile, readTextFile } from './file-transfer';
import {
  sanitizeMeetingProfileForFeatureGate,
  sanitizeMeetingProfilesForFeatureGate,
} from './meeting-profile-feature-gate';
export {
  sanitizeMeetingProfileForFeatureGate,
  sanitizeMeetingProfilesForFeatureGate,
} from './meeting-profile-feature-gate';
import {
  type AttendanceRow,
  DEFAULT_PROFILE,
  DIRTY_STATE_DEFAULT,
  type AliasMapping,
  type ConfigDirtyState,
  type ManualSnapshot,
  type MeetingProfile,
  type RaiseHandCapture,
  type RaiseHandEntry,
  type ReconciliationDecision,
  type RosterPerson,
  type SessionEvent,
  type SessionExportBundle,
  type SessionMode,
  type SessionRecord,
  type ZoomParticipantRecord,
} from './models';
import { buildPinyin, normalizeName } from './name-utils';
import {
  formatDateTimeForExport,
  getLiveStatusLabel,
  getMatchStatusLabel,
  getParticipantLocationLabel,
} from './session-labels';
import {
  annotateSnapshotParticipants,
  deriveAttendanceRows,
  getProfileById,
  guessMeetingProfile,
} from './session-engine';
import { ALIAS_EXPORT_COLUMNS, previewAliasImport } from './alias-import';
import { previewRosterImport, ROSTER_EXPORT_COLUMNS } from './roster-import';
import { getRosterExportColumns, getAliasExportColumns, getExportLanguage } from './i18n';

const META_DIRTY_KEY = 'config-dirty-state';
const META_NEXT_ROSTER_PERSON_ID_KEY = 'next-roster-person-id';
const META_EXPORT_LANGUAGE_KEY = 'exportLanguage';

function normalizeHeader(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, '');
}

function boolFromCell(value: string): boolean {
  return ['1', 'true', 'yes', 'y', '是', '启用'].includes(
    value.trim().toLowerCase()
  );
}

export interface ConfigImportCommitSummary {
  importedCount: number;
  kind: 'roster' | 'aliases' | 'profiles';
}

export interface AliasMappingPreviewRecord
  extends Pick<AliasMapping, 'zoomName' | 'personId' | 'notes' | 'lastUsedAt'> {
  canonicalName?: string;
}

export interface RosterImportCommitPlan {
  kind: 'roster';
  operations: Array<
    | {
        action: 'put';
        rowIndex: number;
        personId: number;
        record: RosterPerson;
      }
    | {
        action: 'delete';
        rowIndex: number;
        personId: number;
      }
  >;
  nextRosterPersonId: number;
  importedCount: number;
}

export interface AliasImportCommitPlan {
  kind: 'aliases';
  operations: Array<
    | {
        action: 'put';
        rowIndex: number;
        id?: number;
        record: AliasMapping;
      }
    | {
        action: 'delete';
        rowIndex: number;
        id: number;
      }
  >;
  importedCount: number;
}

export interface RosterImportPreviewChange {
  rowIndex: number;
  action: 'add' | 'update' | 'delete' | 'reject';
  personId?: number;
  before?: RosterPerson | null;
  after?: RosterPerson | null;
  notes: string[];
  aliasImpactCount?: number;
}

export interface AliasImportPreviewChange {
  rowIndex: number;
  action: 'add' | 'update' | 'delete' | 'reject';
  personId?: number;
  zoomName?: string;
  before?: AliasMappingPreviewRecord | null;
  after?: AliasMappingPreviewRecord | null;
  notes: string[];
}

export type ConfigImportChange =
  | RosterImportPreviewChange
  | AliasImportPreviewChange;

export interface ConfigImportPreviewResult {
  kind: 'roster' | 'aliases' | 'profiles';
  summary: {
    totalRows: number;
    addCount: number;
    updateCount: number;
    deleteCount: number;
    rejectCount: number;
    warningCount: number;
    applicableCount: number;
  };
  changes: ConfigImportChange[];
  warnings: string[];
  commitPlan?: RosterImportCommitPlan | AliasImportCommitPlan;
}

export interface AliasBatchMutationSummary {
  affectedCount: number;
  warnings: string[];
}

export interface SessionAnalyticsSummary {
  sessionId: number;
  lateCount: number;
  missingCount: number;
  guestCount: number;
  unmatchedCount: number;
  returnAfterAbsenceCount: number;
  leftEarlyCount: number;
}

export interface ArchiveAnalyticsSessionSummary extends SessionAnalyticsSummary {
  sessionRecordId: number;
  sessionKey: string;
  meetingLabel: string;
  startedAt: string;
  endedAt?: string;
  mode: SessionMode;
  totalRows: number;
  snapshotCount: number;
  decisionCount: number;
  rawEventCount: number;
  needsExport: boolean;
}

export interface ArchiveAnalyticsParticipantSummary {
  participantKey: string;
  displayName: string;
  personId?: number;
  canonicalName?: string;
  group?: string;
  zoomNames: string[];
  sessionCount: number;
  presentCount: number;
  missingCount: number;
  lateCount: number;
  leftEarlyCount: number;
  returnedAfterAbsenceCount: number;
  unmatchedCount: number;
  guestCount: number;
  sharedNameCount: number;
  totalPresenceMinutes: number;
  totalAbsenceCount: number;
}

export interface ArchiveAnalyticsSummary {
  sessionIds: number[];
  sessionCount: number;
  participantCount: number;
  totals: {
    totalRows: number;
    lateCount: number;
    missingCount: number;
    guestCount: number;
    unmatchedCount: number;
    returnAfterAbsenceCount: number;
    leftEarlyCount: number;
    snapshotCount: number;
    decisionCount: number;
    rawEventCount: number;
    needsExportCount: number;
  };
  modeBreakdown: {
    generic: number;
    roster: number;
  };
  summaries: ArchiveAnalyticsSessionSummary[];
  participantSummaries: ArchiveAnalyticsParticipantSummary[];
}

export type ArchiveAnalyticsResult = ArchiveAnalyticsSummary;

export interface SessionExportOptions {
  includeJson?: boolean;
  includeSummaryCsv?: boolean;
  includeSnapshotCsv?: boolean;
}

export interface ConfigBundleExportOptions {
  includeRoster?: boolean;
  includeAliases?: boolean;
  includeProfiles?: boolean;
}

function remapRow<T extends object>(
  row: Record<string, string>,
  aliases: Record<string, keyof T>
): Partial<T> {
  const output: Partial<T> = {};
  for (const [key, value] of Object.entries(row)) {
    const mappedKey = aliases[normalizeHeader(key)];
    if (!mappedKey) {
      continue;
    }
    (output as Record<string, unknown>)[mappedKey as string] = value;
  }
  return output;
}

function appendWarning(warnings: string[], message: string) {
  if (!warnings.includes(message)) {
    warnings.push(message);
  }
}

async function getDirtyState(): Promise<ConfigDirtyState> {
  const row = await db.appMeta.get(META_DIRTY_KEY);
  return (row?.value as ConfigDirtyState | undefined) ?? DIRTY_STATE_DEFAULT;
}

async function setDirtyState(nextState: Partial<ConfigDirtyState>) {
  const current = await getDirtyState();
  await db.appMeta.put({
    key: META_DIRTY_KEY,
    value: { ...current, ...nextState },
    updatedAt: new Date().toISOString(),
  });
}

async function getNextRosterPersonId(): Promise<number> {
  const currentMaxPersonId = (
    await db.rosterPeople.orderBy('personId').last()
  )?.personId;
  const stored = await db.appMeta.get(META_NEXT_ROSTER_PERSON_ID_KEY);
  const storedValue =
    typeof stored?.value === 'number' && Number.isSafeInteger(stored.value)
      ? stored.value
      : 1;
  const nextValue = Math.max(storedValue, (currentMaxPersonId ?? 0) + 1, 1);

  if (nextValue !== storedValue) {
    await db.appMeta.put({
      key: META_NEXT_ROSTER_PERSON_ID_KEY,
      value: nextValue,
      updatedAt: new Date().toISOString(),
    });
  }

  return nextValue;
}

async function setNextRosterPersonId(value: number) {
  await db.appMeta.put({
    key: META_NEXT_ROSTER_PERSON_ID_KEY,
    value,
    updatedAt: new Date().toISOString(),
  });
}

/**
 * Get export language from IndexedDB
 */
export async function getExportLanguageFromDexie(): Promise<'zh-CN' | 'en'> {
  const row = await db.appMeta.get(META_EXPORT_LANGUAGE_KEY);
  return (row?.value as 'zh-CN' | 'en' | undefined) ?? 'zh-CN';
}

/**
 * Set export language in IndexedDB
 */
export async function setExportLanguageInDexie(lang: 'zh-CN' | 'en'): Promise<void> {
  await db.appMeta.put({
    key: META_EXPORT_LANGUAGE_KEY,
    value: lang,
    updatedAt: new Date().toISOString(),
  });
}

export const rosterPeopleQuery = liveQuery(async () => {
  // Get all roster people from DB
  const allRoster = await db.rosterPeople.orderBy('canonicalName').toArray();

  // Get deleted IDs from appMeta (this makes liveQuery watch appMeta table too)
  // Use where().first() for better reactivity tracking by Dexie
  const deletedRosterMeta = await db.appMeta.where('key').equals('deletedRosterPersonIds').first();
  const deletedIds: number[] = deletedRosterMeta?.value as number[] ?? [];

  // Filter out deleted roster people
  return allRoster.filter((person) => !deletedIds.includes(person.personId));
});

export const aliasMappingsQuery = liveQuery(async () => {
  // Get all alias mappings from DB
  const allAliases = await db.aliasMappings.toArray();

  // Get deleted IDs from appMeta (this makes liveQuery watch appMeta table too)
  const deletedAliasesMeta = await db.appMeta.where('key').equals('deletedAliasIds').first();
  const deletedIds: number[] = deletedAliasesMeta?.value as number[] ?? [];

  // Filter out deleted alias mappings
  return allAliases.filter((alias) => !deletedIds.includes(alias.id!));
});

export const meetingProfilesQuery = liveQuery(async () => {
  // Get all meeting profiles from DB
  const allProfiles = await db.meetingProfiles.orderBy('name').toArray();

  // Get deleted IDs from appMeta (this makes liveQuery watch appMeta table too)
  const deletedProfilesMeta = await db.appMeta.where('key').equals('deletedProfileIds').first();
  const deletedIds: string[] = deletedProfilesMeta?.value as string[] ?? [];

  // Filter out deleted meeting profiles
  return sanitizeMeetingProfilesForFeatureGate(
    allProfiles.filter((profile) => !deletedIds.includes(profile.id))
  );
});

export const configDirtyStateQuery = liveQuery(() => getDirtyState());

export const activeSessionQuery = liveQuery(async () => {
  const sessions = await db.sessions.toArray();
  return sessions
    .filter((session) => session.isActive)
    .sort((left, right) => right.startedAt.localeCompare(left.startedAt))[0];
});

export const sessionListQuery = liveQuery(async () => {
  // Get all sessions from DB
  const allSessions = await db.sessions.toArray();
  
  // Get deleted IDs from appMeta (this makes liveQuery watch appMeta table too)
  const deletedSessionsMeta = await db.appMeta.get('deletedSessionIds');
  const deletedIds: string[] = deletedSessionsMeta?.value as string[] ?? [];
  
  // Filter out deleted sessions and ensure each session has its numeric id
  const filteredSessions = allSessions
    .filter((s) => {
      // Check if this session is deleted
      const isDeleted = deletedIds.includes(s.sessionId) || 
                        deletedIds.includes(String(s.id ?? ''));
      // Also ensure session has valid id
      const hasValidId = s.id !== undefined && s.id !== null;
      return !isDeleted && hasValidId;
    })
    .sort((left, right) => right.startedAt.localeCompare(left.startedAt));
  
  return filteredSessions;
});

export async function previewConfigImportText(args: {
  kind: 'roster' | 'aliases' | 'profiles';
  rawText: string;
}): Promise<ConfigImportPreviewResult> {
  const warnings: string[] = [];

  if (args.kind === 'profiles') {
    const parsed = JSON.parse(args.rawText) as unknown;
    if (!Array.isArray(parsed)) {
      throw new Error('会议配置预览需要 JSON 数组。');
    }

    const acceptedRows = parsed.filter((entry) => {
      if (!entry || typeof entry !== 'object') {
        return false;
      }
      const candidate = entry as Partial<MeetingProfile>;
      return Boolean(String(candidate.id ?? '').trim() && String(candidate.name ?? '').trim());
    }).length;

    const rejectedRows = parsed.length - acceptedRows;
    if (parsed.length === 0) {
      appendWarning(warnings, '当前 JSON 为空数组，正式导入时会回退到默认会议配置。');
    }

    return {
      kind: 'profiles',
      summary: {
        totalRows: parsed.length,
        addCount: acceptedRows,
        updateCount: 0,
        deleteCount: 0,
        rejectCount: rejectedRows,
        warningCount: warnings.length,
        applicableCount: acceptedRows,
      },
      changes: [],
      warnings,
      commitPlan: undefined,
    };
  }

  if (args.kind === 'roster') {
    return previewRosterImport({
      rawText: args.rawText,
      existingRoster: await db.rosterPeople.orderBy('canonicalName').toArray(),
      aliasMappings: await db.aliasMappings.toArray(),
      nextRosterPersonId: await getNextRosterPersonId(),
    });
  }

  return previewAliasImport({
    rawText: args.rawText,
    existingAliases: await db.aliasMappings.toArray(),
    existingRoster: await db.rosterPeople.orderBy('canonicalName').toArray(),
  });
}

async function commitRosterImportPlan(
  commitPlan: ConfigImportPreviewResult['commitPlan']
) {
  if (!commitPlan || commitPlan.kind !== 'roster') {
    throw new Error('Roster import is missing a reviewed commit plan.');
  }

  const normalizedCommitPlan = JSON.parse(
    JSON.stringify(commitPlan)
  ) as RosterImportCommitPlan;

  await db.transaction('rw', db.rosterPeople, db.aliasMappings, db.appMeta, async () => {
    for (const operation of normalizedCommitPlan.operations) {
      if (operation.action === 'delete') {
        await db.rosterPeople.delete(operation.personId);
        const aliasesToDelete = await db.aliasMappings
          .where('personId')
          .equals(operation.personId)
          .toArray();
        if (aliasesToDelete.length > 0) {
          await db.aliasMappings.bulkDelete(
            aliasesToDelete
              .map((alias) => alias.id)
              .filter((id): id is number => typeof id === 'number')
          );
        }
        continue;
      }

      await db.rosterPeople.put({ ...operation.record });
    }

    await setNextRosterPersonId(normalizedCommitPlan.nextRosterPersonId);
  });

  await setDirtyState({ roster: false });
  return normalizedCommitPlan.importedCount;
}

async function commitAliasImportPlan(
  commitPlan: ConfigImportPreviewResult['commitPlan']
) {
  if (!commitPlan || commitPlan.kind !== 'aliases') {
    throw new Error('Zoom Name Matching import is missing a reviewed commit plan.');
  }

  const normalizedCommitPlan = JSON.parse(
    JSON.stringify(commitPlan)
  ) as AliasImportCommitPlan;

  await db.transaction('rw', db.aliasMappings, async () => {
    for (const operation of normalizedCommitPlan.operations) {
      if (operation.action === 'delete') {
        await db.aliasMappings.delete(operation.id);
        continue;
      }

      await db.aliasMappings.put({ ...operation.record });
    }
  });

  await setDirtyState({ aliases: false });
  return normalizedCommitPlan.importedCount;
}

export async function importRosterText(rawText: string) {
  const preview = await previewConfigImportText({
    kind: 'roster',
    rawText,
  });
  return commitRosterImportPlan(preview.commitPlan);
}

export async function importRosterFile(file: File) {
  const text = await readTextFile(file);
  return importRosterText(text);
}

export async function importAliasText(rawText: string) {
  const preview = await previewConfigImportText({
    kind: 'aliases',
    rawText,
  });

  return commitAliasImportPlan(preview.commitPlan);
}

export async function importAliasFile(file: File) {
  const text = await readTextFile(file);
  return importAliasText(text);
}

export async function importMeetingProfilesText(rawText: string) {
  const parsedProfiles = JSON.parse(rawText) as MeetingProfile[];
  const profiles = parsedProfiles.length
    ? sanitizeMeetingProfilesForFeatureGate(
        parsedProfiles.map((profile) => ({
          ...DEFAULT_PROFILE,
          ...profile,
        }))
      )
    : [DEFAULT_PROFILE];

  await db.meetingProfiles.clear();
  await db.meetingProfiles.bulkPut(profiles);
  await setDirtyState({ profiles: false });
  return profiles.length;
}

export async function importMeetingProfilesFile(file: File) {
  const text = await readTextFile(file);
  return importMeetingProfilesText(text);
}

export async function exportRosterCsv() {
  const allRoster = await db.rosterPeople.orderBy('canonicalName').toArray();
  // Filter out deleted people for export
  const rosterPeople = await filterDeletedRosterPeople(allRoster);
  const lang = getExportLanguage();
  const filename = `roster-${lang === 'en' ? 'en' : 'zh'}-${DateTime.now().toFormat('yyyyLLdd-HHmmss')}.csv`;
  const exportRows = rosterPeople.map((person) => ({
    ...person,
    delete: '',
  }));
  const columns = getRosterExportColumns();
  const csv = serializeCsv(
    exportRows,
    columns as Array<{ key: keyof (RosterPerson & { delete: string }); label: string }>
  );

  await downloadTextFile(filename, csv, 'text/csv;charset=utf-8');
  await setDirtyState({ roster: false });
  return filename;
}

/**
 * Export selected roster people to CSV
 */
export async function exportSelectedRosterCsv(selectedIds: number[]) {
  const allRoster = await db.rosterPeople.orderBy('canonicalName').toArray();
  const rosterPeople = await filterDeletedRosterPeople(allRoster);
  const selectedRoster = rosterPeople.filter((p) => selectedIds.includes(p.personId));
  
  const lang = getExportLanguage();
  const filename = `roster-selected-${lang === 'en' ? 'en' : 'zh'}-${DateTime.now().toFormat('yyyyLLdd-HHmmss')}.csv`;
  const exportRows = selectedRoster.map((person) => ({
    ...person,
    delete: '',
  }));
  const columns = getRosterExportColumns();
  const csv = serializeCsv(
    exportRows,
    columns as Array<{ key: keyof (RosterPerson & { delete: string }); label: string }>
  );

  await downloadTextFile(filename, csv, 'text/csv;charset=utf-8');
  return filename;
}

export async function exportAliasCsv() {
  const allRoster = await db.rosterPeople.orderBy('canonicalName').toArray();
  const rosterPeople = await filterDeletedRosterPeople(allRoster);
  const rosterPeopleById = new Map(
    rosterPeople.map((person) => [person.personId, person])
  );

  const allAliases = await db.aliasMappings.toArray();
  // Filter out aliases for deleted roster people AND deleted aliases
  const nonDeletedAliases = await filterDeletedAliasMappings(allAliases);
  const aliasMappings = nonDeletedAliases.filter((alias) => rosterPeopleById.has(alias.personId));

  const lang = getExportLanguage();
  const filename = `zoom-name-matching-${lang === 'en' ? 'en' : 'zh'}-${DateTime.now().toFormat('yyyyLLdd-HHmmss')}.csv`;
  const exportRows = aliasMappings.map((alias) => ({
    personId: alias.personId,
    canonicalName: rosterPeopleById.get(alias.personId)?.canonicalName ?? '',
    zoomName: alias.zoomName,
    delete: '',
    lastUsedAt: alias.lastUsedAt ?? '',
  }));
  const columns = getAliasExportColumns();
  const csv = serializeCsv(
    exportRows,
    columns as Array<{ key: keyof (typeof exportRows)[number]; label: string }>
  );

  await downloadTextFile(filename, csv, 'text/csv;charset=utf-8');
  await setDirtyState({ aliases: false });
  return filename;
}

/**
 * Export selected alias mappings to CSV
 */
export async function exportSelectedAliasCsv(selectedIds: number[]) {
  const allRoster = await db.rosterPeople.orderBy('canonicalName').toArray();
  const rosterPeople = await filterDeletedRosterPeople(allRoster);
  const rosterPeopleById = new Map(
    rosterPeople.map((person) => [person.personId, person])
  );

  const allAliases = await db.aliasMappings.toArray();
  const nonDeletedAliases = await filterDeletedAliasMappings(allAliases);
  const aliasMappings = nonDeletedAliases.filter(
    (alias) => rosterPeopleById.has(alias.personId) && selectedIds.includes(alias.id!)
  );

  const lang = getExportLanguage();
  const filename = `zoom-name-matching-selected-${lang === 'en' ? 'en' : 'zh'}-${DateTime.now().toFormat('yyyyLLdd-HHmmss')}.csv`;
  const exportRows = aliasMappings.map((alias) => ({
    personId: alias.personId,
    canonicalName: rosterPeopleById.get(alias.personId)?.canonicalName ?? '',
    zoomName: alias.zoomName,
    delete: '',
    lastUsedAt: alias.lastUsedAt ?? '',
  }));
  const columns = getAliasExportColumns();
  const csv = serializeCsv(
    exportRows,
    columns as Array<{ key: keyof (typeof exportRows)[number]; label: string }>
  );

  await downloadTextFile(filename, csv, 'text/csv;charset=utf-8');
  return filename;
}

export async function exportProfilesJson() {
  const allProfiles = await db.meetingProfiles.orderBy('name').toArray();
  const profiles = sanitizeMeetingProfilesForFeatureGate(
    await filterDeletedMeetingProfiles(allProfiles)
  );
  const filename = `meeting-profiles-${DateTime.now().toFormat('yyyyLLdd-HHmmss')}.json`;
  await downloadTextFile(
    filename,
    JSON.stringify(profiles, null, 2),
    'application/json;charset=utf-8'
  );
  await setDirtyState({ profiles: false });
  return filename;
}

/**
 * Export selected meeting profiles to JSON
 */
export async function exportSelectedProfilesJson(selectedIds: string[]) {
  const allProfiles = await db.meetingProfiles.orderBy('name').toArray();
  const profiles = sanitizeMeetingProfilesForFeatureGate(
    await filterDeletedMeetingProfiles(allProfiles)
  );
  const selectedProfiles = profiles.filter((p) => selectedIds.includes(p.id));
  
  const filename = `meeting-profiles-selected-${DateTime.now().toFormat('yyyyLLdd-HHmmss')}.json`;
  await downloadTextFile(
    filename,
    JSON.stringify(selectedProfiles, null, 2),
    'application/json;charset=utf-8'
  );
  return filename;
}

export async function commitConfigImportText(args: {
  kind: 'roster' | 'aliases' | 'profiles';
  rawText?: string;
  commitPlan?: ConfigImportPreviewResult['commitPlan'];
}): Promise<ConfigImportCommitSummary> {
  switch (args.kind) {
    case 'roster':
      return {
        kind: args.kind,
        importedCount: args.commitPlan
          ? await commitRosterImportPlan(args.commitPlan)
          : await importRosterText(String(args.rawText ?? '')),
      };
    case 'aliases':
      return {
        kind: args.kind,
        importedCount:
          args.commitPlan && args.commitPlan.kind === 'aliases'
            ? await commitAliasImportPlan(args.commitPlan)
            : await importAliasText(String(args.rawText ?? '')),
      };
    case 'profiles':
      return {
        kind: args.kind,
        importedCount: await importMeetingProfilesText(String(args.rawText ?? '')),
      };
    default:
      throw new Error('Unsupported config import kind.');
  }
}

export async function exportCurrentConfigBundle(
  options: ConfigBundleExportOptions = {}
) {
  const normalizedOptions: Required<ConfigBundleExportOptions> = {
    includeRoster: options.includeRoster ?? true,
    includeAliases: options.includeAliases ?? true,
    includeProfiles: options.includeProfiles ?? true,
  };

  const filenames: string[] = [];
  if (normalizedOptions.includeRoster) {
    filenames.push(await exportRosterCsv());
  }
  if (normalizedOptions.includeAliases) {
    filenames.push(await exportAliasCsv());
  }
  if (normalizedOptions.includeProfiles) {
    filenames.push(await exportProfilesJson());
  }

  if (filenames.length === 0) {
    throw new Error('请至少选择一种配置导出文件。');
  }

  return filenames;
}

export async function markConfigDirty(key: keyof ConfigDirtyState) {
  await setDirtyState({ [key]: true });
}

async function validateCanonicalNameForRoster(args: {
  canonicalName: string;
  ignorePersonId?: number;
}) {
  const canonicalName = args.canonicalName.trim();
  if (!canonicalName) {
    throw new Error('Canonical name cannot be empty.');
  }

  const [rosterPeople, aliasMappings] = await Promise.all([
    db.rosterPeople.toArray(),
    db.aliasMappings.toArray(),
  ]);

  const conflictingPerson = findCanonicalNameConflict({
    canonicalName,
    roster: rosterPeople,
    ignorePersonId: args.ignorePersonId,
  });
  if (conflictingPerson) {
    throw new Error('Canonical name must be unique.');
  }

  const conflictingAlias = findAliasCollisionWithCanonicalName({
    canonicalName,
    aliases: aliasMappings,
  });
  if (conflictingAlias) {
    throw new Error('Canonical name cannot match an existing Zoom Name Matching nickname.');
  }
}

async function validateZoomNameForAlias(args: {
  zoomName: string;
  ignoreAliasId?: number;
}) {
  const zoomName = args.zoomName.trim();
  if (!zoomName) {
    throw new Error('Zoom nickname cannot be empty.');
  }

  const [rosterPeople, aliasMappings] = await Promise.all([
    db.rosterPeople.toArray(),
    db.aliasMappings.toArray(),
  ]);

  const conflictingPerson = findAliasCollisionWithRoster({
    zoomName,
    roster: rosterPeople,
  });
  if (conflictingPerson) {
    throw new Error('Zoom nickname cannot match a canonical name.');
  }

  const duplicateAlias = findAliasDuplicate({
    zoomName,
    aliases: aliasMappings,
    ignoreAliasId: args.ignoreAliasId,
  });
  if (duplicateAlias) {
    throw new Error('Zoom nickname is already used by another Zoom Name Matching row.');
  }
}

export async function saveRosterPersonEntry(args: {
  personId?: number;
  canonicalName: string;
  pinyin?: string;
  group?: string;
  active: boolean;
}) {
  const canonicalName = args.canonicalName.trim();
  
  if (args.personId) {
    // Update existing
    const existing = await db.rosterPeople.get(args.personId);
    if (!existing) {
      throw new Error('Roster person not found.');
    }

    await validateCanonicalNameForRoster({
      canonicalName,
      ignorePersonId: existing.personId,
    });

    await db.rosterPeople.put({
      ...existing,
      canonicalName,
      pinyin:
        args.pinyin?.trim() ||
        (canonicalName !== existing.canonicalName ? buildPinyin(canonicalName) : existing.pinyin),
      group: args.group?.trim() ?? '',
      active: args.active,
      updatedAt: new Date().toISOString(),
    });
  } else {
    // Create new
    await validateCanonicalNameForRoster({
      canonicalName,
    });

    const now = new Date().toISOString();
    const newPerson: RosterPerson = {
      personId: (await db.rosterPeople.count()) + 1,
      canonicalName,
      pinyin: args.pinyin?.trim() || buildPinyin(canonicalName),
      group: args.group?.trim() ?? '',
      active: args.active,
      createdAt: now,
      updatedAt: now,
    };

    await db.rosterPeople.add(newPerson);
  }

  await setDirtyState({ roster: true });
}

export async function saveAliasMappingEntry(args: {
  id?: number;
  zoomName: string;
  personId: number;
  notes?: string;
  lastUsedAt?: string;
}) {
  const zoomName = args.zoomName.trim();
  const personId = args.personId;
  if (!zoomName || !Number.isSafeInteger(personId) || personId <= 0) {
    throw new Error('Zoom 名称和固定编号不能为空。');
  }

  const person = await db.rosterPeople.get(personId);
  if (!person) {
    throw new Error('未找到对应的花名册人员。');
  }

  await validateZoomNameForAlias({
    zoomName,
    ignoreAliasId: args.id,
  });

  const existing =
    args.id !== undefined ? await db.aliasMappings.get(args.id) : undefined;

  await db.aliasMappings.put({
    id: existing?.id ?? args.id,
    zoomName,
    personId,
    notes: args.notes?.trim() ?? existing?.notes ?? '',
    lastUsedAt: args.lastUsedAt ?? existing?.lastUsedAt,
  });

  await setDirtyState({ aliases: true });
}

export async function deleteAliasMappingEntry(id: number) {
  await db.aliasMappings.delete(id);
  await setDirtyState({ aliases: true });
}

export async function deleteAliasMappingEntries(ids: number[]) {
  const uniqueIds = [...new Set(ids)].filter((id) => Number.isInteger(id));
  if (uniqueIds.length === 0) {
    return 0;
  }

  await db.aliasMappings.bulkDelete(uniqueIds);
  
  // Track deleted alias IDs for sync purposes
  for (const aliasId of uniqueIds) {
    await addDeletedAliasId(aliasId);
  }
  
  await setDirtyState({ aliases: true });
  return uniqueIds.length;
}

export async function saveMeetingProfileEntry(args: {
  id?: string;
  name: string;
  description?: string;
  includedSubgroups: string[];
  lateAfterMinutes: number;
  returnWindowMinutes: number;
  meetingIds: string[];
  topicKeywords: string[];
  specialParticipants: string[];
  blacklist: string[];
  groupSortOrder?: string[];
  active: boolean;
}) {
  await db.meetingProfiles.put(
    sanitizeMeetingProfileForFeatureGate({
      id: args.id || `profile-${Date.now()}`,
      name: args.name,
      description: args.description,
      includedSubgroups: args.includedSubgroups,
      lateAfterMinutes: args.lateAfterMinutes,
      returnWindowMinutes: args.returnWindowMinutes,
      meetingIds: args.meetingIds,
      topicKeywords: args.topicKeywords,
      specialParticipants: args.specialParticipants,
      blacklist: args.blacklist,
      groupSortOrder: args.groupSortOrder,
      active: args.active,
    })
  );

  await setDirtyState({ profiles: true });
}

export async function deleteMeetingProfile(id: string) {
  await db.meetingProfiles.delete(id);
  await setDirtyState({ profiles: true });
}

export async function deleteMeetingProfiles(ids: string[]) {
  const uniqueIds = [...new Set(ids)].filter((id) => typeof id === 'string');
  if (uniqueIds.length === 0) {
    return 0;
  }

  await db.meetingProfiles.bulkDelete(uniqueIds);
  
  // Track deleted profile IDs for sync purposes
  for (const profileId of uniqueIds) {
    await addDeletedProfileId(profileId);
  }
  
  await setDirtyState({ profiles: true });
  return uniqueIds.length;
}

export async function deleteRosterPeopleByIds(personIds: number[]) {
  const uniquePersonIds = [...new Set(personIds)].filter((id) => Number.isInteger(id));
  if (uniquePersonIds.length === 0) {
    return {
      deletedRosterCount: 0,
      deletedAliasCount: 0,
    };
  }

  let deletedAliasCount = 0;
  await db.transaction('rw', db.rosterPeople, db.aliasMappings, async () => {
    for (const personId of uniquePersonIds) {
      await db.rosterPeople.delete(personId);
      const aliasesToDelete = await db.aliasMappings
        .where('personId')
        .equals(personId)
        .toArray();
      if (aliasesToDelete.length > 0) {
        deletedAliasCount += aliasesToDelete.length;
        await db.aliasMappings.bulkDelete(
          aliasesToDelete
            .map((alias) => alias.id)
            .filter((id): id is number => typeof id === 'number')
        );
      }
    }
  });

  // Track deleted roster person IDs for sync purposes
  for (const personId of uniquePersonIds) {
    await addDeletedRosterPersonId(personId);
  }

  await setDirtyState(
    deletedAliasCount > 0 ? { roster: true, aliases: true } : { roster: true }
  );
  return {
    deletedRosterCount: uniquePersonIds.length,
    deletedAliasCount,
  };
}

export async function applyAliasBatchMutation(args: {
  aliasIds: number[];
  action: 'delete' | 'retarget' | 'append-note';
  personId?: number;
  noteText?: string;
}): Promise<AliasBatchMutationSummary> {
  const aliasIds = [...new Set(args.aliasIds)].filter((id) => Number.isInteger(id));
  if (aliasIds.length === 0) {
    return {
      affectedCount: 0,
      warnings: ['请先选择至少一条别名记录。'],
    };
  }

  if (args.action === 'delete') {
    const affectedCount = await deleteAliasMappingEntries(aliasIds);
    return { affectedCount, warnings: [] };
  }

  const aliases = await db.aliasMappings.bulkGet(aliasIds);
  const existingAliases = aliases.filter((alias): alias is AliasMapping => Boolean(alias));
  const warnings: string[] = [];

  if (existingAliases.length !== aliasIds.length) {
    appendWarning(warnings, '部分选中的别名记录已不存在，已跳过。');
  }

  if (args.action === 'retarget') {
    const personId = args.personId;
    if (typeof personId !== 'number' || !Number.isSafeInteger(personId) || personId <= 0) {
      throw new Error('批量改绑时必须提供固定编号。');
    }

    const person = await db.rosterPeople.get(personId);
    if (!person) {
      throw new Error('未找到要改绑到的花名册人员。');
    }

    for (const alias of existingAliases) {
      await saveAliasMappingEntry({
        id: alias.id,
        zoomName: alias.zoomName,
        personId,
        notes: alias.notes,
        lastUsedAt: alias.lastUsedAt,
      });
    }

    return {
      affectedCount: existingAliases.length,
      warnings,
    };
  }

  const noteText = String(args.noteText ?? '').trim();
  if (!noteText) {
    throw new Error('批量追加备注时必须填写备注内容。');
  }

  for (const alias of existingAliases) {
    const nextNotes = alias.notes.trim() ? `${alias.notes.trim()}；${noteText}` : noteText;
    await saveAliasMappingEntry({
      id: alias.id,
      zoomName: alias.zoomName,
      personId: alias.personId,
      notes: nextNotes,
      lastUsedAt: alias.lastUsedAt,
    });
  }

  return {
    affectedCount: existingAliases.length,
    warnings,
  };
}

async function buildDerivedRows(session: SessionRecord): Promise<AttendanceRow[]> {
  const [allRoster, aliasMappings, profiles] = await Promise.all([
    db.rosterPeople.toArray(),
    db.aliasMappings.toArray(),
    db.meetingProfiles.toArray().then(sanitizeMeetingProfilesForFeatureGate),
  ]);

  // Filter out deleted roster people for attendance derivation
  const rosterPeople = await filterDeletedRosterPeople(allRoster);

  return deriveAttendanceRows(
    session,
    rosterPeople,
    aliasMappings,
    profiles.length > 0 ? profiles : [DEFAULT_PROFILE]
  );
}

/**
 * Recompute derived rows for the active session (called when roster/aliases change)
 */
export async function recomputeActiveSessionDerivedRows(): Promise<void> {
  try {
    const sessions = await db.sessions.toArray();
    const activeSession = sessions.find(s => s.isActive);
    
    if (!activeSession) {
      return;
    }

    activeSession.derivedRows = await buildDerivedRows(activeSession);
    await db.sessions.put(activeSession);
  } catch (error) {
    console.error('[repository] Failed to recompute derived rows:', error);
  }
}

async function saveSession(session: SessionRecord) {
  session.derivedRows = await buildDerivedRows(session);
  await db.sessions.put(session);
  return session;
}

function markSessionChangedForReexport(session: SessionRecord) {
  if (!session.isActive) {
    session.needsExport = true;
    session.exportedAt = undefined;
  }
  return session;
}

function makeDecisionId() {
  return `decision-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function upsertDecision(
  decisions: ReconciliationDecision[],
  nextDecision: ReconciliationDecision
) {
  const normalizedZoomName = normalizeName(nextDecision.zoomName);
  return decisions
    .filter((decision) => normalizeName(decision.zoomName) !== normalizedZoomName)
    .concat(nextDecision);
}

async function upsertAliasMapping(args: {
  zoomName: string;
  personId: number;
  notes?: string;
}) {
  const now = new Date().toISOString();
  const zoomName = args.zoomName.trim();
  const normalizedZoomName = normalizeName(zoomName);
  const rosterPeople = await db.rosterPeople.toArray();
  if (
    findAliasCollisionWithRoster({
      zoomName,
      roster: rosterPeople,
    })
  ) {
    return;
  }
  const existingAliases = await db.aliasMappings.toArray();
  const existing = existingAliases.find(
    (alias) => normalizeName(alias.zoomName) === normalizedZoomName
  );

  await db.aliasMappings.put({
    id: existing?.id,
    zoomName,
    personId: args.personId,
    notes: args.notes ?? existing?.notes ?? '',
    lastUsedAt: now,
  });
}

async function removeSessionManagedAliasesForZoomName(zoomName: string) {
  void zoomName;
  return 0;
}

export async function getSessionById(id: number) {
  return db.sessions.get(id);
}

function countSessionAnalytics(rows: AttendanceRow[]) {
  return {
    lateCount: rows.filter((row) => row.currentStatus === 'late').length,
    missingCount: rows.filter((row) => row.currentStatus === 'missing').length,
    guestCount: rows.filter((row) => row.matchStatus === 'guest').length,
    unmatchedCount: rows.filter((row) => row.matchStatus === 'unmatched').length,
    returnAfterAbsenceCount: rows.filter(
      (row) => row.currentStatus === 'returnedAfterLongAbsence'
    ).length,
    leftEarlyCount: rows.filter((row) => row.currentStatus === 'leftEarly').length,
  };
}

export async function computeSessionAnalyticsSummary(
  sessionId: number
): Promise<SessionAnalyticsSummary> {
  const session = await db.sessions.get(sessionId);
  if (!session) {
    throw new Error('Session not found.');
  }

  return {
    sessionId,
    ...countSessionAnalytics(session.derivedRows),
  };
}

export async function computeArchiveAnalyticsSummary(
  sessionIds: number[]
): Promise<ArchiveAnalyticsSummary> {
  const uniqueSessionIds = [...new Set(sessionIds)].filter((id) => Number.isInteger(id));
  const sessions = await db.sessions.toArray();
  const selectedSessions =
    uniqueSessionIds.length > 0
      ? sessions.filter((session) => session.id && uniqueSessionIds.includes(Number(session.id)))
      : sessions;

  const summaries = selectedSessions
    .filter((session): session is SessionRecord & { id: number } => typeof session.id === 'number')
    .map((session) => {
      const analytics = countSessionAnalytics(session.derivedRows);
      return {
        sessionId: session.id,
        sessionRecordId: session.id,
        sessionKey: session.sessionId,
        meetingLabel: session.meetingTopic ?? session.sessionId,
        startedAt: session.startedAt,
        endedAt: session.endedAt,
        mode: session.mode,
        totalRows: session.derivedRows.length,
        snapshotCount: session.manualSnapshots.length,
        decisionCount: session.reconciliationDecisions.length,
        rawEventCount: session.rawEvents.length,
        needsExport: session.needsExport,
        ...analytics,
      } satisfies ArchiveAnalyticsSessionSummary;
    })
    .sort((left, right) => right.startedAt.localeCompare(left.startedAt));

  const participantSummaryMap = new Map<string, ArchiveAnalyticsParticipantSummary>();

  for (const session of selectedSessions) {
    for (const row of session.derivedRows) {
      const participantKey =
        typeof row.personId === 'number'
          ? `person:${row.personId}`
          : `zoom:${normalizeName(row.zoomName)}`;
      const displayName = row.canonicalName || row.zoomNames.join(' / ') || row.zoomName;
      const existing = participantSummaryMap.get(participantKey);

      if (existing) {
        existing.zoomNames = [...new Set([...existing.zoomNames, ...row.zoomNames, row.zoomName])].sort(
          (left, right) => left.localeCompare(right, 'zh-CN')
        );
        existing.sessionCount += 1;
        existing.presentCount += row.currentStatus === 'present' ? 1 : 0;
        existing.missingCount += row.currentStatus === 'missing' ? 1 : 0;
        existing.lateCount += row.currentStatus === 'late' ? 1 : 0;
        existing.leftEarlyCount += row.currentStatus === 'leftEarly' ? 1 : 0;
        existing.returnedAfterAbsenceCount +=
          row.currentStatus === 'returnedAfterLongAbsence' ? 1 : 0;
        existing.unmatchedCount += row.matchStatus === 'unmatched' ? 1 : 0;
        existing.guestCount += row.matchStatus === 'guest' ? 1 : 0;
        existing.sharedNameCount += row.sharedName ? 1 : 0;
        existing.totalPresenceMinutes += row.totalPresenceMinutes;
        existing.totalAbsenceCount += row.absenceCount;
        continue;
      }

      participantSummaryMap.set(participantKey, {
        participantKey,
        displayName,
        personId: row.personId,
        canonicalName: row.canonicalName,
        group: row.group,
        zoomNames: [...new Set([...row.zoomNames, row.zoomName])].sort((left, right) =>
          left.localeCompare(right, 'zh-CN')
        ),
        sessionCount: 1,
        presentCount: row.currentStatus === 'present' ? 1 : 0,
        missingCount: row.currentStatus === 'missing' ? 1 : 0,
        lateCount: row.currentStatus === 'late' ? 1 : 0,
        leftEarlyCount: row.currentStatus === 'leftEarly' ? 1 : 0,
        returnedAfterAbsenceCount: row.currentStatus === 'returnedAfterLongAbsence' ? 1 : 0,
        unmatchedCount: row.matchStatus === 'unmatched' ? 1 : 0,
        guestCount: row.matchStatus === 'guest' ? 1 : 0,
        sharedNameCount: row.sharedName ? 1 : 0,
        totalPresenceMinutes: row.totalPresenceMinutes,
        totalAbsenceCount: row.absenceCount,
      });
    }
  }

  const participantSummaries = [...participantSummaryMap.values()].sort((left, right) => {
    if (right.sessionCount !== left.sessionCount) {
      return right.sessionCount - left.sessionCount;
    }

    if (right.unmatchedCount !== left.unmatchedCount) {
      return right.unmatchedCount - left.unmatchedCount;
    }

    return left.displayName.localeCompare(right.displayName, 'zh-CN');
  });

  return {
    sessionIds: summaries.map((summary) => summary.sessionId),
    sessionCount: summaries.length,
    participantCount: participantSummaries.length,
    totals: summaries.reduce(
      (totals, summary) => ({
        totalRows: totals.totalRows + summary.totalRows,
        lateCount: totals.lateCount + summary.lateCount,
        missingCount: totals.missingCount + summary.missingCount,
        guestCount: totals.guestCount + summary.guestCount,
        unmatchedCount: totals.unmatchedCount + summary.unmatchedCount,
        returnAfterAbsenceCount:
          totals.returnAfterAbsenceCount + summary.returnAfterAbsenceCount,
        leftEarlyCount: totals.leftEarlyCount + summary.leftEarlyCount,
        snapshotCount: totals.snapshotCount + summary.snapshotCount,
        decisionCount: totals.decisionCount + summary.decisionCount,
        rawEventCount: totals.rawEventCount + summary.rawEventCount,
        needsExportCount: totals.needsExportCount + (summary.needsExport ? 1 : 0),
      }),
      {
        totalRows: 0,
        lateCount: 0,
        missingCount: 0,
        guestCount: 0,
        unmatchedCount: 0,
        returnAfterAbsenceCount: 0,
        leftEarlyCount: 0,
        snapshotCount: 0,
        decisionCount: 0,
        rawEventCount: 0,
        needsExportCount: 0,
      }
    ),
    modeBreakdown: summaries.reduce(
      (counts, summary) => ({
        generic: counts.generic + (summary.mode === 'generic' ? 1 : 0),
        roster: counts.roster + (summary.mode === 'roster' ? 1 : 0),
      }),
      {
        generic: 0,
        roster: 0,
      }
    ),
    summaries,
    participantSummaries,
  };
}

export async function ensureActiveSession(args: {
  meetingUUID?: string;
  meetingId?: string;
  meetingTopic?: string;
}) {
  const sessions = await db.sessions.toArray();
  const currentActive = sessions.find((session) => session.isActive);
  if (currentActive) {
    const sameMeeting =
      (args.meetingUUID &&
        currentActive.meetingUUID &&
        args.meetingUUID === currentActive.meetingUUID) ||
      (args.meetingId &&
        currentActive.meetingId &&
        args.meetingId === currentActive.meetingId) ||
      (!args.meetingUUID && !args.meetingId);

    if (!sameMeeting) {
      currentActive.isActive = false;
      currentActive.endedAt = new Date().toISOString();
      currentActive.needsExport = true;
      await saveSession(currentActive);
    } else {
      return saveSession(currentActive);
    }
  }

  const rosterPeople = await db.rosterPeople.toArray();
  const profiles = sanitizeMeetingProfilesForFeatureGate(
    await db.meetingProfiles.toArray()
  );
  const guessedProfile = guessMeetingProfile(
    args.meetingId,
    args.meetingTopic,
    profiles
  );
  const now = new Date().toISOString();

  const session: SessionRecord = {
    sessionId: `session-${Date.now()}`,
    startedAt: now,
    isActive: true,
    needsExport: false,
    mode: rosterPeople.length > 0 ? 'roster' : 'generic',
    meetingUUID: args.meetingUUID,
    meetingId: args.meetingId,
    meetingTopic: args.meetingTopic,
    privilegeAcquiredAt: now,
    guessedProfileId: guessedProfile.profileId,
    selectedProfileId: guessedProfile.profileId,
    rawEvents: [],
    latestRoster: [],
    manualSnapshots: [],
    reconciliationDecisions: [],
    derivedRows: [],
    raiseHandEntries: [],
    raiseHandCaptures: [],
  };

  const sessionId = await db.sessions.add(session);
  const created = await db.sessions.get(sessionId);
  if (!created) {
    throw new Error('Unable to create session.');
  }
  return saveSession(created);
}

export async function startNewSession(args: {
  meetingUUID?: string;
  meetingId?: string;
  meetingTopic?: string;
}) {
  const sessions = await db.sessions.toArray();
  const activeSessions = sessions.filter((session) => session.isActive);

  // Close ALL active sessions (safety check - there should only be 0 or 1)
  // This handles edge cases like app crashes where sessions might not be properly ended
  for (const session of activeSessions) {
    session.isActive = false;
    session.endedAt = new Date().toISOString();
    session.needsExport = true;
    await db.sessions.put(session);
  }

  const rosterPeople = await db.rosterPeople.toArray();
  const profiles = sanitizeMeetingProfilesForFeatureGate(
    await db.meetingProfiles.toArray()
  );
  const guessedProfile = guessMeetingProfile(
    args.meetingId,
    args.meetingTopic,
    profiles
  );
  const now = new Date().toISOString();

  const session: SessionRecord = {
    sessionId: `session-${Date.now()}`,
    startedAt: now,
    isActive: true,
    needsExport: false,
    mode: rosterPeople.length > 0 ? 'roster' : 'generic',
    meetingUUID: args.meetingUUID,
    meetingId: args.meetingId,
    meetingTopic: args.meetingTopic,
    privilegeAcquiredAt: now,
    guessedProfileId: guessedProfile.profileId,
    selectedProfileId: guessedProfile.profileId,
    rawEvents: [],
    latestRoster: [],
    manualSnapshots: [],
    reconciliationDecisions: [],
    derivedRows: [],
    raiseHandEntries: [],
    raiseHandCaptures: [],
  };

  const sessionId = await db.sessions.add(session);
  const created = await db.sessions.get(sessionId);
  if (!created) {
    throw new Error('Unable to create session.');
  }

  return saveSession(created);
}

/**
 * Safety cleanup: Close any active sessions that should not be active.
 * This handles edge cases like app crashes or browser closes during a meeting.
 * Keeps the most recently started active session (potentially still in progress).
 * Call this on app startup to ensure clean state.
 */
export async function cleanupOrphanedActiveSessions(): Promise<number> {
  const sessions = await db.sessions.toArray();
  const activeSessions = sessions.filter((session) => session.isActive);
  
  if (activeSessions.length === 0) {
    return 0;
  }
  
  // Sort by startedAt descending to find the most recent
  activeSessions.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  
  // Keep the most recent one (potentially still in progress)
  const [mostRecent, ...orphaned] = activeSessions;
  
  if (orphaned.length === 0) {
    // Only one active session, keep it
    return 0;
  }
  
  console.log('[repository] Cleaning up', orphaned.length, 'orphaned active session(s), keeping:', mostRecent.sessionId);
  
  for (const session of orphaned) {
    session.isActive = false;
    session.endedAt = new Date().toISOString();
    session.needsExport = true;
    await db.sessions.put(session);
  }
  
  return orphaned.length;
}

export async function appendSessionEvents(args: {
  sessionId: number;
  events: SessionEvent[];
  latestRoster?: ZoomParticipantRecord[];
}) {
  const session = await db.sessions.get(args.sessionId);
  if (!session) {
    throw new Error('Session not found.');
  }

  const updatedRawEvents = [...session.rawEvents, ...args.events];
  const updatedRoster = args.latestRoster ?? session.latestRoster;

  // Compute derived rows from plain object (avoid Dexie internal properties)
  const plainSession = {
    id: session.id,
    sessionId: session.sessionId,
    startedAt: session.startedAt,
    endedAt: session.endedAt,
    isActive: session.isActive,
    needsExport: session.needsExport,
    mode: session.mode,
    meetingUUID: session.meetingUUID,
    meetingId: session.meetingId,
    meetingTopic: session.meetingTopic,
    privilegeAcquiredAt: session.privilegeAcquiredAt,
    guessedProfileId: session.guessedProfileId,
    selectedProfileId: session.selectedProfileId,
    rawEvents: updatedRawEvents,
    latestRoster: updatedRoster,
    manualSnapshots: session.manualSnapshots,
    reconciliationDecisions: session.reconciliationDecisions,
    derivedRows: session.derivedRows,
    exportedAt: session.exportedAt,
    raiseHandEntries: session.raiseHandEntries,
    raiseHandCaptures: session.raiseHandCaptures,
  };

  const derivedRows = await buildDerivedRows(plainSession);

  // Serialize to ensure plain JSON-compatible storage (required for IndexedDB)
  await db.sessions.update(args.sessionId, {
    rawEvents: JSON.parse(JSON.stringify(updatedRawEvents)),
    latestRoster: JSON.parse(JSON.stringify(updatedRoster)),
    derivedRows: JSON.parse(JSON.stringify(derivedRows)),
  });

  return db.sessions.get(args.sessionId);
}

export async function replaceLatestRoster(
  sessionId: number,
  participants: ZoomParticipantRecord[]
) {
  const session = await db.sessions.get(sessionId);
  if (!session) {
    throw new Error('Session not found.');
  }

  // Compute derived rows from plain object
  const plainSession = {
    id: session.id,
    sessionId: session.sessionId,
    startedAt: session.startedAt,
    endedAt: session.endedAt,
    isActive: session.isActive,
    needsExport: session.needsExport,
    mode: session.mode,
    meetingUUID: session.meetingUUID,
    meetingId: session.meetingId,
    meetingTopic: session.meetingTopic,
    privilegeAcquiredAt: session.privilegeAcquiredAt,
    guessedProfileId: session.guessedProfileId,
    selectedProfileId: session.selectedProfileId,
    rawEvents: session.rawEvents,
    latestRoster: participants,
    manualSnapshots: session.manualSnapshots,
    reconciliationDecisions: session.reconciliationDecisions,
    derivedRows: session.derivedRows,
    exportedAt: session.exportedAt,
    raiseHandEntries: session.raiseHandEntries,
    raiseHandCaptures: session.raiseHandCaptures,
  };

  const derivedRows = await buildDerivedRows(plainSession);

  // Serialize to ensure plain JSON-compatible storage
  await db.sessions.update(sessionId, {
    latestRoster: JSON.parse(JSON.stringify(participants)),
    derivedRows: JSON.parse(JSON.stringify(derivedRows)),
  });

  return db.sessions.get(sessionId);
}

export async function captureManualSnapshot(
  sessionId: number,
  participants: ZoomParticipantRecord[]
) {
  const session = await db.sessions.get(sessionId);
  if (!session) {
    throw new Error('Session not found.');
  }

  const [rosterPeople, aliasMappings] = await Promise.all([
    db.rosterPeople.toArray(),
    db.aliasMappings.toArray(),
  ]);

  const snapshot: ManualSnapshot = {
    id: `snapshot-${Date.now()}`,
    timestamp: new Date().toISOString(),
    participants: annotateSnapshotParticipants(
      participants,
      rosterPeople,
      aliasMappings,
      session.reconciliationDecisions
    ),
  };

  // Compute derived rows from plain object
  const plainSession = {
    id: session.id,
    sessionId: session.sessionId,
    startedAt: session.startedAt,
    endedAt: session.endedAt,
    isActive: session.isActive,
    needsExport: session.needsExport,
    mode: session.mode,
    meetingUUID: session.meetingUUID,
    meetingId: session.meetingId,
    meetingTopic: session.meetingTopic,
    privilegeAcquiredAt: session.privilegeAcquiredAt,
    guessedProfileId: session.guessedProfileId,
    selectedProfileId: session.selectedProfileId,
    rawEvents: session.rawEvents,
    latestRoster: participants,
    manualSnapshots: [...session.manualSnapshots, snapshot],
    reconciliationDecisions: session.reconciliationDecisions,
    derivedRows: session.derivedRows,
    exportedAt: session.exportedAt,
    raiseHandEntries: session.raiseHandEntries,
    raiseHandCaptures: session.raiseHandCaptures,
  };

  const derivedRows = await buildDerivedRows(plainSession);

  // Serialize to ensure plain JSON-compatible storage
  await db.sessions.update(sessionId, {
    latestRoster: JSON.parse(JSON.stringify(participants)),
    manualSnapshots: JSON.parse(JSON.stringify(plainSession.manualSnapshots)),
    derivedRows: JSON.parse(JSON.stringify(derivedRows)),
  });

  return snapshot;
}

export async function appendRaiseHandEntry(
  sessionId: number,
  entry: RaiseHandEntry
): Promise<void> {
  const session = await db.sessions.get(sessionId);
  if (!session) {
    throw new Error('Session not found.');
  }

  await db.sessions.update(sessionId, {
    raiseHandEntries: [...session.raiseHandEntries, entry],
  });
}

export async function captureRaiseHandList(
  sessionId: number,
  raiseHandEntries: RaiseHandEntry[]
): Promise<RaiseHandCapture> {
  const session = await db.sessions.get(sessionId);
  if (!session) {
    throw new Error('Session not found.');
  }

  // Get active (raised but not lowered) hands
  const activeUUIDs = new Set<string>();
  const activeNames = new Map<string, string>();
  
  for (const entry of raiseHandEntries) {
    if (entry.action === 'raise') {
      activeUUIDs.add(entry.participantUUID);
      activeNames.set(entry.participantUUID, entry.screenName);
    } else if (entry.action === 'lower') {
      activeUUIDs.delete(entry.participantUUID);
      activeNames.delete(entry.participantUUID);
    }
  }

  // Reject capture if no active hands
  if (activeUUIDs.size === 0) {
    throw new Error('当前没有人举手，无法捕捉。');
  }

  const capture: RaiseHandCapture = {
    id: `raise-hand-${Date.now()}`,
    timestamp: new Date().toISOString(),
    participantUUIDs: Array.from(activeUUIDs),
    screenNames: Array.from(activeNames.values()),
    totalCount: activeUUIDs.size,
  };

  await db.sessions.update(sessionId, {
    raiseHandCaptures: [...session.raiseHandCaptures, capture],
  });

  return capture;
}

export async function finalizeSession(sessionId: number) {
  const session = await db.sessions.get(sessionId);
  if (!session) {
    throw new Error('Session not found.');
  }

  session.isActive = false;
  session.endedAt = new Date().toISOString();
  session.needsExport = true;
  return saveSession(session);
}

export async function setSessionMode(sessionId: number, mode: SessionMode) {
  const session = await db.sessions.get(sessionId);
  if (!session) {
    throw new Error('Session not found.');
  }

  session.mode = mode;
  return saveSession(session);
}

export async function setSessionProfile(sessionId: number, profileId?: string) {
  const session = await db.sessions.get(sessionId);
  if (!session) {
    throw new Error('Session not found.');
  }

  session.selectedProfileId = profileId;
  return saveSession(session);
}

export async function matchSessionZoomName(args: {
  sessionId: number;
  zoomName: string;
  personId: number;
  notes?: string;
}) {
  const session = await db.sessions.get(args.sessionId);
  if (!session) {
    throw new Error('Session not found.');
  }

  const person = await db.rosterPeople.get(args.personId);
  if (!person) {
    throw new Error('Roster person not found.');
  }

  const now = new Date().toISOString();
  const decision: ReconciliationDecision = {
    id: makeDecisionId(),
    zoomName: args.zoomName,
    action: 'match',
    personId: person.personId,
    canonicalName: person.canonicalName,
    notes: args.notes,
    createdAt: now,
  };

  session.reconciliationDecisions = upsertDecision(
    session.reconciliationDecisions,
    decision
  );
  await upsertAliasMapping({
    zoomName: args.zoomName,
    personId: person.personId,
    notes: args.notes,
  });
  await setDirtyState({ aliases: true });
  markSessionChangedForReexport(session);
  return saveSession(session);
}

export async function markSessionZoomNameAsGuest(args: {
  sessionId: number;
  zoomName: string;
  notes?: string;
}) {
  const session = await db.sessions.get(args.sessionId);
  if (!session) {
    throw new Error('Session not found.');
  }

  await removeSessionManagedAliasesForZoomName(args.zoomName);

  session.reconciliationDecisions = upsertDecision(session.reconciliationDecisions, {
    id: makeDecisionId(),
    zoomName: args.zoomName,
    action: 'guest',
    notes: args.notes,
    createdAt: new Date().toISOString(),
  });
  markSessionChangedForReexport(session);
  return saveSession(session);
}

export async function createProvisionalPersonAndMatch(args: {
  sessionId: number;
  zoomName: string;
  canonicalName: string;
  group?: string;
  notes?: string;
}) {
  const session = await db.sessions.get(args.sessionId);
  if (!session) {
    throw new Error('Session not found.');
  }

  const canonicalName = args.canonicalName.trim();
  if (!canonicalName) {
    throw new Error('Canonical name is required.');
  }

  const now = new Date().toISOString();
  const personId = await getNextRosterPersonId();
  const provisionalPerson: RosterPerson = {
    personId,
    canonicalName,
    pinyin: buildPinyin(canonicalName),
    group: args.group?.trim() ?? '',
    active: true,
    provisional: true,
    createdAt: now,
    updatedAt: now,
  };

  await db.rosterPeople.put(provisionalPerson);
  await setNextRosterPersonId(personId + 1);
  session.reconciliationDecisions = upsertDecision(session.reconciliationDecisions, {
    id: makeDecisionId(),
    zoomName: args.zoomName,
    action: 'provisional',
    personId: provisionalPerson.personId,
    canonicalName: provisionalPerson.canonicalName,
    notes: args.notes,
    createdAt: now,
  });
  await upsertAliasMapping({
    zoomName: args.zoomName,
    personId: provisionalPerson.personId,
    notes: args.notes,
  });
  await setDirtyState({ roster: true, aliases: true });
  markSessionChangedForReexport(session);
  return saveSession(session);
}

export async function splitSessionZoomName(args: {
  sessionId: number;
  zoomName: string;
  personIds: number[];
  notes?: string;
}) {
  const session = await db.sessions.get(args.sessionId);
  if (!session) {
    throw new Error('Session not found.');
  }

  const uniquePersonIds = [...new Set(args.personIds)].filter(
    (value) => Number.isSafeInteger(value) && value > 0
  );
  if (uniquePersonIds.length < 2) {
    throw new Error('Split requires at least two people.');
  }

  const rosterPeople = await db.rosterPeople.toArray();
  const splitPeople = uniquePersonIds.map((personId) =>
    rosterPeople.find((person) => person.personId === personId)
  );
  if (splitPeople.some((person) => !person)) {
    throw new Error('One or more selected roster people were not found.');
  }

  await removeSessionManagedAliasesForZoomName(args.zoomName);

  session.reconciliationDecisions = upsertDecision(session.reconciliationDecisions, {
    id: makeDecisionId(),
    zoomName: args.zoomName,
    action: 'split',
    splitPersonIds: uniquePersonIds,
    splitCanonicalNames: splitPeople.map((person) => person!.canonicalName),
    notes: args.notes,
    createdAt: new Date().toISOString(),
  });
  await setDirtyState({ aliases: true });
  markSessionChangedForReexport(session);
  return saveSession(session);
}

export async function clearSessionReconciliation(args: {
  sessionId: number;
  zoomName: string;
}) {
  const session = await db.sessions.get(args.sessionId);
  if (!session) {
    throw new Error('Session not found.');
  }

  const normalizedZoomName = normalizeName(args.zoomName);
  session.reconciliationDecisions = session.reconciliationDecisions.filter(
    (decision) => normalizeName(decision.zoomName) !== normalizedZoomName
  );

  await removeSessionManagedAliasesForZoomName(args.zoomName);

  await setDirtyState({ aliases: true });
  markSessionChangedForReexport(session);
  return saveSession(session);
}

function buildSessionSummaryRows(rows: AttendanceRow[]) {
  return rows.map((row) => ({
    固定编号: row.personId ?? '',
    姓名: row.canonicalName ?? '未匹配',
    Zoom名称: row.zoomNames.join(' / ') || row.zoomName,
    组别: row.group ?? '',
    角色: row.role ?? '',
    当前状态: getLiveStatusLabel(row.currentStatus),
    当前所在位置: getParticipantLocationLabel(row.currentLocation),
    是否应到: row.isExpected ? '是' : '否',
    是否当前在会: row.isCurrentlyPresent ? '是' : '否',
    匹配状态: getMatchStatusLabel(row.matchStatus),
    首次进入时间: formatDateTimeForExport(row.firstJoinAt),
    最后出现时间: formatDateTimeForExport(row.lastSeenAt),
    累计在线分钟: row.totalPresenceMinutes,
    离开次数: row.absenceCount,
    是否疑似共用名称: row.sharedName ? '是' : '否',
    备注:
      row.notes ??
      (row.splitCanonicalNames?.length
        ? `拆分到：${row.splitCanonicalNames.join(' / ')}`
        : ''),
  }));
}

function buildSnapshotRows(snapshots: ManualSnapshot[]) {
  return snapshots.flatMap((snapshot) =>
    snapshot.participants.map((participant) => ({
      手动考勤时间: formatDateTimeForExport(snapshot.timestamp),
      Zoom名称: participant.screenName,
      参与者标识: participant.participantUUID,
      位置: getParticipantLocationLabel(participant.location),
      匹配固定编号: participant.matchedPersonId ?? '',
      匹配姓名: participant.matchedCanonicalName ?? '',
      匹配状态: getMatchStatusLabel(participant.matchStatus),
    }))
  );
}

function buildSessionExportArtifacts(
  session: SessionRecord,
  options: Required<SessionExportOptions>
) {
  const timestamp = DateTime.fromISO(session.startedAt).toFormat('yyyyLLdd-HHmmss');
  const exportBundle: SessionExportBundle = {
    version: 1,
    exportedAt: new Date().toISOString(),
    session,
  };
  const artifacts: Array<{ filename: string; content: string; mimeType: string }> = [];

  if (options.includeJson) {
    artifacts.push({
      filename: `session-${timestamp}-${session.sessionId}.json`,
      content: JSON.stringify(exportBundle, null, 2),
      mimeType: 'application/json;charset=utf-8',
    });
  }

  if (options.includeSummaryCsv) {
    artifacts.push({
      filename: `session-${timestamp}-${session.sessionId}.csv`,
      content: serializeCsv(buildSessionSummaryRows(session.derivedRows), [
        { key: '固定编号', label: '固定编号' },
        { key: '姓名', label: '姓名' },
        { key: 'Zoom名称', label: 'Zoom名称' },
        { key: '组别', label: '组别' },
        { key: '角色', label: '角色' },
        { key: '当前状态', label: '当前状态' },
        { key: '当前所在位置', label: '当前所在位置' },
        { key: '是否应到', label: '是否应到' },
        { key: '是否当前在会', label: '是否当前在会' },
        { key: '匹配状态', label: '匹配状态' },
        { key: '首次进入时间', label: '首次进入时间' },
        { key: '最后出现时间', label: '最后出现时间' },
        { key: '累计在线分钟', label: '累计在线分钟' },
        { key: '离开次数', label: '离开次数' },
        { key: '是否疑似共用名称', label: '是否疑似共用名称' },
        { key: '备注', label: '备注' },
      ]),
      mimeType: 'text/csv;charset=utf-8',
    });
  }

  if (options.includeSnapshotCsv) {
    artifacts.push({
      filename: `session-snapshots-${timestamp}-${session.sessionId}.csv`,
      content: serializeCsv(buildSnapshotRows(session.manualSnapshots), [
        { key: '手动考勤时间', label: '手动考勤时间' },
        { key: 'Zoom名称', label: 'Zoom名称' },
        { key: '参与者标识', label: '参与者标识' },
        { key: '位置', label: '位置' },
        { key: '匹配固定编号', label: '匹配固定编号' },
        { key: '匹配姓名', label: '匹配姓名' },
        { key: '匹配状态', label: '匹配状态' },
      ]),
      mimeType: 'text/csv;charset=utf-8',
    });
  }

  return artifacts;
}

export async function exportSessionArtifacts(
  sessionId: number,
  options: SessionExportOptions = {}
) {
  const session = await db.sessions.get(sessionId);
  if (!session) {
    throw new Error('Session not found.');
  }

  const normalizedOptions: Required<SessionExportOptions> = {
    includeJson: options.includeJson ?? true,
    includeSummaryCsv: options.includeSummaryCsv ?? true,
    includeSnapshotCsv: options.includeSnapshotCsv ?? true,
  };
  const artifacts = buildSessionExportArtifacts(session, normalizedOptions);
  if (artifacts.length === 0) {
    throw new Error('请至少选择一种导出文件。');
  }

  for (const artifact of artifacts) {
    await downloadTextFile(artifact.filename, artifact.content, artifact.mimeType);
  }

  session.needsExport = false;
  session.exportedAt = new Date().toISOString();
  await db.sessions.put(session);
  return {
    session,
    filenames: artifacts.map((artifact) => artifact.filename),
  };
}

export async function prepareSessionExportArtifacts(args: {
  sessionId: number;
  includeJson: boolean;
  includeSummaryCsv: boolean;
  includeSnapshotCsv: boolean;
}) {
  const result = await exportSessionArtifacts(args.sessionId, args);
  return {
    sessionId: args.sessionId,
    filenames: result.filenames,
  };
}

/**
 * Export selected sessions as JSON
 */
export async function exportSelectedSessionsJson(selectedIds: number[]) {
  const sessions = await db.sessions.toArray();
  const selectedSessions = sessions.filter((s) => selectedIds.includes(s.id!));
  
  const filename = `sessions-selected-${DateTime.now().toFormat('yyyyLLdd-HHmmss')}.json`;
  await downloadTextFile(
    filename,
    JSON.stringify(selectedSessions, null, 2),
    'application/json;charset=utf-8'
  );
  return filename;
}

/**
 * Export all sessions as JSON
 */
export async function exportAllSessionsJson() {
  const sessions = await db.sessions.toArray();
  
  const filename = `sessions-${DateTime.now().toFormat('yyyyLLdd-HHmmss')}.json`;
  await downloadTextFile(
    filename,
    JSON.stringify(sessions, null, 2),
    'application/json;charset=utf-8'
  );
  return filename;
}

export async function importSessionBundles(files: File[]) {
  let imported = 0;
  const errors: string[] = [];

  for (const file of files) {
    try {
      const text = await readTextFile(file);
      let parsed: any;

      try {
        parsed = JSON.parse(text);
      } catch (parseError) {
        errors.push(`File "${file.name}": Invalid JSON - ${parseError instanceof Error ? parseError.message : String(parseError)}`);
        continue;
      }

      // Handle different formats:
      // 1. Array of sessions (from exportAllSessionsJson/exportSelectedSessionsJson)
      // 2. Object with session wrapper { session: {...} }
      // 3. Single session object {...}
      let sessionsToImport: Partial<SessionRecord>[] = [];
      
      if (Array.isArray(parsed)) {
        // Array format - import each session
        sessionsToImport = parsed;
      } else if ('session' in parsed) {
        // Wrapped format
        sessionsToImport = [parsed.session];
      } else {
        // Single session object
        sessionsToImport = [parsed];
      }

      for (const session of sessionsToImport) {
        // Required fields validation
        if (!session?.sessionId) {
          errors.push(`File "${file.name}": Missing sessionId field`);
          continue;
        }
        if (!session?.startedAt) {
          errors.push(`File "${file.name}": Missing startedAt field`);
          continue;
        }
        if (!session?.mode || !['generic', 'roster'].includes(session.mode)) {
          errors.push(`File "${file.name}": Invalid or missing mode field`);
          continue;
        }

        // Validate arrays exist
        if (!Array.isArray(session.rawEvents)) {
          errors.push(`File "${file.name}": rawEvents must be an array`);
          continue;
        }
        if (!Array.isArray(session.manualSnapshots)) {
          errors.push(`File "${file.name}": manualSnapshots must be an array`);
          continue;
        }
        if (!Array.isArray(session.reconciliationDecisions)) {
          errors.push(`File "${file.name}": reconciliationDecisions must be an array`);
          continue;
        }
        if (!Array.isArray(session.derivedRows)) {
          errors.push(`File "${file.name}": derivedRows must be an array`);
          continue;
        }

        // Check if this session was previously deleted
        const deletedIds = await getDeletedSessionIds();
        const sessionIdToCheck = session.sessionId!;
        const sessionIdAlt = String(session.id ?? '');
        console.log(`[repository.ts] Checking session ${sessionIdToCheck}, deletedIds count: ${deletedIds.length}`);
        console.log(`[repository.ts] deletedIds.includes(sessionId):`, deletedIds.includes(sessionIdToCheck));
        console.log(`[repository.ts] deletedIds.includes(id):`, deletedIds.includes(sessionIdAlt));
        console.log(`[repository.ts] First 5 deletedIds:`, deletedIds.slice(0, 5));
        
        const isDeleted = deletedIds.includes(sessionIdToCheck) ||
                          deletedIds.includes(sessionIdAlt);

        if (isDeleted) {
          // Restore deleted session: remove from deleted list and import
          // Use the ID that matched (sessionId or id)
          const idToRemove = deletedIds.includes(sessionIdAlt) ? sessionIdAlt : sessionIdToCheck;
          console.log(`[repository.ts] Session ${sessionIdToCheck} is deleted, restoring with id: ${idToRemove}`);
          await removeDeletedSessionId(idToRemove);
          console.log(`[repository.ts] Restoring deleted session: ${sessionIdToCheck}`);
        } else {
          // Check for existing session (not deleted)
          const existing = await db.sessions
            .filter((row) => row.sessionId === session.sessionId)
            .first();

          if (existing) {
            console.log(`[repository.ts] Skipping duplicate session: ${session.sessionId}`);
            continue;
          }
        }

        await db.sessions.put({
          ...session,
          sessionId: session.sessionId!,
          startedAt: session.startedAt!,
          mode: session.mode as SessionMode,
          rawEvents: session.rawEvents!,
          manualSnapshots: session.manualSnapshots!,
          reconciliationDecisions: session.reconciliationDecisions!,
          derivedRows: session.derivedRows!,
          privilegeAcquiredAt: session.privilegeAcquiredAt || session.startedAt!,
          latestRoster: session.latestRoster || [],
          isActive: false,
          needsExport: false,
          raiseHandEntries: session.raiseHandEntries || [],
          raiseHandCaptures: session.raiseHandCaptures || [],
        });
        imported += 1;
        console.log(`[repository.ts] Imported session: ${session.sessionId}`);
      }
    } catch (error) {
      errors.push(`File "${file.name}": ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  if (errors.length > 0) {
    console.error('[repository.ts] Import errors:', errors);
    throw new Error(`Import failed for some files:\n${errors.join('\n')}`);
  }

  return imported;
}

// ============ Full App Data Backup/Restore ============

export interface AppDataBackup {
  version: number;
  backedUpAt: string;
  sessions: SessionRecord[];
  rosterPeople: RosterPerson[];
  aliasMappings: AliasMapping[];
  meetingProfiles: MeetingProfile[];
  appMeta: Array<{ key: string; value: unknown; updatedAt: string }>;
}

export async function exportAllAppData(): Promise<string> {
  const [sessions, rosterPeople, aliasMappings, meetingProfiles, appMeta] =
    await Promise.all([
      db.sessions.toArray(),
      db.rosterPeople.toArray(),
      db.aliasMappings.toArray(),
      db.meetingProfiles.toArray().then(sanitizeMeetingProfilesForFeatureGate),
      db.appMeta.toArray(),
    ]);

  const backup: AppDataBackup = {
    version: 1,
    backedUpAt: new Date().toISOString(),
    sessions: JSON.parse(JSON.stringify(sessions)),
    rosterPeople: JSON.parse(JSON.stringify(rosterPeople)),
    aliasMappings: JSON.parse(JSON.stringify(aliasMappings)),
    meetingProfiles: JSON.parse(JSON.stringify(meetingProfiles)),
    appMeta: JSON.parse(JSON.stringify(appMeta)),
  };

  return JSON.stringify(backup, null, 2);
}

export async function downloadAllAppDataBackup(): Promise<string> {
  const json = await exportAllAppData();
  const filename = `zoom-tracker-backup-${DateTime.now().toFormat('yyyyLLdd-HHmmss')}.json`;
  await downloadTextFile(filename, json, 'application/json;charset=utf-8');
  return filename;
}

export async function importAllAppData(json: string): Promise<{
  sessions: number;
  rosterPeople: number;
  aliasMappings: number;
  meetingProfiles: number;
  appMeta: number;
}> {
  let backup: AppDataBackup;
  
  try {
    backup = JSON.parse(json);
  } catch (error) {
    throw new Error(`Invalid JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
  
  // Validate structure
  if (!backup.version || backup.version !== 1) {
    throw new Error(`Unsupported backup version: ${backup.version}. Expected version 1.`);
  }
  if (!backup.backedUpAt) {
    throw new Error('Missing backedUpAt field');
  }
  if (!Array.isArray(backup.sessions)) {
    throw new Error('Missing or invalid sessions array');
  }
  if (!Array.isArray(backup.rosterPeople)) {
    throw new Error('Missing or invalid rosterPeople array');
  }
  if (!Array.isArray(backup.aliasMappings)) {
    throw new Error('Missing or invalid aliasMappings array');
  }
  if (!Array.isArray(backup.meetingProfiles)) {
    throw new Error('Missing or invalid meetingProfiles array');
  }

  // Clear existing data
  await Promise.all([
    db.sessions.clear(),
    db.rosterPeople.clear(),
    db.aliasMappings.clear(),
    db.meetingProfiles.clear(),
    db.appMeta.clear(),
  ]);

  // Import new data
  const counts = {
    sessions: 0,
    rosterPeople: 0,
    aliasMappings: 0,
    meetingProfiles: 0,
    appMeta: 0,
  };

  if (backup.sessions.length > 0) {
    await db.sessions.bulkAdd(backup.sessions);
    counts.sessions = backup.sessions.length;
  }
  if (backup.rosterPeople.length > 0) {
    await db.rosterPeople.bulkAdd(backup.rosterPeople);
    counts.rosterPeople = backup.rosterPeople.length;
  }
  if (backup.aliasMappings.length > 0) {
    await db.aliasMappings.bulkAdd(backup.aliasMappings);
    counts.aliasMappings = backup.aliasMappings.length;
  }
  if (backup.meetingProfiles.length > 0) {
    await db.meetingProfiles.bulkAdd(
      sanitizeMeetingProfilesForFeatureGate(backup.meetingProfiles)
    );
    counts.meetingProfiles = backup.meetingProfiles.length;
  }
  if (backup.appMeta.length > 0) {
    await db.appMeta.bulkAdd(backup.appMeta);
    counts.appMeta = backup.appMeta.length;
  }

  // Mark config as dirty if roster/aliases/profiles were imported
  if (counts.rosterPeople > 0 || counts.aliasMappings > 0 || counts.meetingProfiles > 0) {
    await setDirtyState({ roster: true, aliases: true, profiles: true });
  }

  return counts;
}

export async function uploadAndImportAllAppData(file: File): Promise<{
  sessions: number;
  rosterPeople: number;
  aliasMappings: number;
  meetingProfiles: number;
  appMeta: number;
}> {
  const text = await readTextFile(file);
  return importAllAppData(text);
}

/**
 * Delete a single session by ID.
 * Tracks the deleted session ID to prevent it from coming back via sync.
 */
export async function deleteSessionById(sessionId: number): Promise<void> {
  // Get the session to find all zoomNames that have reconciliation decisions
  const session = await db.sessions.get(sessionId);
  if (!session) {
    console.error('[repository] Session not found:', sessionId);
    throw new Error(`Session ${sessionId} not found`);
  }

  // Delete the session
  await db.sessions.delete(sessionId);
  
  // Track the deleted session ID to prevent it from coming back via sync
  await trackDeletedSessionId(sessionId);
}

/**
 * Track a deleted session ID in appMeta to prevent it from being re-imported via sync
 */
async function trackDeletedSessionId(sessionDbId: number): Promise<void> {
  // Get the session to find its sessionId string (might already be deleted)
  const session = await db.sessions.get(sessionDbId);
  if (!session) {
    // Session already deleted, use the db id as string
    await addDeletedSessionId(String(sessionDbId));
    return;
  }
  
  // Track by both sessionId string and db id
  await addDeletedSessionId(session.sessionId);
  await addDeletedSessionId(String(sessionDbId));
}

/**
 * Add a session ID to the deleted sessions list in appMeta
 */
async function addDeletedSessionId(sessionId: string): Promise<void> {
  const DELETED_SESSIONS_KEY = 'deletedSessionIds';
  
  // Get existing deleted IDs
  const existingMeta = await db.appMeta.get(DELETED_SESSIONS_KEY);
  const deletedIds: string[] = existingMeta?.value as string[] ?? [];
  
  // Add new ID if not already tracked
  if (!deletedIds.includes(sessionId)) {
    deletedIds.push(sessionId);
    await db.appMeta.put({
      key: DELETED_SESSIONS_KEY,
      value: deletedIds,
      updatedAt: new Date().toISOString(),
    });
  }
}

/**
 * Get all tracked deleted session IDs
 */
export async function getDeletedSessionIds(): Promise<string[]> {
  const DELETED_SESSIONS_KEY = 'deletedSessionIds';
  const meta = await db.appMeta.get(DELETED_SESSIONS_KEY);
  return (meta?.value as string[]) ?? [];
}

/**
 * Remove a session ID from the deleted sessions list (for restore)
 */
export async function removeDeletedSessionId(sessionId: string): Promise<void> {
  const DELETED_SESSIONS_KEY = 'deletedSessionIds';
  const meta = await db.appMeta.get(DELETED_SESSIONS_KEY);
  const deletedIds: string[] = meta?.value as string[] ?? [];

  console.log(`[repository.ts] removeDeletedSessionId called with: ${sessionId}`);
  console.log(`[repository.ts] Current deletedIds in appMeta:`, deletedIds);
  console.log(`[repository.ts] deletedIds.includes(sessionId):`, deletedIds.includes(sessionId));
  
  const index = deletedIds.indexOf(sessionId);
  console.log(`[repository.ts] indexOf result:`, index);
  
  if (index > -1) {
    // Create a new array instead of mutating (for Dexie change detection)
    const newDeletedIds = deletedIds.filter((id) => id !== sessionId);
    await db.appMeta.put({
      key: DELETED_SESSIONS_KEY,
      value: newDeletedIds,
      updatedAt: new Date().toISOString(),
    });
    console.log(`[repository.ts] Removed session ${sessionId} from deleted list`);
    console.log(`[repository.ts] New deletedIds:`, newDeletedIds);
  } else {
    // Try to find similar IDs (might be format mismatch)
    const similarIds = deletedIds.filter(id => id.includes(sessionId) || sessionId.includes(id));
    console.log(`[repository.ts] Session ${sessionId} not found in deleted list`);
    console.log(`[repository.ts] Similar IDs found:`, similarIds);
  }
}

/**
 * Filter out deleted sessions from a sessions array
 */
export async function filterDeletedSessions(sessions: SessionRecord[]): Promise<SessionRecord[]> {
  const deletedIds = await getDeletedSessionIds();
  console.log('[repository] filterDeletedSessions: input=', sessions.length, 'deletedIds=', deletedIds.length);

  if (deletedIds.length === 0) {
    console.log('[repository] No deleted IDs, returning all sessions');
    return sessions;
  }

  const filtered = sessions.filter((session) => {
    const isDeleted = deletedIds.includes(session.sessionId) ||
                      deletedIds.includes(String(session.id ?? ''));
    if (isDeleted) {
      console.log('[repository] Filtering out deleted session:', session.sessionId, session.id);
    }
    return !isDeleted;
  });

  console.log('[repository] filterDeletedSessions: output=', filtered.length, 'filtered=', sessions.length - filtered.length);
  return filtered;
}

/**
 * Add a roster person ID to the deleted roster list in appMeta
 */
async function addDeletedRosterPersonId(personId: number): Promise<void> {
  const DELETED_ROSTER_KEY = 'deletedRosterPersonIds';

  // Get existing deleted IDs
  const existingMeta = await db.appMeta.get(DELETED_ROSTER_KEY);
  const deletedIds: number[] = existingMeta?.value as number[] ?? [];

  // Add new ID if not already tracked
  if (!deletedIds.includes(personId)) {
    deletedIds.push(personId);
    await db.appMeta.put({
      key: DELETED_ROSTER_KEY,
      value: deletedIds,
      updatedAt: new Date().toISOString(),
    });
  }
}

/**
 * Get all tracked deleted roster person IDs
 */
export async function getDeletedRosterPersonIds(): Promise<number[]> {
  const DELETED_ROSTER_KEY = 'deletedRosterPersonIds';
  const meta = await db.appMeta.get(DELETED_ROSTER_KEY);
  return (meta?.value as number[]) ?? [];
}

/**
 * Filter out deleted roster people from a roster array
 */
export async function filterDeletedRosterPeople(roster: RosterPerson[]): Promise<RosterPerson[]> {
  const deletedIds = await getDeletedRosterPersonIds();

  if (deletedIds.length === 0) {
    return roster;
  }

  return roster.filter((person) => !deletedIds.includes(person.personId));
}

/**
 * Add an alias mapping ID to the deleted aliases list in appMeta
 */
async function addDeletedAliasId(aliasId: number): Promise<void> {
  const DELETED_ALIASES_KEY = 'deletedAliasIds';

  // Get existing deleted IDs
  const existingMeta = await db.appMeta.get(DELETED_ALIASES_KEY);
  const deletedIds: number[] = existingMeta?.value as number[] ?? [];

  // Add new ID if not already tracked
  if (!deletedIds.includes(aliasId)) {
    deletedIds.push(aliasId);
    await db.appMeta.put({
      key: DELETED_ALIASES_KEY,
      value: deletedIds,
      updatedAt: new Date().toISOString(),
    });
  }
}

/**
 * Get all tracked deleted alias mapping IDs
 */
export async function getDeletedAliasIds(): Promise<number[]> {
  const DELETED_ALIASES_KEY = 'deletedAliasIds';
  const meta = await db.appMeta.get(DELETED_ALIASES_KEY);
  return (meta?.value as number[]) ?? [];
}

/**
 * Filter out deleted alias mappings from an array
 */
export async function filterDeletedAliasMappings(aliases: AliasMapping[]): Promise<AliasMapping[]> {
  const deletedIds = await getDeletedAliasIds();

  if (deletedIds.length === 0) {
    return aliases;
  }

  return aliases.filter((alias) => !deletedIds.includes(alias.id!));
}

/**
 * Add a meeting profile ID to the deleted profiles list in appMeta
 */
async function addDeletedProfileId(profileId: string): Promise<void> {
  const DELETED_PROFILES_KEY = 'deletedProfileIds';

  // Get existing deleted IDs
  const existingMeta = await db.appMeta.get(DELETED_PROFILES_KEY);
  const deletedIds: string[] = existingMeta?.value as string[] ?? [];

  // Add new ID if not already tracked
  if (!deletedIds.includes(profileId)) {
    deletedIds.push(profileId);
    await db.appMeta.put({
      key: DELETED_PROFILES_KEY,
      value: deletedIds,
      updatedAt: new Date().toISOString(),
    });
  }
}

/**
 * Get all tracked deleted meeting profile IDs
 */
export async function getDeletedProfileIds(): Promise<string[]> {
  const DELETED_PROFILES_KEY = 'deletedProfileIds';
  const meta = await db.appMeta.get(DELETED_PROFILES_KEY);
  return (meta?.value as string[]) ?? [];
}

/**
 * Filter out deleted meeting profiles from an array
 */
export async function filterDeletedMeetingProfiles(profiles: MeetingProfile[]): Promise<MeetingProfile[]> {
  const deletedIds = await getDeletedProfileIds();

  if (deletedIds.length === 0) {
    return profiles;
  }

  return profiles.filter((profile) => !deletedIds.includes(profile.id));
}

/**
 * Delete multiple sessions by IDs.
 * Returns the count of successfully deleted sessions.
 */
export async function deleteSessionsByIds(
  sessionIds: number[]
): Promise<{ deleted: number; failed: number; errors: string[] }> {
  const result = {
    deleted: 0,
    failed: 0,
    errors: [] as string[],
  };

  for (const sessionId of sessionIds) {
    try {
      await deleteSessionById(sessionId);
      result.deleted++;
    } catch (error) {
      result.failed++;
      result.errors.push(
        `Failed to delete session ${sessionId}: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  return result;
}

/**
 * Delete all completed (non-active) sessions.
 * Returns the count of successfully deleted sessions.
 */
export async function deleteAllCompletedSessions(): Promise<{
  deleted: number;
  failed: number;
  errors: string[];
}> {
  const completedSessions = await db.sessions
    .where('isActive')
    .equals(0 as any) // Dexie uses 0/1 for boolean
    .toArray();

  const sessionIds = completedSessions.map((s) => s.id).filter((id): id is number => id !== undefined);
  return deleteSessionsByIds(sessionIds);
}
