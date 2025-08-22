// 🔥 REMOVED: ActivityTimer service - consolidated to single timer source in MainAppScreen
// This service was causing double ticking conflicts with the main timer implementation.
// All timer functionality is now handled directly in MainAppScreen with proper validation.

// Note: This file is kept for backward compatibility but the service is no longer used.
// The MainAppScreen now uses a single timer source with proper time validation and formatting.

export const activityTimerService = {
  // Stub methods for backward compatibility
  startTimer: () => console.warn('ActivityTimer service is deprecated - use MainAppScreen timer'),
  stopTimer: () => console.warn('ActivityTimer service is deprecated - use MainAppScreen timer'),
  getElapsed: () => 0,
  getActivityTime: () => 0,
  refreshActivityTime: async () => {},
  isRefreshing: false,
};

export const useActivityTimer = () => {
  console.warn('useActivityTimer hook is deprecated - use MainAppScreen timer state');
  return { time: 0, isRefreshing: false };
};
