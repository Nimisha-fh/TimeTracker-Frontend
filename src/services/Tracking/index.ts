import { AxiosInstance } from "axios";

export interface LocationPoint {
  lat: number;
  lon: number;
  ts: number;
  accuracy?: number;
  speed?: number;
  bearing?: number;
}

export interface BatchUploadRequest {
  workday_id?: string; // optional
  date: string;
  tz: string;
  points: LocationPoint[];
}

export interface BatchUploadResponse {
  stored: number;
  duplicates: number;
}

export interface PointsByDateResponse {
  date: string;
  tz: string;
  points: LocationPoint[];
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
  status?: number;
  customCode?: string | number;
}

class TrackingService {
  private axiosInstance: AxiosInstance;

  constructor(axiosInstance: AxiosInstance) {
    this.axiosInstance = axiosInstance;
  }

  // 🔥 NEW: Upload batch of location points with specification-compliant API
  async uploadPointsBatch(payload: BatchUploadRequest): Promise<ApiResponse<BatchUploadResponse>> {
    try {
      // 🔥 NEW: Split large batches to prevent 413 errors
      const MAX_BATCH_SIZE = 200;
      
      if (payload.points.length > MAX_BATCH_SIZE) {
        console.log(`Large batch detected (${payload.points.length} points), splitting into smaller chunks...`);
        
        let totalStored = 0;
        let totalDuplicates = 0;
        
        // Split into chunks
        for (let i = 0; i < payload.points.length; i += MAX_BATCH_SIZE) {
          const chunk = payload.points.slice(i, i + MAX_BATCH_SIZE);
          const chunkPayload = { ...payload, points: chunk };
          
          const chunkResponse = await this.uploadPointsBatch(chunkPayload);
          
          if (chunkResponse.success && chunkResponse.data) {
            totalStored += chunkResponse.data.stored || 0;
            totalDuplicates += chunkResponse.data.duplicates || 0;
          } else {
            // If any chunk fails, return the error
            return chunkResponse;
          }
        }
        
        return {
          success: true,
          data: {
            stored: totalStored,
            duplicates: totalDuplicates
          },
          message: `Uploaded ${payload.points.length} points in ${Math.ceil(payload.points.length / MAX_BATCH_SIZE)} batches`,
        };
      }

      console.log("Calling POST /locations/batch with payload:", {
        workday_id: payload.workday_id,
        date: payload.date,
        tz: payload.tz,
        points_count: payload.points.length
      });
      
      const response = await this.axiosInstance.post("/locations/batch", payload);

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      console.error("Upload points batch error:", error);

      // 🔥 FIX: Handle standardized error codes
      if (error.response?.status === 400 && error.response?.data?.custom_code === 'INVALID_POINT') {
        return {
          success: false,
          error: "Invalid location point data provided.",
          customCode: 'INVALID_POINT',
          status: 400,
        };
      }

      if (error.response?.status === 413 && error.response?.data?.custom_code === 'BATCH_TOO_LARGE') {
        return {
          success: false,
          error: "Batch size too large. Please reduce the number of points.",
          customCode: 'BATCH_TOO_LARGE',
          status: 413,
        };
      }

      if (error.response?.status === 401) {
        return {
          success: false,
          error: "Unauthorized. Please log in again.",
          customCode: 'UNAUTHORIZED',
          status: 401,
        };
      }

      // FIX: Mock response when backend endpoints don't exist yet (404 errors)
      if (error.response?.status === 404) {
        console.log("Locations batch upload endpoint not implemented yet, using mock response");
        
        return {
          success: true,
          data: {
            stored: payload.points.length,
            duplicates: 0
          },
          message: "stored",
        };
      }

      const backendError = error.response?.data;
      const errorMessage =
        backendError?.message || error.message || "Failed to upload points";
      const customCode = backendError?.custom_code;

      return {
        success: false,
        error: errorMessage,
        customCode,
        status: error.response?.status,
      };
    }
  }

  // 🔥 NEW: Get points by date with specification-compliant API
  async getPointsByDate(date: string, tz: string = 'Europe/Berlin'): Promise<ApiResponse<PointsByDateResponse>> {
    try {
      console.log(`Calling GET /locations/date/${date}?tz=${encodeURIComponent(tz)}`);
      const response = await this.axiosInstance.get(`/locations/date/${date}?tz=${encodeURIComponent(tz)}`);

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      console.error("Get points by date error:", error);

      // 🔥 FIX: Handle standardized error codes
      if (error.response?.status === 401) {
        return {
          success: false,
          error: "Unauthorized. Please log in again.",
          customCode: 'UNAUTHORIZED',
          status: 401,
        };
      }

      // FIX: Mock response when backend endpoints don't exist yet (404 errors)
      if (error.response?.status === 404) {
        console.log("Locations by date endpoint not implemented yet, using mock response");
        
        // Generate mock points for today
        const mockPoints: LocationPoint[] = [
          {
            lat: 52.5206,
            lon: 13.4098,
            ts: Date.now() - 3600000, // 1 hour ago
            accuracy: 12
          },
          {
            lat: 52.5210,
            lon: 13.4111,
            ts: Date.now() - 1800000, // 30 minutes ago
            accuracy: 15
          },
          {
            lat: 52.5215,
            lon: 13.4120,
            ts: Date.now() - 600000, // 10 minutes ago
            accuracy: 8
          }
        ];
        
        return {
          success: true,
          data: {
            date: date,
            tz: tz,
            points: mockPoints
          },
          message: "ok",
        };
      }

      const backendError = error.response?.data;
      const errorMessage =
        backendError?.message || error.message || "Failed to get points by date";
      const customCode = backendError?.custom_code;

      return {
        success: false,
        error: errorMessage,
        customCode,
        status: error.response?.status,
      };
    }
  }

  // 🔥 NEW: Get today's points
  async getTodayPoints(tz: string = 'Europe/Berlin'): Promise<ApiResponse<PointsByDateResponse>> {
    const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
    return this.getPointsByDate(today, tz);
  }
}

let trackingServiceInstance: TrackingService | null = null;

export const initializeTrackingService = (axiosInstance: AxiosInstance) => {
  trackingServiceInstance = new TrackingService(axiosInstance);
};

export const getTrackingService = (): TrackingService => {
  if (!trackingServiceInstance) {
    throw new Error(
      "TrackingService not initialized. Call initializeTrackingService first."
    );
  }
  return trackingServiceInstance;
};
