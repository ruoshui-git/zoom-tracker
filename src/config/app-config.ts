export const APP_CONFIG = {
  featureSet: 'mvp',
  // Auto-start recording when meeting session begins (for testing/mock data collection)
  autoStartRecording: import.meta.env.VITE_AUTO_START_RECORDING === 'true',
} as const;

export const isMvpMode = APP_CONFIG.featureSet === 'mvp';
export const showArchiveAnalytics = !isMvpMode;
export const showMeetingOperations = !isMvpMode;
export const enableProfileSpecialParticipants = !isMvpMode;
export const enableProfileBlacklist = !isMvpMode;
