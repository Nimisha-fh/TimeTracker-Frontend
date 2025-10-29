import { AxiosInstance } from "axios";

export interface Workday {
  id: string;
  start_ts: number; // Epoch milliseconds
  end_ts?: number; // Epoch milliseconds
  status: 'active' | 'completed';
  total_duration_seconds?: number; // Only for completed workdays
  total_duration?: number; // Backend might return this field (converted to total_duration_seconds)
}

export interface StartWorkdayRequest {
  start_ts: number; // Epoch milliseconds
  tz: string; // Timezone (e.g., "Europe/Berlin")
}

export interface EndWorkdayRequest {
  workday_id: string;
  end_ts: number; // Epoch milliseconds
  tz: string; // Timezone (e.g., "Europe/Berlin")
  last_activity_end_ts?: number; // Last activity end timestamp for buffer calculation
}

export interface WorkdayResponse {
  workday: Workday;
}

export interface CurrentWorkdayResponse {
  workday: Workday | null; // null if no active workday
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
  status?: number;
  customCode?: string | number;
}

class WorkdayService {
  private axiosInstance: AxiosInstance;

  constructor(axiosInstance: AxiosInstance) {
    this.axiosInstance = axiosInstance;
  }

  // 🔥 FIXED: Validate and convert timestamp to epoch milliseconds
  private validateAndConvertTimestamp(timestamp: any): number | null {
    if (!timestamp) return null;
    
    let num: number;
    if (typeof timestamp === 'string') {
      num = new Date(timestamp).getTime(); // Convert ISO string to epoch ms
    } else if (typeof timestamp === 'number') {
      num = timestamp;
    } else {
      return null;
    }
    
    return Number.isFinite(num) && num > 0 ? num : null;
  }

  // 🔥 FIXED: Start workday with epoch milliseconds only
  async startWorkday(startTs: number, tz: string = 'Europe/Berlin'): Promise<ApiResponse<WorkdayResponse>> {
    try {
      const response = await this.axiosInstance.post("/workday/start", {
        start_ts: startTs, // epoch milliseconds
        tz: tz,
      });

      // 🔥 FIX: Validate and convert response timestamps to epoch ms
      if (response.data?.data?.workday) {
        const workday = response.data.data.workday;
        const validatedStartTs = this.validateAndConvertTimestamp(workday.start_ts);
        
        if (validatedStartTs !== null) {
          workday.start_ts = validatedStartTs;
        }
      }

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      console.error("Start workday error:", error);

      // FIX: Mock response when backend endpoints don't exist yet (404 errors)
      if (error.response?.status === 404) {
        console.log("Start workday endpoint not implemented yet, using mock response");
        const mockWorkday: Workday = {
          id: `wd_${Date.now()}`,
          start_ts: startTs,
          status: 'active',
        };
        
        return {
          success: true,
          data: { workday: mockWorkday },
          message: "Workday started successfully (mock)",
        };
      }

      const backendError = error.response?.data;
      const errorMessage =
        backendError?.message || error.message || "Failed to start workday";
      const customCode = backendError?.custom_code;

      // 🔥 FIX: Handle standardized error codes
      if (error.response?.status === 409 && customCode === 'ACTIVE_WORKDAY_EXISTS') {
        return {
          success: false,
          error: "An active workday already exists. Please check your current workday status.",
          customCode: 'ACTIVE_WORKDAY_EXISTS',
          status: 409,
        };
      }
      
      if (error.response?.status === 400 && customCode === 'NO_ACTIVE_WORKDAY') {
        return {
          success: false,
          error: "No active workday found to end.",
          customCode: 'NO_ACTIVE_WORKDAY',
          status: 400,
        };
      }
      
      if (error.response?.status === 409 && customCode === 'ALREADY_ENDED') {
        return {
          success: false,
          error: "This workday has already been ended.",
          customCode: 'ALREADY_ENDED',
          status: 409,
        };
      }
      
      if (error.response?.status === 404 && customCode === 'WORKDAY_NOT_FOUND') {
        return {
          success: false,
          error: "Workday not found.",
          customCode: 'WORKDAY_NOT_FOUND',
          status: 404,
        };
      }

      return {
        success: false,
        error: errorMessage,
        customCode,
        status: error.response?.status,
      };
    }
  }

  // 🔥 FIXED: End workday with epoch milliseconds
  async endWorkday(workdayId: string, endTs: number, tz: string = 'Europe/Berlin', lastActivityEndTs?: number): Promise<ApiResponse<WorkdayResponse>> {
    try {
      const requestData: EndWorkdayRequest = {
        workday_id: workdayId,
        end_ts: endTs,
        tz: tz,
      };
      
      // Include last_activity_end_ts if provided
      if (lastActivityEndTs) {
        requestData.last_activity_end_ts = lastActivityEndTs;
      }
      
      console.log('📤 Ending workday with request:', requestData);
      
      const response = await this.axiosInstance.post(`/workday/end`, requestData);

      // 🔥 FIX: Validate and convert response timestamps to epoch ms
      if (response.data?.data?.workday) {
        const workday = response.data.data.workday;
        const validatedStartTs = this.validateAndConvertTimestamp(workday.start_ts);
        const validatedEndTs = this.validateAndConvertTimestamp(workday.end_ts);
        
        if (validatedStartTs !== null) {
          workday.start_ts = validatedStartTs;
        }
        if (validatedEndTs !== null) {
          workday.end_ts = validatedEndTs;
        }
        
        // 🔥 FIX: Handle both total_duration and total_duration_seconds fields
        // Convert total_duration to total_duration_seconds if present
        if (workday.total_duration && !workday.total_duration_seconds) {
          workday.total_duration_seconds = workday.total_duration;
        }
        
        // Ensure total_duration_seconds is in seconds (not milliseconds)
        if (workday.total_duration_seconds && workday.total_duration_seconds > 1e10) {
          workday.total_duration_seconds = Math.floor(workday.total_duration_seconds / 1000);
        }
      }

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      console.error("End workday error:", error);

      // FIX: Mock response when backend endpoints don't exist yet (404 errors)
      if (error.response?.status === 404) {
        console.log("End workday endpoint not implemented yet, using mock response");
        const mockWorkday: Workday = {
          id: workdayId,
          start_ts: Date.now() - 8 * 60 * 60 * 1000, // 8 hours ago
          end_ts: endTs,
          total_duration_seconds: 8 * 60 * 60, // 8 hours in seconds
          status: 'completed',
        };
        
        return {
          success: true,
          data: { workday: mockWorkday },
          message: "Workday ended successfully (mock)",
        };
      }

      const backendError = error.response?.data;
      const errorMessage =
        backendError?.message || error.message || "Failed to end workday";
      const customCode = backendError?.custom_code;

      return {
        success: false,
        error: errorMessage,
        customCode,
        status: error.response?.status,
      };
    }
  }

  // 🔥 FIXED: Get current active workday with epoch milliseconds
  async getCurrentWorkday(): Promise<ApiResponse<CurrentWorkdayResponse>> {
    try {
      // 🔥 NEW: Log full URL for network debugging comparison
      const fullUrl = `${this.axiosInstance.defaults.baseURL}/workday/current`;
      console.log(`🌐 [WORKDAY] GET ${fullUrl}`);
      console.log(`🌐 [WORKDAY] BaseURL: ${this.axiosInstance.defaults.baseURL}`);
      
      const response = await this.axiosInstance.get("/workday/current");

      // 🔥 FIX: Validate and convert response timestamps to epoch ms
      if (response.data?.data?.workday) {
        const workday = response.data.data.workday;
        const validatedStartTs = this.validateAndConvertTimestamp(workday.start_ts);
        
        if (validatedStartTs !== null) {
          workday.start_ts = validatedStartTs;
        }
      }

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      console.error("Get current workday error:", error);

      // FIX: Handle 401 authentication errors - let the token refresh mechanism handle it
      if (error.response?.status === 401) {
        if (__DEV__) console.log("🔍 [DEV] Authentication error on getCurrentWorkday - token refresh will handle this");
        // Return a graceful response indicating no active workday found
        // The AxiosProvider will handle token refresh and retry automatically
        return {
          success: true,
          data: { workday: null }, // No active workday until auth is resolved
          message: "Authentication in progress, no active workday found",
        };
      }

      // FIX: Mock response when backend endpoints don't exist yet (404 errors)
      if (error.response?.status === 404) {
        console.log("Workday endpoints not implemented yet, using mock response");
        return {
          success: true,
          data: { workday: null }, // No active workday
          message: "No active workday found",
        };
      }

      const backendError = error.response?.data;
      const errorMessage =
        backendError?.message || error.message || "Failed to get current workday";
      const customCode = backendError?.custom_code;

      // 🔥 FIX: Handle common error scenarios gracefully
      if (error.response?.status === 403) {
        if (__DEV__) console.log("🔍 [DEV] Access forbidden for getCurrentWorkday - may indicate no active workday");
        return {
          success: true,
          data: { workday: null }, // Treat as no active workday
          message: "No active workday found",
        };
      }

      // 🔥 FIX: Handle standardized error codes
      if (error.response?.status === 404 && customCode === 'WORKDAY_NOT_FOUND') {
        return {
          success: false,
          error: "Workday not found.",
          customCode: 'WORKDAY_NOT_FOUND',
          status: 404,
        };
      }

      return {
        success: false,
        error: errorMessage,
        customCode,
        status: error.response?.status,
      };
    }
  }
}

let workdayServiceInstance: WorkdayService | null = null;

export const initializeWorkdayService = (axiosInstance: AxiosInstance) => {
  workdayServiceInstance = new WorkdayService(axiosInstance);
};

export const getWorkdayService = (): WorkdayService => {
  if (!workdayServiceInstance) {
    throw new Error(
      "WorkdayService not initialized. Call initializeWorkdayService first."
    );
  }
  return workdayServiceInstance;
};
