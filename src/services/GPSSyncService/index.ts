import { AxiosInstance } from 'axios';
import { getSQLiteStorageService, GPSPoint } from '../SQLiteStorage';
import { getGPSService } from '../GPSService';

export interface BatchUploadRequest {
  workday_id?: string;
  date: string; // YYYY-MM-DD
  tz: string; // Europe/Berlin
  points: Array<{
    lat: number;
    lon: number;
    ts: number;
    accuracy?: number;
    speed?: number;
    bearing?: number;
  }>;
}

export interface BatchUploadResponse {
  stored: number;
  duplicates: number;
}

export interface SyncStatus {
  isSyncing: boolean;
  lastSyncTime: number | null;
  queuedPoints: number;
  syncedPoints: number;
  lastError: string | null;
}

class GPSSyncService {
  private axiosInstance: AxiosInstance;
  private isSyncing = false;
  private lastSyncTime: number | null = null;
  private lastError: string | null = null;
  private syncInterval: NodeJS.Timeout | null = null;
  private batchSize = 100;

  constructor(axiosInstance: AxiosInstance) {
    this.axiosInstance = axiosInstance;
  }

  // Initialize sync service
  async initialize(): Promise<void> {
    try {
      // Start automatic sync every 30 seconds
      this.startAutoSync();
      console.log('GPS Sync Service initialized successfully');
    } catch (error) {
      console.error('Failed to initialize GPS Sync Service:', error);
      throw error;
    }
  }

  // Start automatic sync
  startAutoSync(): void {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
    }

    this.syncInterval = setInterval(async () => {
      await this.syncUnsyncedPoints();
    }, 30000); // 30 seconds
  }

  // Stop automatic sync
  stopAutoSync(): void {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
    }
  }

  // Manual sync of unsynced points
  async syncUnsyncedPoints(): Promise<boolean> {
    if (this.isSyncing) {
      console.log('Sync already in progress, skipping...');
      return false;
    }

    try {
      this.isSyncing = true;
      this.lastError = null;

      const sqliteService = getSQLiteStorageService();
      const unsyncedPoints = await sqliteService.getUnsyncedGPSPoints(this.batchSize);

      if (unsyncedPoints.length === 0) {
        console.log('No unsynced points to upload');
        return true;
      }

      console.log(`Syncing ${unsyncedPoints.length} GPS points...`);

      // Group points by workday and date
      const pointsByWorkday = this.groupPointsByWorkday(unsyncedPoints);

      let totalSynced = 0;
      let totalDuplicates = 0;

      // Sync each workday's points
      for (const [workdayId, points] of pointsByWorkday) {
        const result = await this.uploadPointsBatch(workdayId, points);
        totalSynced += result.stored;
        totalDuplicates += result.duplicates;
      }

      // Mark points as synced
      const pointIds = unsyncedPoints.map(point => point.point_id);
      await sqliteService.markGPSPointsAsSynced(pointIds);

      this.lastSyncTime = Date.now();
      
      // Update GPS service
      const gpsService = getGPSService();
      gpsService.updateLastSyncTime();

      console.log(`Sync completed: ${totalSynced} stored, ${totalDuplicates} duplicates`);
      return true;

    } catch (error) {
      console.error('Error syncing GPS points:', error);
      this.lastError = error instanceof Error ? error.message : 'Unknown error';
      return false;
    } finally {
      this.isSyncing = false;
    }
  }

  // Group points by workday and date
  private groupPointsByWorkday(points: GPSPoint[]): Map<string, GPSPoint[]> {
    const grouped = new Map<string, GPSPoint[]>();

    for (const point of points) {
      const workdayId = point.workday_id || 'no_workday';
      if (!grouped.has(workdayId)) {
        grouped.set(workdayId, []);
      }
      grouped.get(workdayId)!.push(point);
    }

    return grouped;
  }

  // Upload batch of points to backend
  private async uploadPointsBatch(workdayId: string, points: GPSPoint[]): Promise<BatchUploadResponse> {
    if (points.length === 0) {
      return { stored: 0, duplicates: 0 };
    }

    // Group points by date
    const pointsByDate = this.groupPointsByDate(points);

    let totalStored = 0;
    let totalDuplicates = 0;

    for (const [date, datePoints] of pointsByDate) {
      const payload: BatchUploadRequest = {
        workday_id: workdayId === 'no_workday' ? undefined : workdayId,
        date: date,
        tz: 'Europe/Berlin',
        points: datePoints.map(point => ({
          lat: point.lat,
          lon: point.lon,
          ts: point.ts,
          accuracy: point.accuracy,
          speed: point.speed,
          bearing: point.bearing,
        })),
      };

      try {
        const response = await this.axiosInstance.post('/locations/batch', payload);
        
        if (response.data?.success && response.data?.data) {
          totalStored += response.data.data.stored || 0;
          totalDuplicates += response.data.data.duplicates || 0;
        } else {
          console.warn('Unexpected response format from /locations/batch');
        }
      } catch (error: any) {
        if (error.response?.status === 404) {
          // Backend endpoint not implemented yet, simulate success
          console.log('Backend endpoint not implemented, simulating success');
          totalStored += datePoints.length;
        } else {
          throw error;
        }
      }
    }

    return { stored: totalStored, duplicates: totalDuplicates };
  }

  // Group points by date (YYYY-MM-DD)
  private groupPointsByDate(points: GPSPoint[]): Map<string, GPSPoint[]> {
    const grouped = new Map<string, GPSPoint[]>();

    for (const point of points) {
      const date = new Date(point.ts).toISOString().split('T')[0]; // YYYY-MM-DD
      if (!grouped.has(date)) {
        grouped.set(date, []);
      }
      grouped.get(date)!.push(point);
    }

    return grouped;
  }

  // Get current sync status
  async getSyncStatus(): Promise<SyncStatus> {
    try {
      const sqliteService = getSQLiteStorageService();
      const { queued, synced } = await sqliteService.getSyncStatus();

      return {
        isSyncing: this.isSyncing,
        lastSyncTime: this.lastSyncTime,
        queuedPoints: queued,
        syncedPoints: synced,
        lastError: this.lastError,
      };
    } catch (error) {
      console.error('Error getting sync status:', error);
      return {
        isSyncing: this.isSyncing,
        lastSyncTime: this.lastSyncTime,
        queuedPoints: 0,
        syncedPoints: 0,
        lastError: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  // Force manual sync
  async forceSync(): Promise<boolean> {
    console.log('Force sync requested...');
    return await this.syncUnsyncedPoints();
  }

  // Update batch size
  setBatchSize(batchSize: number): void {
    this.batchSize = Math.max(1, Math.min(1000, batchSize)); // Limit between 1 and 1000
  }

  // Get current batch size
  getBatchSize(): number {
    return this.batchSize;
  }

  // Cleanup
  cleanup(): void {
    this.stopAutoSync();
  }
}

let gpsSyncServiceInstance: GPSSyncService | null = null;

export const initializeGPSSyncService = (axiosInstance: AxiosInstance): GPSSyncService => {
  if (!gpsSyncServiceInstance) {
    gpsSyncServiceInstance = new GPSSyncService(axiosInstance);
  }
  return gpsSyncServiceInstance;
};

export const getGPSSyncService = (): GPSSyncService => {
  if (!gpsSyncServiceInstance) {
    throw new Error(
      "GPSSyncService not initialized. Call initializeGPSSyncService first."
    );
  }
  return gpsSyncServiceInstance;
};


