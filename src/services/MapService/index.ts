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
      
      // ✅ Validate payload before sending
      if (!data.name || !data.name.trim()) {
        throw new Error('Map name is required');
      }
      if (!data.width || data.width <= 0) {
        throw new Error('Map width must be greater than 0');
      }
      if (!data.height || data.height <= 0) {
        throw new Error('Map height must be greater than 0');
      }
      if (!data.fingerprint_points || data.fingerprint_points.length === 0) {
        throw new Error('At least one fingerprint point is required');
      }
      if (!data.beacon_configs || data.beacon_configs.length === 0) {
        console.warn('🗺️ [MapService] ⚠️ No beacon configs provided - map may not work correctly');
      }
      
      // ✅ DETAILED LOGGING FOR BACKEND TEAM DEBUGGING
      console.log('🗺️ [MapService] ===== MAP CREATION REQUEST =====');
      console.log('🗺️ [MapService] URL:', `${this.baseURL}/maps/create`);
      console.log('🗺️ [MapService] Payload summary:', {
        name: data.name,
        description: data.description,
        width: data.width,
        height: data.height,
        fingerprint_points_count: data.fingerprint_points?.length || 0,
        beacon_configs_count: data.beacon_configs?.length || 0,
        wifi_access_points_count: data.wifi_access_points?.length || 0,
        floor_plan_image_url: data.floor_plan_image_url || 'none',
      });
      
      // ✅ DEBUG: Log ALL fingerprint points being sent
      console.log('🗺️ [DEBUG] Fingerprint Points Being Sent:');
      if (data.fingerprint_points && data.fingerprint_points.length > 0) {
        data.fingerprint_points.forEach((point, index) => {
          const beaconSignals = point.beacon_signals || {};
          const beaconIds = Object.keys(beaconSignals);
          console.log(`  Point ${index}: position=(${point.position.x}, ${point.position.y}), beacons=${beaconIds.length}, beacon_ids=[${beaconIds.join(', ')}]`);
          // Check for duplicate positions
          if (index > 0) {
            const prevPoint = data.fingerprint_points[index - 1];
            if (prevPoint.position.x === point.position.x && prevPoint.position.y === point.position.y) {
              console.warn(`  ⚠️ Point ${index} has SAME position as point ${index - 1}: (${point.position.x}, ${point.position.y})`);
            }
          }
        });
        // Check if all positions are the same
        const uniquePositions = new Set(data.fingerprint_points.map(p => `${p.position.x},${p.position.y}`));
        if (uniquePositions.size === 1) {
          console.error('  ❌ ALL FINGERPRINT POINTS HAVE THE SAME POSITION! This will cause all beacons to be calculated at the same location.');
        } else {
          console.log(`  ✅ Found ${uniquePositions.size} unique positions out of ${data.fingerprint_points.length} points`);
        }
        // Check for (0,0) positions
        const zeroPositions = data.fingerprint_points.filter(p => p.position.x === 0 && p.position.y === 0);
        if (zeroPositions.length > 0) {
          console.warn(`  ⚠️ Found ${zeroPositions.length} points with position (0,0) - these may be invalid`);
        }
      } else {
        console.error('  ❌ NO FINGERPRINT POINTS IN PAYLOAD!');
      }
      
      // ✅ DEBUG: Log beacon configs
      console.log('🗺️ [DEBUG] Beacon Configs:');
      if (data.beacon_configs && data.beacon_configs.length > 0) {
        data.beacon_configs.forEach((beacon, index) => {
          console.log(`  Beacon ${index}: id=${beacon.beacon_id}, uuid=${beacon.uuid}, name=${beacon.name}, major=${beacon.major}, minor=${beacon.minor}`);
        });
      } else {
        console.warn('  ⚠️ NO BEACON CONFIGS IN PAYLOAD!');
      }
      
      console.log('🗺️ [MapService] Full payload:', JSON.stringify(data, null, 2));
      
      let response;
      try {
        response = await axios.post(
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
      } catch (axiosError: any) {
        // This is an Axios error (network, 4xx, 5xx, etc.)
        console.error('🗺️ [MapService] ❌ Axios request failed:', axiosError);
        console.error('🗺️ [MapService] Axios error response:', axiosError?.response?.data);
        console.error('🗺️ [MapService] Axios error status:', axiosError?.response?.status);
        throw axiosError; // Re-throw to be caught by outer catch
      }

      // ✅ CRITICAL: Log response immediately, even if parsing fails
      console.log('🗺️ [MapService] ===== MAP CREATION RESPONSE =====');
      console.log('🗺️ [MapService] Response status:', response.status);
      console.log('🗺️ [MapService] Response status text:', response.statusText);
      console.log('🗺️ [MapService] Response data type:', typeof response.data);
      console.log('🗺️ [MapService] Response data keys:', response.data ? Object.keys(response.data) : 'null');
      console.log('🗺️ [MapService] Response data (full):', JSON.stringify(response.data, null, 2));
      
      // ✅ DEBUG: Detailed response analysis for backend team
      const responseData = response.data;
      console.log('🗺️ [DEBUG] Backend Response Analysis:');
      console.log('  Response structure:', {
        hasSuccess: !!responseData?.success,
        hasData: !!responseData?.data,
        hasMap: !!responseData?.map,
        hasMapId: !!responseData?.map_id,
      });
      
      // Try to find map data in various locations
      let tempMapData = responseData?.data?.map || responseData?.data || responseData?.map || responseData;
      if (tempMapData && typeof tempMapData === 'object') {
        console.log('🗺️ [DEBUG] Found map data in response:');
        console.log(`  ✅ Map ID: ${tempMapData.id || tempMapData.map_id || 'MISSING'}`);
        console.log(`  ✅ Beacons: ${tempMapData.beacons?.length || 0}`);
        console.log(`  ✅ Zones: ${tempMapData.zones?.length || 0}`);
        console.log(`  ✅ Fingerprint Points: ${tempMapData.fingerprint_points?.length || 0}`);
        
        // Check beacon positions
        if (tempMapData.beacons && tempMapData.beacons.length > 0) {
          console.log('  📍 Beacon Positions:');
          tempMapData.beacons.forEach((b: any) => {
            const pos = b.position || {};
            console.log(`    ${b.beacon_id || b.id}: (${pos.x || 'MISSING'}, ${pos.y || 'MISSING'})`);
            // Check for duplicate positions
            if (pos.x === 0 && pos.y === 0) {
              console.warn(`    ⚠️ Beacon ${b.beacon_id} has position (0,0) - may be invalid`);
            }
          });
          // Check if all beacons have same position
          const uniqueBeaconPositions = new Set(tempMapData.beacons.map((b: any) => {
            const pos = b.position || {};
            return `${pos.x || 0},${pos.y || 0}`;
          }));
          if (uniqueBeaconPositions.size === 1 && tempMapData.beacons.length > 1) {
            console.error('  ❌ ALL BEACONS HAVE THE SAME POSITION! This indicates all fingerprint points had the same position.');
          }
        } else {
          console.warn('  ⚠️ NO BEACONS IN RESPONSE!');
        }
        
        // Check zone polygons
        if (tempMapData.zones && tempMapData.zones.length > 0) {
          console.log('  🗺️ Zone Polygons:');
          tempMapData.zones.forEach((z: any, idx: number) => {
            const polyPoints = z.polygon || [];
            console.log(`    Zone ${idx} (${z.name || 'unnamed'}): ${polyPoints.length} points`);
            if (polyPoints.length > 0) {
              const first = polyPoints[0];
              const last = polyPoints[polyPoints.length - 1];
              console.log(`      First: (${first.x || 'MISSING'}, ${first.y || 'MISSING'}), Last: (${last.x || 'MISSING'}, ${last.y || 'MISSING'})`);
              // Check if all points are the same
              const uniqueZonePoints = new Set(polyPoints.map((p: any) => `${p.x || 0},${p.y || 0}`));
              if (uniqueZonePoints.size === 1 && polyPoints.length > 1) {
                console.warn(`      ⚠️ Zone ${idx} has all points at the same location!`);
              }
            } else {
              console.warn(`      ⚠️ Zone ${idx} has NO polygon points!`);
            }
          });
        } else {
          console.warn('  ⚠️ NO ZONES IN RESPONSE!');
        }
      } else {
        console.error('  ❌ NO MAP DATA FOUND IN RESPONSE!');
      }

      // Handle different response formats
      let mapData: any = null;
      
      // Try multiple response formats
      if (response.data?.success && response.data?.data) {
        // Format: { success: true, data: { map: {...} } }
        mapData = response.data.data.map || response.data.data;
        console.log('🗺️ [MapService] ✅ Found map data in response.data.data');
      } else if (response.data?.data?.map) {
        // Format: { data: { map: {...} } }
        mapData = response.data.data.map;
        console.log('🗺️ [MapService] ✅ Found map data in response.data.data.map');
      } else if (response.data?.map) {
        // Format: { data: { map: {...}, map_id: "..." } } - Backend contract format
        mapData = response.data.map;
        console.log('🗺️ [MapService] ✅ Found map data in response.data.map');
      } else if (response.data?.data && typeof response.data.data === 'object' && response.data.data.map_id) {
        // Format: { data: {...} } where data is the map itself
        mapData = response.data.data;
        console.log('🗺️ [MapService] ✅ Found map data in response.data.data (direct)');
      } else if (response.data && typeof response.data === 'object' && response.data.map_id) {
        // Format: {...} where response.data is the map itself
        mapData = response.data;
        console.log('🗺️ [MapService] ✅ Found map data in response.data (direct)');
      }
      
      if (!mapData) {
        console.error('🗺️ [MapService] ❌ No map data found in response!');
        console.error('🗺️ [MapService] Response structure:', {
          hasSuccess: !!response.data?.success,
          hasData: !!response.data?.data,
          hasMap: !!response.data?.map,
          hasMapId: !!response.data?.map_id,
          dataType: typeof response.data,
          dataKeys: response.data ? Object.keys(response.data) : [],
        });
        throw new Error(response.data?.message || response.data?.error || 'No map data returned from server');
      }
      
      if (!mapData.map_id && !mapData.id) {
        console.error('🗺️ [MapService] ❌ Map data missing map_id or id!');
        console.error('🗺️ [MapService] Map data keys:', Object.keys(mapData));
        throw new Error('Map data missing map_id');
      }
      
      // ✅ Normalize map_id (backend returns "id", frontend expects "map_id")
      if (mapData.id && !mapData.map_id) {
        mapData.map_id = mapData.id;
      }
      
      // ✅ Normalize floor_plan structure (backend returns nested object, frontend expects flat)
      // Backend: { floor_plan: { width, height, scale, image_url } }
      // Frontend: { width, height, scale, floor_plan_image_url }
      if (mapData.floor_plan && typeof mapData.floor_plan === 'object') {
        if (mapData.floor_plan.width !== undefined && mapData.width === undefined) {
          mapData.width = mapData.floor_plan.width;
        }
        if (mapData.floor_plan.height !== undefined && mapData.height === undefined) {
          mapData.height = mapData.floor_plan.height;
        }
        if (mapData.floor_plan.scale !== undefined && mapData.scale === undefined) {
          mapData.scale = mapData.floor_plan.scale;
        }
        if (mapData.floor_plan.image_url !== undefined && mapData.floor_plan_image_url === undefined) {
          mapData.floor_plan_image_url = mapData.floor_plan.image_url || null;
        }
        // Remove the nested floor_plan object after extracting
        delete mapData.floor_plan;
      }
      
      // ✅ Normalize timestamp fields (backend may return numbers, frontend expects strings)
      if (typeof mapData.created_at === 'number') {
        mapData.created_at = new Date(mapData.created_at).toISOString();
      }
      if (typeof mapData.updated_at === 'number') {
        mapData.updated_at = new Date(mapData.updated_at).toISOString();
      }
      
      // ✅ Normalize created_by (backend may return ObjectId, ensure it's a string)
      if (mapData.created_by && typeof mapData.created_by !== 'string') {
        mapData.created_by = String(mapData.created_by);
      }
      
      console.log('🗺️ [MapService] ✅ Map created successfully:', mapData.map_id || mapData.id);
      console.log('🗺️ [MapService] Normalized map data:', {
        map_id: mapData.map_id,
        name: mapData.name,
        width: mapData.width,
        height: mapData.height,
        beacons_count: mapData.beacons?.length || 0,
        zones_count: mapData.zones?.length || 0,
      });
      return mapData as MapData;
    } catch (error: any) {
      console.error('🗺️ [MapService] ❌ Map creation error:', error);
      console.error('🗺️ [MapService] Error type:', error?.constructor?.name);
      console.error('🗺️ [MapService] Error message:', error?.message);
      console.error('🗺️ [MapService] Error status:', error?.response?.status);
      console.error('🗺️ [MapService] Error status text:', error?.response?.statusText);
      console.error('🗺️ [MapService] Error response data:', JSON.stringify(error?.response?.data, null, 2));
      console.error('🗺️ [MapService] Error request URL:', error?.config?.url);
      console.error('🗺️ [MapService] Error request method:', error?.config?.method);
      console.error('🗺️ [MapService] Error request data:', JSON.stringify(error?.config?.data, null, 2));
      console.error('🗺️ [MapService] Full error object:', JSON.stringify(error, Object.getOwnPropertyNames(error), 2));
      
      // Extract detailed error message
      let errorMessage = 'Failed to create map';
      if (error?.response?.data?.message) {
        errorMessage = error.response.data.message;
      } else if (error?.response?.data?.error) {
        errorMessage = error.response.data.error;
      } else if (error?.message) {
        errorMessage = error.message;
      } else if (error?.response?.status) {
        errorMessage = `Server returned ${error.response.status}: ${error.response.statusText || 'Unknown error'}`;
      }
      
      throw new Error(errorMessage);
    }
  }

  /**
   * Get all maps for the current user
   */
  async getMaps(): Promise<MapSummary[]> {
    try {
      const token = await this.getAuthToken();
      console.log('🗺️ [MapService] Fetching maps from:', `${this.baseURL}/maps`);
      const response = await axios.get(
        `${this.baseURL}/maps`,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'ngrok-skip-browser-warning': 'true',
          },
        }
      );

      console.log('🗺️ [MapService] GET /maps response status:', response.status);
      console.log('🗺️ [MapService] GET /maps response data:', JSON.stringify(response.data, null, 2));

      // Handle both response formats: {success: true, data: {...}} and {data: {...}}
      if (response.data.success || response.data.data) {
        const maps = response.data.data?.maps || response.data.data || response.data.maps || [];
        console.log('🗺️ [MapService] ✅ Retrieved', maps.length, 'maps (raw from backend)');
        
        // ✅ Log first map structure to verify backend format
        if (maps.length > 0) {
          console.log('🗺️ [MapService] 📋 First map (raw):', JSON.stringify(maps[0], null, 2));
          console.log('🗺️ [MapService] 🔍 First map has "id"?', !!maps[0].id);
          console.log('🗺️ [MapService] 🔍 First map has "map_id"?', !!maps[0].map_id);
        }
        
        // ✅ Normalize each map: convert backend format to frontend format
        const normalizedMaps: MapSummary[] = maps.map((map: any, index: number) => {
          const originalId = map.map_id || map.id;
          const normalized: MapSummary = {
            map_id: originalId || '', // Backend returns "id", frontend expects "map_id"
            name: map.name || '',
            description: map.description || undefined,
            beacon_count: map.beacon_count || 0,
            zone_count: map.zone_count || 0,
            is_active: map.is_active !== undefined ? Boolean(map.is_active) : true, // Default to true if not provided
            // Normalize timestamps (backend may return numbers or strings)
            created_at: typeof map.created_at === 'number' 
              ? new Date(map.created_at).toISOString() 
              : (map.created_at || map.creeated_at || map.crreated_at) // Handle backend typo
                ? (typeof (map.created_at || map.creeated_at || map.crreated_at) === 'number'
                  ? new Date(map.created_at || map.creeated_at || map.crreated_at).toISOString()
                  : String(map.created_at || map.creeated_at || map.crreated_at))
                : new Date().toISOString(),
            updated_at: typeof map.updated_at === 'number'
              ? new Date(map.updated_at).toISOString()
              : (map.updated_at || String(map.updated_at) || new Date().toISOString()),
          };
          
          // Log normalization for debugging
          if (map.id && !map.map_id) {
            console.log(`🗺️ [MapService] 🔄 [${index}] Normalized: id "${map.id}" → map_id "${normalized.map_id}"`);
          } else if (!normalized.map_id) {
            console.warn(`🗺️ [MapService] ⚠️ [${index}] Map missing both "id" and "map_id"!`, map);
          }
          
          return normalized;
        });
        
        console.log('🗺️ [MapService] ✅ Normalized', normalizedMaps.length, 'maps');
        // Log first normalized map to verify structure
        if (normalizedMaps.length > 0) {
          console.log('🗺️ [MapService] 📋 First map (normalized):', {
            map_id: normalizedMaps[0].map_id,
            name: normalizedMaps[0].name,
            has_map_id: !!normalizedMaps[0].map_id,
          });
        }
        return normalizedMaps;
      } else {
        throw new Error(response.data.message || 'Failed to get maps');
      }
    } catch (error: any) {
      console.error('🗺️ [MapService] ❌ GET /maps error:', error.message);
      console.error('🗺️ [MapService] Error status:', error.response?.status);
      console.error('🗺️ [MapService] Error response data:', JSON.stringify(error.response?.data, null, 2));
      console.error('🗺️ [MapService] Full error:', error);
      throw new Error(error.response?.data?.message || error.message || 'Failed to get maps');
    }
  }

  /**
   * Get map details by ID
   */
  async getMap(mapId: string): Promise<MapData> {
    try {
      const token = await this.getAuthToken();
      
      if (!mapId || !mapId.trim()) {
        throw new Error('Map ID is required');
      }
      
      console.log('🗺️ [MapService] Fetching map:', mapId);
      console.log('🗺️ [MapService] GET /maps/{id} URL:', `${this.baseURL}/maps/${mapId}`);
      
      const response = await axios.get(
        `${this.baseURL}/maps/${mapId}`,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'ngrok-skip-browser-warning': 'true',
          },
        }
      );

      console.log('🗺️ [MapService] GET /maps/{id} response status:', response.status);
      console.log('🗺️ [MapService] GET /maps/{id} response data:', JSON.stringify(response.data, null, 2));

      // Handle different response formats
      let mapData: any = null;
      
      if (response.data?.success && response.data?.data) {
        mapData = response.data.data.map || response.data.data;
        console.log('🗺️ [MapService] ✅ Found map data in response.data.data');
      } else if (response.data?.data?.map) {
        mapData = response.data.data.map;
        console.log('🗺️ [MapService] ✅ Found map data in response.data.data.map');
      } else if (response.data?.map) {
        mapData = response.data.map;
        console.log('🗺️ [MapService] ✅ Found map data in response.data.map');
      } else if (response.data && typeof response.data === 'object' && (response.data.map_id || response.data.id)) {
        mapData = response.data;
        console.log('🗺️ [MapService] ✅ Found map data in response.data (direct)');
      }

      if (!mapData) {
        console.error('🗺️ [MapService] ❌ No map data found in response!');
        throw new Error(response.data?.message || 'No map data returned from server');
      }

      // ✅ Normalize map_id (backend returns "id", frontend expects "map_id")
      if (mapData.id && !mapData.map_id) {
        mapData.map_id = mapData.id;
      }
      
      // ✅ Normalize floor_plan structure (backend returns nested object, frontend expects flat)
      if (mapData.floor_plan && typeof mapData.floor_plan === 'object') {
        if (mapData.floor_plan.width !== undefined && mapData.width === undefined) {
          mapData.width = mapData.floor_plan.width;
        }
        if (mapData.floor_plan.height !== undefined && mapData.height === undefined) {
          mapData.height = mapData.floor_plan.height;
        }
        if (mapData.floor_plan.scale !== undefined && mapData.scale === undefined) {
          mapData.scale = mapData.floor_plan.scale;
        }
        if (mapData.floor_plan.image_url !== undefined && mapData.floor_plan_image_url === undefined) {
          mapData.floor_plan_image_url = mapData.floor_plan.image_url || null;
        }
        delete mapData.floor_plan;
      }
      
      // ✅ Normalize timestamp fields
      if (typeof mapData.created_at === 'number') {
        mapData.created_at = new Date(mapData.created_at).toISOString();
      }
      if (typeof mapData.updated_at === 'number') {
        mapData.updated_at = new Date(mapData.updated_at).toISOString();
      }
      
      // ✅ Normalize created_by
      if (mapData.created_by && typeof mapData.created_by !== 'string') {
        mapData.created_by = String(mapData.created_by);
      }

      console.log('🗺️ [MapService] ✅ Map fetched successfully:', mapData.map_id);
      console.log('🗺️ [MapService] Normalized map data:', {
        map_id: mapData.map_id,
        name: mapData.name,
        width: mapData.width,
        height: mapData.height,
        beacons_count: mapData.beacons?.length || 0,
        zones_count: mapData.zones?.length || 0,
      });

      return mapData as MapData;
    } catch (error: any) {
      console.error('🗺️ [MapService] ❌ GET /maps/{id} error:', error);
      console.error('🗺️ [MapService] Error type:', error?.constructor?.name);
      console.error('🗺️ [MapService] Error status:', error?.response?.status);
      console.error('🗺️ [MapService] Error status text:', error?.response?.statusText);
      console.error('🗺️ [MapService] Error response data:', JSON.stringify(error?.response?.data, null, 2));
      console.error('🗺️ [MapService] Requested map ID:', mapId);
      console.error('🗺️ [MapService] Request URL:', error?.config?.url);
      
      // Provide more specific error messages
      if (error?.response?.status === 401) {
        throw new Error('Authentication failed. Please log in again.');
      } else if (error?.response?.status === 404) {
        throw new Error(`Map not found (ID: ${mapId}). The map may have been deleted or the ID is incorrect.`);
      } else if (error?.response?.status === 403) {
        throw new Error('You do not have permission to access this map.');
      } else if (error?.response?.data?.message) {
        throw new Error(error.response.data.message);
      } else {
        throw new Error(error?.message || 'Failed to get map');
      }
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

