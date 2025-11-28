/**
 * indoorNavigationSlice - Redux slice for indoor navigation state
 */

import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { getIndoorNavigationService, CalculatedPosition } from '@/services/IndoorNavigationService';
import { getMapService, MapData, MapSummary, FingerprintPoint } from '@/services/MapService';
import { getBeaconService } from '@/services/BeaconService';
import { getWiFiService } from '@/services/WiFiService';

export interface MovementPathPoint {
  x: number;
  y: number;
  timestamp: number;
  zone_id?: string;
  zone_name?: string;
}

export interface ZoneVisit {
  zone_id: string;
  zone_name: string;
  enter_time: number;
  exit_time?: number;
  duration_seconds?: number;
}

export interface IndoorNavigationState {
  // Map data
  currentMap: MapData | null;
  availableMaps: MapSummary[];
  
  // Position tracking
  currentPosition: CalculatedPosition | null;
  isTracking: boolean;
  positioningMethod: 'beacon' | 'wifi' | 'hybrid' | null;
  
  // Movement path
  movementPath: MovementPathPoint[];
  showPath: boolean;
  
  // Zone tracking
  currentZone: { id: string; name: string } | null;
  zoneVisits: ZoneVisit[];
  
  // Map creation
  isMapping: boolean;
  mappingProgress: number;
  mappingPoints: FingerprintPoint[];
  
  // Map editing
  isEditingMap: boolean;
  editingMapId: string | null;
  drawingMode: boolean;
  newZonePoints: Array<{ x: number; y: number }>;
  editingZone: { id: string; name: string; polygon: Array<{ x: number; y: number }> } | null;
  
  // Loading and errors
  loading: boolean;
  error: string | null;
}

const initialState: IndoorNavigationState = {
  currentMap: null,
  availableMaps: [],
  currentPosition: null,
  isTracking: false,
  positioningMethod: null,
  movementPath: [],
  showPath: true,
  currentZone: null,
  zoneVisits: [],
  isMapping: false,
  mappingProgress: 0,
  mappingPoints: [],
  isEditingMap: false,
  editingMapId: null,
  drawingMode: false,
  newZonePoints: [],
  editingZone: null,
  loading: false,
  error: null,
};

// Async thunks

/**
 * Get all maps for the current user
 */
export const fetchMaps = createAsyncThunk(
  'indoorNavigation/fetchMaps',
  async (_, { rejectWithValue }) => {
    try {
      const mapService = getMapService();
      const maps = await mapService.getMaps();
      return maps;
    } catch (error: any) {
      return rejectWithValue(error.message || 'Failed to fetch maps');
    }
  }
);

/**
 * Get map details by ID
 */
export const fetchMap = createAsyncThunk(
  'indoorNavigation/fetchMap',
  async (mapId: string, { rejectWithValue }) => {
    // ✅ Validate mapId before calling service
    if (!mapId || !mapId.trim()) {
      console.error('🗺️ [IndoorNavigationSlice] ❌ fetchMap called with invalid mapId:', mapId);
      return rejectWithValue('Map ID is required');
    }
    
    try {
      console.log('🗺️ [IndoorNavigationSlice] Fetching map:', mapId);
      const mapService = getMapService();
      const map = await mapService.getMap(mapId);
      console.log('🗺️ [IndoorNavigationSlice] ✅ Map fetched successfully:', map.map_id);
      return map;
    } catch (error: any) {
      console.error('🗺️ [IndoorNavigationSlice] ❌ Failed to fetch map:', error);
      return rejectWithValue(error.message || 'Failed to fetch map');
    }
  }
);

/**
 * Create a new map
 */
export const createMap = createAsyncThunk(
  'indoorNavigation/createMap',
  async (data: {
    name: string;
    description?: string;
    width: number;
    height: number;
    fingerprint_points: FingerprintPoint[];
    floor_plan_image_url?: string;
  }, { rejectWithValue }) => {
    try {
      console.log('🗺️ [Redux] createMap thunk called with:', {
        name: data.name,
        width: data.width,
        height: data.height,
        fingerprint_points_count: data.fingerprint_points.length,
      });
      
      const mapService = getMapService();
      const beaconService = getBeaconService();
      
      const beaconConfigs = beaconService.getBeaconConfigs();
      console.log('🗺️ [Redux] Beacon configs from service:', beaconConfigs.length);
      
      // OPTION C: WiFi disabled - wifi_access_points is always empty array []
      const payload = {
        ...data,
        beacon_configs: beaconConfigs,
        wifi_access_points: [], // OPTION C: WiFi disabled - Always empty array
      };
      
      console.log('🗺️ [Redux] Calling mapService.createMap with payload:', {
        name: payload.name,
        fingerprint_points_count: payload.fingerprint_points.length,
        beacon_configs_count: payload.beacon_configs.length,
      });
      
      const map = await mapService.createMap(payload);
      
      console.log('🗺️ [Redux] ✅ Map created successfully:', map.map_id || map.id);
      return map;
    } catch (error: any) {
      console.error('🗺️ [Redux] ❌ createMap thunk error:', error);
      console.error('🗺️ [Redux] Error type:', error?.constructor?.name);
      console.error('🗺️ [Redux] Error message:', error?.message);
      console.error('🗺️ [Redux] Full error:', JSON.stringify(error, Object.getOwnPropertyNames(error), 2));
      return rejectWithValue(error?.message || error?.toString() || 'Failed to create map');
    }
  }
);

/**
 * Update map
 */
export const updateMap = createAsyncThunk(
  'indoorNavigation/updateMap',
  async (
    { mapId, data }: { mapId: string; data: any },
    { rejectWithValue }
  ) => {
    try {
      const mapService = getMapService();
      const updatedMap = await mapService.updateMap(mapId, data);
      return updatedMap;
    } catch (error: any) {
      return rejectWithValue(error.message || 'Failed to update map');
    }
  }
);

/**
 * Start position tracking
 */
export const startTracking = createAsyncThunk(
  'indoorNavigation/startTracking',
  async (
    { mapId, workdayId }: { mapId: string; workdayId: string },
    { rejectWithValue }
  ) => {
    try {
      const indoorNavService = getIndoorNavigationService();
      await indoorNavService.startTracking(mapId, workdayId);
      return { mapId, workdayId };
    } catch (error: any) {
      return rejectWithValue(error.message || 'Failed to start tracking');
    }
  }
);

/**
 * Stop position tracking
 */
export const stopTracking = createAsyncThunk(
  'indoorNavigation/stopTracking',
  async (_, { rejectWithValue }) => {
    try {
      const indoorNavService = getIndoorNavigationService();
      await indoorNavService.stopTracking();
    } catch (error: any) {
      return rejectWithValue(error.message || 'Failed to stop tracking');
    }
  }
);

// Slice
const indoorNavigationSlice = createSlice({
  name: 'indoorNavigation',
  initialState,
  reducers: {
    // Map actions
    setMapData: (state, action: PayloadAction<MapData | null>) => {
      state.currentMap = action.payload;
    },
    clearMapData: (state) => {
      state.currentMap = null;
    },
    
    // Position actions
    setCurrentPosition: (state, action: PayloadAction<CalculatedPosition | null>) => {
      state.currentPosition = action.payload;
      if (action.payload) {
        state.positioningMethod = action.payload.positioning_method;
        
        // Update current zone
        if (action.payload.zone_id && action.payload.zone_name) {
          const newZone = {
            id: action.payload.zone_id,
            name: action.payload.zone_name,
          };
          
          // Check if zone changed
          if (!state.currentZone || state.currentZone.id !== newZone.id) {
            // Log zone exit
            if (state.currentZone) {
              const visit = state.zoneVisits.find(v => v.zone_id === state.currentZone!.id && !v.exit_time);
              if (visit) {
                visit.exit_time = Date.now();
                visit.duration_seconds = Math.floor((visit.exit_time - visit.enter_time) / 1000);
              }
            }
            
            // Log zone entry
            state.zoneVisits.push({
              zone_id: newZone.id,
              zone_name: newZone.name,
              enter_time: Date.now(),
            });
          }
          
          state.currentZone = newZone;
        }
      }
    },
    clearCurrentPosition: (state) => {
      state.currentPosition = null;
      state.positioningMethod = null;
    },
    
    // Movement path actions
    addToMovementPath: (state, action: PayloadAction<CalculatedPosition>) => {
      state.movementPath.push({
        x: action.payload.x,
        y: action.payload.y,
        timestamp: action.payload.timestamp,
        zone_id: action.payload.zone_id,
        zone_name: action.payload.zone_name,
      });
    },
    clearMovementPath: (state) => {
      state.movementPath = [];
    },
    setShowPath: (state, action: PayloadAction<boolean>) => {
      state.showPath = action.payload;
    },
    
    // Tracking actions
    setIsTracking: (state, action: PayloadAction<boolean>) => {
      state.isTracking = action.payload;
    },
    setPositioningMethod: (state, action: PayloadAction<'beacon' | 'wifi' | 'hybrid' | null>) => {
      state.positioningMethod = action.payload;
    },
    
    // Mapping actions
    startMapping: (state) => {
      state.isMapping = true;
      state.mappingProgress = 0;
      state.mappingPoints = [];
    },
    stopMapping: (state) => {
      state.isMapping = false;
      state.mappingProgress = 0;
    },
    addMappingPoint: (state, action: PayloadAction<FingerprintPoint>) => {
      state.mappingPoints.push(action.payload);
      state.mappingProgress = (state.mappingPoints.length / 30) * 100; // Assuming 30 points target
    },
    setMappingProgress: (state, action: PayloadAction<number>) => {
      state.mappingProgress = action.payload;
    },
    clearMappingPoints: (state) => {
      state.mappingPoints = [];
      state.mappingProgress = 0;
    },
    
    // Map editing actions
    startEditingMap: (state, action: PayloadAction<string>) => {
      state.isEditingMap = true;
      state.editingMapId = action.payload;
      state.drawingMode = false;
      state.newZonePoints = [];
      state.editingZone = null;
    },
    stopEditingMap: (state) => {
      state.isEditingMap = false;
      state.editingMapId = null;
      state.drawingMode = false;
      state.newZonePoints = [];
      state.editingZone = null;
    },
    setEditingZone: (state, action: PayloadAction<{ id: string; name: string; polygon: Array<{ x: number; y: number }> } | null>) => {
      state.editingZone = action.payload;
    },
    setDrawingMode: (state, action: PayloadAction<boolean>) => {
      state.drawingMode = action.payload;
      if (!action.payload) {
        state.newZonePoints = [];
      }
    },
    addZonePoint: (state, action: PayloadAction<{ x: number; y: number }>) => {
      state.newZonePoints.push(action.payload);
    },
    clearZonePoints: (state) => {
      state.newZonePoints = [];
    },
    
    // Error actions
    setError: (state, action: PayloadAction<string | null>) => {
      state.error = action.payload;
    },
    clearError: (state) => {
      state.error = null;
    },
    
    // Zone visits
    clearZoneVisits: (state) => {
      state.zoneVisits = [];
      state.currentZone = null;
    },
  },
  extraReducers: (builder) => {
    // Fetch maps
    builder
      .addCase(fetchMaps.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchMaps.fulfilled, (state, action) => {
        state.loading = false;
        console.log('🗺️ [IndoorNavigationSlice] fetchMaps.fulfilled - received', action.payload.length, 'maps');
        if (action.payload.length > 0) {
          console.log('🗺️ [IndoorNavigationSlice] First map in payload:', {
            map_id: action.payload[0].map_id,
            name: action.payload[0].name,
            has_map_id: !!action.payload[0].map_id,
          });
        }
        state.availableMaps = action.payload;
        console.log('🗺️ [IndoorNavigationSlice] ✅ availableMaps updated, count:', state.availableMaps.length);
      })
      .addCase(fetchMaps.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });
    
    // Fetch map
    builder
      .addCase(fetchMap.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchMap.fulfilled, (state, action) => {
        state.loading = false;
        state.currentMap = action.payload;
      })
      .addCase(fetchMap.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });
    
    // Create map
    builder
      .addCase(createMap.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(createMap.fulfilled, (state, action) => {
        console.log('🗺️ [IndoorNavigationSlice] Map created successfully!');
        console.log('🗺️ [IndoorNavigationSlice] Map ID:', action.payload?.map_id);
        console.log('🗺️ [IndoorNavigationSlice] Map Name:', action.payload?.name);
        console.log('🗺️ [IndoorNavigationSlice] Map has beacons:', action.payload?.beacons?.length || 0);
        console.log('🗺️ [IndoorNavigationSlice] Map has zones:', action.payload?.zones?.length || 0);
        
        // ✅ DEBUG: Log detailed map data being stored
        console.log('🗺️ [DEBUG] Storing Map Data in Redux State:');
        console.log(`  Map ID: ${action.payload?.map_id || action.payload?.id || 'MISSING'}`);
        console.log(`  Beacons: ${action.payload?.beacons?.length || 0}`);
        if (action.payload?.beacons && action.payload.beacons.length > 0) {
          console.log('  Beacon Details:');
          action.payload.beacons.forEach((b: any, idx: number) => {
            const pos = b.position || {};
            console.log(`    [${idx}] ${b.beacon_id || b.id}: position=(${pos.x || 'MISSING'}, ${pos.y || 'MISSING'})`);
          });
        }
        console.log(`  Zones: ${action.payload?.zones?.length || 0}`);
        if (action.payload?.zones && action.payload.zones.length > 0) {
          console.log('  Zone Details:');
          action.payload.zones.forEach((z: any, idx: number) => {
            console.log(`    [${idx}] ${z.name || 'unnamed'}: ${z.polygon?.length || 0} polygon points`);
          });
        }
        console.log('🗺️ [IndoorNavigationSlice] Full map data:', JSON.stringify(action.payload, null, 2));
        
        state.loading = false;
        // ✅ Set the newly created map as current map
        state.currentMap = action.payload;
        console.log('🗺️ [DEBUG] ✅ Map stored in state.currentMap - ready for rendering');
        state.isMapping = false;
        state.mappingPoints = [];
        state.mappingProgress = 0;
        
        // ✅ Add to available maps list if not already there
        const mapSummary = {
          map_id: action.payload.map_id,
          name: action.payload.name,
          description: action.payload.description,
          created_at: action.payload.created_at,
          updated_at: action.payload.updated_at,
          beacon_count: action.payload.beacons?.length || 0,
          zone_count: action.payload.zones?.length || 0,
          is_active: true,
        };
        const existingIndex = state.availableMaps.findIndex(m => m.map_id === mapSummary.map_id);
        if (existingIndex >= 0) {
          state.availableMaps[existingIndex] = mapSummary;
        } else {
          state.availableMaps.unshift(mapSummary); // Add to beginning
        }
        
        console.log('🗺️ [IndoorNavigationSlice] ✅ currentMap set in state');
        console.log('🗺️ [IndoorNavigationSlice] ✅ Map added to availableMaps list');
      })
      .addCase(createMap.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
        state.isMapping = false;
      });
    
    // Update map
    builder
      .addCase(updateMap.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(updateMap.fulfilled, (state, action) => {
        state.loading = false;
        state.currentMap = action.payload;
        state.isEditingMap = false;
      })
      .addCase(updateMap.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });
    
    // Start tracking
    builder
      .addCase(startTracking.fulfilled, (state) => {
        state.isTracking = true;
      })
      .addCase(startTracking.rejected, (state, action) => {
        state.error = action.payload as string;
        state.isTracking = false;
      });
    
    // Stop tracking
    builder
      .addCase(stopTracking.fulfilled, (state) => {
        state.isTracking = false;
      });
  },
});

export const {
  setMapData,
  clearMapData,
  setCurrentPosition,
  clearCurrentPosition,
  addToMovementPath,
  clearMovementPath,
  setShowPath,
  setIsTracking,
  setPositioningMethod,
  startMapping,
  stopMapping,
  addMappingPoint,
  setMappingProgress,
  clearMappingPoints,
  startEditingMap,
  stopEditingMap,
  setEditingZone,
  setDrawingMode,
  addZonePoint,
  clearZonePoints,
  setError,
  clearError,
  clearZoneVisits,
} = indoorNavigationSlice.actions;

export default indoorNavigationSlice.reducer;

