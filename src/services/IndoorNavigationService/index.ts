/**
 * IndoorNavigationService - Handles indoor position calculation and tracking
 */

import axios from 'axios';
import { getActiveBackendUrl } from '../../../backend-config';
import { getBeaconService, BeaconReading } from '../BeaconService';
// OPTION C: WiFi disabled - WiFiService not needed
import type { WiFiReading } from '../WiFiService'; // Keep type for interface compatibility
import { MapData, Position } from '../MapService';

export interface CalculatedPosition {
  x: number;
  y: number;
  accuracy: number; // meters
  zone_id?: string;
  zone_name?: string;
  positioning_method: 'beacon' | 'wifi' | 'hybrid';
  timestamp: number;
}

export interface RecordPositionRequest {
  map_id: string;
  workday_id: string;
  position: CalculatedPosition;
  beacon_readings: BeaconReading[];
  wifi_readings: WiFiReading[];
}

class IndoorNavigationService {
  private baseURL: string;
  private isTracking = false;
  private trackingInterval: NodeJS.Timeout | null = null;
  private consecutiveErrors = 0;
  private maxConsecutiveErrors = 5; // Stop after 5 consecutive errors

  constructor() {
    this.baseURL = getActiveBackendUrl();
  }

  /**
   * Start position tracking
   */
  async startTracking(mapId: string, workdayId: string): Promise<void> {
    if (this.isTracking) {
      console.log('📍 [IndoorNavigationService] Already tracking');
      return;
    }

    this.isTracking = true;
    console.log('📍 [IndoorNavigationService] Starting position tracking...');
    console.log('📍 [IndoorNavigationService] Map ID:', mapId);
    console.log('📍 [IndoorNavigationService] Workday ID:', workdayId);

    // Start beacon scanning
    // OPTION C: WiFi disabled - No WiFi scanning needed
    const beaconService = getBeaconService();

    await beaconService.startScanning();

    // Reset error counter when starting
    this.consecutiveErrors = 0;

    // Start tracking interval (every 2 seconds)
    this.trackingInterval = setInterval(async () => {
      // Check if still tracking (might have been stopped)
      if (!this.isTracking) {
        console.log('📍 [IndoorNavigationService] Tracking stopped, clearing interval');
        if (this.trackingInterval) {
          clearInterval(this.trackingInterval);
          this.trackingInterval = null;
        }
        return;
      }

      // Stop if too many consecutive errors
      if (this.consecutiveErrors >= this.maxConsecutiveErrors) {
        console.error(`📍 [IndoorNavigationService] ❌ Stopping tracking after ${this.maxConsecutiveErrors} consecutive errors. Backend may not be ready.`);
        this.stopTracking();
        return;
      }

      // Check authentication before each request
      try {
        const token = await this.getAuthToken();
        if (!token) {
          console.error('📍 [IndoorNavigationService] ❌ No auth token - stopping tracking');
          this.stopTracking();
          return;
        }
      } catch (error) {
        console.error('📍 [IndoorNavigationService] ❌ Auth check failed - stopping tracking:', error);
        this.stopTracking();
        return;
      }

      try {
        // Get current readings
        const beacons = await beaconService.getDetectedBeacons();
        // OPTION C: WiFi disabled - Always empty array
        const wifi: WiFiReading[] = [];

        // Calculate position (this will be done by backend, but we can do a simple calculation here)
        // For now, we'll send readings to backend for calculation
        const position = await this.calculatePosition(beacons, wifi, null); // Map data will be fetched by backend

        // Record position
        await this.recordPosition(mapId, workdayId, position, beacons, wifi);
        
        // Reset error counter on success
        this.consecutiveErrors = 0;
      } catch (error: any) {
        console.error('📍 [IndoorNavigationService] Tracking error:', error);
        this.consecutiveErrors++;
        
        // If 401 (unauthorized), stop tracking immediately
        if (error.response?.status === 401) {
          console.error('📍 [IndoorNavigationService] ❌ 401 Unauthorized - stopping tracking (user logged out)');
          this.stopTracking();
          return;
        }
      }
    }, 2000);
  }

  /**
   * Stop position tracking
   */
  async stopTracking(): Promise<void> {
    if (!this.isTracking) {
      console.log('📍 [IndoorNavigationService] Already stopped tracking');
      return;
    }

    console.log('📍 [IndoorNavigationService] ===== STOPPING TRACKING =====');
    this.isTracking = false;
    
    if (this.trackingInterval) {
      clearInterval(this.trackingInterval);
      this.trackingInterval = null;
      console.log('📍 [IndoorNavigationService] Tracking interval cleared');
    }

    const beaconService = getBeaconService();
    await beaconService.stopScanning();
    console.log('📍 [IndoorNavigationService] Beacon scanning stopped');

    // Reset error counter
    this.consecutiveErrors = 0;
    console.log('📍 [IndoorNavigationService] ============================');
  }

  /**
   * Calculate position from beacon and WiFi readings
   * Note: This is a simplified version. The backend will do the actual trilateration.
   */
  async calculatePosition(
    beaconReadings: BeaconReading[],
    wifiReadings: WiFiReading[],
    mapData: MapData | null
  ): Promise<CalculatedPosition> {
    // If we have map data, we can do a simple calculation
    // Otherwise, we'll send to backend for calculation
    if (!mapData) {
      // For now, return a mock position
      // In real implementation, this would call the backend
      return {
        x: 5.0,
        y: 5.0,
        accuracy: 2.0,
        positioning_method: 'beacon', // OPTION C: Always "beacon" (WiFi disabled)
        timestamp: Date.now(),
      };
    }

    // Simple trilateration (simplified - backend will do the real calculation)
    if (beaconReadings.length >= 3) {
      // Use beacons for positioning
      // TODO: Implement actual trilateration algorithm
      // For now, return average position of detected beacons
      const beaconPositions = beaconReadings
        .map(reading => {
          const beacon = mapData.beacons.find(b => b.beacon_id === reading.beacon_id);
          return beacon ? beacon.position : null;
        })
        .filter((pos): pos is Position => pos !== null);

      if (beaconPositions.length > 0) {
        const avgX = beaconPositions.reduce((sum, p) => sum + p.x, 0) / beaconPositions.length;
        const avgY = beaconPositions.reduce((sum, p) => sum + p.y, 0) / beaconPositions.length;

        // Detect zone
        const zone = this.detectZone({ x: avgX, y: avgY }, mapData);

        return {
          x: avgX,
          y: avgY,
          accuracy: 1.5, // Estimated accuracy
          zone_id: zone?.id,
          zone_name: zone?.name,
          positioning_method: 'beacon',
          timestamp: Date.now(),
        };
      }
    }

    // OPTION C: WiFi disabled - No WiFi fallback
    // Return default position (backend will calculate actual position)
    // If beacons < 3, backend will return 400 error (insufficient data)
    return {
      x: 5.0,
      y: 5.0,
      accuracy: 3.0,
      positioning_method: 'beacon', // OPTION C: Always "beacon" (WiFi disabled)
      timestamp: Date.now(),
    };
  }

  /**
   * Detect which zone a position is in (point-in-polygon)
   */
  private detectZone(position: Position, mapData: MapData): { id: string; name: string } | null {
    for (const zone of mapData.zones) {
      if (this.isPointInPolygon(position, zone.polygon)) {
        return { id: zone.id, name: zone.name };
      }
    }
    return null;
  }

  /**
   * Check if a point is inside a polygon (point-in-polygon algorithm)
   */
  private isPointInPolygon(point: Position, polygon: Position[]): boolean {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const xi = polygon[i].x;
      const yi = polygon[i].y;
      const xj = polygon[j].x;
      const yj = polygon[j].y;

      const intersect = ((yi > point.y) !== (yj > point.y)) &&
        (point.x < (xj - xi) * (point.y - yi) / (yj - yi) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  /**
   * Record position to backend
   * Note: Backend calculates position from beacon/WiFi readings
   */
  async recordPosition(
    mapId: string,
    workdayId: string,
    position: CalculatedPosition,
    beaconReadings: BeaconReading[],
    wifiReadings: WiFiReading[]
  ): Promise<void> {
    // Format beacon readings for backend (remove calculated distance if not reliable)
    const formattedBeaconReadings = beaconReadings.map(reading => ({
      beacon_id: reading.beacon_id,
      uuid: reading.uuid,
      major: reading.major,
      minor: reading.minor,
      rssi: reading.rssi,
      // Only include distance if it was calculated (not just estimated)
      ...(reading.distance !== undefined && reading.distance > 0 ? { distance: reading.distance } : {}),
      timestamp: reading.timestamp,
    }));

    // OPTION C: WiFi disabled - Always send empty array
    // WiFi readings are always empty (WiFi scanning is disabled)
    const formattedWiFiReadings: any[] = [];

    // OPTION C: WiFi disabled - Always use "beacon" positioning method
    // WiFi is disabled, so positioning_method is always "beacon"
    const positioningMethod: 'beacon' = 'beacon';
    
    // Note: WiFi readings are always empty array [] (WiFi disabled)
    // Backend will use beacons only for trilateration
    // If beacons < 3, backend will return 400 error (insufficient data)

    // Validate required fields before sending
    if (!mapId || !workdayId) {
      console.error('📍 [IndoorNavigationService] Missing required fields:', {
        map_id: mapId || 'MISSING',
        workday_id: workdayId || 'MISSING',
      });
      return; // Don't send invalid request
    }

    const requestPayload = {
      map_id: mapId,
      workday_id: workdayId,
      beacon_readings: formattedBeaconReadings,
      wifi_readings: formattedWiFiReadings,
      positioning_method: positioningMethod,
      timestamp: Date.now(),
    };

    try {
      // Check authentication before sending request
      const token = await this.getAuthToken();
      if (!token) {
        console.error('📍 [IndoorNavigationService] ❌ No authentication token - stopping tracking');
        this.stopTracking();
        return;
      }

      // Log request for debugging - ALWAYS LOG (not just in __DEV__)
      console.log('📍 [IndoorNavigationService] ===== SENDING POSITION REQUEST =====');
      console.log('📍 [IndoorNavigationService] Map ID:', mapId);
      console.log('📍 [IndoorNavigationService] Workday ID:', workdayId);
      console.log('📍 [IndoorNavigationService] Beacon Count:', formattedBeaconReadings.length);
      console.log('📍 [IndoorNavigationService] WiFi Count:', formattedWiFiReadings.length);
      console.log('📍 [IndoorNavigationService] Positioning Method:', positioningMethod);
      console.log('📍 [IndoorNavigationService] Timestamp:', new Date(requestPayload.timestamp).toISOString());
      console.log('📍 [IndoorNavigationService] Beacon Readings:', JSON.stringify(formattedBeaconReadings, null, 2));
      console.log('📍 [IndoorNavigationService] WiFi Readings:', JSON.stringify(formattedWiFiReadings, null, 2));
      console.log('📍 [IndoorNavigationService] ====================================');
      
      // In dev mode, log full payload structure
      if (__DEV__) {
        console.log('📍 [IndoorNavigationService] Request payload structure:', {
          has_map_id: !!requestPayload.map_id,
          has_workday_id: !!requestPayload.workday_id,
          has_beacon_readings: Array.isArray(requestPayload.beacon_readings),
          has_wifi_readings: Array.isArray(requestPayload.wifi_readings),
          has_positioning_method: !!requestPayload.positioning_method,
          has_timestamp: !!requestPayload.timestamp,
          beacon_readings_type: typeof requestPayload.beacon_readings,
          wifi_readings_type: typeof requestPayload.wifi_readings,
        });
      }

      const response = await axios.post(
        `${this.baseURL}/indoor-navigation/position`,
        requestPayload,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
            'ngrok-skip-browser-warning': 'true',
          },
        }
      );

      if (!response.data.success) {
        console.warn('📍 [IndoorNavigationService] ⚠️ Position recording failed:', response.data.message);
      } else {
        // Update position from backend response if available
        if (response.data.data?.position) {
          const backendPosition = response.data.data.position;
          console.log('📍 [IndoorNavigationService] ✅ Position recorded successfully!');
          console.log('📍 [IndoorNavigationService] Position:', JSON.stringify(backendPosition, null, 2));
          console.log('📍 [IndoorNavigationService] Zone:', JSON.stringify(response.data.data.zone, null, 2));
        } else {
          console.log('📍 [IndoorNavigationService] ✅ Position recorded (no position in response)');
        }
      }
    } catch (error: any) {
      // Log more details about the error - ALWAYS LOG ERRORS
      console.error('📍 [IndoorNavigationService] ❌ ===== POSITION REQUEST ERROR =====');
      if (error.response) {
        const errorData = error.response.data;
        const errorMessage = errorData?.message || errorData?.error || errorData?.detail || 'Unknown error';
        
        console.error('📍 [IndoorNavigationService] Status:', error.response.status);
        console.error('📍 [IndoorNavigationService] Status Text:', error.response.statusText);
        console.error('📍 [IndoorNavigationService] Error Message:', errorMessage);
        console.error('📍 [IndoorNavigationService] Full Error Data:', JSON.stringify(errorData, null, 2));
        console.error('📍 [IndoorNavigationService] Request URL:', `${this.baseURL}/indoor-navigation/position`);
        
        // Log the EXACT request that failed - ALWAYS LOG
        console.error('📍 [IndoorNavigationService] Failed Request Details:');
        console.error('📍 [IndoorNavigationService] Map ID:', mapId);
        console.error('📍 [IndoorNavigationService] Workday ID:', workdayId);
        console.error('📍 [IndoorNavigationService] Beacon Readings Count:', beaconReadings.length);
        console.error('📍 [IndoorNavigationService] WiFi Readings Count:', wifiReadings.length);
        console.error('📍 [IndoorNavigationService] Positioning Method:', positioningMethod);
        console.error('📍 [IndoorNavigationService] Beacon Readings Sample:', JSON.stringify(formattedBeaconReadings.slice(0, 2), null, 2));
        console.error('📍 [IndoorNavigationService] WiFi Readings Sample:', JSON.stringify(formattedWiFiReadings.slice(0, 2), null, 2));
        
        // Log full request payload - ALWAYS LOG (not just in dev mode)
        console.error('📍 [IndoorNavigationService] Full Request Payload:', JSON.stringify({
          map_id: mapId,
          workday_id: workdayId,
          beacon_readings: formattedBeaconReadings,
          wifi_readings: formattedWiFiReadings,
          positioning_method: positioningMethod,
          timestamp: Date.now(),
        }, null, 2));
      } else if (error.request) {
        console.error('📍 [IndoorNavigationService] No response received from server');
        console.error('📍 [IndoorNavigationService] Error Message:', error.message);
        console.error('📍 [IndoorNavigationService] Error Code:', error.code);
      } else {
        console.error('📍 [IndoorNavigationService] Request setup error:', error.message);
      }
      console.error('📍 [IndoorNavigationService] ====================================');
      // Don't throw - we want tracking to continue even if one position fails
    }
  }

  /**
   * Get current position
   */
  async getCurrentPosition(mapId: string, workdayId: string): Promise<CalculatedPosition | null> {
    try {
      const token = await this.getAuthToken();
      const response = await axios.get(
        `${this.baseURL}/indoor-navigation/position/current`,
        {
          params: {
            map_id: mapId,
            workday_id: workdayId,
          },
          headers: {
            'Authorization': `Bearer ${token}`,
            'ngrok-skip-browser-warning': 'true',
          },
        }
      );

      if (response.data.success && response.data.data.position) {
        return response.data.data.position;
      }
      return null;
    } catch (error: any) {
      console.error('📍 [IndoorNavigationService] Get current position error:', error);
      return null;
    }
  }

  /**
   * Get authentication token from secure storage
   */
  private async getAuthToken(): Promise<string> {
    const { secureTokenStorage } = await import('@/utils/secureStorage');
    const token = await secureTokenStorage.getAccessToken();
    if (!token) {
      throw new Error('No authentication token found');
    }
    return token;
  }
}

// Singleton instance
let indoorNavigationServiceInstance: IndoorNavigationService | null = null;

export const getIndoorNavigationService = (): IndoorNavigationService => {
  if (!indoorNavigationServiceInstance) {
    indoorNavigationServiceInstance = new IndoorNavigationService();
  }
  return indoorNavigationServiceInstance;
};

export default getIndoorNavigationService;

