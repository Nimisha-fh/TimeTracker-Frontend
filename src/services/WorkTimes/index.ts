import { AxiosInstance } from "axios";

export interface WorkStatusResponse {
  is_working: boolean;
  work_completed: boolean;
  start_work_time: string | null;
  end_work_time: string | null;
  current_duration_seconds: number;
  current_duration_formatted: string;
  user_id: string;
  work_date?: string; // Added for daily logs
}

export interface StartWorkResponse {
  start_work_time: string;
  user_id: string;
  work_date?: string; // Added for daily logs
}

export interface EndWorkResponse {
  start_work_time: string;
  end_work_time: string;
  duration_seconds: number;
  duration_formatted: string;
  user_id: string;
  work_date?: string; // Added for daily logs
}

export interface ResetWorkResponse {
  user_id: string;
  work_date?: string; // Added for daily logs
}

export interface DailyWorkLog {
  id: string;
  user_id: string;
  work_date: string;
  start_time: string | null;
  end_time: string | null;
  duration_seconds: number;
  duration_formatted: string;
  created_at: string;
  updated_at: string;
}

export interface DailyLogsResponse {
  logs: DailyWorkLog[];
  total: number;
  user_id: string;
}

export interface DailyLogResponse {
  log: DailyWorkLog;
  user_id: string;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
  status?: number;
  customCode?: number;
}

class WorkTimesService {
  private axiosInstance: AxiosInstance;

  constructor(axiosInstance: AxiosInstance) {
    this.axiosInstance = axiosInstance;
  }

  async getWorkStatus(): Promise<ApiResponse<WorkStatusResponse>> {
    try {
      const response = await this.axiosInstance.get("/work-times/work-status");

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      // console.error("Get work status error:", error);

      const backendError = error.response?.data;
      const errorMessage =
        backendError?.message || error.message || "Failed to get work status";
      const customCode = backendError?.custom_code;

      return {
        success: false,
        error: errorMessage,
        customCode,
        status: error.response?.status,
      };
    }
  }

  async startWork(): Promise<ApiResponse<StartWorkResponse>> {
    try {
      const response = await this.axiosInstance.post("/work-times/start-work");

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      console.error("Start work error:", error);

      const backendError = error.response?.data;
      const errorMessage =
        backendError?.message || error.message || "Failed to start work";
      const customCode = backendError?.custom_code;

      return {
        success: false,
        error: errorMessage,
        customCode,
        status: error.response?.status,
      };
    }
  }

  async endWork(): Promise<ApiResponse<EndWorkResponse>> {
    try {
      const response = await this.axiosInstance.post("/work-times/end-work");

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      console.error("End work error:", error);

      const backendError = error.response?.data;
      const errorMessage =
        backendError?.message || error.message || "Failed to end work";
      const customCode = backendError?.custom_code;

      return {
        success: false,
        error: errorMessage,
        customCode,
        status: error.response?.status,
      };
    }
  }

  async resetWork(): Promise<ApiResponse<ResetWorkResponse>> {
    try {
      const response = await this.axiosInstance.post("/work-times/reset-work");

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      console.error("Reset work error:", error);

      const backendError = error.response?.data;
      const errorMessage =
        backendError?.message || error.message || "Failed to reset work";
      const customCode = backendError?.custom_code;

      return {
        success: false,
        error: errorMessage,
        customCode,
        status: error.response?.status,
      };
    }
  }

  async getDailyLogs(
    limit?: number,
    startDate?: string,
    endDate?: string
  ): Promise<ApiResponse<DailyLogsResponse>> {
    try {
      const params = new URLSearchParams();
      if (limit) params.append("limit", limit.toString());
      if (startDate) params.append("start_date", startDate);
      if (endDate) params.append("end_date", endDate);

      const response = await this.axiosInstance.get(
        `/work-times/daily-logs?${params.toString()}`
      );

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      console.error("Get daily logs error:", error);

      const backendError = error.response?.data;
      const errorMessage =
        backendError?.message || error.message || "Failed to get daily logs";
      const customCode = backendError?.custom_code;

      return {
        success: false,
        error: errorMessage,
        customCode,
        status: error.response?.status,
      };
    }
  }

  async getDailyLogByDate(
    date: string
  ): Promise<ApiResponse<DailyLogResponse>> {
    try {
      const response = await this.axiosInstance.get(
        `/work-times/daily-logs/${date}`
      );

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      console.error("Get daily log by date error:", error);

      const backendError = error.response?.data;
      const errorMessage =
        backendError?.message || error.message || "Failed to get daily log";
      const customCode = backendError?.custom_code;

      return {
        success: false,
        error: errorMessage,
        customCode,
        status: error.response?.status,
      };
    }
  }
}

let workTimesServiceInstance: WorkTimesService | null = null;

export const initializeWorkTimesService = (axiosInstance: AxiosInstance) => {
  workTimesServiceInstance = new WorkTimesService(axiosInstance);
};

export const getWorkTimesService = (): WorkTimesService => {
  if (!workTimesServiceInstance) {
    throw new Error(
      "WorkTimesService not initialized. Call initializeWorkTimesService first."
    );
  }
  return workTimesServiceInstance;
};
