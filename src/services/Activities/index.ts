import { AxiosInstance } from "axios";

export interface Activity {
  id: string;
  session_id: string;
  activity_type: string;
  start_time: string;
  end_time?: string;
  duration?: number;
  context_data?: any;
  location_id?: string;
  photo_filename?: string;
  remarks?: string;
  created_at: string;
  updated_at: string;
}

export interface CreateActivityRequest {
  activity_type: string;
  start_time: string;
  context_data?: any;
  location_id?: string;
  photo_filename?: string;
  remarks?: string;
}

export interface EndActivityRequest {
  end_time?: string;
}

export interface ActivityResponse {
  activity: Activity;
}

export interface ActivitiesResponse {
  activities: Activity[];
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
  status?: number;
  customCode?: number;
}

class ActivitiesService {
  private axiosInstance: AxiosInstance;

  constructor(axiosInstance: AxiosInstance) {
    this.axiosInstance = axiosInstance;
  }

  async getSessionActivities(
    sessionId: string
  ): Promise<ApiResponse<ActivitiesResponse>> {
    try {
      const response = await this.axiosInstance.get(
        `/sessions/${sessionId}/activities`
      );

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      console.error("Get session activities error:", error);

      const backendError = error.response?.data;
      const errorMessage =
        backendError?.message ||
        error.message ||
        "Failed to get session activities";
      const customCode = backendError?.custom_code;

      return {
        success: false,
        error: errorMessage,
        customCode,
        status: error.response?.status,
      };
    }
  }

  async createActivity(
    sessionId: string,
    activityData: CreateActivityRequest
  ): Promise<ApiResponse<ActivityResponse>> {
    try {
      const response = await this.axiosInstance.post(
        `/sessions/${sessionId}/activities`,
        activityData
      );

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      console.error("Create activity error:", error);

      const backendError = error.response?.data;
      const errorMessage =
        backendError?.message || error.message || "Failed to create activity";
      const customCode = backendError?.custom_code;

      return {
        success: false,
        error: errorMessage,
        customCode,
        status: error.response?.status,
      };
    }
  }

  async getActivity(
    activityId: string
  ): Promise<ApiResponse<ActivityResponse>> {
    try {
      const response = await this.axiosInstance.get(
        `/activities/${activityId}`
      );

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      console.error("Get activity error:", error);

      const backendError = error.response?.data;
      const errorMessage =
        backendError?.message || error.message || "Failed to get activity";
      const customCode = backendError?.custom_code;

      return {
        success: false,
        error: errorMessage,
        customCode,
        status: error.response?.status,
      };
    }
  }

  async endActivity(
    activityId: string,
    endData?: EndActivityRequest
  ): Promise<ApiResponse<ActivityResponse>> {
    try {
      const response = await this.axiosInstance.post(
        `/activities/${activityId}/end`,
        endData || {}
      );

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      console.error("End activity error:", error);

      const backendError = error.response?.data;
      const errorMessage =
        backendError?.message || error.message || "Failed to end activity";
      const customCode = backendError?.custom_code;

      return {
        success: false,
        error: errorMessage,
        customCode,
        status: error.response?.status,
      };
    }
  }

  async deleteActivity(activityId: string): Promise<ApiResponse<void>> {
    try {
      const response = await this.axiosInstance.delete(
        `/activities/${activityId}`
      );

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      console.error("Delete activity error:", error);

      const backendError = error.response?.data;
      const errorMessage =
        backendError?.message || error.message || "Failed to delete activity";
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

let activitiesServiceInstance: ActivitiesService | null = null;

export const initializeActivitiesService = (axiosInstance: AxiosInstance) => {
  activitiesServiceInstance = new ActivitiesService(axiosInstance);
};

export const getActivitiesService = (): ActivitiesService => {
  if (!activitiesServiceInstance) {
    throw new Error(
      "ActivitiesService not initialized. Call initializeActivitiesService first."
    );
  }
  return activitiesServiceInstance;
};
