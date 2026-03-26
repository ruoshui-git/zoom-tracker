export const APP_CONFIG = {
  featureSet: 'mvp',
} as const;

export const isMvpMode = APP_CONFIG.featureSet === 'mvp';
export const showArchiveAnalytics = !isMvpMode;
export const showMeetingOperations = !isMvpMode;
export const enableProfileSpecialParticipants = !isMvpMode;
export const enableProfileBlacklist = !isMvpMode;
