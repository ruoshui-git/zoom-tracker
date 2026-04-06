import {
  enableProfileBlacklist,
  enableProfileSpecialParticipants,
} from '../config/app-config';
import type { MeetingProfile } from './models';

export function sanitizeMeetingProfileForFeatureGate(
  profile: MeetingProfile
): MeetingProfile {
  return {
    ...profile,
    specialParticipants: enableProfileSpecialParticipants
      ? [...(profile.specialParticipants ?? [])]
      : [],
    blacklist: enableProfileBlacklist ? [...(profile.blacklist ?? [])] : [],
    groupSortOrder: profile.groupSortOrder ? [...profile.groupSortOrder] : [],
  };
}

export function sanitizeMeetingProfilesForFeatureGate(
  profiles: MeetingProfile[]
): MeetingProfile[] {
  return profiles.map((profile) =>
    sanitizeMeetingProfileForFeatureGate(profile)
  );
}
