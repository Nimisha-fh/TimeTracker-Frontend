import Config from 'react-native-config';

// Environment configuration with fallback defaults
export const API_BASE_URL = Config.API_BASE_URL || 'http://localhost:8000';
export const TZ_DEFAULT = Config.TZ_DEFAULT || 'Europe/Berlin';

// Development configuration
export const DEBUG_MODE = __DEV__;

// Export for backward compatibility
export default {
  API_BASE_URL,
  TZ_DEFAULT,
  DEBUG_MODE,
};

