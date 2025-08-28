import * as SQLite from 'expo-sqlite';
import { Platform } from 'react-native';

export interface GPSPoint {
  id?: number;
  point_id: string; // UUID
  workday_id?: string;
  ts: number; // epoch ms UTC
  lat: number;
  lon: number;
  accuracy?: number;
  speed?: number;
  bearing?: number;
  is_synced: boolean;
  created_at?: number;
}

export interface QueuedPoint {
  id?: number;
  lat: number;
  lon: number;
  ts: number;
  accuracy?: number;
  speed?: number;
  bearing?: number;
  queuedAt: number;
}

class SQLiteStorageService {
  private db: SQLite.SQLiteDatabase | null = null;
  private isInitialized = false;

  // Initialize the SQLite database
  async initialize(): Promise<void> {
    if (this.isInitialized) return;

    try {
      // Open SQLite database
      this.db = await SQLite.openDatabaseAsync('timetracker.db');
      
      // Create GPS points table
      await this.createTables();
      
      console.log('SQLite storage service initialized successfully');
      this.isInitialized = true;
    } catch (error) {
      console.error('Failed to initialize SQLite storage service:', error);
      throw error;
    }
  }

  // Create necessary tables
  private async createTables(): Promise<void> {
    if (!this.db) throw new Error('Database not initialized');

    const createGPSPointsTable = `
      CREATE TABLE IF NOT EXISTS gps_points (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        point_id TEXT UNIQUE NOT NULL,
        workday_id TEXT,
        ts INTEGER NOT NULL,
        lat REAL NOT NULL,
        lon REAL NOT NULL,
        accuracy REAL,
        speed REAL,
        bearing REAL,
        is_synced INTEGER DEFAULT 0,
        created_at INTEGER DEFAULT (strftime('%s', 'now'))
      );
    `;

    await this.db.execAsync(createGPSPointsTable);
  }

  // Add a GPS point to the database
  async addGPSPoint(point: Omit<GPSPoint, 'id' | 'created_at'>): Promise<number> {
    if (!this.db) throw new Error('Database not initialized');

    const insertQuery = `
      INSERT INTO gps_points (point_id, workday_id, ts, lat, lon, accuracy, speed, bearing, is_synced)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const result = await this.db.runAsync(insertQuery, [
      point.point_id,
      point.workday_id || null,
      point.ts,
      point.lat,
      point.lon,
      point.accuracy || null,
      point.speed || null,
      point.bearing || null,
      point.is_synced ? 1 : 0
    ]);

    return result.lastInsertRowId;
  }

  // Get all GPS points for a workday
  async getGPSPointsForWorkday(workdayId: string): Promise<GPSPoint[]> {
    if (!this.db) throw new Error('Database not initialized');

    const query = `
      SELECT * FROM gps_points 
      WHERE workday_id = ? 
      ORDER BY ts ASC
    `;

    const result = await this.db.getAllAsync(query, [workdayId]);
    return result.map((row: any) => ({
      ...row,
      is_synced: Boolean(row.is_synced)
    }));
  }

  // Get unsynced GPS points for batch upload
  async getUnsyncedGPSPoints(limit: number = 100): Promise<GPSPoint[]> {
    if (!this.db) throw new Error('Database not initialized');

    const query = `
      SELECT * FROM gps_points 
      WHERE is_synced = 0 
      ORDER BY ts ASC 
      LIMIT ?
    `;

    const result = await this.db.getAllAsync(query, [limit]);
    return result.map((row: any) => ({
      ...row,
      is_synced: Boolean(row.is_synced)
    }));
  }

  // Mark GPS points as synced
  async markGPSPointsAsSynced(pointIds: string[]): Promise<void> {
    if (!this.db || pointIds.length === 0) return;

    const placeholders = pointIds.map(() => '?').join(',');
    const query = `
      UPDATE gps_points 
      SET is_synced = 1 
      WHERE point_id IN (${placeholders})
    `;

    await this.db.runAsync(query, pointIds);
  }

  // Get sync status (queued vs synced count)
  async getSyncStatus(): Promise<{ queued: number; synced: number }> {
    if (!this.db) throw new Error('Database not initialized');

    const queuedQuery = 'SELECT COUNT(*) as count FROM gps_points WHERE is_synced = 0';
    const syncedQuery = 'SELECT COUNT(*) as count FROM gps_points WHERE is_synced = 1';

    const queuedResult = await this.db.getFirstAsync(queuedQuery) as any;
    const syncedResult = await this.db.getFirstAsync(syncedQuery) as any;

    return {
      queued: queuedResult?.count || 0,
      synced: syncedResult?.count || 0
    };
  }

  // Clear old GPS points (keep last 30 days)
  async clearOldGPSPoints(): Promise<void> {
    if (!this.db) throw new Error('Database not initialized');

    const thirtyDaysAgo = Date.now() - (30 * 24 * 60 * 60 * 1000);
    const query = 'DELETE FROM gps_points WHERE ts < ?';

    await this.db.runAsync(query, [thirtyDaysAgo]);
  }

  // Get total GPS points count
  async getTotalGPSPointsCount(): Promise<number> {
    if (!this.db) throw new Error('Database not initialized');

    const result = await this.db.getFirstAsync('SELECT COUNT(*) as count FROM gps_points') as any;
    return result?.count || 0;
  }

  // Legacy methods for backward compatibility (using AsyncStorage fallback)
  async addPoint(point: QueuedPoint): Promise<void> {
    // Convert to GPS point format
    const gpsPoint: Omit<GPSPoint, 'id' | 'created_at'> = {
      point_id: `legacy_${Date.now()}_${Math.random()}`,
      ts: point.ts,
      lat: point.lat,
      lon: point.lon,
      accuracy: point.accuracy,
      speed: point.speed,
      bearing: point.bearing,
      is_synced: false
    };

    await this.addGPSPoint(gpsPoint);
  }

  async getQueue(): Promise<QueuedPoint[]> {
    const unsyncedPoints = await this.getUnsyncedGPSPoints(5000);
    return unsyncedPoints.map(point => ({
      id: point.id,
      lat: point.lat,
      lon: point.lon,
      ts: point.ts,
      accuracy: point.accuracy,
      speed: point.speed,
      bearing: point.bearing,
      queuedAt: point.created_at || Date.now()
    }));
  }

  async getQueueLength(): Promise<number> {
    const status = await this.getSyncStatus();
    return status.queued;
  }

  async removePoints(pointIds: number[]): Promise<void> {
    // Convert to point_id strings for the new method
    const points = await this.getUnsyncedGPSPoints(5000);
    const pointIdsToRemove = points
      .filter(point => point.id && pointIds.includes(point.id))
      .map(point => point.point_id);
    
    await this.markGPSPointsAsSynced(pointIdsToRemove);
  }

  async clearQueue(): Promise<void> {
    if (!this.db) throw new Error('Database not initialized');
    await this.db.runAsync('DELETE FROM gps_points WHERE is_synced = 0');
  }

  async getBatchForUpload(batchSize: number = 100): Promise<QueuedPoint[]> {
    const unsyncedPoints = await this.getUnsyncedGPSPoints(batchSize);
    return unsyncedPoints.map(point => ({
      id: point.id,
      lat: point.lat,
      lon: point.lon,
      ts: point.ts,
      accuracy: point.accuracy,
      speed: point.speed,
      bearing: point.bearing,
      queuedAt: point.created_at || Date.now()
    }));
  }
}

let sqliteStorageServiceInstance: SQLiteStorageService | null = null;

export const initializeSQLiteStorageService = (): SQLiteStorageService => {
  if (!sqliteStorageServiceInstance) {
    sqliteStorageServiceInstance = new SQLiteStorageService();
  }
  return sqliteStorageServiceInstance;
};

export const getSQLiteStorageService = (): SQLiteStorageService => {
  if (!sqliteStorageServiceInstance) {
    throw new Error(
      "SQLiteStorageService not initialized. Call initializeSQLiteStorageService first."
    );
  }
  return sqliteStorageServiceInstance;
};


