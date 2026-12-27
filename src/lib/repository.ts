import { liveQuery } from 'dexie';
import { DateTime } from 'luxon';
import { db } from '../database/db';

// Repository is the authoritative business layer for durable state semantics:
// - Main/Settings owns durable config writes and archive policy
// - Meeting owns live session capture and sessionRevision progression
// - Sync payload transport is delegated to dexie-sync; acceptance policy is in sync-policy
import { serializeCsv } from './csv';
import {
  breakoutDurationSeconds,
  breakoutObservationChanged,
  buildBreakoutRounds,
  lastKnownBreakoutState,
  reconcileBreakoutAttendance,
} from './breakout-attendance';
import type { BreakoutObservation } from './models';
import { randomSuffix } from './random-id';
import { createAppDebugLogger } from './debug-log';
import {
  findAliasCollisionWithCanonicalName,
  findAliasCollisionWithRoster,
  findAliasDuplicate,
  findCanonicalNameConflict,
} from './config-name-rules';
import { downloadTextFile, readTextFile } from './file-transfer';
import { translate } from './i18n-core';
import {
  sanitizeMeetingProfileForFeatureGate,
  sanitizeMeetingProfilesForFeatureGate,
} from './meeting-profile-feature-gate';
import {
  DEFAULT_CLIENT_SCALE,
  getClientScaleFromDexie,
  META_CLIENT_SCALE_KEY,
  normalizeClientScale,
} from './client-scale-store';
import {
  DEFAULT_MEETING_SCALE,
  getMeetingScaleFromDexie,
  META_MEETING_SCALE_KEY,
  normalizeMeetingScale,
} from './meeting-scale-store';
import {
  getFilterDefaultsFromDexie,
  META_FILTER_DEFAULTS_CLOSED_KEY,
} from './filter-defaults-store';
export {
  sanitizeMeetingProfileForFeatureGate,
  sanitizeMeetingProfilesForFeatureGate,
} from './meeting-profile-feature-gate';
import {
  type AttendanceRow,
  type AliasMutationOp,
  type AliasMutationMessage,
  type AliasMutationOutboxItem,
  type AliasMutationReviewItem,
  type ClientScale,
  FACTORY_DEFAULT_PROFILE,
  DEFAULT_LATE_AFTER_MINUTES,
  DEFAULT_RETURN_WINDOW_MINUTES,
  DIRTY_STATE_DEFAULT,
  type AliasMapping,
  type ConfigDirtyState,
  type ManualSnapshot,
  type MeetingScale,
  type MeetingProfile,
  type ProcessedAliasMutation,
  type RaiseHandCapture,
  type RaiseHandEntry,
  type ReconciliationDecision,
  type RosterPerson,
  type RosterGroup,
  type SessionDisposition,
  type SessionEvent,
  type SessionExportBundle,
  type SessionCleanupEligibleMessage,
  type SessionMode,
  type SessionPolicy,
  type SessionAckMessage,
  type SessionRecord,
  type SessionRecordSource,
  type SessionSyncAck,
  type ZoomParticipantRecord,
} from './models';
import {
  buildPinyin,
  GROUP_UNGROUPED,
  normalizeName,
} from './name-utils';
import { previewGroupImport } from './group-import';
import {
  cascadeProfileGroup,
  compareGroupCodes,
  ensureRosterGroups,
  groupChangeImpact,
  groupCodeError,
  groupIdentity,
  groupNameError,
  missingRosterGroups,
  normalizeBackupGroups,
  profileGroupPatternError,
  rosterGroupError,
  wouldWidenProfileMessage,
} from './roster-groups';
import { type ExampleConfigLanguage } from './example-config-data';
import { prepareExampleConfigSeed } from './example-config-seed';
import {
  isCleanupEligible,
  shouldApplySessionUpsert,
  shouldBlockSessionDelete,
  validateAliasMutation,
} from './sync-policy';
import {
  formatDateTimeForExport,
  getMatchStatusLabel,
  getParticipantLocationLabel,
} from './session-labels';
import {
  computeAttendanceScore,
  derivePostSessionTags,
  getSessionDurationMinutes,
  POST_SESSION_TAGS,
} from './attendance-score';
import {
  annotateSnapshotParticipants,
  applyRosterObservationToSessionParticipants,
  buildMovementEvent,
  buildRosterObservation,
  describeLatestRebindingTarget,
  deriveAttendanceRows,
  getProfileById,
  guessMeetingProfile,
  matchZoomNameToRoster,
  resolveSessionParticipantForRecord,
} from './session-engine';
import { ALIAS_EXPORT_COLUMNS, previewAliasImport } from './alias-import';
import { previewRosterImport, ROSTER_EXPORT_COLUMNS } from './roster-import';
import {
  getRosterExportColumns,
  getAliasExportColumns,
  getExportLanguage,
} from './i18n-core';

const log = createAppDebugLogger('repository');
const META_DIRTY_KEY = 'config-dirty-state';
const META_NEXT_ROSTER_PERSON_ID_KEY = 'next-roster-person-id';
const META_EXPORT_LANGUAGE_KEY = 'exportLanguage';
const META_CONFIG_VERSION_KEY = 'configVersion';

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

export interface AliasMappingPreviewRecord extends Pick<
  AliasMapping,
  'zoomName' | 'personId' | 'notes' | 'lastUsedAt'
> {
  canonicalName?: string;
}

export interface RosterImportCommitPlan {
  kind: 'roster';
  configVersion?: number;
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

export interface ProfilesImportCommitPlan {
  kind: 'profiles';
  configVersion?: number;
  profiles: MeetingProfile[];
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

export interface ProfileImportPreviewChange {
  rowIndex: number;
  action: 'add' | 'update' | 'delete' | 'reject';
  profileId?: string;
  before?: MeetingProfile | null;
  after?: MeetingProfile | null;
  notes: string[];
}

export type ConfigImportChange =
  | RosterImportPreviewChange
  | AliasImportPreviewChange
  | ProfileImportPreviewChange;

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
  commitPlan?:
    | RosterImportCommitPlan
    | AliasImportCommitPlan
    | ProfilesImportCommitPlan;
}

export interface SessionImportPreviewRecord {
  sessionId: string;
  originSessionKey: string;
  meetingTopic?: string;
  startedAt: string;
  endedAt?: string;
  mode: SessionMode;
  sessionRevision: number;
  recordSource: SessionRecordSource;
  participantCount: number;
  movementEventCount: number;
  snapshotCount: number;
}

export interface SessionImportPreviewChange {
  rowIndex: number;
  sourceLabel: string;
  action: 'add' | 'update' | 'reject';
  sessionId?: string;
  originSessionKey?: string;
  before?: SessionImportPreviewRecord | null;
  after?: SessionImportPreviewRecord | null;
  notes: string[];
}

export interface SessionImportCommitPlan {
  kind: 'sessions';
  sessions: SessionRecord[];
  importedCount: number;
}

export interface SessionImportPreviewResult {
  summary: {
    totalRows: number;
    addCount: number;
    updateCount: number;
    deleteCount: number;
    rejectCount: number;
    warningCount: number;
    applicableCount: number;
  };
  warnings: string[];
  changes: SessionImportPreviewChange[];
  commitPlan?: SessionImportCommitPlan;
}

export interface BackupRestorePreviewSection {
  key:
    | 'sessions'
    | 'sessionPolicies'
    | 'rosterPeople'
    | 'rosterGroups'
    | 'aliasMappings'
    | 'attendanceProfiles'
    | 'aliasMutationReviewItems'
    | 'processedAliasMutations'
    | 'appMeta';
  label: string;
  currentCount: number;
  incomingCount: number;
  changeHint: string;
}

export interface BackupRestoreCommitPlan {
  kind: 'full-backup';
  backup: AppDataBackup;
}

export interface BackupRestorePreviewResult {
  metadata: {
    version: number;
    backedUpAt: string;
  };
  currentTotals: {
    sessions: number;
    sessionPolicies: number;
    rosterPeople: number;
    rosterGroups: number;
    aliasMappings: number;
    attendanceProfiles: number;
    aliasMutationReviewItems: number;
    processedAliasMutations: number;
    appMeta: number;
  };
  incomingTotals: {
    sessions: number;
    sessionPolicies: number;
    rosterPeople: number;
    rosterGroups: number;
    aliasMappings: number;
    attendanceProfiles: number;
    aliasMutationReviewItems: number;
    processedAliasMutations: number;
    appMeta: number;
  };
  sections: BackupRestorePreviewSection[];
  warnings: string[];
  commitPlan?: BackupRestoreCommitPlan;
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
  const currentMaxPersonId = (await db.rosterPeople.orderBy('personId').last())
    ?.personId;
  const stored = await db.appMeta.get(META_NEXT_ROSTER_PERSON_ID_KEY);
  const storedValue =
    typeof stored?.value === 'number' && Number.isSafeInteger(stored.value)
      ? stored.value
      : 1;
  return Math.max(storedValue, (currentMaxPersonId ?? 0) + 1, 1);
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
export async function setExportLanguageInDexie(
  lang: 'zh-CN' | 'en'
): Promise<void> {
  await db.appMeta.put({
    key: META_EXPORT_LANGUAGE_KEY,
    value: lang,
    updatedAt: new Date().toISOString(),
  });
}

export async function setMeetingScalePreference(
  scale: MeetingScale
): Promise<void> {
  const nextScale = normalizeMeetingScale(scale);
  const currentScale = await getMeetingScaleFromDexie();

  if (currentScale === nextScale) {
    return;
  }

  await db.transaction('rw', db.appMeta, async () => {
    await db.appMeta.put({
      key: META_MEETING_SCALE_KEY,
      value: nextScale,
      updatedAt: new Date().toISOString(),
    });
    await bumpConfigVersion();
  });
}

export async function setClientScalePreference(
  scale: ClientScale
): Promise<void> {
  const nextScale = normalizeClientScale(scale);
  const currentScale = await getClientScaleFromDexie();

  if (currentScale === nextScale) {
    return;
  }

  await db.transaction('rw', db.appMeta, async () => {
    await db.appMeta.put({
      key: META_CLIENT_SCALE_KEY,
      value: nextScale,
      updatedAt: new Date().toISOString(),
    });
    await bumpConfigVersion();
  });
}

export async function getConfigVersion(): Promise<number> {
  const row = await db.appMeta.get(META_CONFIG_VERSION_KEY);
  return typeof row?.value === 'number' ? row.value : 0;
}

async function setConfigVersion(value: number): Promise<void> {
  await db.appMeta.put({
    key: META_CONFIG_VERSION_KEY,
    value,
    updatedAt: new Date().toISOString(),
  });
}

export async function bumpConfigVersion(): Promise<number> {
  if (db.isCompanionMeeting) return getConfigVersion();
  return db.transaction('rw', db.appMeta, async () => {
    const nextVersion = (await getConfigVersion()) + 1;
    await setConfigVersion(nextVersion);
    return nextVersion;
  });
}

function makeOriginSessionKey() {
  return `origin-${Date.now()}-${randomSuffix(8)}`;
}

function touchSessionRevision(session: SessionRecord) {
  session.sessionRevision += 1;
  session.lastSubmittedAt = undefined;
  return session;
}

async function getSessionPolicy(
  originSessionKey: string
): Promise<SessionPolicy | undefined> {
  return db.sessionPolicies.get(originSessionKey);
}

async function setSessionPolicy(args: {
  originSessionKey: string;
  effectiveDisposition: SessionDisposition;
  lastAcceptedRevision: number;
  blockedReason?: string;
}) {
  const nextPolicy: SessionPolicy = {
    originSessionKey: args.originSessionKey,
    effectiveDisposition: args.effectiveDisposition,
    lastAcceptedRevision: args.lastAcceptedRevision,
    blockedReason: args.blockedReason,
    updatedAt: new Date().toISOString(),
  };
  await db.sessionPolicies.put(nextPolicy);
  return nextPolicy;
}

async function ensureSessionAcceptedPolicy(session: SessionRecord) {
  const current = await getSessionPolicy(session.originSessionKey);
  if (current) {
    return current;
  }

  return setSessionPolicy({
    originSessionKey: session.originSessionKey,
    effectiveDisposition: 'accepted',
    lastAcceptedRevision: session.sessionRevision,
  });
}

async function markSessionAsMainAuthoritative(session: SessionRecord) {
  await setSessionPolicy({
    originSessionKey: session.originSessionKey,
    effectiveDisposition: 'imported_authoritative',
    lastAcceptedRevision: session.sessionRevision,
  });
}

export const rosterPeopleQuery = liveQuery(async () => {
  return db.rosterPeople.orderBy('canonicalName').toArray();
});

export const rosterGroupsQuery = liveQuery(() => db.rosterGroups.toArray());

function groupConfigTables() {
  return [db.rosterGroups, db.rosterPeople, db.meetingProfiles, db.appMeta];
}

function groupConfigState() {
  return Promise.all([db.rosterGroups.toArray(), db.rosterPeople.toArray(), db.meetingProfiles.toArray()]);
}

async function assertReviewedConfigVersion(expectedVersion: number | undefined) {
  if (expectedVersion !== undefined && expectedVersion !== await getConfigVersion()) {
    throw new Error(translate('配置已更改，请重新预览。', 'Configuration changed. Review the updated changes and try again.'));
  }
}

async function assertDraftConfigVersion(expectedVersion: number | undefined) {
  if (expectedVersion !== undefined && expectedVersion !== await getConfigVersion()) {
    throw new Error(translate('配置已更改，请重新打开编辑器后再试。', 'Configuration changed. Reopen the editor and try again.'));
  }
}

export async function previewRosterGroupChange(from: string, to?: string) {
  return db.transaction('r', groupConfigTables(), async () => {
    const [groups, roster, profiles] = await groupConfigState();
    const code = groupIdentity(from);
    if (!groups.some((group) => group.code === code)) throw new Error(groupNotFoundMessage());
    return {
      ...groupChangeImpact(code, roster, profiles, to?.trim()),
      configVersion: await getConfigVersion(),
    };
  });
}

function groupNotFoundMessage() {
  return translate('未找到分组。', 'Group not found.');
}

async function cascadeRosterGroup(
  code: string,
  to: string | undefined,
  roster: RosterPerson[],
  profiles: MeetingProfile[]
) {
  const impact = groupChangeImpact(code, roster, profiles, to);
  if (to === undefined && impact.blocked.length) {
    throw new Error(wouldWidenProfileMessage(impact.blocked));
  }
  const updatedAt = new Date().toISOString();
  await db.rosterPeople.bulkPut(impact.members.map((person) => ({ ...person, group: to ?? '', updatedAt })));
  const affected = new Set([...impact.included, ...impact.sortOrder]);
  await db.meetingProfiles.bulkPut([...affected].map((profile) => cascadeProfileGroup(profile, code, to)));
  await db.rosterGroups.delete(code);
  await setDirtyState({
    ...(impact.members.length ? { roster: true } : {}),
    ...(affected.size ? { profiles: true } : {}),
  });
}

export async function saveRosterGroup(args: {
  from?: string;
  code: string;
  name: string;
  expectedVersion?: number;
}) {
  const code = args.code.trim();
  const from = args.from === undefined ? undefined : groupIdentity(args.from);
  return db.transaction('rw', groupConfigTables(), async () => {
    await assertReviewedConfigVersion(args.expectedVersion);
    const [groups, roster, profiles] = await groupConfigState();
    if (from !== undefined && !groups.some((group) => group.code === from)) {
      throw new Error(groupNotFoundMessage());
    }
    const error = groupNameError(args.name) || (code !== from ? groupCodeError(args.code, groups, from) : undefined);
    if (error) throw new Error(error);
    if (from !== undefined && from !== code) {
      await cascadeRosterGroup(from, code, roster, profiles);
    }
    await db.rosterGroups.put({ code, name: args.name.trim() });
    return bumpConfigVersion();
  });
}

export async function deleteRosterGroup(value: string, expectedVersion?: number) {
  const code = groupIdentity(value);
  await db.transaction('rw', groupConfigTables(), async () => {
    await assertReviewedConfigVersion(expectedVersion);
    const [groups, roster, profiles] = await groupConfigState();
    if (!groups.some((group) => group.code === code)) throw new Error(groupNotFoundMessage());
    await cascadeRosterGroup(code, undefined, roster, profiles);
    await bumpConfigVersion();
  });
}

export async function previewRosterGroupsCsv(rawText: string) {
  return db.transaction('r', groupConfigTables(), async () => {
    const [groups, roster, profiles] = await groupConfigState();
    return {
      ...previewGroupImport(rawText, groups, roster, profiles),
      configVersion: await getConfigVersion(),
    };
  });
}

export async function commitRosterGroupsCsv(rawText: string, expectedVersion: number) {
  return db.transaction('rw', groupConfigTables(), async () => {
    await assertReviewedConfigVersion(expectedVersion);
    const [groups, roster, profiles] = await groupConfigState();
    const { changes } = previewGroupImport(rawText, groups, roster, profiles);
    const applicable = changes.filter((change) => change.action !== 'reject');
    for (const change of applicable) {
      if (change.action === 'delete') {
        const [currentRoster, currentProfiles] = await Promise.all([db.rosterPeople.toArray(), db.meetingProfiles.toArray()]);
        await cascadeRosterGroup(change.code, undefined, currentRoster, currentProfiles);
      } else if (change.after) {
        await db.rosterGroups.put(change.after);
      }
    }
    if (applicable.length) await bumpConfigVersion();
    return applicable.length;
  });
}

export async function exportRosterGroupsCsv() {
  const language = getExportLanguage();
  const groups = (await db.rosterGroups.toArray()).sort((left, right) => compareGroupCodes(left.code, right.code));
  await downloadTextFile('roster-groups.csv', serializeCsv(groups, [
    { key: 'code', label: language === 'en' ? 'code' : '分组代码' },
    { key: 'name', label: language === 'en' ? 'name' : '分组名称' },
  ]), 'text/csv;charset=utf-8');
}

export const aliasMappingsQuery = liveQuery(async () => {
  return db.aliasMappings.toArray();
});

export const meetingProfilesQuery = liveQuery(async () => {
  const allProfiles = await db.meetingProfiles.orderBy('name').toArray();
  return sanitizeMeetingProfilesForFeatureGate(allProfiles);
});

export const configDirtyStateQuery = liveQuery(() => getDirtyState());

export const activeSessionQuery = liveQuery(async () => {
  const sessions = await db.sessions.toArray();
  return sessions
    .filter((session) => session.isActive)
    .sort((left, right) => right.startedAt.localeCompare(left.startedAt))[0];
});

export const sessionListQuery = liveQuery(async () => {
  const allSessions = await db.sessions.toArray();
  const policies = await db.sessionPolicies.toArray();
  const suppressed = new Set(
    policies
      .filter((policy) => policy.effectiveDisposition === 'suppressed')
      .map((policy) => policy.originSessionKey)
  );

  return allSessions
    .filter(
      (session) =>
        session.id !== undefined &&
        session.id !== null &&
        !suppressed.has(session.originSessionKey)
    )
    .sort((left, right) => right.startedAt.localeCompare(left.startedAt));
});

export const aliasMutationReviewItemsQuery = liveQuery(async () =>
  db.aliasMutationReviewItems.orderBy('submittedAt').reverse().toArray()
);

async function getVisibleSessionsForArchive() {
  const [sessions, policies] = await Promise.all([
    db.sessions.toArray(),
    db.sessionPolicies.toArray(),
  ]);
  const suppressed = new Set(
    policies
      .filter((policy) => policy.effectiveDisposition === 'suppressed')
      .map((policy) => policy.originSessionKey)
  );
  return sessions.filter(
    (session) => !suppressed.has(session.originSessionKey)
  );
}

function areMeetingProfilesEquivalent(
  left: MeetingProfile,
  right: MeetingProfile
) {
  return JSON.stringify(left) === JSON.stringify(right);
}

function normalizeCloneable<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function buildSessionImportPreviewRecord(
  session: Pick<
    SessionRecord,
    | 'sessionId'
    | 'originSessionKey'
    | 'meetingTopic'
    | 'startedAt'
    | 'endedAt'
    | 'mode'
    | 'sessionRevision'
    | 'recordSource'
    | 'sessionParticipants'
    | 'movementEvents'
    | 'manualSnapshots'
  >
): SessionImportPreviewRecord {
  return {
    sessionId: session.sessionId,
    originSessionKey: session.originSessionKey,
    meetingTopic: session.meetingTopic,
    startedAt: session.startedAt,
    endedAt: session.endedAt,
    mode: session.mode,
    sessionRevision: session.sessionRevision,
    recordSource: session.recordSource,
    participantCount: session.sessionParticipants.length,
    movementEventCount: session.movementEvents.length,
    snapshotCount: session.manualSnapshots.length,
  };
}

function parseMeetingProfilesImportText(args: {
  rawText: string;
  existingProfiles: MeetingProfile[];
  existingGroups: RosterGroup[];
}): ConfigImportPreviewResult {
  const warnings: string[] = [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(args.rawText) as unknown;
  } catch {
    throw new Error(
      translate(
        'JSON 解析失败，请检查内容格式。',
        'Invalid JSON. Please check the format.'
      )
    );
  }

  if (!Array.isArray(parsed)) {
    throw new Error(
      translate(
        '考勤配置预览需要 JSON 数组。',
        'Meeting profile preview expects a JSON array.'
      )
    );
  }

  const existingById = new Map(
    args.existingProfiles.map((profile) => [profile.id, profile])
  );
  const changes: ProfileImportPreviewChange[] = [];
  const validProfiles: MeetingProfile[] = [];
  const seenIds = new Set<string>();
  const groups = [...args.existingGroups];

  parsed.forEach((entry, index) => {
    const rowIndex = index + 1;

    if (!entry || typeof entry !== 'object') {
      changes.push({
        rowIndex,
        action: 'reject',
        notes: [
          translate(
            '这一行不是有效的考勤配置对象。',
            'This row is not a valid meeting profile object.'
          ),
        ],
      });
      return;
    }

    const candidate = entry as Partial<MeetingProfile>;
    const profileId = String(candidate.id ?? '').trim();
    const profileName = String(candidate.name ?? '').trim();
    if (!profileId || !profileName) {
      changes.push({
        rowIndex,
        action: 'reject',
        profileId: profileId || undefined,
        notes: [
          translate(
            '每个考勤配置都必须包含非空的 id 和 name。',
            'Each meeting profile must include non-empty id and name.'
          ),
        ],
      });
      return;
    }

    if (seenIds.has(profileId)) {
      changes.push({
        rowIndex,
        action: 'reject',
        profileId,
        notes: [
          translate(
            `导入文件中重复出现了配置 ID "${profileId}"。`,
            `Meeting profile ID "${profileId}" appears multiple times in this import.`
          ),
        ],
      });
      return;
    }

    seenIds.add(profileId);
    const incoming = {
      ...FACTORY_DEFAULT_PROFILE,
      ...candidate,
      id: profileId,
      name: profileName,
    };
    const before = existingById.get(profileId) ?? null;
    try {
      validateProfileGroups(incoming, groups, before ?? undefined);
    } catch (error) {
      changes.push({ rowIndex, action: 'reject', profileId, notes: [(error as Error).message] });
      return;
    }
    const sanitized = sanitizeMeetingProfileForFeatureGate(incoming);
    validProfiles.push(sanitized);
    groups.push(...missingRosterGroups(groups, [], [sanitized]));

    const notes = before
      ? areMeetingProfilesEquivalent(before, sanitized)
        ? [
            translate(
              '导入内容与当前配置一致；确认后会保持这个配置不变。',
              'Imported content matches current config; confirming will keep it unchanged.'
            ),
          ]
        : [
            translate(
              '这个配置会按同一 ID 更新当前保存的版本。',
              'This config will update the currently saved version with the same ID.'
            ),
          ]
      : [
          translate(
            '这个配置将添加到本地数据库中。',
            'This config will be added to the local database.'
          ),
        ];

    changes.push({
      rowIndex,
      action: before ? 'update' : 'add',
      profileId,
      before,
      after: sanitized,
      notes,
    });
  });

  if (parsed.length === 0) {
    warnings.push(
      translate(
        '当前 JSON 是空数组。预览不会删除现有考勤配置，也不会写入任何新配置。',
        'The JSON array is empty. Preview will not delete existing profiles or add new ones.'
      )
    );
  }

  const summary = {
    totalRows: parsed.length,
    addCount: changes.filter((change) => change.action === 'add').length,
    updateCount: changes.filter((change) => change.action === 'update').length,
    deleteCount: changes.filter((change) => change.action === 'delete').length,
    rejectCount: changes.filter((change) => change.action === 'reject').length,
    warningCount: warnings.length,
    applicableCount: validProfiles.length,
  };

  return {
    kind: 'profiles',
    summary,
    changes,
    warnings,
    commitPlan:
      validProfiles.length > 0
        ? {
            kind: 'profiles',
            profiles: validProfiles,
            importedCount: validProfiles.length,
          }
        : undefined,
  };
}

export async function previewConfigImportText(args: {
  kind: 'roster' | 'aliases' | 'profiles';
  rawText: string;
}): Promise<ConfigImportPreviewResult> {
  if (args.kind === 'profiles') {
    return db.transaction('r', groupConfigTables(), async () => {
      const preview = parseMeetingProfilesImportText({
        rawText: args.rawText,
        existingProfiles: await db.meetingProfiles.orderBy('name').toArray(),
        existingGroups: await db.rosterGroups.toArray(),
      });
      if (preview.commitPlan?.kind === 'profiles') {
        preview.commitPlan.configVersion = await getConfigVersion();
      }
      return preview;
    });
  }

  if (args.kind === 'roster') {
    return db.transaction('r', [...groupConfigTables(), db.aliasMappings], async () => {
      const preview = previewRosterImport({
        rawText: args.rawText,
        existingRoster: await db.rosterPeople.orderBy('canonicalName').toArray(),
        existingGroups: await db.rosterGroups.toArray(),
        aliasMappings: await db.aliasMappings.toArray(),
        nextRosterPersonId: await getNextRosterPersonId(),
      });
      if (preview.commitPlan) preview.commitPlan.configVersion = await getConfigVersion();
      return preview;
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

  await db.transaction(
    'rw',
    [...groupConfigTables(), db.aliasMappings],
    async () => {
      await assertReviewedConfigVersion(normalizedCommitPlan.configVersion);
      const groups = await db.rosterGroups.toArray();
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

        const error = rosterGroupError(operation.record.group, groups);
        if (error) throw new Error(error);
        const code = groupIdentity(operation.record.group);
        await db.rosterPeople.put({ ...operation.record, group: code ? operation.record.group : '' });
        if (code && !groups.some((group) => group.code === code)) {
          groups.push({ code, name: '' });
        }
      }

      await setNextRosterPersonId(normalizedCommitPlan.nextRosterPersonId);
      await ensureRosterGroups(db);
      await setDirtyState({ roster: false });
      await bumpConfigVersion();
    }
  );

  return normalizedCommitPlan.importedCount;
}

async function commitAliasImportPlan(
  commitPlan: ConfigImportPreviewResult['commitPlan']
) {
  if (!commitPlan || commitPlan.kind !== 'aliases') {
    throw new Error(
      'Zoom Name Matching import is missing a reviewed commit plan.'
    );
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
  await bumpConfigVersion();
  return normalizedCommitPlan.importedCount;
}

async function commitProfilesImportPlan(
  commitPlan: ConfigImportPreviewResult['commitPlan']
) {
  if (!commitPlan || commitPlan.kind !== 'profiles') {
    throw new Error(
      'Meeting profile import is missing a reviewed commit plan.'
    );
  }

  const normalizedCommitPlan = normalizeCloneable(commitPlan);

  await db.transaction('rw', groupConfigTables(), async () => {
    await assertReviewedConfigVersion(normalizedCommitPlan.configVersion);
    const groups = await db.rosterGroups.toArray();
    for (const profile of normalizedCommitPlan.profiles) {
      validateProfileGroups(profile, groups, await db.meetingProfiles.get(profile.id));
      groups.push(...missingRosterGroups(groups, [], [profile]));
    }
    await db.meetingProfiles.bulkPut(normalizedCommitPlan.profiles);
    await ensureRosterGroups(db);
    await setDirtyState({ profiles: false });
    await bumpConfigVersion();
  });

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
  const preview = await previewConfigImportText({
    kind: 'profiles',
    rawText,
  });
  return commitProfilesImportPlan(preview.commitPlan);
}

export async function importMeetingProfilesFile(file: File) {
  const text = await readTextFile(file);
  return importMeetingProfilesText(text);
}

export async function exportRosterCsv() {
  const lang = getExportLanguage();
  const filename = `roster-${lang === 'en' ? 'en' : 'zh'}-${DateTime.now().toFormat('yyyyLLdd-HHmmss')}.csv`;
  await downloadTextFile(filename, await buildRosterCsv(lang), 'text/csv;charset=utf-8');
  await setDirtyState({ roster: false });
  return filename;
}

/**
 * Export selected roster people to CSV
 */
export async function exportSelectedRosterCsv(selectedIds: number[]) {
  const lang = getExportLanguage();
  const filename = `roster-selected-${lang === 'en' ? 'en' : 'zh'}-${DateTime.now().toFormat('yyyyLLdd-HHmmss')}.csv`;
  await downloadTextFile(filename, await buildRosterCsv(lang, new Set(selectedIds)), 'text/csv;charset=utf-8');
  return filename;
}

async function buildRosterCsv(lang: ReturnType<typeof getExportLanguage>, selectedIds?: Set<number>) {
  const localizedUngrouped = lang === 'en' ? 'Ungrouped' : '未分组';
  const columns = getRosterExportColumns() as Array<{ key: keyof (RosterPerson & { delete: string }); label: string }>;
  const [roster, legacyGroup] = await db.transaction('r', [db.rosterPeople, db.rosterGroups], () =>
    Promise.all([
      db.rosterPeople.orderBy('canonicalName').toArray(),
      db.rosterGroups.get(localizedUngrouped),
    ])
  );
  const ungrouped = legacyGroup ? GROUP_UNGROUPED : localizedUngrouped;
  const selectedRoster = selectedIds ? roster.filter(({ personId }) => selectedIds.has(personId)) : roster;
  const exportRows = selectedRoster.map((person) => ({
    ...person,
    group: groupIdentity(person.group) || ungrouped,
    delete: '',
  }));
  return serializeCsv(exportRows, columns, { quoteFullwidthComma: true });
}

export async function exportAliasCsv() {
  const rosterPeople = await db.rosterPeople.orderBy('canonicalName').toArray();
  const rosterPeopleById = new Map(
    rosterPeople.map((person) => [person.personId, person])
  );

  const aliasMappings = (await db.aliasMappings.toArray()).filter((alias) =>
    rosterPeopleById.has(alias.personId)
  );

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
  const rosterPeople = await db.rosterPeople.orderBy('canonicalName').toArray();
  const rosterPeopleById = new Map(
    rosterPeople.map((person) => [person.personId, person])
  );

  const aliasMappings = (await db.aliasMappings.toArray()).filter(
    (alias) =>
      rosterPeopleById.has(alias.personId) && selectedIds.includes(alias.id!)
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
  const profiles = sanitizeMeetingProfilesForFeatureGate(
    await db.meetingProfiles.orderBy('name').toArray()
  );
  const filename = `attendance-profiles-${DateTime.now().toFormat('yyyyLLdd-HHmmss')}.json`;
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
  const profiles = sanitizeMeetingProfilesForFeatureGate(
    await db.meetingProfiles.orderBy('name').toArray()
  );
  const selectedProfiles = profiles.filter((p) => selectedIds.includes(p.id));

  const filename = `attendance-profiles-selected-${DateTime.now().toFormat('yyyyLLdd-HHmmss')}.json`;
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
        importedCount:
          args.commitPlan && args.commitPlan.kind === 'profiles'
            ? await commitProfilesImportPlan(args.commitPlan)
            : await importMeetingProfilesText(String(args.rawText ?? '')),
      };
    default:
      throw new Error(
        translate('不支持的配置导入类型。', 'Unsupported config import kind.')
      );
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
    throw new Error(
      translate('canonicalName 不能为空。', 'Canonical name cannot be empty.')
    );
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
    throw new Error(
      translate('canonicalName 必须唯一。', 'Canonical name must be unique.')
    );
  }

  const conflictingAlias = findAliasCollisionWithCanonicalName({
    canonicalName,
    aliases: aliasMappings,
  });
  if (conflictingAlias) {
    throw new Error(
      translate(
        'canonicalName 不能与已有昵称匹配的昵称相同。',
        'Canonical name cannot match an existing name matching nickname.'
      )
    );
  }
}

async function validateZoomNameForAlias(args: {
  zoomName: string;
  ignoreAliasId?: number;
}) {
  const zoomName = args.zoomName.trim();
  if (!zoomName) {
    throw new Error(translate('昵称不能为空。', 'Nickname cannot be empty.'));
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
    throw new Error(
      translate(
        '昵称不能与花名册姓名相同。',
        'Nickname cannot match a canonical name.'
      )
    );
  }

  const duplicateAlias = findAliasDuplicate({
    zoomName,
    aliases: aliasMappings,
    ignoreAliasId: args.ignoreAliasId,
  });
  if (duplicateAlias) {
    throw new Error(
      translate(
        '昵称已被另一条昵称匹配使用。',
        'Nickname is already used by another name matching row.'
      )
    );
  }
}

export async function readRosterDraft(personId?: number) {
  return db.transaction('r', [db.rosterPeople, db.appMeta], async () => ({
    person: personId === undefined ? undefined : await db.rosterPeople.get(personId),
    version: await getConfigVersion(),
  }));
}

export async function saveRosterPersonEntry(args: {
  personId?: number;
  canonicalName: string;
  pinyin?: string;
  group?: string;
  active: boolean;
  expectedVersion?: number;
}) {
  return db.transaction('rw', [...groupConfigTables(), db.aliasMappings], async () => {
    await assertDraftConfigVersion(args.expectedVersion);
    await writeRosterPerson(args);
    await ensureRosterGroups(db);
    await setDirtyState({ roster: true });
    await bumpConfigVersion();
  });
}

async function writeRosterPerson(args: Parameters<typeof saveRosterPersonEntry>[0]) {
  const canonicalName = args.canonicalName.trim();
  const group = groupIdentity(args.group);
  if (args.group !== undefined) {
    const error = rosterGroupError(args.group, await db.rosterGroups.toArray());
    if (error) throw new Error(error);
  }

  if (args.personId) {
    // Update existing
    const existing = await db.rosterPeople.get(args.personId);
    if (!existing) {
      throw new Error(
        translate('未找到花名册人员。', 'Roster person not found.')
      );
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
        (canonicalName !== existing.canonicalName
          ? buildPinyin(canonicalName)
          : existing.pinyin),
      group,
      active: args.active,
      updatedAt: new Date().toISOString(),
    });
  } else {
    // Create new
    await validateCanonicalNameForRoster({
      canonicalName,
    });

    const now = new Date().toISOString();
    const personId = await getNextRosterPersonId();
    const newPerson: RosterPerson = {
      personId,
      canonicalName,
      pinyin: args.pinyin?.trim() || buildPinyin(canonicalName),
      group,
      active: args.active,
      createdAt: now,
      updatedAt: now,
    };

    await db.rosterPeople.add(newPerson);
    await setNextRosterPersonId(personId + 1);
  }

}

export async function bulkEditRosterPeople(args: {
  personIds: number[];
  group: string | null;
  active: boolean | null;
  expectedVersion?: number;
}) {
  if (!args.personIds.length || (args.group === null && args.active === null)) return 0;
  return db.transaction('rw', groupConfigTables(), async () => {
    await assertDraftConfigVersion(args.expectedVersion);
    if (args.group !== null) {
      const error = rosterGroupError(args.group, await db.rosterGroups.toArray());
      if (error) throw new Error(error);
    }
    const roster = await db.rosterPeople.bulkGet([...new Set(args.personIds)]);
    const updatedAt = new Date().toISOString();
    const updates = roster.flatMap((person) => person ? [{
      ...person,
      group: args.group === null && groupIdentity(person.group) ? person.group : groupIdentity(args.group),
      active: args.active ?? person.active,
      updatedAt,
    }] : []);
    if (updates.length) {
      await db.rosterPeople.bulkPut(updates);
      await ensureRosterGroups(db);
      await setDirtyState({ roster: true });
      await bumpConfigVersion();
    }
    return updates.length;
  });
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
  await bumpConfigVersion();
}

export async function deleteAliasMappingEntry(id: number) {
  await db.aliasMappings.delete(id);
  await setDirtyState({ aliases: true });
  await bumpConfigVersion();
}

export async function deleteAliasMappingEntries(ids: number[]) {
  const uniqueIds = [...new Set(ids)].filter((id) => Number.isInteger(id));
  if (uniqueIds.length === 0) {
    return 0;
  }

  await db.aliasMappings.bulkDelete(uniqueIds);

  await setDirtyState({ aliases: true });
  await bumpConfigVersion();
  return uniqueIds.length;
}

/**
 * Ensures the default profile exists in the database.
 * Called on app startup to recover from accidental deletion.
 */
export async function ensureDefaultProfile() {
  const defaultProfile = await db.meetingProfiles.get('default-all');

  if (!defaultProfile) {
    await db.meetingProfiles.add(FACTORY_DEFAULT_PROFILE);
  }
}

/**
 * Resets the default profile to factory defaults.
 */
export async function resetDefaultProfile() {
  await db.transaction('rw', db.meetingProfiles, db.appMeta, async () => {
    await db.meetingProfiles.put(FACTORY_DEFAULT_PROFILE);
    await setDirtyState({ profiles: true });
    await bumpConfigVersion();
  });
}

/**
 * Gets the default profile from the database.
 * Throws an error if default profile is missing (should be auto-recovered by ensureDefaultProfile).
 */
export async function getDefaultProfile(): Promise<MeetingProfile> {
  const defaultProfile = await db.meetingProfiles.get('default-all');
  if (!defaultProfile) {
    throw new Error(
      'Default profile missing from database. This should not happen.'
    );
  }
  return defaultProfile;
}

function validateProfileGroups(
  profile: Pick<MeetingProfile, 'includedSubgroups' | 'groupSortOrder'>,
  groups: RosterGroup[],
  existing?: MeetingProfile
) {
  const known = [...groups];
  const previous = [...(existing?.includedSubgroups ?? []), ...(existing?.groupSortOrder ?? [])];
  for (const entries of [profile.includedSubgroups, profile.groupSortOrder ?? []]) {
    if (!Array.isArray(entries) || entries.some((pattern) => typeof pattern !== 'string')) {
      throw new Error(translate('分组规则必须是字符串列表。', 'Group rules must be a list of strings.'));
    }
    for (const pattern of entries) {
      const error = profileGroupPatternError(pattern, known, previous);
      if (error) throw new Error(error);
      const code = groupIdentity(pattern);
      if (code && !pattern.includes('*') && !known.some((group) => group.code === code)) {
        known.push({ code, name: '' });
      }
    }
  }
}

export async function readMeetingProfileDraft(id?: string) {
  return db.transaction('r', [db.meetingProfiles, db.appMeta], async () => ({
    profile: id === undefined ? undefined : await db.meetingProfiles.get(id),
    version: await getConfigVersion(),
  }));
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
  expectedVersion?: number;
}) {
  await db.transaction('rw', groupConfigTables(), async () => {
    await assertDraftConfigVersion(args.expectedVersion);
    const existing = args.id ? await db.meetingProfiles.get(args.id) : undefined;
    validateProfileGroups(args, await db.rosterGroups.toArray(), existing);
    await db.meetingProfiles.put(sanitizeMeetingProfileForFeatureGate({
      id: args.id || `profile-${Date.now()}`,
      name: args.id === 'default-all' && existing ? existing.name : args.name,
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
      isDefault: args.id === 'default-all',
    }));
    await ensureRosterGroups(db);
    await setDirtyState({ profiles: true });
    await bumpConfigVersion();
  });
}

export async function bulkEditMeetingProfiles(
  ids: string[],
  changes: Partial<Pick<MeetingProfile, 'active' | 'lateAfterMinutes' | 'returnWindowMinutes'>>
) {
  return db.transaction('rw', [db.meetingProfiles, db.appMeta], async () => {
    const profiles = await db.meetingProfiles.bulkGet([...new Set(ids)]);
    const updates = profiles.flatMap((profile) => profile ? [{ ...profile, ...changes }] : []);
    if (updates.length) {
      await db.meetingProfiles.bulkPut(updates);
      await setDirtyState({ profiles: true });
      await bumpConfigVersion();
    }
    return updates.length;
  });
}

/**
 * Example seeding appends a deterministic dataset without mutating existing rows.
 * We abort the whole transaction on the first conflict so sample data never
 * overwrites operator-managed config or introduces ambiguous names.
 */
export async function populateExampleConfig(language: ExampleConfigLanguage) {
  return db.transaction(
    'rw',
    [...groupConfigTables(), db.aliasMappings],
    async () => {
      const [existingGroups, existingRoster, existingProfiles] = await groupConfigState();
      const seedPlan = prepareExampleConfigSeed({
        language,
        existingGroups,
        existingRoster,
        existingAliases: await db.aliasMappings.toArray(),
        existingProfiles,
        nextRosterPersonId: await getNextRosterPersonId(),
        now: new Date().toISOString(),
      });
      await ensureDefaultProfile();
      await db.rosterGroups.bulkPut(seedPlan.rosterGroups);
      await db.rosterPeople.bulkAdd(seedPlan.rosterPeople);
      await db.aliasMappings.bulkAdd(seedPlan.aliasMappings);
      await db.meetingProfiles.bulkAdd(
        sanitizeMeetingProfilesForFeatureGate(seedPlan.meetingProfiles)
      );
      await ensureRosterGroups(db);
      await setNextRosterPersonId(seedPlan.nextRosterPersonId);
      await setDirtyState({ roster: true, aliases: true, profiles: true });
      await bumpConfigVersion();
      return {
        rosterPeople: seedPlan.rosterPeople.length,
        rosterGroups: seedPlan.rosterGroups.length,
        aliasMappings: seedPlan.aliasMappings.length,
        meetingProfiles: seedPlan.meetingProfiles.length,
      };
    }
  );
}

export async function deleteMeetingProfile(id: string) {
  if (id === 'default-all') {
    throw new Error('Cannot delete default profile');
  }
  await deleteMeetingProfiles([id]);
}

export async function deleteMeetingProfiles(ids: string[]) {
  const uniqueIds = [...new Set(ids)].filter((id) => typeof id === 'string');
  if (uniqueIds.length === 0) {
    return 0;
  }

  await db.transaction('rw', db.meetingProfiles, db.appMeta, async () => {
    await db.meetingProfiles.bulkDelete(uniqueIds);
    await setDirtyState({ profiles: true });
    await bumpConfigVersion();
  });
  return uniqueIds.length;
}

export async function deleteRosterPeopleByIds(personIds: number[]) {
  const uniquePersonIds = [...new Set(personIds)].filter((id) =>
    Number.isInteger(id)
  );
  if (uniquePersonIds.length === 0) {
    return {
      deletedRosterCount: 0,
      deletedAliasCount: 0,
    };
  }

  let deletedAliasCount = 0;
  await db.transaction('rw', db.rosterPeople, db.aliasMappings, db.appMeta, async () => {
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
    await setDirtyState(
      deletedAliasCount > 0 ? { roster: true, aliases: true } : { roster: true }
    );
    await bumpConfigVersion();
  });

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
  const aliasIds = [...new Set(args.aliasIds)].filter((id) =>
    Number.isInteger(id)
  );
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
  const existingAliases = aliases.filter((alias): alias is AliasMapping =>
    Boolean(alias)
  );
  const warnings: string[] = [];

  if (existingAliases.length !== aliasIds.length) {
    appendWarning(warnings, '部分选中的别名记录已不存在，已跳过。');
  }

  if (args.action === 'retarget') {
    const personId = args.personId;
    if (
      typeof personId !== 'number' ||
      !Number.isSafeInteger(personId) ||
      personId <= 0
    ) {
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
    const nextNotes = alias.notes.trim()
      ? `${alias.notes.trim()}；${noteText}`
      : noteText;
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

async function buildDerivedRows(
  session: SessionRecord
): Promise<AttendanceRow[]> {
  const [allRoster, aliasMappings, profiles] = await db.transaction(
    'r', [db.rosterPeople, db.aliasMappings, db.meetingProfiles], () => Promise.all([
      db.rosterPeople.toArray(),
      db.aliasMappings.toArray(),
      db.meetingProfiles.toArray().then(sanitizeMeetingProfilesForFeatureGate),
    ])
  );

  return deriveAttendanceRows(
    session,
    allRoster,
    aliasMappings,
    profiles.length > 0 ? profiles : [FACTORY_DEFAULT_PROFILE]
  );
}

/**
 * Recompute derived rows for the active session (called when roster/aliases change)
 */
export async function recomputeActiveSessionDerivedRows(): Promise<void> {
  try {
    const sessions = await db.sessions.toArray();
    const activeSession = sessions.find((s) => s.isActive);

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
  await ensureSessionAcceptedPolicy(session);
  await db.sessions.put(session);
  return session;
}

let pendingMeetingSessionStart: Promise<SessionRecord> | null = null;

function markSessionChangedForReexport(session: SessionRecord) {
  if (!session.isActive) {
    session.needsExport = true;
    session.exportedAt = undefined;
  }
  if (session.recordSource === 'meeting_live') {
    touchSessionRevision(session);
  }
  return session;
}

function makeDecisionId() {
  return `decision-${Date.now()}-${randomSuffix(6)}`;
}

function upsertDecision(
  decisions: ReconciliationDecision[],
  nextDecision: ReconciliationDecision
) {
  return decisions
    .filter(
      (decision) =>
        decision.sessionParticipantId !== nextDecision.sessionParticipantId
    )
    .concat(nextDecision);
}

function clearParticipantDecisions(
  decisions: ReconciliationDecision[],
  sessionParticipantIds: string[]
) {
  const blocked = new Set(sessionParticipantIds);
  return decisions.filter(
    (decision) => !blocked.has(decision.sessionParticipantId)
  );
}

function makeAliasMutationId() {
  return `alias-mutation-${Date.now()}-${randomSuffix(6)}`;
}

export async function queueAliasMutation(args: {
  op?: 'upsert' | 'delete';
  zoomName: string;
  personId?: number;
  notes?: string;
}) {
  const now = new Date().toISOString();
  const op: 'upsert' | 'delete' = args.op ?? 'upsert';
  const item: AliasMutationOutboxItem = {
    mutationId: makeAliasMutationId(),
    op,
    zoomName: args.zoomName.trim(),
    personId: args.personId,
    notes: args.notes?.trim() ?? '',
    baseConfigVersion: await getConfigVersion(),
    createdAt: now,
    status: 'pending',
  };
  await db.aliasMutationOutbox.put(item);
  return item;
}

export async function cancelPendingAliasMutationsForZoomName(zoomName: string) {
  const normalizedTarget = normalizeName(zoomName);
  const pending = await db.aliasMutationOutbox
    .filter((item) => item.status === 'pending' || item.status === 'submitted')
    .toArray();

  const toRemove = pending.filter(
    (item) =>
      item.op === 'upsert' && normalizeName(item.zoomName) === normalizedTarget
  );

  await Promise.all(
    toRemove.map((item) => db.aliasMutationOutbox.delete(item.mutationId))
  );
  return toRemove.length;
}

export async function removeSessionManagedAliasesForZoomName(zoomName: string) {
  const normalizedTarget = normalizeName(zoomName);

  // Cancel pending upsert mutations for this zoomName
  const cancelled = await cancelPendingAliasMutationsForZoomName(zoomName);

  // If there is an existing alias mapping in config, request deletion through outbox.
  const matchingAlias = (await db.aliasMappings.toArray()).find(
    (alias) => normalizeName(alias.zoomName) === normalizedTarget
  );

  if (matchingAlias) {
    await queueAliasMutation({
      op: 'delete',
      zoomName: zoomName.trim(),
      personId: matchingAlias.personId,
      notes: `删除会话中撤销匹配的别名：${zoomName}`,
    });
  }

  return cancelled;
}

export async function getSessionById(id: number) {
  return db.sessions.get(id);
}

function countSessionAnalytics(rows: AttendanceRow[]) {
  return {
    lateCount: rows.filter((row) => row.currentStatus === 'late').length,
    missingCount: rows.filter((row) => row.currentStatus === 'missing').length,
    guestCount: rows.filter((row) => row.matchStatus === 'guest').length,
    unmatchedCount: rows.filter((row) => row.matchStatus === 'unmatched')
      .length,
    returnAfterAbsenceCount: rows.filter(
      (row) => row.currentStatus === 'returnedAfterLongAbsence'
    ).length,
    leftEarlyCount: rows.filter((row) => row.currentStatus === 'leftEarly')
      .length,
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
  const uniqueSessionIds = [...new Set(sessionIds)].filter((id) =>
    Number.isInteger(id)
  );
  const sessions = await db.sessions.toArray();
  const selectedSessions =
    uniqueSessionIds.length > 0
      ? sessions.filter(
          (session) =>
            session.id && uniqueSessionIds.includes(Number(session.id))
        )
      : sessions;

  const summaries = selectedSessions
    .filter(
      (session): session is SessionRecord & { id: number } =>
        typeof session.id === 'number'
    )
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
        rawEventCount: session.movementEvents.length,
        needsExport: session.needsExport,
        ...analytics,
      } satisfies ArchiveAnalyticsSessionSummary;
    })
    .sort((left, right) => right.startedAt.localeCompare(left.startedAt));

  const participantSummaryMap = new Map<
    string,
    ArchiveAnalyticsParticipantSummary
  >();

  for (const session of selectedSessions) {
    for (const row of session.derivedRows) {
      const participantKey =
        typeof row.personId === 'number'
          ? `person:${row.personId}`
          : `participant:${row.sessionParticipantId ?? normalizeName(row.zoomName)}`;
      const displayName =
        row.canonicalName || row.zoomNames.join(' / ') || row.zoomName;
      const existing = participantSummaryMap.get(participantKey);

      if (existing) {
        existing.zoomNames = [
          ...new Set([...existing.zoomNames, ...row.zoomNames, row.zoomName]),
        ].sort((left, right) => left.localeCompare(right, 'zh-CN'));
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
        zoomNames: [...new Set([...row.zoomNames, row.zoomName])].sort(
          (left, right) => left.localeCompare(right, 'zh-CN')
        ),
        sessionCount: 1,
        presentCount: row.currentStatus === 'present' ? 1 : 0,
        missingCount: row.currentStatus === 'missing' ? 1 : 0,
        lateCount: row.currentStatus === 'late' ? 1 : 0,
        leftEarlyCount: row.currentStatus === 'leftEarly' ? 1 : 0,
        returnedAfterAbsenceCount:
          row.currentStatus === 'returnedAfterLongAbsence' ? 1 : 0,
        unmatchedCount: row.matchStatus === 'unmatched' ? 1 : 0,
        guestCount: row.matchStatus === 'guest' ? 1 : 0,
        sharedNameCount: row.sharedName ? 1 : 0,
        totalPresenceMinutes: row.totalPresenceMinutes,
        totalAbsenceCount: row.absenceCount,
      });
    }
  }

  const participantSummaries = [...participantSummaryMap.values()].sort(
    (left, right) => {
      if (right.sessionCount !== left.sessionCount) {
        return right.sessionCount - left.sessionCount;
      }

      if (right.unmatchedCount !== left.unmatchedCount) {
        return right.unmatchedCount - left.unmatchedCount;
      }

      return left.displayName.localeCompare(right.displayName, 'zh-CN');
    }
  );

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
        needsExportCount:
          totals.needsExportCount + (summary.needsExport ? 1 : 0),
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
  startedAt?: string;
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

  // Get the profile object to access includedSubgroups and groupSortOrder
  let guessedProfileObj = profiles.find(
    (p) => p.id === guessedProfile.profileId
  );
  if (!guessedProfileObj) {
    try {
      guessedProfileObj = await getDefaultProfile();
    } catch (error) {
      console.error(
        '[ensureActiveSession] Default profile missing, recovering...',
        error
      );
      await ensureDefaultProfile();
      guessedProfileObj = await getDefaultProfile();
    }
  }

  const now = args.startedAt ?? new Date().toISOString();

  const session: SessionRecord = {
    sessionId: `session-${Date.now()}`,
    originSessionKey: makeOriginSessionKey(),
    sessionRevision: 0,
    recordSource: 'meeting_live',
    startedAt: now,
    isActive: true,
    needsExport: false,
    mode: rosterPeople.length > 0 ? 'roster' : 'generic',
    meetingUUID: args.meetingUUID,
    meetingId: args.meetingId,
    meetingTopic: args.meetingTopic,
    privilegeAcquiredAt: now,
    guessedProfileId: guessedProfileObj.id,
    selectedProfileId: guessedProfileObj.id,
    selectedIncludedSubgroups: guessedProfileObj.includedSubgroups,
    selectedGroupSortOrder: guessedProfileObj.groupSortOrder,
    movementEvents: [],
    sessionParticipants: [],
    rosterObservations: [],
    nameChangeEvents: [],
    latestRoster: [],
    manualSnapshots: [],
    reconciliationDecisions: [],
    derivedRows: [],
    raiseHandEntries: [],
    raiseHandCaptures: [],
    lateThresholdMinutes: DEFAULT_LATE_AFTER_MINUTES,
    returnWindowMinutes: DEFAULT_RETURN_WINDOW_MINUTES,
  };

  const sessionId = await db.sessions.add(session);
  const created = await db.sessions.get(sessionId);
  if (!created) {
    throw new Error('Unable to create session.');
  }
  return saveSession(created);
}

export async function getActiveLiveSessionForMeeting(meetingUUID?: string) {
  if (!meetingUUID) return undefined;
  return (await db.sessions.toArray()).find(
    (session) => session.isActive && session.recordSource === 'meeting_live' && session.meetingUUID === meetingUUID
  );
}

export async function startNewSession(args: {
  meetingUUID?: string;
  meetingId?: string;
  meetingTopic?: string;
  startedAt?: string;
}): Promise<SessionRecord> {
  if (pendingMeetingSessionStart) {
    return pendingMeetingSessionStart;
  }

  const startPromise = (async () => {
    log.debug('[repository] startNewSession() called:', {
      args,
      timestamp: new Date().toISOString(),
    });

    const sessions = await db.sessions.toArray();
    const activeSessions = sessions.filter(
      (session) => session.isActive && session.recordSource === 'meeting_live'
    );

    log.debug('[repository] Found active sessions:', {
      count: activeSessions.length,
      activeSessionIds: activeSessions.map((s) => ({
        id: s.id,
        sessionId: s.sessionId,
        originSessionKey: s.originSessionKey,
      })),
    });

    // A true page refresh should always start a fresh session. Closing the
    // prior live session here preserves the old partial record instead of
    // trying to resume a context we can no longer trust.
    for (const session of activeSessions) {
      log.debug(
        '[repository] Closing unfinished active session before starting a fresh one:',
        {
          id: session.id,
          sessionId: session.sessionId,
          originSessionKey: session.originSessionKey,
        }
      );
      session.isActive = false;
      session.endedAt = new Date().toISOString();
      session.needsExport = true;
      if (session.recordSource === 'meeting_live') {
        touchSessionRevision(session);
      }
      await saveSession(session);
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

    // Get the profile object - prefer guessed profile, fallback to DB default
    let guessedProfileObj = profiles.find(
      (p) => p.id === guessedProfile.profileId
    );

    // If no profile matched, get the default from DB (should always exist due to ensureDefaultProfile)
    if (!guessedProfileObj) {
      try {
        guessedProfileObj = await getDefaultProfile();
      } catch (error) {
        // Default profile missing - recover it
        console.error(
          '[startNewSession] Default profile missing, recovering...',
          error
        );
        await ensureDefaultProfile();
        guessedProfileObj = await getDefaultProfile();
      }
    }

    const now = args.startedAt ?? new Date().toISOString();

    const session: SessionRecord = {
      sessionId: `session-${Date.now()}`,
      originSessionKey: makeOriginSessionKey(),
      sessionRevision: 0,
      recordSource: 'meeting_live',
      startedAt: now,
      isActive: true,
      needsExport: false,
      mode: rosterPeople.length > 0 ? 'roster' : 'generic',
      meetingUUID: args.meetingUUID,
      meetingId: args.meetingId,
      meetingTopic: args.meetingTopic,
      privilegeAcquiredAt: now,
      guessedProfileId: guessedProfileObj.id,
      selectedProfileId: guessedProfileObj.id,
      selectedIncludedSubgroups: guessedProfileObj.includedSubgroups,
      selectedGroupSortOrder: guessedProfileObj.groupSortOrder,
      movementEvents: [],
      sessionParticipants: [],
      rosterObservations: [],
      nameChangeEvents: [],
      latestRoster: [],
      manualSnapshots: [],
      reconciliationDecisions: [],
      derivedRows: [],
      raiseHandEntries: [],
      raiseHandCaptures: [],
      // Copy attendance settings from profile (always from DB, never factory defaults)
      lateThresholdMinutes: guessedProfileObj.lateAfterMinutes,
      returnWindowMinutes: guessedProfileObj.returnWindowMinutes,
    };

    const sessionId = await db.sessions.add(session);
    const created = await db.sessions.get(sessionId);
    if (!created) {
      throw new Error('Unable to create session.');
    }

    log.debug('[repository] startNewSession() completed:', {
      newSessionId: created.id,
      newSessionSessionId: created.sessionId,
      newSessionOriginKey: created.originSessionKey,
    });

    return saveSession(created);
  })();

  pendingMeetingSessionStart = startPromise;

  try {
    return await startPromise;
  } finally {
    if (pendingMeetingSessionStart === startPromise) {
      pendingMeetingSessionStart = null;
    }
  }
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

  log.debug(
    '[repository] Cleaning up',
    orphaned.length,
    'orphaned active session(s), keeping:',
    mostRecent.sessionId
  );

  for (const session of orphaned) {
    session.isActive = false;
    session.endedAt = new Date().toISOString();
    session.needsExport = true;
    await db.sessions.put(session);
  }

  return orphaned.length;
}

type AppendSessionEventsArgs = {
  sessionId: number;
  events: SessionEvent[];
  latestRoster?: ZoomParticipantRecord[];
  breakout?: BreakoutObservation;
  breakoutBoundaries?: BreakoutObservation[];
  scopeChanged?: boolean;
};

export async function appendSessionEvents(args: AppendSessionEventsArgs) {
  return db.transaction(
    'rw', [db.sessions, db.rosterPeople, db.aliasMappings, db.meetingProfiles],
    () => appendSessionEventsInTransaction(args)
  );
}

async function appendSessionEventsInTransaction(args: AppendSessionEventsArgs) {
  const session = await db.sessions.get(args.sessionId);
  if (!session) {
    throw new Error('Session not found.');
  }

  let breakoutObservations = session.breakoutObservations;
  if (args.breakout) {
    if (!session.isActive) return session;
    const meetingUUID = args.breakout.parentUUID || args.breakout.meetingUUID;
    if (meetingUUID && session.meetingUUID && meetingUUID !== session.meetingUUID) return session;
    const previous = breakoutObservations?.at(-1);
    const boundaries = args.breakoutBoundaries ?? [];
    breakoutObservations = [...(breakoutObservations ?? [])];
    for (const boundary of boundaries) {
      if (lastKnownBreakoutState(breakoutObservations) !== boundary.state) {
        breakoutObservations.push(boundary);
      }
    }
    if (breakoutObservationChanged(breakoutObservations.at(-1), args.breakout)) {
      breakoutObservations.push(args.breakout);
    }
    // Unknown participants are deliberately excluded from the observed roster.
    // Recover their identities from the saved attendance rows across polls.
    const unresolvedPresence = new Map<string, ZoomParticipantRecord>();
    for (const row of session.derivedRows) {
      if (row.currentLocation !== 'unknown' || !row.participantUUID) continue;
      unresolvedPresence.set(row.participantUUID, {
        participantUUID: row.participantUUID,
        screenName: row.zoomName,
        screenNamePinyin: buildPinyin(row.zoomName),
        role: row.role ?? '',
        location: 'unknown',
      });
    }
    const { roster, events } = reconcileBreakoutAttendance({
      observation: args.breakout,
      previous,
      previousRoster: session.latestRoster,
      unresolvedPresence: [...unresolvedPresence.values()],
      localRoster: args.latestRoster,
      events: args.events,
      scopeChanged: args.scopeChanged,
      roomsMayBeOpen: lastKnownBreakoutState(session.breakoutObservations) === 'open' ||
        boundaries.some((item) => item.state === 'open'),
    });
    if (!events.length && breakoutObservations.length === session.breakoutObservations?.length &&
      JSON.stringify(roster) === JSON.stringify(session.latestRoster)) return session;
    args = { ...args, events, latestRoster: roster };
  }

  const [rosterPeople, aliasMappings] = await Promise.all([
    db.rosterPeople.toArray(),
    db.aliasMappings.toArray(),
  ]);

  let updatedParticipants = session.sessionParticipants;
  let updatedNameChangeEvents = session.nameChangeEvents;
  let updatedObservations = session.rosterObservations;
  const updatedRoster = args.latestRoster ?? session.latestRoster;
  const observationTimestamp =
    args.breakout?.timestamp ?? args.events[args.events.length - 1]?.timestamp ?? new Date().toISOString();
  const activeUUIDs = new Set(
    updatedRoster.map((participant) => participant.participantUUID)
  );
  let participantIdsByUUID = new Map<string, string>();

  if (args.latestRoster) {
    const observation = buildRosterObservation(
      updatedRoster,
      observationTimestamp
    );
    const observationResult = applyRosterObservationToSessionParticipants({
      sessionParticipants: updatedParticipants,
      observation,
      rosterPeople,
      aliasMappings,
    });
    updatedParticipants = observationResult.sessionParticipants;
    updatedObservations = [...session.rosterObservations, observation];
    updatedNameChangeEvents = [
      ...session.nameChangeEvents,
      ...observationResult.nameChangeEvents,
    ];
    participantIdsByUUID = observationResult.participantIdsByUUID;
  } else {
    for (const participant of updatedParticipants) {
      for (const participantUUID of participant.participantUUIDs) {
        participantIdsByUUID.set(
          participantUUID,
          participant.sessionParticipantId
        );
      }
    }
  }

  const updatedMovementEvents = [...session.movementEvents];
  for (const event of args.events) {
    let sessionParticipantId = participantIdsByUUID.get(
      event.participant.participantUUID
    );

    if (!sessionParticipantId) {
      const resolved = resolveSessionParticipantForRecord({
        sessionParticipants: updatedParticipants,
        participant: event.participant,
        timestamp: event.timestamp,
        activeUUIDs,
        rosterPeople,
        aliasMappings,
      });
      updatedParticipants = resolved.participants;
      sessionParticipantId = resolved.participant.sessionParticipantId;
      for (const participantUUID of resolved.participant.participantUUIDs) {
        participantIdsByUUID.set(participantUUID, sessionParticipantId);
      }
    }

    updatedMovementEvents.push(
      buildMovementEvent({
        participant: event.participant,
        type: event.type,
        timestamp: event.timestamp,
        sessionParticipantId,
      })
    );
  }

  const renamedParticipantIds = updatedNameChangeEvents
    .slice(session.nameChangeEvents.length)
    .map((event) => event.sessionParticipantId);
  const updatedDecisions =
    renamedParticipantIds.length > 0
      ? // A participant's latest name is authoritative for roster matching, so a
        // rename can legitimately rebind the whole meeting history to a new
        // roster person. Drop stale manual decisions before deriving rows again.
        clearParticipantDecisions(
          session.reconciliationDecisions,
          renamedParticipantIds
        )
      : session.reconciliationDecisions;

  const nextRevision =
    session.recordSource === 'meeting_live'
      ? session.sessionRevision + 1
      : session.sessionRevision;

  const plainSession: SessionRecord = {
    ...session,
    movementEvents: updatedMovementEvents,
    sessionParticipants: updatedParticipants,
    rosterObservations: updatedObservations,
    breakoutObservations,
    nameChangeEvents: updatedNameChangeEvents,
    latestRoster: updatedRoster,
    reconciliationDecisions: updatedDecisions,
  };

  const derivedRows = await buildDerivedRows(plainSession);

  await db.sessions.update(args.sessionId, {
    movementEvents: JSON.parse(JSON.stringify(updatedMovementEvents)),
    sessionParticipants: JSON.parse(JSON.stringify(updatedParticipants)),
    rosterObservations: JSON.parse(JSON.stringify(updatedObservations)),
    breakoutObservations,
    nameChangeEvents: JSON.parse(JSON.stringify(updatedNameChangeEvents)),
    latestRoster: JSON.parse(JSON.stringify(updatedRoster)),
    reconciliationDecisions: JSON.parse(JSON.stringify(updatedDecisions)),
    derivedRows: JSON.parse(JSON.stringify(derivedRows)),
    sessionRevision: nextRevision,
    lastSubmittedAt: undefined,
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

  const [rosterPeople, aliasMappings] = await Promise.all([
    db.rosterPeople.toArray(),
    db.aliasMappings.toArray(),
  ]);

  const observation = buildRosterObservation(participants);
  const observationResult = applyRosterObservationToSessionParticipants({
    sessionParticipants: session.sessionParticipants,
    observation,
    rosterPeople,
    aliasMappings,
  });
  const renamedParticipantIds = observationResult.nameChangeEvents.map(
    (event) => event.sessionParticipantId
  );
  const plainSession: SessionRecord = {
    ...session,
    latestRoster: participants,
    sessionParticipants: observationResult.sessionParticipants,
    rosterObservations: [...session.rosterObservations, observation],
    nameChangeEvents: [
      ...session.nameChangeEvents,
      ...observationResult.nameChangeEvents,
    ],
    reconciliationDecisions:
      renamedParticipantIds.length > 0
        ? // Rename-driven rebinding uses the participant's current name, so any
          // prior participant-level manual decision becomes stale here.
          clearParticipantDecisions(
            session.reconciliationDecisions,
            renamedParticipantIds
          )
        : session.reconciliationDecisions,
  };

  const derivedRows = await buildDerivedRows(plainSession);
  const nextRevision =
    session.recordSource === 'meeting_live'
      ? session.sessionRevision + 1
      : session.sessionRevision;

  await db.sessions.update(sessionId, {
    latestRoster: JSON.parse(JSON.stringify(participants)),
    sessionParticipants: JSON.parse(
      JSON.stringify(plainSession.sessionParticipants)
    ),
    rosterObservations: JSON.parse(
      JSON.stringify(plainSession.rosterObservations)
    ),
    nameChangeEvents: JSON.parse(JSON.stringify(plainSession.nameChangeEvents)),
    reconciliationDecisions: JSON.parse(
      JSON.stringify(plainSession.reconciliationDecisions)
    ),
    derivedRows: JSON.parse(JSON.stringify(derivedRows)),
    sessionRevision: nextRevision,
    lastSubmittedAt: undefined,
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
    participants: annotateSnapshotParticipants({
      participants,
      sessionParticipants: session.sessionParticipants,
      rosterPeople,
      aliasMappings,
      decisions: session.reconciliationDecisions,
    }),
  };

  const plainSession: SessionRecord = {
    ...session,
    latestRoster: participants,
    manualSnapshots: [...session.manualSnapshots, snapshot],
  };

  const derivedRows = await buildDerivedRows(plainSession);
  const nextRevision =
    session.recordSource === 'meeting_live'
      ? session.sessionRevision + 1
      : session.sessionRevision;

  await db.sessions.update(sessionId, {
    latestRoster: JSON.parse(JSON.stringify(participants)),
    manualSnapshots: JSON.parse(JSON.stringify(plainSession.manualSnapshots)),
    derivedRows: JSON.parse(JSON.stringify(derivedRows)),
    sessionRevision: nextRevision,
    lastSubmittedAt: undefined,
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
    sessionRevision:
      session.recordSource === 'meeting_live'
        ? session.sessionRevision + 1
        : session.sessionRevision,
    lastSubmittedAt: undefined,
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
    sessionRevision:
      session.recordSource === 'meeting_live'
        ? session.sessionRevision + 1
        : session.sessionRevision,
    lastSubmittedAt: undefined,
  });

  return capture;
}

export async function finalizeSession(sessionId: number, endedAt?: string) {
  const session = await db.sessions.get(sessionId);
  if (!session) {
    throw new Error('Session not found.');
  }

  session.isActive = false;
  session.endedAt = endedAt ?? new Date().toISOString();
  session.needsExport = true;
  if (session.recordSource === 'meeting_live') {
    touchSessionRevision(session);
  }
  return saveSession(session);
}

export async function closeActiveMeetingSessionsAsFallback() {
  const sessions = await db.sessions
    .filter(
      (session) => session.isActive && session.recordSource === 'meeting_live'
    )
    .toArray();

  for (const session of sessions) {
    session.isActive = false;
    session.endedAt = new Date().toISOString();
    session.needsExport = true;
    // Main fallback cleanup must not manufacture a Meeting-owned revision.
    await db.sessions.put(session);
  }

  return sessions.length;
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

  const oldProfileId = session.selectedProfileId;
  session.selectedProfileId = profileId;

  // If profile changed, update settings from the new profile
  if (profileId && profileId !== oldProfileId) {
    const profile = await db.meetingProfiles.get(profileId);
    if (profile) {
      session.lateThresholdMinutes = profile.lateAfterMinutes;
      session.returnWindowMinutes = profile.returnWindowMinutes;
      session.selectedIncludedSubgroups = profile.includedSubgroups;
      session.selectedGroupSortOrder = profile.groupSortOrder;
    }
  }

  return saveSession(session);
}

/**
 * Updates session-specific attendance settings.
 */
export async function updateSessionSettings(
  sessionId: number,
  updates: {
    lateThresholdMinutes?: number;
    returnWindowMinutes?: number;
    selectedProfileId?: string;
  }
) {
  const session = await db.sessions.get(sessionId);
  if (!session) {
    throw new Error('Session not found');
  }

  // If profile is changing, fetch it and update group rules
  if (updates.selectedProfileId !== undefined) {
    const oldProfileId = session.selectedProfileId;
    session.selectedProfileId = updates.selectedProfileId || undefined;

    if (
      updates.selectedProfileId &&
      updates.selectedProfileId !== oldProfileId
    ) {
      const profile = await db.meetingProfiles.get(updates.selectedProfileId);
      if (profile) {
        session.lateThresholdMinutes = profile.lateAfterMinutes;
        session.returnWindowMinutes = profile.returnWindowMinutes;
        session.selectedIncludedSubgroups = profile.includedSubgroups;
        session.selectedGroupSortOrder = profile.groupSortOrder;
      }
    }
  }

  if (updates.lateThresholdMinutes !== undefined) {
    session.lateThresholdMinutes = updates.lateThresholdMinutes;
  }
  if (updates.returnWindowMinutes !== undefined) {
    session.returnWindowMinutes = updates.returnWindowMinutes;
  }

  // Mark for re-export if session changed
  session.needsExport = true;
  session.sessionRevision += 1;

  await db.sessions.put(session);
}

function getSessionParticipantById(
  session: SessionRecord,
  sessionParticipantId: string
) {
  const participant = session.sessionParticipants.find(
    (candidate) => candidate.sessionParticipantId === sessionParticipantId
  );
  if (!participant) {
    throw new Error('Session participant not found.');
  }
  return participant;
}

export async function matchSessionParticipant(args: {
  sessionId: number;
  sessionParticipantId: string;
  personId: number;
  notes?: string;
}) {
  const session = await db.sessions.get(args.sessionId);
  if (!session) {
    throw new Error('Session not found.');
  }

  const person = await db.rosterPeople.get(args.personId);
  if (!person) {
    throw new Error(
      translate('未找到花名册人员。', 'Roster person not found.')
    );
  }

  const participant = getSessionParticipantById(
    session,
    args.sessionParticipantId
  );
  const now = new Date().toISOString();
  const decision: ReconciliationDecision = {
    id: makeDecisionId(),
    sessionParticipantId: args.sessionParticipantId,
    zoomName: participant.currentScreenName,
    zoomNameAtDecision: participant.currentScreenName,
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
  await queueAliasMutation({
    zoomName: participant.currentScreenName,
    personId: person.personId,
    notes: args.notes,
  });
  await setDirtyState({ aliases: true });
  if (!session.isActive) {
    await markSessionAsMainAuthoritative(session);
  }
  markSessionChangedForReexport(session);
  return saveSession(session);
}

export async function markSessionParticipantAsGuest(args: {
  sessionId: number;
  sessionParticipantId: string;
  notes?: string;
}) {
  const session = await db.sessions.get(args.sessionId);
  if (!session) {
    throw new Error('Session not found.');
  }

  const participant = getSessionParticipantById(
    session,
    args.sessionParticipantId
  );
  await removeSessionManagedAliasesForZoomName(participant.currentScreenName);

  session.reconciliationDecisions = upsertDecision(
    session.reconciliationDecisions,
    {
      id: makeDecisionId(),
      sessionParticipantId: args.sessionParticipantId,
      zoomName: participant.currentScreenName,
      zoomNameAtDecision: participant.currentScreenName,
      action: 'guest',
      notes: args.notes,
      createdAt: new Date().toISOString(),
    }
  );
  if (!session.isActive) {
    await markSessionAsMainAuthoritative(session);
  }
  markSessionChangedForReexport(session);
  return saveSession(session);
}

function getLastNameChangeEvent(
  session: SessionRecord,
  sessionParticipantId: string
) {
  return [...(session.nameChangeEvents || [])]
    .filter((event) => event.sessionParticipantId === sessionParticipantId)
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))[0];
}

export async function keepSessionParticipantNameChange(args: {
  sessionId: number;
  sessionParticipantId: string;
  notes?: string;
}) {
  const session = await db.sessions.get(args.sessionId);
  if (!session) {
    throw new Error('Session not found.');
  }

  const participant = getSessionParticipantById(
    session,
    args.sessionParticipantId
  );

  const lastChange = getLastNameChangeEvent(session, args.sessionParticipantId);
  const previousName =
    lastChange?.previousScreenName ?? participant.currentScreenName;

  const rosterPeople = await db.rosterPeople.toArray();
  const aliasMappings = await db.aliasMappings.toArray();
  const matchResult = matchZoomNameToRoster(
    previousName,
    rosterPeople,
    aliasMappings
  );

  session.reconciliationDecisions = upsertDecision(
    session.reconciliationDecisions,
    {
      id: makeDecisionId(),
      sessionParticipantId: args.sessionParticipantId,
      zoomName: participant.currentScreenName,
      zoomNameAtDecision: participant.currentScreenName,
      action: 'name_change_keep_match',
      personId: matchResult.person?.personId,
      canonicalName: matchResult.person?.canonicalName,
      notes: args.notes,
      createdAt: new Date().toISOString(),
    }
  );

  if (!session.isActive) {
    await markSessionAsMainAuthoritative(session);
  }
  markSessionChangedForReexport(session);
  return saveSession(session);
}

export async function splitSessionParticipant(args: {
  sessionId: number;
  sessionParticipantId: string;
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

  const participant = getSessionParticipantById(
    session,
    args.sessionParticipantId
  );
  await removeSessionManagedAliasesForZoomName(participant.currentScreenName);

  session.reconciliationDecisions = upsertDecision(
    session.reconciliationDecisions,
    {
      id: makeDecisionId(),
      sessionParticipantId: args.sessionParticipantId,
      zoomName: participant.currentScreenName,
      zoomNameAtDecision: participant.currentScreenName,
      action: 'split',
      splitPersonIds: uniquePersonIds,
      splitCanonicalNames: splitPeople.map((person) => person!.canonicalName),
      notes: args.notes,
      createdAt: new Date().toISOString(),
    }
  );
  await setDirtyState({ aliases: true });
  if (!session.isActive) {
    await markSessionAsMainAuthoritative(session);
  }
  markSessionChangedForReexport(session);
  return saveSession(session);
}

export async function clearSessionReconciliation(args: {
  sessionId: number;
  sessionParticipantId: string;
}) {
  const session = await db.sessions.get(args.sessionId);
  if (!session) {
    throw new Error('Session not found.');
  }

  const participant = getSessionParticipantById(
    session,
    args.sessionParticipantId
  );
  session.reconciliationDecisions = session.reconciliationDecisions.filter(
    (decision) => decision.sessionParticipantId !== args.sessionParticipantId
  );

  await cancelPendingAliasMutationsForZoomName(participant.currentScreenName);
  await removeSessionManagedAliasesForZoomName(participant.currentScreenName);

  await setDirtyState({ aliases: true });
  if (!session.isActive) {
    await markSessionAsMainAuthoritative(session);
  }
  markSessionChangedForReexport(session);
  return saveSession(session);
}

function getLatestZoomName(row: AttendanceRow): string {
  if (row.zoomName?.trim()) {
    return row.zoomName;
  }
  return row.zoomNames[row.zoomNames.length - 1] ?? '';
}

function appendUniqueName(history: string[], value: string | undefined) {
  if (!value) {
    return;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return;
  }
  const last = history[history.length - 1];
  if (last && normalizeName(last) === normalizeName(trimmed)) {
    return;
  }
  history.push(trimmed);
}

function buildNameChangeHistory(
  row: AttendanceRow,
  session: SessionRecord
): string {
  const history: string[] = [];
  const participant = row.sessionParticipantId
    ? session.sessionParticipants.find(
        (item) => item.sessionParticipantId === row.sessionParticipantId
      )
    : undefined;

  if (participant?.screenNames?.length) {
    for (const name of participant.screenNames) {
      appendUniqueName(history, name);
    }
  }

  if (!history.length && row.zoomNames.length) {
    for (const name of row.zoomNames) {
      appendUniqueName(history, name);
    }
  }

  if (!history.length && row.zoomName) {
    appendUniqueName(history, row.zoomName);
  }

  if (!history.length && row.sessionParticipantId) {
    const participantEvents = session.nameChangeEvents
      .filter(
        (event) => event.sessionParticipantId === row.sessionParticipantId
      )
      .sort((a, b) => a.timestamp.localeCompare(b.timestamp));

    for (const event of participantEvents) {
      appendUniqueName(history, event.previousScreenName);
      appendUniqueName(history, event.nextScreenName);
    }
  }

  if (history.length <= 1) {
    return '';
  }
  return history.join(' -> ');
}

function compareSummaryRows(
  a: {
    attendanceScore: number;
    group: string;
    canonicalName: string;
  },
  b: {
    attendanceScore: number;
    group: string;
    canonicalName: string;
  }
) {
  if (a.attendanceScore !== b.attendanceScore) {
    return b.attendanceScore - a.attendanceScore;
  }
  const groupResult = (a.group || '').localeCompare(b.group || '', 'zh-CN');
  if (groupResult !== 0) {
    return groupResult;
  }
  return (a.canonicalName || '').localeCompare(b.canonicalName || '', 'zh-CN');
}

function buildSessionSummaryRows(session: SessionRecord, lang: 'zh-CN' | 'en') {
  const yes = lang === 'en' ? 'Yes' : '是';
  const uiLang = lang === 'en' ? 'en' : 'zh-CN';
  const sessionDurationMinutes = getSessionDurationMinutes(session);
  const tagLabelMap = new Map(
    POST_SESSION_TAGS.map((tag) => [tag.id, uiLang === 'en' ? tag.en : tag.zh])
  );

  const mappedRows = session.derivedRows.map((row) => {
    const canonicalName =
      row.canonicalName ?? (lang === 'en' ? 'Unmatched' : '未匹配');
    const latestZoomName = getLatestZoomName(row);
    const shouldHideZoomName =
      !!canonicalName &&
      !!latestZoomName &&
      normalizeName(canonicalName) === normalizeName(latestZoomName);
    const attendanceScore = computeAttendanceScore(
      row.totalPresenceMinutes,
      sessionDurationMinutes
    );
    const statusTags = derivePostSessionTags(row, session.mode)
      .map((tag) => tagLabelMap.get(tag) ?? tag)
      .join(' | ');

    return {
      id: row.personId ?? '',
      canonicalName,
      zoomName: shouldHideZoomName ? '' : latestZoomName,
      zoomNameHistory: buildNameChangeHistory(row, session),
      group: row.group ?? '',
      role: row.role ?? '',
      statusTags,
      location: getParticipantLocationLabel(row.currentLocation, uiLang),
      matchStatus: getMatchStatusLabel(row.matchStatus, uiLang),
      attendanceScore: attendanceScore.percentage,
      attendanceGrade:
        uiLang === 'en' ? attendanceScore.labelEn : attendanceScore.label,
      firstJoinAt: formatDateTimeForExport(row.firstJoinAt),
      lastSeenAt: formatDateTimeForExport(row.lastSeenAt),
      totalPresenceMinutes: row.totalPresenceMinutes,
      absenceCount: row.absenceCount,
      sharedName: row.sharedName ? yes : '',
      notes:
        row.notes ??
        (row.splitCanonicalNames?.length
          ? `${lang === 'en' ? 'Split to: ' : '拆分到：'}${row.splitCanonicalNames.join(' / ')}`
          : ''),
    };
  });

  const sortedRows = mappedRows.sort(compareSummaryRows);
  return sortedRows.map((row, index) => ({
    ...row,
    rowNumber: String(index + 1),
  }));
}

function buildSnapshotRows(snapshots: ManualSnapshot[], lang: 'zh-CN' | 'en') {
  const uiLang = lang === 'en' ? 'en' : 'zh-CN';
  return snapshots.flatMap((snapshot) =>
    snapshot.participants.map((participant) => ({
      manualAttendanceRecordedAt: formatDateTimeForExport(snapshot.timestamp),
      zoomName: participant.screenName,
      participantUUID: participant.participantUUID,
      location: getParticipantLocationLabel(participant.location, uiLang),
      matchedPersonId: participant.matchedPersonId ?? '',
      matchedCanonicalName: participant.matchedCanonicalName ?? '',
      matchStatus: getMatchStatusLabel(participant.matchStatus, uiLang),
    }))
  );
}

function buildSessionExportArtifacts(
  session: SessionRecord,
  options: Required<SessionExportOptions>
) {
  const timestamp = DateTime.fromISO(session.startedAt).toFormat(
    'yyyyLLdd-HHmmss'
  );
  const lang = getExportLanguage();
  const isEn = lang === 'en';
  const exportBundle: SessionExportBundle = {
    version: 3,
    exportedAt: new Date().toISOString(),
    session,
  };
  const artifacts: Array<{
    filename: string;
    content: string;
    mimeType: string;
  }> = [];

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
      content: serializeCsv(buildSessionSummaryRows(session, lang), [
        { key: 'rowNumber', label: isEn ? '#' : '#' },
        { key: 'id', label: isEn ? 'id' : '固定编号' },
        { key: 'canonicalName', label: isEn ? 'canonicalName' : '姓名' },
        { key: 'zoomName', label: isEn ? 'zoomName' : 'Zoom名称' },
        {
          key: 'zoomNameHistory',
          label: isEn ? 'zoomNameHistory' : '改名历史',
        },
        { key: 'group', label: isEn ? 'group' : '组别' },
        { key: 'role', label: isEn ? 'role' : '角色' },
        { key: 'statusTags', label: isEn ? 'statusTags' : '状态标签' },
        { key: 'location', label: isEn ? 'location' : '当前所在位置' },
        { key: 'matchStatus', label: isEn ? 'matchStatus' : '匹配状态' },
        {
          key: 'attendanceScore',
          label: isEn ? 'attendanceScore' : '出勤分数',
        },
        {
          key: 'attendanceGrade',
          label: isEn ? 'attendanceGrade' : '出勤等级',
        },
        { key: 'firstJoinAt', label: isEn ? 'firstJoinAt' : '首次进入时间' },
        { key: 'lastSeenAt', label: isEn ? 'lastSeenAt' : '最后出现时间' },
        {
          key: 'totalPresenceMinutes',
          label: isEn ? 'totalPresenceMinutes' : '累计在线分钟',
        },
        { key: 'absenceCount', label: isEn ? 'absenceCount' : '离开次数' },
        { key: 'sharedName', label: isEn ? 'sharedName' : '是否疑似共用名称' },
        { key: 'notes', label: isEn ? 'notes' : '备注' },
      ]),
      mimeType: 'text/csv;charset=utf-8',
    });
  }

  if (options.includeSnapshotCsv) {
    artifacts.push({
      filename: `session-manual-attendance-records-${timestamp}-${session.sessionId}.csv`,
      content: serializeCsv(buildSnapshotRows(session.manualSnapshots, lang), [
        {
          key: 'manualAttendanceRecordedAt',
          label: isEn ? 'manualAttendanceRecordedAt' : '手动考勤时间',
        },
        { key: 'zoomName', label: isEn ? 'zoomName' : 'Zoom名称' },
        {
          key: 'participantUUID',
          label: isEn ? 'participantUUID' : '参与者标识',
        },
        { key: 'location', label: isEn ? 'location' : '位置' },
        {
          key: 'matchedPersonId',
          label: isEn ? 'matchedPersonId' : '匹配固定编号',
        },
        {
          key: 'matchedCanonicalName',
          label: isEn ? 'matchedCanonicalName' : '匹配姓名',
        },
        { key: 'matchStatus', label: isEn ? 'matchStatus' : '匹配状态' },
      ]),
      mimeType: 'text/csv;charset=utf-8',
    });
  }

  const rounds = buildBreakoutRounds(
    session.breakoutObservations ?? [],
    session.endedAt
  );
  if (options.includeSummaryCsv && rounds.length > 0) {
    const rows = rounds.flatMap((round) => (round.entries.length ? round.entries : [{
      roomId: '', roomName: '', participantUUID: undefined, displayName: undefined,
      status: undefined, startedAt: round.startedAt, endedAt: round.endedAt,
    }]).map((entry) => ({
      ...entry,
      round: round.number,
      roundStartedAt: round.startedAt,
      roundEndedAt: round.endedAt,
      joinedSeconds: entry.status === 'joined' && entry.endedAt
        ? breakoutDurationSeconds(entry.startedAt, entry.endedAt)
        : undefined,
    })));
    artifacts.push({
      filename: `session-breakout-rooms-${timestamp}-${session.sessionId}.csv`,
      content: serializeCsv(rows, [
        { key: 'round', label: isEn ? 'round' : '轮次' },
        { key: 'roundStartedAt', label: isEn ? 'roundStartedAt' : '轮次开始时间' },
        { key: 'roundEndedAt', label: isEn ? 'roundEndedAt' : '轮次结束时间' },
        { key: 'roomId', label: isEn ? 'roomId' : '讨论室标识' },
        { key: 'roomName', label: isEn ? 'roomName' : '讨论室名称' },
        { key: 'participantUUID', label: isEn ? 'participantUUID' : '参与者标识' },
        { key: 'displayName', label: isEn ? 'zoomName' : 'Zoom名称' },
        { key: 'status', label: isEn ? 'status' : '状态' },
        { key: 'startedAt', label: isEn ? 'startedAt' : '开始时间' },
        { key: 'endedAt', label: isEn ? 'endedAt' : '结束时间' },
        { key: 'joinedSeconds', label: isEn ? 'joinedSeconds' : '确认加入秒数' },
      ]),
      mimeType: 'text/csv;charset=utf-8',
    });
  }

  return artifacts;
}

export function buildSessionExportArtifactsForTest(
  session: SessionRecord,
  options: Required<SessionExportOptions>
) {
  return buildSessionExportArtifacts(session, options);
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
    await downloadTextFile(
      artifact.filename,
      artifact.content,
      artifact.mimeType
    );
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
  const sessions = await getVisibleSessionsForArchive();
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
  const sessions = await getVisibleSessionsForArchive();

  const filename = `sessions-${DateTime.now().toFormat('yyyyLLdd-HHmmss')}.json`;
  await downloadTextFile(
    filename,
    JSON.stringify(sessions, null, 2),
    'application/json;charset=utf-8'
  );
  return filename;
}

function extractSessionsFromImportPayload(
  parsed: unknown
): Partial<SessionRecord>[] {
  if (Array.isArray(parsed)) {
    return parsed as Partial<SessionRecord>[];
  }

  if (parsed && typeof parsed === 'object' && 'session' in parsed) {
    const bundle = parsed as {
      version?: unknown;
      session: Partial<SessionRecord>;
    };
    if (bundle.version !== 3) {
      throw new Error(
        translate(
          '不支持的考勤记录包版本，当前仅支持 version 3。',
          'Unsupported session bundle version. Expected version 3.'
        )
      );
    }
    return [bundle.session];
  }

  return [parsed as Partial<SessionRecord>];
}

function normalizeImportedSessionCandidate(
  session: Partial<SessionRecord>
): SessionRecord {
  if (!session?.sessionId) {
    throw new Error(
      translate('缺少 sessionId 字段。', 'Missing sessionId field.')
    );
  }
  if (!session?.originSessionKey) {
    throw new Error(
      translate(
        '缺少 originSessionKey 字段。',
        'Missing originSessionKey field.'
      )
    );
  }
  if (!session?.startedAt) {
    throw new Error(
      translate('缺少 startedAt 字段。', 'Missing startedAt field.')
    );
  }
  if (!session?.mode || !['generic', 'roster'].includes(session.mode)) {
    throw new Error(
      translate('mode 字段无效或缺失。', 'Invalid or missing mode field.')
    );
  }
  if (!Array.isArray(session.movementEvents)) {
    throw new Error(
      translate(
        'movementEvents 必须是数组。',
        'movementEvents must be an array.'
      )
    );
  }
  if (!Array.isArray(session.sessionParticipants)) {
    throw new Error(
      translate(
        'sessionParticipants 必须是数组。',
        'sessionParticipants must be an array.'
      )
    );
  }
  if (!Array.isArray(session.rosterObservations)) {
    throw new Error(
      translate(
        'rosterObservations 必须是数组。',
        'rosterObservations must be an array.'
      )
    );
  }
  if (!Array.isArray(session.nameChangeEvents)) {
    throw new Error(
      translate(
        'nameChangeEvents 必须是数组。',
        'nameChangeEvents must be an array.'
      )
    );
  }
  if (!Array.isArray(session.manualSnapshots)) {
    throw new Error(
      translate(
        'manualSnapshots 必须是数组。',
        'manualSnapshots must be an array.'
      )
    );
  }
  if (!Array.isArray(session.reconciliationDecisions)) {
    throw new Error(
      translate(
        'reconciliationDecisions 必须是数组。',
        'reconciliationDecisions must be an array.'
      )
    );
  }
  if (!Array.isArray(session.derivedRows)) {
    throw new Error(
      translate('derivedRows 必须是数组。', 'derivedRows must be an array.')
    );
  }

  return {
    ...session,
    sessionId: session.sessionId,
    originSessionKey: session.originSessionKey,
    sessionRevision:
      typeof session.sessionRevision === 'number' ? session.sessionRevision : 0,
    recordSource: 'main_import',
    startedAt: session.startedAt,
    mode: session.mode as SessionMode,
    movementEvents: session.movementEvents,
    sessionParticipants: session.sessionParticipants,
    rosterObservations: session.rosterObservations,
    breakoutObservations: Array.isArray(session.breakoutObservations)
      ? session.breakoutObservations : undefined,
    nameChangeEvents: session.nameChangeEvents,
    manualSnapshots: session.manualSnapshots,
    reconciliationDecisions: session.reconciliationDecisions,
    derivedRows: session.derivedRows,
    privilegeAcquiredAt: session.privilegeAcquiredAt || session.startedAt,
    latestRoster: session.latestRoster || [],
    isActive: false,
    needsExport: false,
    raiseHandEntries: session.raiseHandEntries || [],
    raiseHandCaptures: session.raiseHandCaptures || [],
    selectedIncludedSubgroups: session.selectedIncludedSubgroups || [],
    selectedGroupSortOrder: session.selectedGroupSortOrder,
    lateThresholdMinutes:
      session.lateThresholdMinutes ?? DEFAULT_LATE_AFTER_MINUTES,
    returnWindowMinutes:
      session.returnWindowMinutes ?? DEFAULT_RETURN_WINDOW_MINUTES,
  };
}

export async function previewSessionBundles(args: {
  files?: File[];
  rawText?: string;
  rawTextName?: string;
}): Promise<SessionImportPreviewResult> {
  const warnings: string[] = [];
  const inputs: Array<{ name: string; text: string }> = [];

  if (args.rawText?.trim()) {
    inputs.push({
      name: args.rawTextName?.trim() || 'pasted-session.json',
      text: args.rawText,
    });
  }

  for (const file of args.files ?? []) {
    inputs.push({
      name: file.name,
      text: await readTextFile(file),
    });
  }

  if (inputs.length === 0) {
    throw new Error('请先选择至少一个 JSON 文件，或粘贴 JSON 内容。');
  }

  const existingSessions = await db.sessions.toArray();
  const existingByOriginKey = new Map(
    existingSessions.map((session) => [session.originSessionKey, session])
  );
  const seenOriginKeys = new Set<string>();
  const changes: SessionImportPreviewChange[] = [];
  const sessionsToCommit: SessionRecord[] = [];
  let rowIndex = 0;

  for (const input of inputs) {
    let parsed: unknown;

    try {
      parsed = JSON.parse(input.text);
    } catch {
      rowIndex += 1;
      changes.push({
        rowIndex,
        sourceLabel: input.name,
        action: 'reject',
        notes: [
          translate(
            'JSON 解析失败，请检查内容格式。',
            'Invalid JSON. Please check the format.'
          ),
        ],
      });
      continue;
    }

    let sessions: Partial<SessionRecord>[];
    try {
      sessions = extractSessionsFromImportPayload(parsed);
    } catch (error) {
      rowIndex += 1;
      changes.push({
        rowIndex,
        sourceLabel: input.name,
        action: 'reject',
        notes: [error instanceof Error ? error.message : String(error)],
      });
      continue;
    }

    for (const session of sessions) {
      rowIndex += 1;

      try {
        const normalized = normalizeImportedSessionCandidate(session);
        if (seenOriginKeys.has(normalized.originSessionKey)) {
          changes.push({
            rowIndex,
            sourceLabel: input.name,
            action: 'reject',
            sessionId: normalized.sessionId,
            originSessionKey: normalized.originSessionKey,
            notes: [
              translate(
                `本次导入中出现重复的 originSessionKey "${normalized.originSessionKey}"。`,
                `Duplicate originSessionKey "${normalized.originSessionKey}" found in this import batch.`
              ),
            ],
          });
          continue;
        }

        seenOriginKeys.add(normalized.originSessionKey);
        const existing =
          existingByOriginKey.get(normalized.originSessionKey) ?? null;
        const action = existing ? 'update' : 'add';
        const notes = existing
          ? [
              translate(
                '导入后会覆盖当前已保存的同一场考勤记录。',
                'Import will overwrite the currently saved attendance record for this session.'
              ),
            ]
          : [
              translate(
                '这场考勤记录会新增到已保存记录中。',
                'This attendance record will be added to the saved records.'
              ),
            ];

        sessionsToCommit.push(normalized);
        changes.push({
          rowIndex,
          sourceLabel: input.name,
          action,
          sessionId: normalized.sessionId,
          originSessionKey: normalized.originSessionKey,
          before: existing ? buildSessionImportPreviewRecord(existing) : null,
          after: buildSessionImportPreviewRecord(normalized),
          notes,
        });
      } catch (error) {
        changes.push({
          rowIndex,
          sourceLabel: input.name,
          action: 'reject',
          sessionId: session?.sessionId,
          originSessionKey: session?.originSessionKey,
          notes: [error instanceof Error ? error.message : String(error)],
        });
      }
    }
  }

  return {
    summary: {
      totalRows: changes.length,
      addCount: changes.filter((change) => change.action === 'add').length,
      updateCount: changes.filter((change) => change.action === 'update')
        .length,
      deleteCount: 0,
      rejectCount: changes.filter((change) => change.action === 'reject')
        .length,
      warningCount: warnings.length,
      applicableCount: sessionsToCommit.length,
    },
    warnings,
    changes,
    commitPlan:
      sessionsToCommit.length > 0
        ? {
            kind: 'sessions',
            sessions: sessionsToCommit,
            importedCount: sessionsToCommit.length,
          }
        : undefined,
  };
}

async function commitSessionImportPlan(commitPlan: SessionImportCommitPlan) {
  const normalizedCommitPlan = normalizeCloneable(commitPlan);
  let imported = 0;

  await db.transaction('rw', db.sessions, db.sessionPolicies, async () => {
    for (const session of normalizedCommitPlan.sessions) {
      const existing = await db.sessions
        .where('originSessionKey')
        .equals(session.originSessionKey)
        .first();

      const normalizedSession = normalizeCloneable({
        ...session,
        id: existing?.id,
      });

      await db.sessions.put(normalizedSession);
      await setSessionPolicy({
        originSessionKey: normalizedSession.originSessionKey,
        effectiveDisposition: 'imported_authoritative',
        lastAcceptedRevision: normalizedSession.sessionRevision,
        blockedReason: 'imported_in_main',
      });
      imported += 1;
    }
  });

  return imported;
}

export async function commitSessionImport(commitPlan: SessionImportCommitPlan) {
  if (commitPlan.kind !== 'sessions') {
    throw new Error('Invalid session import commit plan.');
  }

  return commitSessionImportPlan(commitPlan);
}

export async function importSessionBundles(files: File[]) {
  const preview = await previewSessionBundles({ files });
  if (!preview.commitPlan) {
    throw new Error('当前没有可导入的考勤记录。');
  }
  return commitSessionImportPlan(preview.commitPlan);
}

// ============ Full App Data Backup/Restore ============

export interface AppDataBackup {
  version: number;
  backedUpAt: string;
  sessions: SessionRecord[];
  sessionPolicies: SessionPolicy[];
  rosterPeople: RosterPerson[];
  rosterGroups?: RosterGroup[];
  aliasMappings: AliasMapping[];
  attendanceProfiles: MeetingProfile[];
  aliasMutationReviewItems: AliasMutationReviewItem[];
  processedAliasMutations: ProcessedAliasMutation[];
  appMeta: Array<{ key: string; value: unknown; updatedAt: string }>;
}

function normalizeParsedBackup(rawBackup: unknown): AppDataBackup {
  if (!rawBackup || typeof rawBackup !== 'object') {
    throw new Error(
      translate('备份 JSON 必须是对象。', 'Backup JSON must be an object.')
    );
  }

  const backup = rawBackup as Partial<AppDataBackup>;
  if (backup.version !== 3) {
    throw new Error(
      translate(
        `不支持的备份版本：${backup.version}，当前仅支持 version 3。`,
        `Unsupported backup version: ${backup.version}. Expected version 3.`
      )
    );
  }
  if (!backup.backedUpAt) {
    throw new Error(
      translate('缺少 backedUpAt 字段。', 'Missing backedUpAt field.')
    );
  }
  if (!Array.isArray(backup.sessions)) {
    throw new Error(
      translate(
        'sessions 数组缺失或无效。',
        'Missing or invalid sessions array.'
      )
    );
  }
  if (!Array.isArray(backup.sessionPolicies)) {
    throw new Error(
      translate(
        'sessionPolicies 数组缺失或无效。',
        'Missing or invalid sessionPolicies array.'
      )
    );
  }
  if (!Array.isArray(backup.rosterPeople)) {
    throw new Error(
      translate(
        'rosterPeople 数组缺失或无效。',
        'Missing or invalid rosterPeople array.'
      )
    );
  }
  if (!Array.isArray(backup.aliasMappings)) {
    throw new Error(
      translate(
        'aliasMappings 数组缺失或无效。',
        'Missing or invalid aliasMappings array.'
      )
    );
  }
  if (!Array.isArray(backup.attendanceProfiles)) {
    throw new Error(
      translate(
        'attendanceProfiles 数组缺失或无效。',
        'Missing or invalid attendanceProfiles array.'
      )
    );
  }

  return {
    version: backup.version,
    backedUpAt: backup.backedUpAt,
    sessions: backup.sessions,
    sessionPolicies: backup.sessionPolicies,
    rosterPeople: backup.rosterPeople,
    rosterGroups: normalizeBackupGroups(backup.rosterGroups),
    aliasMappings: backup.aliasMappings,
    attendanceProfiles: backup.attendanceProfiles,
    aliasMutationReviewItems: Array.isArray(backup.aliasMutationReviewItems)
      ? backup.aliasMutationReviewItems
      : [],
    processedAliasMutations: Array.isArray(backup.processedAliasMutations)
      ? backup.processedAliasMutations
      : [],
    appMeta: Array.isArray(backup.appMeta) ? backup.appMeta : [],
  };
}

export async function hasBlockingLiveMeetingSession(): Promise<boolean> {
  const sessions = await db.sessions.toArray();
  return sessions.some(
    (session) => session.isActive && session.recordSource === 'meeting_live'
  );
}

export async function exportAllAppData(): Promise<string> {
  const [
    sessions,
    sessionPolicies,
    rosterPeople,
    rosterGroups,
    aliasMappings,
    meetingProfiles,
    aliasMutationReviewItems,
    processedAliasMutations,
    appMeta,
  ] = await db.transaction('r', db.tables, () => Promise.all([
    db.sessions.toArray(),
    db.sessionPolicies.toArray(),
    db.rosterPeople.toArray(),
    db.rosterGroups.toArray(),
    db.aliasMappings.toArray(),
    db.meetingProfiles.toArray().then(sanitizeMeetingProfilesForFeatureGate),
    db.aliasMutationReviewItems.toArray(),
    db.processedAliasMutations.toArray(),
    db.appMeta.toArray(),
  ]));

  const backup: AppDataBackup = {
    version: 3,
    backedUpAt: new Date().toISOString(),
    sessions: JSON.parse(JSON.stringify(sessions)),
    sessionPolicies: JSON.parse(JSON.stringify(sessionPolicies)),
    rosterPeople: JSON.parse(JSON.stringify(rosterPeople)),
    rosterGroups,
    aliasMappings: JSON.parse(JSON.stringify(aliasMappings)),
    attendanceProfiles: JSON.parse(JSON.stringify(meetingProfiles)),
    aliasMutationReviewItems: JSON.parse(
      JSON.stringify(aliasMutationReviewItems)
    ),
    processedAliasMutations: JSON.parse(
      JSON.stringify(processedAliasMutations)
    ),
    appMeta: JSON.parse(JSON.stringify(appMeta)),
  };

  return JSON.stringify(backup, null, 2);
}

export async function previewAppDataRestore(args: {
  rawText?: string;
  file?: File | null;
}): Promise<BackupRestorePreviewResult> {
  if (await hasBlockingLiveMeetingSession()) {
    throw new Error('会议端仍有正在进行的会议，当前不能恢复完整备份。');
  }

  let rawText = args.rawText ?? '';
  if (!rawText.trim() && args.file) {
    rawText = await readTextFile(args.file);
  }

  if (!rawText.trim()) {
    throw new Error('请先选择备份文件，或粘贴备份 JSON。');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error(
      translate(
        'JSON 解析失败，请检查内容格式。',
        'Invalid JSON. Please check the format.'
      )
    );
  }

  const backup = normalizeParsedBackup(parsed);
  const [
    currentSessions,
    currentPolicies,
    currentRoster,
    currentGroups,
    currentAliases,
    currentProfiles,
    currentReviews,
    currentProcessedMutations,
    currentAppMeta,
  ] = await Promise.all([
    db.sessions.count(),
    db.sessionPolicies.count(),
    db.rosterPeople.count(),
    db.rosterGroups.count(),
    db.aliasMappings.count(),
    db.meetingProfiles.count(),
    db.aliasMutationReviewItems.count(),
    db.processedAliasMutations.count(),
    db.appMeta.count(),
  ]);

  const currentTotals = {
    sessions: currentSessions,
    sessionPolicies: currentPolicies,
    rosterPeople: currentRoster,
    rosterGroups: currentGroups,
    aliasMappings: currentAliases,
    attendanceProfiles: currentProfiles,
    aliasMutationReviewItems: currentReviews,
    processedAliasMutations: currentProcessedMutations,
    appMeta: currentAppMeta,
  };

  const incomingTotals = {
    sessions: backup.sessions.length,
    sessionPolicies: backup.sessionPolicies.length,
    rosterPeople: backup.rosterPeople.length,
    rosterGroups: (backup.rosterGroups?.length ?? 0) +
      missingRosterGroups(backup.rosterGroups ?? [], backup.rosterPeople, backup.attendanceProfiles).length,
    aliasMappings: backup.aliasMappings.length,
    attendanceProfiles: backup.attendanceProfiles.length,
    aliasMutationReviewItems: backup.aliasMutationReviewItems.length,
    processedAliasMutations: backup.processedAliasMutations.length,
    appMeta: backup.appMeta.length,
  };

  const sections: BackupRestorePreviewSection[] = [
    {
      key: 'sessions',
      label: '考勤记录 / Attendance Records',
      currentCount: currentTotals.sessions,
      incomingCount: incomingTotals.sessions,
      changeHint: translate(
        '恢复后会使用备份中的考勤记录。',
        'Will replace attendance records from backup.'
      ),
    },
    {
      key: 'sessionPolicies',
      label: '归档策略 / Archive Policy',
      currentCount: currentTotals.sessionPolicies,
      incomingCount: incomingTotals.sessionPolicies,
      changeHint: translate(
        '恢复 Main 侧的删除、抑制和导入优先策略。',
        'Restores deletion/suppression/import policy from Main.'
      ),
    },
    {
      key: 'rosterPeople',
      label: '花名册 / Roster',
      currentCount: currentTotals.rosterPeople,
      incomingCount: incomingTotals.rosterPeople,
      changeHint: translate(
        '恢复备份中的花名册成员。 ',
        'Restore roster members from backup.'
      ),
    },
    {
      key: 'rosterGroups',
      label: '分组 / Groups',
      currentCount: currentTotals.rosterGroups,
      incomingCount: incomingTotals.rosterGroups,
      changeHint: translate('恢复备份中的分组和分组名称。', 'Restores groups and group names from backup.'),
    },
    {
      key: 'aliasMappings',
      label: '名称匹配 / Name Matching',
      currentCount: currentTotals.aliasMappings,
      incomingCount: incomingTotals.aliasMappings,
      changeHint: translate(
        '恢复昵称与实名之间的匹配关系。',
        'Restores Zoom name matching relationships.'
      ),
    },
    {
      key: 'attendanceProfiles',
      label: '考勤配置 / Attendance Profiles',
      currentCount: currentTotals.attendanceProfiles,
      incomingCount: incomingTotals.attendanceProfiles,
      changeHint: translate(
        '恢复用于自动识别和范围控制的考勤配置。',
        'Restores attendance profiles used for auto-match and scoping.'
      ),
    },
    {
      key: 'aliasMutationReviewItems',
      label: '同步复核项 / Review Queue',
      currentCount: currentTotals.aliasMutationReviewItems,
      incomingCount: incomingTotals.aliasMutationReviewItems,
      changeHint: translate(
        '恢复等待 Main 侧处理的别名复核项。',
        'Restores alias review items pending Main processing.'
      ),
    },
    {
      key: 'processedAliasMutations',
      label: '已处理别名请求 / Processed Alias Requests',
      currentCount: currentTotals.processedAliasMutations,
      incomingCount: incomingTotals.processedAliasMutations,
      changeHint: translate(
        '恢复已处理记录，避免重复应用同一请求。',
        'Restores processed requests, avoids duplicate replay.'
      ),
    },
    {
      key: 'appMeta',
      label: '应用元数据 / App Metadata',
      currentCount: currentTotals.appMeta,
      incomingCount: incomingTotals.appMeta,
      changeHint: translate(
        '恢复导出语言、下一个 roster ID 等应用设置。',
        'Restores UI/app metadata settings.'
      ),
    },
  ];

  const warnings = [
    translate(
      '确认恢复后，系统会先验证备份内容，再在一次恢复操作中整体替换当前本地数据。',
      'Restore will validate the backup, then replace current local state in one operation.'
    ),
  ];
  return {
    metadata: {
      version: backup.version,
      backedUpAt: backup.backedUpAt,
    },
    currentTotals,
    incomingTotals,
    sections,
    warnings,
    commitPlan: {
      kind: 'full-backup',
      backup,
    },
  };
}

export async function downloadAllAppDataBackup(): Promise<string> {
  const json = await exportAllAppData();
  const filename = `attendance-tracker-backup-${DateTime.now().toFormat('yyyyLLdd-HHmmss')}.json`;
  await downloadTextFile(filename, json, 'application/json;charset=utf-8');
  return filename;
}

export async function resetAllLocalAppData(): Promise<{
  sessions: number;
  rosterPeople: number;
  rosterGroups: number;
  aliasMappings: number;
  attendanceProfiles: number;
}> {
  if (await hasBlockingLiveMeetingSession()) {
    throw new Error('会议端仍有正在进行的会议，当前不能清空本地数据。');
  }

  return db.transaction('rw', db.tables, async () => {
    const [sessions, rosterPeople, rosterGroups, aliasMappings, meetingProfiles] = await Promise.all([
      db.sessions.count(),
      db.rosterPeople.count(),
      db.rosterGroups.count(),
      db.aliasMappings.count(),
      db.meetingProfiles.count(),
    ]);

    const previousVersion = await getConfigVersion();
    await Promise.all(db.tables.map((table) => table.clear()));
    await ensureDefaultProfile();
    await setConfigVersion(previousVersion + 1);
    return { sessions, rosterPeople, rosterGroups, aliasMappings, attendanceProfiles: meetingProfiles };
  });
}

async function restoreAppDataBackup(backup: AppDataBackup): Promise<{
  sessions: number;
  sessionPolicies: number;
  rosterPeople: number;
  rosterGroups: number;
  aliasMappings: number;
  attendanceProfiles: number;
  aliasMutationReviewItems: number;
  processedAliasMutations: number;
  appMeta: number;
}> {
  if (await hasBlockingLiveMeetingSession()) {
    throw new Error('会议端仍有正在进行的会议，当前不能恢复完整备份。');
  }

  const normalizedBackup = normalizeCloneable(backup);
  const rosterGroups = normalizeBackupGroups(normalizedBackup.rosterGroups);
  const restorableBackup: AppDataBackup = {
    ...normalizedBackup,
    sessions: normalizedBackup.sessions.map((session) => ({
      ...session,
      recordSource: session.recordSource ?? 'main_restore',
      selectedIncludedSubgroups: session.selectedIncludedSubgroups ?? [],
      selectedGroupSortOrder: session.selectedGroupSortOrder,
    })),
    attendanceProfiles: sanitizeMeetingProfilesForFeatureGate(
      normalizedBackup.attendanceProfiles
    ),
  };

  const counts = {
    sessions: restorableBackup.sessions.length,
    sessionPolicies: restorableBackup.sessionPolicies.length,
    rosterPeople: restorableBackup.rosterPeople.length,
    rosterGroups: rosterGroups.length +
      missingRosterGroups(rosterGroups, restorableBackup.rosterPeople, restorableBackup.attendanceProfiles).length,
    aliasMappings: restorableBackup.aliasMappings.length,
    attendanceProfiles: restorableBackup.attendanceProfiles.length,
    aliasMutationReviewItems: restorableBackup.aliasMutationReviewItems.length,
    processedAliasMutations: restorableBackup.processedAliasMutations.length,
    appMeta: restorableBackup.appMeta.length,
  };

  await db.transaction(
    'rw',
    [
      db.sessions,
      db.sessionPolicies,
      db.rosterPeople,
      db.rosterGroups,
      db.aliasMappings,
      db.meetingProfiles,
      db.aliasMutationOutbox,
      db.aliasMutationReviewItems,
      db.processedAliasMutations,
      db.sessionSyncAcks,
      db.appMeta,
    ],
    async () => {
      const previousVersion = await getConfigVersion();
      await db.sessions.clear();
      await db.sessionPolicies.clear();
      await db.rosterPeople.clear();
      await db.rosterGroups.clear();
      await db.aliasMappings.clear();
      await db.meetingProfiles.clear();
      await db.aliasMutationOutbox.clear();
      await db.aliasMutationReviewItems.clear();
      await db.processedAliasMutations.clear();
      await db.sessionSyncAcks.clear();
      await db.appMeta.clear();

      if (restorableBackup.sessions.length > 0) {
        await db.sessions.bulkAdd(restorableBackup.sessions);
      }
      if (restorableBackup.sessionPolicies.length > 0) {
        await db.sessionPolicies.bulkAdd(restorableBackup.sessionPolicies);
      }
      if (restorableBackup.rosterPeople.length > 0) {
        await db.rosterPeople.bulkAdd(restorableBackup.rosterPeople);
      }
      if (restorableBackup.aliasMappings.length > 0) {
        await db.aliasMappings.bulkAdd(restorableBackup.aliasMappings);
      }
      if (restorableBackup.attendanceProfiles.length > 0) {
        await db.meetingProfiles.bulkAdd(restorableBackup.attendanceProfiles);
      }
      if (restorableBackup.aliasMutationReviewItems.length > 0) {
        await db.aliasMutationReviewItems.bulkAdd(
          restorableBackup.aliasMutationReviewItems
        );
      }
      if (restorableBackup.processedAliasMutations.length > 0) {
        await db.processedAliasMutations.bulkAdd(
          restorableBackup.processedAliasMutations
        );
      }
      if (restorableBackup.appMeta.length > 0) {
        await db.appMeta.bulkAdd(restorableBackup.appMeta);
      }
      await db.rosterGroups.bulkAdd(rosterGroups);
      await ensureRosterGroups(db);
      await setConfigVersion(Math.max(previousVersion, await getConfigVersion()) + 1);
      if (counts.rosterPeople || counts.aliasMappings || counts.attendanceProfiles) {
        await setDirtyState({ roster: true, aliases: true, profiles: true });
      }
    }
  );

  return counts;
}

export async function importAllAppData(json: string): Promise<{
  sessions: number;
  sessionPolicies: number;
  rosterPeople: number;
  rosterGroups: number;
  aliasMappings: number;
  attendanceProfiles: number;
  aliasMutationReviewItems: number;
  processedAliasMutations: number;
  appMeta: number;
}> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch (error) {
    throw new Error(
      `Invalid JSON: ${error instanceof Error ? error.message : String(error)}`
    );
  }

  return restoreAppDataBackup(normalizeParsedBackup(parsed));
}

export async function getConfigSnapshot() {
  const [
    configVersion,
    rosterPeople,
    rosterGroups,
    aliasMappings,
    meetingProfiles,
    meetingScale,
    clientScale,
    filterDefaultsClosed,
  ] = await db.transaction('r', [...groupConfigTables(), db.aliasMappings], () => Promise.all([
    getConfigVersion(),
    db.rosterPeople.orderBy('canonicalName').toArray(),
    db.rosterGroups.toArray(),
    db.aliasMappings.toArray(),
    db.meetingProfiles.toArray().then(sanitizeMeetingProfilesForFeatureGate),
    getMeetingScaleFromDexie(),
    getClientScaleFromDexie(),
    getFilterDefaultsFromDexie(),
  ]));

  log.debug(
    '[getConfigSnapshot] Snapshot created: version=%d, roster=%d people, aliases=%d, profiles=%d, meetingScale=%s, clientScale=%s, filterDefaultsClosed=%s',
    configVersion,
    rosterPeople.length,
    aliasMappings.length,
    meetingProfiles.length,
    meetingScale,
    clientScale,
    filterDefaultsClosed
  );

  return {
    configVersion,
    rosterPeople: JSON.parse(JSON.stringify(rosterPeople)),
    rosterGroups,
    aliasMappings: JSON.parse(JSON.stringify(aliasMappings)),
    meetingProfiles: JSON.parse(JSON.stringify(meetingProfiles)),
    meetingScale,
    clientScale,
    filterDefaultsClosed,
  };
}

export async function applyConfigSnapshot(snapshot: {
  configVersion: number;
  rosterPeople: RosterPerson[];
  rosterGroups?: RosterGroup[];
  aliasMappings: AliasMapping[];
  meetingProfiles: MeetingProfile[];
  meetingScale: MeetingScale;
  clientScale: ClientScale;
  filterDefaultsClosed: boolean;
}) {
  const rosterGroups = normalizeBackupGroups(snapshot.rosterGroups);
  const currentVersion = await getConfigVersion();
  log.debug(
    '[applyConfigSnapshot] Comparing versions: incoming=%d, current=%d',
    snapshot.configVersion,
    currentVersion
  );

  // IMPORTANT: Since Meeting and Main have isolated IndexedDB instances, their version numbers
  // can diverge. Main Client is authoritative for config, so we accept the snapshot regardless
  // of version comparison. If the version is lower, it indicates Main's local counter is lower,
  // and we sync to that value (not a backwards-in-time update, just a synchronization point).
  if (snapshot.configVersion < currentVersion) {
    log.warn(
      '[applyConfigSnapshot] Version mismatch: incoming=%d is lower than current=%d. ' +
        'Accepting snapshot anyway (Main is authoritative). Version will be synchronized.',
      snapshot.configVersion,
      currentVersion
    );
  }

  log.debug(
    '[applyConfigSnapshot] ACCEPTED: applying config with version=%d, roster=%d, aliases=%d, profiles=%d, meetingScale=%s, clientScale=%s, filterDefaultsClosed=%s',
    snapshot.configVersion,
    snapshot.rosterPeople.length,
    snapshot.aliasMappings.length,
    snapshot.meetingProfiles.length,
    snapshot.meetingScale,
    snapshot.clientScale,
    snapshot.filterDefaultsClosed
  );

  // Check for orphaned profile references before clearing
  const existingProfiles = await db.meetingProfiles.toArray();
  const existingProfileIds = new Set(existingProfiles.map((p) => p.id));
  const incomingProfileIds = new Set(snapshot.meetingProfiles.map((p) => p.id));
  const deletedProfileIds = Array.from(existingProfileIds).filter(
    (id) => !incomingProfileIds.has(id)
  );

  if (deletedProfileIds.length > 0) {
    // Filter in JavaScript since 'isActive' is not an indexed field in Dexie
    const allSessions = await db.sessions.toArray();
    const activeSessions = allSessions.filter((s) => s.isActive);
    const orphanedSessions = activeSessions.filter((s) =>
      deletedProfileIds.includes(s.selectedProfileId ?? '')
    );
    if (orphanedSessions.length > 0) {
      log.warn(
        '[applyConfigSnapshot] %d profile(s) deleted: %s. %d active session(s) will be affected. Settings preserved, profile will show as deleted.',
        deletedProfileIds.length,
        deletedProfileIds.join(', '),
        orphanedSessions.length
      );
    }
  }

  await db.transaction(
    'rw',
    [...groupConfigTables(), db.aliasMappings],
    async () => {
      await db.rosterPeople.clear();
      await db.rosterGroups.clear();
      await db.aliasMappings.clear();
      await db.meetingProfiles.clear();
      if (snapshot.rosterPeople.length > 0) {
        await db.rosterPeople.bulkPut(snapshot.rosterPeople);
      }
      if (snapshot.aliasMappings.length > 0) {
        await db.aliasMappings.bulkPut(snapshot.aliasMappings);
      }
      if (snapshot.meetingProfiles.length > 0) {
        await db.meetingProfiles.bulkPut(
          sanitizeMeetingProfilesForFeatureGate(snapshot.meetingProfiles)
        );
      }
      await db.rosterGroups.bulkAdd(rosterGroups);
      await ensureRosterGroups(db);
      await db.appMeta.put({
        key: META_MEETING_SCALE_KEY,
        value: normalizeMeetingScale(
          snapshot.meetingScale ?? DEFAULT_MEETING_SCALE
        ),
        updatedAt: new Date().toISOString(),
      });
      await db.appMeta.put({
        key: META_CLIENT_SCALE_KEY,
        value: normalizeClientScale(
          snapshot.clientScale ?? DEFAULT_CLIENT_SCALE
        ),
        updatedAt: new Date().toISOString(),
      });
      await db.appMeta.put({
        key: META_FILTER_DEFAULTS_CLOSED_KEY,
        value: snapshot.filterDefaultsClosed,
        updatedAt: new Date().toISOString(),
      });
      await setConfigVersion(snapshot.configVersion);
      log.debug(
        '[applyConfigSnapshot] Transaction completed, version synchronized to %d',
        snapshot.configVersion
      );
    }
  );

  log.debug('[applyConfigSnapshot] Config snapshot applied successfully');
  return true;
}

export async function getPendingAliasMutationMessages(): Promise<
  AliasMutationMessage[]
> {
  const pending = await db.aliasMutationOutbox
    .filter((item) => item.status === 'pending' || item.status === 'submitted')
    .toArray();

  const submittedAt = new Date().toISOString();
  await Promise.all(
    pending.map((item) =>
      db.aliasMutationOutbox.update(item.mutationId, {
        status: 'submitted',
        submittedAt,
      })
    )
  );

  return pending.map((item) => ({
    mutationId: item.mutationId,
    op: item.op ?? 'upsert',
    zoomName: item.zoomName,
    personId: item.personId,
    notes: item.notes,
    baseConfigVersion: item.baseConfigVersion,
    createdAt: item.createdAt,
  }));
}

export async function applyAliasMutationSubmission(
  mutations: AliasMutationMessage[]
) {
  const results: Array<{
    mutationId: string;
    status: 'committed' | 'rejected';
    configVersionAfterCommit?: number;
    rejectionCode?: string;
  }> = [];

  for (const mutation of mutations) {
    const processed = await db.processedAliasMutations.get(mutation.mutationId);
    if (processed) {
      results.push({
        mutationId: mutation.mutationId,
        status: 'committed',
      });
      continue;
    }

    const [rosterPeople, aliasMappings] = await Promise.all([
      db.rosterPeople.toArray(),
      db.aliasMappings.toArray(),
    ]);
    const validation = validateAliasMutation({
      mutation,
      rosterPeople,
      aliasMappings,
    });

    if (!validation.ok) {
      const reviewItem: AliasMutationReviewItem = {
        mutationId: mutation.mutationId,
        sourceClient: 'meeting',
        op: mutation.op ?? 'upsert',
        zoomName: mutation.zoomName,
        personId: mutation.personId,
        notes: mutation.notes,
        baseConfigVersion: mutation.baseConfigVersion,
        submittedAt: mutation.createdAt,
        status: 'pending_review',
        rejectionCode: validation.rejectionCode,
      };
      await db.aliasMutationReviewItems.put(reviewItem);
      await db.processedAliasMutations.put({
        mutationId: mutation.mutationId,
        processedAt: new Date().toISOString(),
      });
      results.push({
        mutationId: mutation.mutationId,
        status: 'rejected',
        rejectionCode: validation.rejectionCode,
      });
      continue;
    }

    const op = mutation.op ?? 'upsert';
    if (op === 'upsert') {
      const normalizedName = normalizeName(mutation.zoomName);
      const existing = aliasMappings.find(
        (entry) => normalizeName(entry.zoomName) === normalizedName
      );
      await saveAliasMappingEntry({
        id: existing?.id,
        zoomName: mutation.zoomName,
        personId: mutation.personId!,
        notes: mutation.notes,
        lastUsedAt: new Date().toISOString(),
      });
    } else if (op === 'delete') {
      const normalizedName = normalizeName(mutation.zoomName);
      const existing = aliasMappings.filter(
        (entry) => normalizeName(entry.zoomName) === normalizedName
      );
      if (existing.length > 0) {
        await db.aliasMappings.bulkDelete(
          existing.map((entry) => entry.id).filter(Boolean) as number[]
        );
      }
    }

    const configVersionAfterCommit = await getConfigVersion();
    await db.processedAliasMutations.put({
      mutationId: mutation.mutationId,
      processedAt: new Date().toISOString(),
    });
    results.push({
      mutationId: mutation.mutationId,
      status: 'committed',
      configVersionAfterCommit,
    });
  }

  return results;
}

export async function applyAliasMutationResults(
  results: Array<{
    mutationId: string;
    status: 'committed' | 'rejected';
    rejectionCode?: string;
  }>
) {
  await Promise.all(
    results.map((result) =>
      db.aliasMutationOutbox.update(result.mutationId, {
        status: result.status,
        rejectionCode: result.rejectionCode,
        resolvedAt: new Date().toISOString(),
      })
    )
  );
}

export async function approveAliasMutationReview(args: {
  mutationId: string;
  op: AliasMutationOp;
  zoomName: string;
  personId?: number;
  notes?: string;
}) {
  if (args.op === 'upsert') {
    if (!args.personId) {
      throw new Error('缺少目标人员编号，无法批准别名新增。');
    }
    await saveAliasMappingEntry({
      zoomName: args.zoomName,
      personId: args.personId,
      notes: args.notes,
      lastUsedAt: new Date().toISOString(),
    });
  } else {
    const normalizedName = normalizeName(args.zoomName);
    const existing = (await db.aliasMappings.toArray()).filter(
      (entry) => normalizeName(entry.zoomName) === normalizedName
    );
    if (existing.length > 0) {
      await db.aliasMappings.bulkDelete(
        existing.map((entry) => entry.id).filter(Boolean) as number[]
      );
    }
  }

  await db.aliasMutationReviewItems.update(args.mutationId, {
    status: 'approved',
    reviewedAt: new Date().toISOString(),
    zoomName: args.zoomName,
    personId: args.personId,
    notes: args.notes?.trim() ?? '',
  });
}

export async function dismissAliasMutationReview(mutationId: string) {
  await db.aliasMutationReviewItems.update(mutationId, {
    status: 'dismissed',
    reviewedAt: new Date().toISOString(),
  });
}

export async function getPendingMeetingSessionsForSync(): Promise<
  SessionRecord[]
> {
  const [sessions, acks] = await Promise.all([
    db.sessions
      .filter((session) => session.recordSource === 'meeting_live')
      .toArray(),
    db.sessionSyncAcks.toArray(),
  ]);
  const ackMap = new Map(
    acks.map((ack) => [ack.originSessionKey, ack.ackedRevision])
  );

  return sessions.filter((session) => {
    const ackedRevision = ackMap.get(session.originSessionKey) ?? -1;
    return session.sessionRevision > ackedRevision;
  });
}

export async function applySessionUpsertsFromMeeting(
  sessions: SessionRecord[]
): Promise<{
  acked: SessionSyncAck[];
  cleanupEligible: SessionCleanupEligibleMessage[];
}> {
  const acked: SessionSyncAck[] = [];
  const cleanupEligible: SessionCleanupEligibleMessage[] = [];

  for (const incomingSession of sessions) {
    const existingSession = await db.sessions
      .where('originSessionKey')
      .equals(incomingSession.originSessionKey)
      .first();
    const policy = await getSessionPolicy(incomingSession.originSessionKey);

    if (
      !shouldApplySessionUpsert({
        policy,
        existingSession,
        incoming: { session: incomingSession },
      })
    ) {
      continue;
    }

    const sessionToStore: SessionRecord = {
      ...incomingSession,
      id: existingSession?.id,
      recordSource: existingSession?.recordSource ?? 'meeting_live',
      isActive: incomingSession.isActive,
    };
    await db.sessions.put(sessionToStore);
    const nextPolicy = await setSessionPolicy({
      originSessionKey: sessionToStore.originSessionKey,
      effectiveDisposition: 'accepted',
      lastAcceptedRevision: sessionToStore.sessionRevision,
    });
    const ack: SessionSyncAck = {
      originSessionKey: sessionToStore.originSessionKey,
      ackedRevision: sessionToStore.sessionRevision,
      cleanupEligibleRevision: sessionToStore.isActive
        ? undefined
        : sessionToStore.sessionRevision,
      updatedAt: new Date().toISOString(),
    };
    await db.sessionSyncAcks.put(ack);
    acked.push(ack);
    if (
      !sessionToStore.isActive &&
      nextPolicy.effectiveDisposition === 'accepted'
    ) {
      cleanupEligible.push({
        originSessionKey: sessionToStore.originSessionKey,
        ackedRevision: sessionToStore.sessionRevision,
      });
    }
  }

  return { acked, cleanupEligible };
}

export async function applySessionAcks(acks: SessionAckMessage[]) {
  await Promise.all(
    acks.map(async (ack) => {
      await db.sessionSyncAcks.put({
        originSessionKey: ack.originSessionKey,
        ackedRevision: ack.ackedRevision,
        updatedAt: new Date().toISOString(),
      });
      const session = await db.sessions
        .where('originSessionKey')
        .equals(ack.originSessionKey)
        .first();
      if (
        session &&
        session.recordSource === 'meeting_live' &&
        session.sessionRevision <= ack.ackedRevision
      ) {
        await db.sessions.update(session.id!, {
          lastSubmittedAt: new Date().toISOString(),
        });
      }
    })
  );
}

export async function pruneCleanupEligibleSessions(
  entries: SessionCleanupEligibleMessage[]
) {
  for (const entry of entries) {
    const session = await db.sessions
      .where('originSessionKey')
      .equals(entry.originSessionKey)
      .first();
    if (!session) {
      continue;
    }
    if (isCleanupEligible({ session, ack: entry })) {
      await db.sessions.delete(session.id!);
    }
  }
}

export async function uploadAndImportAllAppData(file: File): Promise<{
  sessions: number;
  rosterPeople: number;
  aliasMappings: number;
  attendanceProfiles: number;
  appMeta: number;
}> {
  const text = await readTextFile(file);
  return importAllAppData(text);
}

export async function commitAppDataRestore(
  commitPlan: BackupRestoreCommitPlan
): Promise<{
  sessions: number;
  sessionPolicies: number;
  rosterPeople: number;
  rosterGroups: number;
  aliasMappings: number;
  attendanceProfiles: number;
  aliasMutationReviewItems: number;
  processedAliasMutations: number;
  appMeta: number;
}> {
  if (commitPlan.kind !== 'full-backup') {
    throw new Error('Invalid backup restore commit plan.');
  }

  return restoreAppDataBackup(commitPlan.backup);
}

/**
 * Delete a single session by ID.
 * Tracks the deleted session ID to prevent it from coming back via sync.
 */
export async function deleteSessionById(sessionId: number): Promise<void> {
  const session = await db.sessions.get(sessionId);
  if (!session) {
    console.error('[repository] Session not found:', sessionId);
    throw new Error(`Session ${sessionId} not found`);
  }

  if (shouldBlockSessionDelete(session)) {
    throw new Error('当前会议仍在进行中，不能删除。');
  }

  await setSessionPolicy({
    originSessionKey: session.originSessionKey,
    effectiveDisposition: 'suppressed',
    lastAcceptedRevision: session.sessionRevision,
    blockedReason: 'deleted_in_main',
  });
  await db.sessions.delete(sessionId);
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

  const sessionIds = completedSessions
    .map((s) => s.id)
    .filter((id): id is number => id !== undefined);
  return deleteSessionsByIds(sessionIds);
}
