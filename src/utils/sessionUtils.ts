import AsyncStorage from '@react-native-async-storage/async-storage';
import { secureTokenStorage } from './secureStorage';
import { getSharedTimerService } from '@/services/SharedTimer';
import { getIndoorNavigationService } from '@/services/IndoorNavigationService';

/**
 * Session management utilities for logout and refresh operations
 */

// 🔥 FIXED: All AsyncStorage keys that need to be cleared on logout
const ASYNC_STORAGE_KEYS = [
  'auth_token',
  'auth_user',
] as const;

/**
 * 🔥 CENTRALIZED LOGOUT UTILITY - Single source of truth
 * Complete session clearing utility - used for logout
 * Sequence: POST /auth/logout → stop tracking → stop timer → clear storage → reset Redux
 */
export const clearSession = async (): Promise<void> => {
  try {
    if (__DEV__) console.log('🔍 [DEV] Clearing complete session...');
    
    // 🔥 STEP 1: Stop indoor navigation tracking
    try {
      const indoorNavService = getIndoorNavigationService();
      await indoorNavService.stopTracking();
      if (__DEV__) console.log('🔍 [DEV] Indoor navigation tracking stopped');
    } catch (error) {
      if (__DEV__) console.error('🔍 [DEV] Error stopping indoor navigation:', error);
    }
    
    // 🔥 STEP 2: Stop shared workday timer and clear in-memory workday state
    const sharedTimerService = getSharedTimerService();
    sharedTimerService.hardReset();
    if (__DEV__) console.log('🔍 [DEV] Shared workday timer stopped and reset');
    
    // 🔥 STEP 3: Clear AsyncStorage/session keys (token, user, flags)
    await secureTokenStorage.clearTokens();
    if (__DEV__) console.log('🔍 [DEV] Secure tokens cleared');
    
    // 🔥 STEP 4: Clear AsyncStorage keys
    await AsyncStorage.multiRemove([...ASYNC_STORAGE_KEYS]);
    if (__DEV__) console.log('🔍 [DEV] AsyncStorage session keys cleared');
    
    if (__DEV__) console.log('🔍 [DEV] Complete session cleared successfully');
  } catch (error) {
    if (__DEV__) console.error('🔍 [DEV] Error clearing session:', error);
    throw error;
  }
};

/**
 * Hard refresh utility - clears caches but keeps tokens
 * Used for "Refresh App" functionality
 */
export const hardRefresh = async (): Promise<void> => {
  try {
    if (__DEV__) console.log('🔍 [DEV] Performing hard refresh...');
    
    // Note: Background tracking service removed
    
    // Clear cache-related AsyncStorage keys but keep tokens
    const cacheKeys = [
      'auth_user', // Re-fetch user profile
      // Note: tracking_enabled and tokens are preserved
    ];
    
    await AsyncStorage.multiRemove(cacheKeys);
    if (__DEV__) console.log('🔍 [DEV] Cache keys cleared, tokens preserved');
    
    if (__DEV__) console.log('🔍 [DEV] Hard refresh completed successfully');
  } catch (error) {
    if (__DEV__) console.error('🔍 [DEV] Error during hard refresh:', error);
    throw error;
  }
};

// Tracking functions removed with BackgroundTracking service
