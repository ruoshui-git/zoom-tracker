import { DateTime } from 'luxon';
import type {
  LiveStatus,
  MatchStatus,
  ParticipantLocation,
  SessionMode,
} from './models';

const liveStatusLabels: Record<LiveStatus, string> = {
  present: '在会中',
  missing: '缺席',
  late: '迟到',
  leftEarly: '早退/离开',
  returnedAfterLongAbsence: '久离后返回',
  guest: '来宾',
  unmatched: '未匹配',
};

const matchStatusLabels: Record<MatchStatus, string> = {
  'not-applicable': '不适用',
  matched: '已匹配',
  unmatched: '未匹配',
  ambiguous: '候选过多',
  guest: '来宾',
  split: '多人共用',
};

const participantLocationLabels: Record<ParticipantLocation, string> = {
  meeting: '会议中',
  'waiting-room': '等候室',
};

const sessionModeLabels: Record<SessionMode, string> = {
  generic: '通用模式',
  roster: '花名册模式',
};

export function getLiveStatusLabel(value: LiveStatus | string) {
  return liveStatusLabels[value as LiveStatus] ?? value;
}

export function getMatchStatusLabel(value: MatchStatus) {
  return matchStatusLabels[value] ?? value;
}

export function getParticipantLocationLabel(value?: ParticipantLocation) {
  return value ? participantLocationLabels[value] : '';
}

export function getSessionModeLabel(value: SessionMode) {
  return sessionModeLabels[value] ?? value;
}

export function formatDateTimeForExport(value?: string) {
  if (!value) {
    return '';
  }
  return DateTime.fromISO(value).toFormat('yyyy-LL-dd HH:mm:ss');
}
