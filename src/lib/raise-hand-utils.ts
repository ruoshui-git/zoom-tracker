import type { RaiseHandEntry, ZoomParticipantRecord } from './models';

export function hasActiveRaisedHand(
  raiseHandEntries: RaiseHandEntry[],
  participantUUID: string
): boolean {
  let isActive = false;

  for (const entry of raiseHandEntries) {
    if (entry.participantUUID !== participantUUID) {
      continue;
    }

    if (entry.action === 'raise') {
      isActive = true;
    } else if (entry.action === 'lower') {
      isActive = false;
    }
  }

  return isActive;
}

export function resolveRaiseHandParticipantName(args: {
  participantUUID: string;
  raiseHandEntries: RaiseHandEntry[];
  participants?: ZoomParticipantRecord[];
  fallback?: string;
}): string {
  const {
    participantUUID,
    raiseHandEntries,
    participants = [],
    fallback = 'Unknown',
  } = args;

  const currentParticipant = participants.find(
    (participant) => participant.participantUUID === participantUUID
  );
  if (currentParticipant?.screenName?.trim()) {
    return currentParticipant.screenName;
  }

  for (let index = raiseHandEntries.length - 1; index >= 0; index -= 1) {
    const entry = raiseHandEntries[index];
    if (entry.participantUUID !== participantUUID) {
      continue;
    }

    if (entry.screenName?.trim()) {
      return entry.screenName;
    }
  }

  return fallback;
}
