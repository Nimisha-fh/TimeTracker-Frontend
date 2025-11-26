/**
 * WiFiService - Handles WiFi access point scanning
 * Supports both real WiFi scanning and mock mode for development
 */

import * as Location from 'expo-location';

export interface WiFiReading {
  ssid: string; // Network name
  bssid: string; // MAC address
  rssi: number; // Signal strength in dBm
  frequency: number; // Frequency in MHz
  timestamp: number;
}

// Mock WiFi access points
const MOCK_WIFI_APS = [
  { ssid: "LogiLab-WiFi-1", bssid: "00:11:22:33:44:55", frequency: 2412 },
  { ssid: "LogiLab-WiFi-2", bssid: "00:11:22:33:44:56", frequency: 2437 },
  { ssid: "LogiLab-WiFi-3", bssid: "00:11:22:33:44:57", frequency: 2462 },
  { ssid: "University-WiFi", bssid: "AA:BB:CC:DD:EE:FF", frequency: 5180 },
  { ssid: "Guest-Network", bssid: "11:22:33:44:55:66", frequency: 2450 },
];

// Development mode: Use mock WiFi
const USE_MOCK_WIFI = __DEV__ && true; // Set to false when real WiFi scanning is available

class WiFiService {
  private hasPermission = false;

  /**
   * Request location permissions (required for WiFi scanning on Android)
   */
  async requestPermissions(): Promise<boolean> {
    if (USE_MOCK_WIFI) {
      console.log('📶 [WiFiService] Using mock mode - permissions not required');
      this.hasPermission = true;
      return true;
    }

    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      this.hasPermission = status === 'granted';
      
      if (!this.hasPermission) {
        console.warn('📶 [WiFiService] Location permission denied - WiFi scanning unavailable');
      }
      
      return this.hasPermission;
    } catch (error) {
      console.error('📶 [WiFiService] Permission request failed:', error);
      return false;
    }
  }

  /**
   * Check if permissions are granted
   */
  async checkPermissions(): Promise<boolean> {
    if (USE_MOCK_WIFI) {
      return true;
    }

    try {
      const { status } = await Location.getForegroundPermissionsAsync();
      this.hasPermission = status === 'granted';
      return this.hasPermission;
    } catch (error) {
      console.error('📶 [WiFiService] Permission check failed:', error);
      return false;
    }
  }

  /**
   * Get detected WiFi access points
   * OPTION C: WiFi disabled - Always returns empty array
   */
  async getDetectedWiFi(): Promise<WiFiReading[]> {
    // OPTION C: WiFi disabled - Always return empty array
    // WiFi scanning is disabled per contract (beacons only)
    return [];
  }

  /**
   * Get mock WiFi access points (for testing)
   */
  getMockWiFiAPs(): typeof MOCK_WIFI_APS {
    return MOCK_WIFI_APS;
  }
}

// Singleton instance
let wifiServiceInstance: WiFiService | null = null;

export const getWiFiService = (): WiFiService => {
  if (!wifiServiceInstance) {
    wifiServiceInstance = new WiFiService();
  }
  return wifiServiceInstance;
};

export default getWiFiService;

