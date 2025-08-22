// API Configuration
export const API_BASE_URL = 'http://localhost:8000';
export const TZ_DEFAULT = 'Europe/Berlin';

// Google Maps Configuration
export const GOOGLE_MAPS_API_KEY = "YOUR_GOOGLE_MAPS_API_KEY_HERE"; // Replace with your actual API key

// Location tracking configuration
export const LOCATION_CONFIG = {
  accuracy: "high" as const,
  timeInterval: 5000, // 5 seconds
  distanceInterval: 10, // 10 meters
};

// App configuration
export const APP_CONFIG = {
  name: "TimeTracker",
  version: "1.0.0",
};
