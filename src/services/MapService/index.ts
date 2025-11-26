/**
 * MapService - Handles map creation, retrieval, and updates
 */

import axios from 'axios';
import { getActiveBackendUrl } from '../../../backend-config';

export interface Position {
  x: number;
  y: number;
}

export interface Beacon {
  beacon_id: string;
  uuid: string;
  major: number;
  minor: number;
  name: string;
  position: Position;
  zone_id?: string;
  zone_name?: string;
  is_active: boolean;
}

export interface Zone {
  id: string;
  name: string;
  polygon: Position[];
  color: string;
  beacon_ids?: string[];
  center?: Position;
}

export interface WiFiAccessPoint {
  ssid: string;
  bssid: string;
  frequency: number;
  positions?: Position[];
}

export interface FingerprintPoint {
  position: Position;
  beacon_signals: Record<string, number>; // beacon_id -> RSSI
  wifi_signals?: Record<string, number>; // OPTION C: Always empty object {} (WiFi disabled)
  timestamp: number;
}

export interface MapData {
  map_id: string;
  name: string;
  description?: string;
  created_by: string;
  created_at: string;
  updated_at: string;
  version: number;
  width: number;
  height: number;
  scale: number;
  floor_plan_image_url?: string;
  beacons: Beacon[];
  zones: Zone[];
  wifi_access_points?: WiFiAccessPoint[];
}

export interface MapSummary {
  map_id: string;
  name: string;
  description?: string;
  created_at: string;
  updated_at: string;
  beacon_count: number;
  zone_count: number;
  is_active: boolean;
}

export interface CreateMapRequest {
  name: string;
  description?: string;
  width: number;
  height: number;
  floor_plan_image_url?: string;
  fingerprint_points: FingerprintPoint[];
  beacon_configs: Array<{
    beacon_id: string;
    uuid: string;
    major: number;
    minor: number;
    name: string;
  }>;
  wifi_access_points?: WiFiAccessPoint[];
}

export interface UpdateMapRequest {
  name?: string;
  description?: string;
  zones?: Array<{
    id?: string; // If provided: update existing, if not: create new
    name: string;
    polygon: Position[];
    color: string;
    beacon_ids?: string[];
  }>;
  delete_zone_ids?: string[];
}

class MapService {
  private baseURL: string;

  constructor() {
    this.baseURL = getActiveBackendUrl();
  }

  /**
   * Create a new map
   */
  async createMap(data: CreateMapRequest): Promise<MapData> {
    try {
      const token = await this.getAuthToken();
      console.log('🗺️ [MapService] Creating map with data:', JSON.stringify(data, null, 2));
      
      const response = await axios.post(
        `${this.baseURL}/maps/create`,
        data,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
            'ngrok-skip-browser-warning': 'true',
          },
        }
      );

      console.log('🗺️ [MapService] Map creation response status:', response.status);
      console.log('🗺️ [MapService] Map creation response data:', JSON.stringify(response.data, null, 2));

      if (response.data.success) {
        const mapData = response.data.data?.map || response.data.data || response.data.map;
        console.log('🗺️ [MapService] Extracted map data:', JSON.stringify(mapData, null, 2));
        
        if (!mapData) {
          console.error('🗺️ [MapService] ❌ No map data in response!');
          throw new Error('No map data returned from server');
        }
        
        if (!mapData.map_id) {
          console.error('🗺️ [MapService] ❌ Map data missing map_id!');
          throw new Error('Map data missing map_id');
        }
        
        console.log('🗺️ [MapService] ✅ Map created successfully:', mapData.map_id);
        return mapData;
      } else {
        throw new Error(response.data.message || 'Failed to create map');
      }
    } catch (error: any) {
      console.error('🗺️ [MapService] ❌ Map creation error:', error);
      console.error('🗺️ [MapService] Error response:', error.response?.data);
      throw new Error(error.response?.data?.message || error.message || 'Failed to create map');
    }
  }

  /**
   * Get all maps for the current user
   */
  async getMaps(): Promise<MapSummary[]> {
    try {
      const token = await this.getAuthToken();
      const response = await axios.get(
        `${this.baseURL}/maps`,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'ngrok-skip-browser-warning': 'true',
          },
        }
      );

      if (response.data.success) {
        return response.data.data.maps || [];
      } else {
        throw new Error(response.data.message || 'Failed to get maps');
      }
    } catch (error: any) {
      console.error('MapService.getMaps error:', error);
      throw new Error(error.response?.data?.message || error.message || 'Failed to get maps');
    }
  }

  /**
   * Get map details by ID
   */
  async getMap(mapId: string): Promise<MapData> {
    try {
      const token = await this.getAuthToken();
      const response = await axios.get(
        `${this.baseURL}/maps/${mapId}`,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'ngrok-skip-browser-warning': 'true',
          },
        }
      );

      if (response.data.success) {
        return response.data.data.map;
      } else {
        throw new Error(response.data.message || 'Failed to get map');
      }
    } catch (error: any) {
      console.error('MapService.getMap error:', error);
      throw new Error(error.response?.data?.message || error.message || 'Failed to get map');
    }
  }

  /**
   * Update map
   */
  async updateMap(mapId: string, data: UpdateMapRequest): Promise<MapData> {
    try {
      const token = await this.getAuthToken();
      const response = await axios.put(
        `${this.baseURL}/maps/${mapId}`,
        data,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
            'ngrok-skip-browser-warning': 'true',
          },
        }
      );

      if (response.data.success) {
        return response.data.data.map;
      } else {
        throw new Error(response.data.message || 'Failed to update map');
      }
    } catch (error: any) {
      console.error('MapService.updateMap error:', error);
      throw new Error(error.response?.data?.message || error.message || 'Failed to update map');
    }
  }

  /**
   * Delete map
   */
  async deleteMap(mapId: string): Promise<void> {
    try {
      const token = await this.getAuthToken();
      const response = await axios.delete(
        `${this.baseURL}/maps/${mapId}`,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'ngrok-skip-browser-warning': 'true',
          },
        }
      );

      if (!response.data.success) {
        throw new Error(response.data.message || 'Failed to delete map');
      }
    } catch (error: any) {
      console.error('MapService.deleteMap error:', error);
      throw new Error(error.response?.data?.message || error.message || 'Failed to delete map');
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
let mapServiceInstance: MapService | null = null;

export const getMapService = (): MapService => {
  if (!mapServiceInstance) {
    mapServiceInstance = new MapService();
  }
  return mapServiceInstance;
};

export default getMapService;

