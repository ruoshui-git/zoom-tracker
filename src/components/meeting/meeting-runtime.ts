import { zoomSdkWrapper as zoomSdk } from '../../lib/zoom-sdk-wrapper';
import { randomSuffix } from '../../lib/random-id';
import { get } from 'svelte/store';
import {
  enableProfileBlacklist,
  enableProfileSpecialParticipants,
} from '../../config/app-config';
import { toast } from '../../stores/toast';
import { pickText, uiLanguage } from '../../lib/i18n-core';
import type {
  MeetingProfile,
  SessionEvent,
  SessionMode,
  SessionRecord,
  ZoomParticipantRecord,
} from '../../lib/models';
import { buildPinyin } from '../../lib/name-utils';
import {
  captureManualSnapshot,
  captureRaiseHandList,
  clearSessionReconciliation,
  keepSessionParticipantNameChange,
  finalizeSession,
  markSessionParticipantAsGuest,
  matchSessionParticipant,
  replaceLatestRoster,
  setSessionMode,
  setSessionProfile,
  splitSessionParticipant,
  startNewSession,
} from '../../lib/repository';
import { DateTime } from 'luxon';
import { createAppDebugLogger } from '../../lib/debug-log';

const log = createAppDebugLogger('meeting-runtime');

type MeetingRuntimeContext = {
  getCurrentSessionId: () => number | null;
  getActiveSession: () => SessionRecord | undefined;
  getMeetingProfiles: () => MeetingProfile[];
  getCurrentParticipants: () => Promise<ZoomParticipantRecord[]>;
  refreshAttendanceRoster?: () => Promise<ZoomParticipantRecord[] | undefined>;
  getCurrentUserUUID: () => Promise<string | null>;
  hasRosterLoaded: () => boolean;
  flushPendingEvents: () => Promise<void>;
  onSessionEnded: () => void;
};

let runtimeContext: MeetingRuntimeContext | null = null;

function t(zh: string, en: string) {
  return pickText(get(uiLanguage), zh, en);
}

function requireRuntime() {
  if (!runtimeContext) {
    throw new Error('Meeting runtime is not ready yet.');
  }

  return runtimeContext;
}

function requireSessionId() {
  const runtime = requireRuntime();
  const sessionId = runtime.getCurrentSessionId();
  if (!sessionId) {
    throw new Error(
      t('当前还没有正在进行的考勤记录。', 'No active attendance record found.')
    );
  }

  return sessionId;
}

function getCurrentProfile(session?: SessionRecord) {
  const runtime = requireRuntime();
  if (!session?.selectedProfileId) {
    return undefined;
  }

  return runtime
    .getMeetingProfiles()
    .find((profile) => profile.id === session.selectedProfileId);
}

function getActionableParticipants(args: {
  participants: ZoomParticipantRecord[];
  specialNames?: string[];
  blacklist?: string[];
  currentUserUUID?: string | null;
}) {
  const specialNames = args.specialNames ?? [];
  const blacklist = args.blacklist ?? [];
  return args.participants.filter((participant) => {
    const isSpecial = specialNames.some((name) =>
      participant.screenName.includes(name)
    );
    const isBlacklisted = blacklist.some((name) =>
      participant.screenName.includes(name)
    );
    const isMyself =
      Boolean(args.currentUserUUID) &&
      participant.participantUUID === args.currentUserUUID;
    return (
      !isSpecial &&
      !isBlacklisted &&
      !isMyself &&
      participant.location === 'meeting'
    );
  });
}

export function registerMeetingRuntime(context: MeetingRuntimeContext) {
  runtimeContext = context;
}

export function clearMeetingRuntime() {
  runtimeContext = null;
}

export function mapMeetingParticipant(
  participant: {
    participantUUID?: string;
    screenName?: string;
    role?: string;
  },
  location: ZoomParticipantRecord['location']
): ZoomParticipantRecord {
  const screenName =
    participant.screenName?.trim() || t('未命名用户', 'Unnamed User');
  return {
    participantUUID:
      participant.participantUUID?.trim() ||
      `${location}-${screenName}-${randomSuffix(6)}`,
    screenName,
    screenNamePinyin: buildPinyin(screenName),
    role: participant.role ?? '',
    location,
  };
}

export function sortMeetingParticipants(
  left: ZoomParticipantRecord,
  right: ZoomParticipantRecord
) {
  if (left.location !== right.location) {
    return left.location === 'meeting' ? -1 : 1;
  }

  return left.screenNamePinyin.localeCompare(right.screenNamePinyin, 'zh-CN');
}

export async function getCurrentMeetingParticipants(allowWaitingRoomFailure = false): Promise<
  ZoomParticipantRecord[]
> {
  const [meetingParticipants, waitingRoomParticipants] = await Promise.all([
    zoomSdk.getMeetingParticipants(),
    zoomSdk.getWaitingRoomParticipants().catch((error) => {
      if (!allowWaitingRoomFailure) throw error;
      return { participants: [] };
    }),
  ]);

  return meetingParticipants.participants
    .map((participant) => mapMeetingParticipant(participant, 'meeting'))
    .concat(
      waitingRoomParticipants.participants.map((participant) =>
        mapMeetingParticipant(participant, 'waiting-room')
      )
    )
    .sort(sortMeetingParticipants);
}

export async function getCurrentMeetingUserUUID(): Promise<string | null> {
  try {
    const userContext = await zoomSdk.getUserContext();
    return userContext.participantUUID || null;
  } catch (error) {
    console.error('Failed to get current user UUID:', error);
    return null;
  }
}

export async function refreshLatestRosterAction() {
  const runtime = requireRuntime();
  const sessionId = requireSessionId();

  zoomSdk.recordUserAction('refresh_latest_roster', {
    sessionId,
  });
  let participants: ZoomParticipantRecord[] | undefined;
  if (runtime.refreshAttendanceRoster) {
    participants = await runtime.refreshAttendanceRoster();
    if (!participants) throw new Error(t('暂时无法刷新名单。', 'The roster could not be refreshed.'));
  } else {
    await runtime.flushPendingEvents();
    participants = await runtime.getCurrentParticipants();
    await replaceLatestRoster(sessionId, participants);
  }
  await checkAndHandleBlacklistAction();

  toast.success(
    t(
      '已刷新当前名单，共 {count} 人。',
      'Roster refreshed with {count} participants.'
    ).replace('{count}', participants.length.toString())
  );
}

export async function takeManualSnapshotAction() {
  const runtime = requireRuntime();
  const sessionId = requireSessionId();

  zoomSdk.recordUserAction('take_manual_snapshot', {
    sessionId,
  });
  await runtime.flushPendingEvents();
  const participants = await runtime.getCurrentParticipants();
  const snapshot = await captureManualSnapshot(sessionId, participants);

  toast.success(
    t(
      '已记录手动考勤名单：{timestamp}，共 {count} 人。',
      'Manual snapshot recorded: {timestamp}, {count} participants.'
    )
      .replace(
        '{timestamp}',
        DateTime.fromISO(snapshot.timestamp).toFormat('yyyy-MM-dd HH:mm:ss')
      )
      .replace('{count}', snapshot.participants.length.toString())
  );
}

export async function changeModeAction(mode: SessionMode) {
  const runtime = requireRuntime();
  const sessionId = requireSessionId();

  zoomSdk.recordUserAction('change_session_mode', {
    sessionId,
    mode,
  });
  if (mode === 'roster' && !runtime.hasRosterLoaded()) {
    throw new Error(
      t(
        '当前尚未导入花名册，不能切换到花名册模式。',
        'Roster not loaded yet, cannot switch to roster mode.'
      )
    );
  }

  await setSessionMode(sessionId, mode);
  toast.success(
    mode === 'roster'
      ? t('已切换到花名册模式。', 'Switched to roster mode.')
      : t('已切换到通用模式。', 'Switched to generic mode.')
  );
}

export async function changeProfileAction(profileId: string) {
  const sessionId = requireSessionId();
  zoomSdk.recordUserAction('change_session_profile', {
    sessionId,
    profileId,
  });
  await setSessionProfile(sessionId, profileId || undefined);
  toast.success(
    profileId
      ? t('已更新考勤配置。', 'Attendance profile updated.')
      : t('已清除考勤配置。', 'Attendance profile cleared.')
  );
}

export async function matchSessionParticipantAction(
  sessionParticipantId: string,
  personId: number
) {
  const sessionId = requireSessionId();
  await matchSessionParticipant({
    sessionId,
    sessionParticipantId,
    personId,
  });
}

export async function markSessionParticipantAsGuestAction(
  sessionParticipantId: string
) {
  const sessionId = requireSessionId();
  await markSessionParticipantAsGuest({
    sessionId,
    sessionParticipantId,
  });
}

export async function clearSessionReconciliationAction(
  sessionParticipantId: string
) {
  const sessionId = requireSessionId();
  await clearSessionReconciliation({
    sessionId,
    sessionParticipantId,
  });
}

export async function keepSessionParticipantNameChangeAction(
  sessionParticipantId: string
) {
  const sessionId = requireSessionId();
  await keepSessionParticipantNameChange({
    sessionId,
    sessionParticipantId,
  });
}

export async function splitSessionParticipantAction(
  sessionParticipantId: string,
  personIds: number[]
) {
  const sessionId = requireSessionId();
  await splitSessionParticipant({
    sessionId,
    sessionParticipantId,
    personIds,
  });
}

export async function captureRaiseHandListAction() {
  const runtime = requireRuntime();
  const sessionId = requireSessionId();
  const session = runtime.getActiveSession();

  await captureRaiseHandList(sessionId, session?.raiseHandEntries ?? []);
  toast.success(t('已捕捉举手记录。', 'Raise hand records captured.'));
}

export async function checkAndHandleBlacklistAction() {
  if (!enableProfileBlacklist) {
    return 0;
  }

  const runtime = requireRuntime();
  const session = runtime.getActiveSession();
  const profile = getCurrentProfile(session);
  const blacklist = profile?.blacklist || [];
  if (blacklist.length === 0) {
    return 0;
  }

  const myUUID = await runtime.getCurrentUserUUID();
  let movedCount = 0;
  for (const participant of session?.latestRoster ?? []) {
    const isBlacklisted = blacklist.some((name) =>
      participant.screenName.includes(name)
    );
    const isMyself = Boolean(myUUID) && participant.participantUUID === myUUID;

    if (isBlacklisted && !isMyself && participant.location === 'meeting') {
      try {
        await zoomSdk.putParticipantToWaitingRoom({
          participantUUID: participant.participantUUID,
        });
        movedCount += 1;
      } catch (error) {
        console.error(
          `Failed to handle blacklisted participant ${participant.screenName}:`,
          error
        );
      }
    }
  }

  return movedCount;
}

export async function muteAllExceptSpecialParticipantsAction() {
  if (!enableProfileSpecialParticipants) {
    toast.info(
      t(
        '此功能在当前版本暂不可用。',
        'This feature is not available in the current version.'
      )
    );
    return;
  }

  const runtime = requireRuntime();
  const session = runtime.getActiveSession();
  const profile = getCurrentProfile(session);
  const participants = session?.latestRoster || [];
  const myUUID = await runtime.getCurrentUserUUID();

  const participantUUIDs = getActionableParticipants({
    participants,
    specialNames: profile?.specialParticipants,
    blacklist: profile?.blacklist,
    currentUserUUID: myUUID,
  }).map((participant) => participant.participantUUID);

  if (participantUUIDs.length > 0) {
    await zoomSdk.toggleParticipantMediaAudio({
      participantUUIDs,
      audio: false,
    });
  }

  toast.success(t('已静音所有普通参与者。', 'Muted all regular participants.'));
}

export async function requestVideoExceptSpecialParticipantsAction() {
  if (!enableProfileSpecialParticipants) {
    toast.info(
      t(
        '此功能在当前版本暂不可用。',
        'This feature is not available in the current version.'
      )
    );
    return;
  }

  const runtime = requireRuntime();
  const session = runtime.getActiveSession();
  const profile = getCurrentProfile(session);
  const participants = session?.latestRoster || [];
  const myUUID = await runtime.getCurrentUserUUID();

  const participantUUIDs = getActionableParticipants({
    participants,
    specialNames: profile?.specialParticipants,
    blacklist: profile?.blacklist,
    currentUserUUID: myUUID,
  }).map((participant) => participant.participantUUID);

  if (participantUUIDs.length > 0) {
    await zoomSdk.toggleParticipantMediaVideo({
      participantUUIDs,
      video: true,
    });
  }

  toast.success(
    t(
      '已请求所有普通参与者开启视频。',
      'Requested video from all regular participants.'
    )
  );
}

export async function moveBlacklistToWaitingRoomAction() {
  if (!enableProfileBlacklist) {
    toast.info(
      t(
        '此功能在当前版本暂不可用。',
        'This feature is not available in the current version.'
      )
    );
    return;
  }

  const runtime = requireRuntime();
  const session = runtime.getActiveSession();
  const profile = getCurrentProfile(session);
  const blacklist = profile?.blacklist || [];
  const myUUID = await runtime.getCurrentUserUUID();
  let movedCount = 0;

  for (const participant of session?.latestRoster || []) {
    const isBlacklisted = blacklist.some((name) =>
      participant.screenName.includes(name)
    );
    const isMyself = Boolean(myUUID) && participant.participantUUID === myUUID;
    if (isBlacklisted && !isMyself && participant.location === 'meeting') {
      try {
        await zoomSdk.putParticipantToWaitingRoom({
          participantUUID: participant.participantUUID,
        });
        movedCount += 1;
      } catch (error) {
        console.error(
          `Failed to move blacklisted ${participant.screenName} to waiting room:`,
          error
        );
      }
    }
  }

  toast.success(
    movedCount > 0
      ? t(
          '已将黑名单人员移入等候室。',
          'Blacklisted participants moved to waiting room.'
        )
      : t(
          '当前没有可处理的黑名单人员。',
          'No blacklisted participants to process.'
        )
  );
}

export async function removeBlacklistAction() {
  if (!enableProfileBlacklist) {
    toast.info(
      t(
        '此功能在当前版本暂不可用。',
        'This feature is not available in the current version.'
      )
    );
    return;
  }

  const runtime = requireRuntime();
  const session = runtime.getActiveSession();
  const profile = getCurrentProfile(session);
  const blacklist = profile?.blacklist || [];
  const myUUID = await runtime.getCurrentUserUUID();
  let removedCount = 0;

  for (const participant of session?.latestRoster || []) {
    const isBlacklisted = blacklist.some((name) =>
      participant.screenName.includes(name)
    );
    const isMyself = Boolean(myUUID) && participant.participantUUID === myUUID;
    if (isBlacklisted && !isMyself && participant.location === 'meeting') {
      try {
        await zoomSdk.removeParticipant({
          participantUUID: participant.participantUUID,
        });
        removedCount += 1;
      } catch (error) {
        console.error(
          `Failed to remove blacklisted ${participant.screenName} from meeting:`,
          error
        );
      }
    }
  }

  toast.success(
    removedCount > 0
      ? t(
          '已将黑名单人员移除会议。',
          'Blacklisted participants removed from meeting.'
        )
      : t(
          '当前没有可处理的黑名单人员。',
          'No blacklisted participants to process.'
        )
  );
}

export function getShortParticipantSuffix(participantUUID: string) {
  const compact = participantUUID.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
  return compact.slice(-4) || participantUUID.slice(-4).toLowerCase();
}

export function formatDuplicateAwareZoomName(args: {
  zoomName: string;
  participantUUID?: string;
  duplicateCount: number;
  zoomNames?: string[];
}) {
  if (args.duplicateCount > 1 && args.participantUUID) {
    return `${args.zoomName} · ${getShortParticipantSuffix(args.participantUUID)}`;
  }

  return args.zoomNames?.join(' / ') || args.zoomName;
}

export function getCurrentProfileForSession(
  session: SessionRecord | undefined,
  profiles: MeetingProfile[]
) {
  if (!session?.selectedProfileId) {
    return undefined;
  }

  return profiles.find((profile) => profile.id === session.selectedProfileId);
}

/**
 * Stop the current active session.
 * Finalizes it locally and returns the finalized session for syncing.
 */
export async function stopSessionAction() {
  const runtime = requireRuntime();
  const sessionId = requireSessionId();
  const session = runtime.getActiveSession();

  if (!session) {
    throw new Error(
      t('当前还没有正在进行的考勤记录。', 'No active attendance record found.')
    );
  }

  if (!session.isActive) {
    throw new Error(t('考勤记录已停止。', 'Attendance record is not active.'));
  }

  zoomSdk.recordUserAction('stop_session', {
    sessionId,
    originSessionKey: session.originSessionKey,
  });
  // Flush any pending events before finalizing
  await runtime.flushPendingEvents();

  // Finalize the session
  const finalized = await finalizeSession(sessionId);

  log.debug('[meeting-runtime] Session stopped:', {
    sessionId,
    originSessionKey: finalized.originSessionKey,
    endedAt: finalized.endedAt,
    needsExport: finalized.needsExport,
  });

  return finalized;
}

/**
 * Start a new session.
 * This is used when the user manually starts recording after stopping.
 */
export async function startSessionAction() {
  const runtime = requireRuntime();

  // Get fresh meeting metadata
  const [meetingContextResult, meetingUuidResult] = await Promise.allSettled([
    zoomSdk.getMeetingContext(),
    zoomSdk.getMeetingUUID(),
  ]);

  const meetingContext = (
    meetingContextResult.status === 'fulfilled'
      ? meetingContextResult.value
      : {}
  ) as {
    meetingID?: string;
    meetingId?: string;
    meetingNumber?: string;
    meetingTopic?: string;
    meetingName?: string;
    topic?: string;
  };

  const parentUUID = meetingUuidResult.status === 'fulfilled'
    ? meetingUuidResult.value.parentUUID : undefined;
  const meetingUUID =
    meetingUuidResult.status === 'fulfilled'
      ? String(meetingUuidResult.value?.meetingUUID ?? '')
      : '';

  const metadata = {
    meetingUUID: parentUUID || meetingUUID || undefined,
    meetingId:
      String(
        meetingContext.meetingID ??
          meetingContext.meetingId ??
          meetingContext.meetingNumber ??
          ''
      ) || undefined,
    meetingTopic:
      String(
        meetingContext.meetingTopic ??
          meetingContext.meetingName ??
          meetingContext.topic ??
          ''
      ) || undefined,
  };
  const referenceTime =
    zoomSdk.getReplayReferenceTime?.() ?? new Date().toISOString();

  zoomSdk.recordUserAction('start_session', {
    metadata,
  });

  // Get current participants
  const participants = parentUUID
    ? (await getCurrentMeetingParticipants(true)).map((person) =>
        person.location === 'meeting' ? { ...person, location: 'breakout-room' as const } : person)
    : await runtime.getCurrentParticipants();

  // Start new session
  const session = await startNewSession({
    ...metadata,
    startedAt: referenceTime,
  });

  log.debug('[meeting-runtime] New session started:', {
    sessionId: session.id,
    originSessionKey: session.originSessionKey,
  });

  // Auto-select roster mode if roster is loaded
  if (runtime.hasRosterLoaded()) {
    await setSessionMode(Number(session.id), 'roster');
  }

  // Seed initial participant events
  const timestamp = referenceTime;
  const initialEvents = participants.map((participant) => ({
    id: `initial-${participant.participantUUID}-${timestamp}-${randomSuffix(6)}`,
    timestamp,
    type:
      participant.location !== 'waiting-room'
        ? ('joinedBefore' as const)
        : ('waitingRoomJoinedBefore' as const),
    participant,
  }));

  if (initialEvents.length > 0) {
    const { appendSessionEvents } = await import('../../lib/repository');
    await appendSessionEvents({
      sessionId: Number(session.id),
      events: initialEvents,
      latestRoster: participants,
    });
  } else {
    await replaceLatestRoster(Number(session.id), participants);
  }

  return session;
}
