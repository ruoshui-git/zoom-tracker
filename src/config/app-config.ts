export const APP_CONFIG = {
  featureSet: 'mvp',
  // Auto-start recording when meeting session begins (for testing/mock data collection)
  autoStartRecording: import.meta.env.VITE_AUTO_START_RECORDING === 'true',
  displayDesignDemo: import.meta.env.VITE_DISPLAY_DESIGN_DEMO === 'true',
} as const;

export const APP_DISPLAY_NAME = {
  zh: '出勤助手',
  en: 'AttendFlow',
  enShort: 'Attend',
  zhShort: '出勤',
} as const;

export const isMvpMode = APP_CONFIG.featureSet === 'mvp';
export const showDesignSystem = APP_CONFIG.displayDesignDemo;
export const showArchiveAnalytics = !isMvpMode;
export const showMeetingOperations = !isMvpMode;
export const enableProfileSpecialParticipants = !isMvpMode;
export const enableProfileBlacklist = !isMvpMode;
