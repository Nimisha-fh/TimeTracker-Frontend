import AsyncStorage from '@react-native-async-storage/async-storage';

// Fallback to AsyncStorage for now, but structure ready for SQLite
// In a real implementation, you would use expo-sqlite or react-native-sqlite-storage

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
  private isInitialized = false;

  // Initialize the storage service
  async initialize(): Promise<void> {
    if (this.isInitialized) return;

    try {
      // For now, we'll use AsyncStorage as fallback
      // In production, you would initialize SQLite here
      console.log('SQLite storage service initialized (using AsyncStorage fallback)');
      this.isInitialized = true;
    } catch (error) {
      console.error('Failed to initialize SQLite storage service:', error);
    }
  }

  // Add a point to the queue
  async addPoint(point: QueuedPoint): Promise<void> {
    try {
      const queue = await this.getQueue();
      queue.push(point);

      // Limit queue size to 5,000 points
      if (queue.length > 5000) {
        queue.splice(0, queue.length - 5000);
        console.log('Queue limit reached, dropped oldest points');
      }

      await this.saveQueue(queue);
    } catch (error) {
      console.error('Error adding point to queue:', error);
    }
  }

  // Get all queued points
  async getQueue(): Promise<QueuedPoint[]> {
    try {
      const queueData = await AsyncStorage.getItem('location_tracking_queue');
      return queueData ? JSON.parse(queueData) : [];
    } catch (error) {
      console.error('Error getting queue from storage:', error);
      return [];
    }
  }

  // Save queue to storage
  async saveQueue(queue: QueuedPoint[]): Promise<void> {
    try {
      await AsyncStorage.setItem('location_tracking_queue', JSON.stringify(queue));
    } catch (error) {
      console.error('Error saving queue to storage:', error);
    }
  }

  // Get queue length
  async getQueueLength(): Promise<number> {
    const queue = await this.getQueue();
    return queue.length;
  }

  // Remove points from queue (after successful upload)
  async removePoints(pointIds: number[]): Promise<void> {
    try {
      const queue = await this.getQueue();
      const filteredQueue = queue.filter(point => !pointIds.includes(point.id || 0));
      await this.saveQueue(filteredQueue);
    } catch (error) {
      console.error('Error removing points from queue:', error);
    }
  }

  // Clear entire queue
  async clearQueue(): Promise<void> {
    try {
      await AsyncStorage.removeItem('location_tracking_queue');
    } catch (error) {
      console.error('Error clearing queue:', error);
    }
  }

  // Get points for batch upload (up to batchSize)
  async getBatchForUpload(batchSize: number = 200): Promise<QueuedPoint[]> {
    try {
      const queue = await this.getQueue();
      return queue.slice(0, batchSize);
    } catch (error) {
      console.error('Error getting batch for upload:', error);
      return [];
    }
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
      'SQLiteStorageService not initialized. Call initializeSQLiteStorageService first.'
    );
  }
  return sqliteStorageServiceInstance;
};


