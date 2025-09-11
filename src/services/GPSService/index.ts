import * as Location from 'expo-location';
import { Platform } from 'react-native';
import { getSQLiteStorageService, GPSPoint } from '../SQLiteStorage';

export interface GPSConfig {
  interval: number; // milliseconds
  accuracy: Location.Accuracy;
  distanceFilter: number; // meters
  timeInterval: number; // milliseconds
}

export interface GPSStatus {
  isTracking: boolean;
  hasPermission: boolean;
  isLocationEnabled: boolean;
  currentLocation: Location.LocationObject | null;
  pointsCollected: number;
  lastSyncTime: number | null;
}

const DEFAULT_GPS_CONFIG: GPSConfig = {
  interval: 10000, // 10 seconds
  accuracy: Location.Accuracy.Balanced,
  distanceFilter: 10, // 10 meters
  timeInterval: 10000, // 10 seconds
};

class GPSService {
  private locationSubscription: Location.LocationSubscription | null = null;
  private isTracking = false;
  private hasPermission = false;
  private isLocationEnabled = false;
  private currentLocation: Location.LocationObject | null = null;
  private pointsCollected = 0;
  private lastSyncTime: number | null = null;
  private currentWorkdayId: string | null = null;
  private config: GPSConfig = DEFAULT_GPS_CONFIG;

  // Initialize GPS service
  async initialize(): Promise<void> {
    try {
      await this.checkPermissions();
      await this.checkLocationServices();
      console.log('GPS Service initialized successfully');
    } catch (error) {
      console.error('Failed to initialize GPS Service:', error);
      throw error;
    }
  }

  // Check and request location permissions
  async checkPermissions(): Promise<boolean> {
    try {
      const { status } = await Location.getForegroundPermissionsAsync();
      
      if (status === 'granted') {
        this.hasPermission = true;
        return true;
      }

      const { status: newStatus } = await Location.requestForegroundPermissionsAsync();
      this.hasPermission = newStatus === 'granted';
      return this.hasPermission;
    } catch (error) {
      console.error('Error checking location permissions:', error);
      this.hasPermission = false;
      return false;
    }
  }

  // Check if location services are enabled
  async checkLocationServices(): Promise<boolean> {
    try {
      this.isLocationEnabled = await Location.hasServicesEnabledAsync();
      return this.isLocationEnabled;
    } catch (error) {
      console.error('Error checking location services:', error);
      this.isLocationEnabled = false;
      return false;
    }
  }

  // Start GPS tracking
  async startTracking(workdayId?: string): Promise<boolean> {
    if (this.isTracking) {
      console.log('GPS tracking already active');
      return true;
    }

    if (!this.hasPermission) {
      const permissionGranted = await this.checkPermissions();
      if (!permissionGranted) {
        console.error('Location permission not granted');
        return false;
      }
    }

    if (!this.isLocationEnabled) {
      const servicesEnabled = await this.checkLocationServices();
      if (!servicesEnabled) {
        console.error('Location services not enabled');
        return false;
      }
    }

    try {
      this.currentWorkdayId = workdayId || null;
      
      this.locationSubscription = await Location.watchPositionAsync(
        {
          accuracy: this.config.accuracy,
          timeInterval: this.config.timeInterval,
          distanceInterval: this.config.distanceFilter,
        },
        this.handleLocationUpdate.bind(this)
      );

      this.isTracking = true;
      console.log('GPS tracking started');
      return true;
    } catch (error) {
      console.error('Error starting GPS tracking:', error);
      return false;
    }
  }

  // Stop GPS tracking
  async stopTracking(): Promise<void> {
    if (this.locationSubscription) {
      this.locationSubscription.remove();
      this.locationSubscription = null;
    }

    this.isTracking = false;
    this.currentWorkdayId = null;
    console.log('GPS tracking stopped');
  }

  // Handle location updates
  private async handleLocationUpdate(location: Location.LocationObject): Promise<void> {
    try {
      this.currentLocation = location;
      
      // Generate UUID for point_id
      const pointId = this.generateUUID();
      
      // Create GPS point
      const gpsPoint: Omit<GPSPoint, 'id' | 'created_at'> = {
        point_id: pointId,
        workday_id: this.currentWorkdayId || undefined,
        ts: location.timestamp,
        lat: location.coords.latitude,
        lon: location.coords.longitude,
        accuracy: location.coords.accuracy || undefined,
        speed: location.coords.speed || undefined,
        bearing: location.coords.heading || undefined,
        is_synced: false,
      };

      // Store in SQLite
      const sqliteService = getSQLiteStorageService();
      await sqliteService.addGPSPoint(gpsPoint);
      
      this.pointsCollected++;
      
      if (__DEV__) {
        console.log(`GPS point collected: ${pointId} at ${new Date(location.timestamp).toISOString()}`);
      }
    } catch (error) {
      console.error('Error handling location update:', error);
    }
  }

  // Generate UUID for point_id
  private generateUUID(): string {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
      const r = Math.random() * 16 | 0;
      const v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  // Get current GPS status
  getStatus(): GPSStatus {
    return {
      isTracking: this.isTracking,
      hasPermission: this.hasPermission,
      isLocationEnabled: this.isLocationEnabled,
      currentLocation: this.currentLocation,
      pointsCollected: this.pointsCollected,
      lastSyncTime: this.lastSyncTime,
    };
  }

  // Update configuration
  updateConfig(config: Partial<GPSConfig>): void {
    this.config = { ...this.config, ...config };
  }

  // Set workday ID
  setWorkdayId(workdayId: string | null): void {
    this.currentWorkdayId = workdayId;
  }

  // Get current location
  getCurrentLocation(): Location.LocationObject | null {
    return this.currentLocation;
  }

  // Reset points collected counter
  resetPointsCollected(): void {
    this.pointsCollected = 0;
  }

  // Update last sync time
  updateLastSyncTime(): void {
    this.lastSyncTime = Date.now();
  }

  // Get GPS points for current workday
  async getGPSPointsForCurrentWorkday(): Promise<GPSPoint[]> {
    if (!this.currentWorkdayId) {
      return [];
    }

    try {
      const sqliteService = getSQLiteStorageService();
      return await sqliteService.getGPSPointsForWorkday(this.currentWorkdayId);
    } catch (error) {
      console.error('Error getting GPS points for workday:', error);
      return [];
    }
  }

  // Get sync status
  async getSyncStatus(): Promise<{ queued: number; synced: number }> {
    try {
      const sqliteService = getSQLiteStorageService();
      return await sqliteService.getSyncStatus();
    } catch (error) {
      console.error('Error getting sync status:', error);
      return { queued: 0, synced: 0 };
    }
  }
}

let gpsServiceInstance: GPSService | null = null;

export const initializeGPSService = (): GPSService => {
  if (!gpsServiceInstance) {
    gpsServiceInstance = new GPSService();
  }
  return gpsServiceInstance;
};

export const getGPSService = (): GPSService => {
  if (!gpsServiceInstance) {
    throw new Error(
      "GPSService not initialized. Call initializeGPSService first."
    );
  }
  return gpsServiceInstance;
};
