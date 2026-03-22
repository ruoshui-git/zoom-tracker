import { DateTime } from 'luxon';
import type {
  LiveStatus,
  MatchStatus,
  ParticipantLocation,
  SessionMode,
} from './models';
import { get, type Readable } from 'svelte/store';
import { pickText, uiLanguage, type UiLanguage } from './i18n';

const liveStatusLabels: Record<LiveStatus, { zh: string; en: string }> = {
  present: { zh: '在会中', en: 'Present' },
  missing: { zh: '缺席', en: 'Missing' },
  late: { zh: '迟到', en: 'Late' },
  leftEarly: { zh: '早退/离开', en: 'Left Early / Away' },
  returnedAfterLongAbsence: { zh: '久离后返回', en: 'Returned After Long Absence' },
  guest: { zh: '来宾', en: 'Guest' },
  unmatched: { zh: '未匹配', en: 'Unmatched' },
};

const matchStatusLabels: Record<MatchStatus, { zh: string; en: string }> = {
  'not-applicable': { zh: '不适用', en: 'Not Applicable' },
  matched: { zh: '已匹配', en: 'Matched' },
  unmatched: { zh: '未匹配', en: 'Unmatched' },
  ambiguous: { zh: '候选过多', en: 'Too Many Candidates' },
  guest: { zh: '来宾', en: 'Guest' },
  split: { zh: '多人共用', en: 'Shared Account Split' },
};

const participantLocationLabels: Record<ParticipantLocation, { zh: string; en: string }> = {
  meeting: { zh: '会议中', en: 'In Meeting' },
  'waiting-room': { zh: '等候室', en: 'Waiting Room' },
};

const sessionModeLabels: Record<SessionMode, { zh: string; en: string }> = {
  generic: { zh: '通用模式', en: 'Generic Mode' },
  roster: { zh: '花名册模式', en: 'Roster Mode' },
};

function resolveLanguage(language?: UiLanguage | Readable<UiLanguage>) {
  if (!language) {
    return get(uiLanguage);
  }

  return typeof language === 'string' ? language : get(language);
}

export function getLiveStatusLabel(
  value: LiveStatus | string,
  language?: UiLanguage | Readable<UiLanguage>
) {
  const label = liveStatusLabels[value as LiveStatus];
  return label ? pickText(resolveLanguage(language), label.zh, label.en) : value;
}

export function getMatchStatusLabel(
  value: MatchStatus,
  language?: UiLanguage | Readable<UiLanguage>
) {
  const label = matchStatusLabels[value];
  return label ? pickText(resolveLanguage(language), label.zh, label.en) : value;
}

export function getParticipantLocationLabel(
  value?: ParticipantLocation,
  language?: UiLanguage | Readable<UiLanguage>
) {
  if (!value) {
    return '';
  }

  const label = participantLocationLabels[value];
  return label ? pickText(resolveLanguage(language), label.zh, label.en) : value;
}

export function getSessionModeLabel(
  value: SessionMode,
  language?: UiLanguage | Readable<UiLanguage>
) {
  const label = sessionModeLabels[value];
  return label ? pickText(resolveLanguage(language), label.zh, label.en) : value;
}

export function formatDateTimeForExport(value?: string) {
  if (!value) {
    return '';
  }
  return DateTime.fromISO(value).toFormat('yyyy-LL-dd HH:mm:ss');
}
