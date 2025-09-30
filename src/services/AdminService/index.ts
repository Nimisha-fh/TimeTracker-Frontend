import { AxiosInstance } from "axios";

export interface AdminActivity {
  id: string;
  name: string;           // Display name
  type: string;           // API type (walking, assembly, etc.)
  requires_reason: boolean;
  requires_photo: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateActivityRequest {
  name: string;
  type: string;
  requires_reason: boolean;
  requires_photo: boolean;
}

export interface UpdateActivityRequest {
  name: string;
  type: string;
  requires_reason: boolean;
  requires_photo: boolean;
}

export interface AdminLoginRequest {
  username: string;
  password: string;
}

export interface AdminLoginResponse {
  access_token: string;
  user: {
    id: string;
    username: string;
    role: string;
  };
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
  status?: number;
  customCode?: string | number;
}

class AdminService {
  private axiosInstance: AxiosInstance;

  constructor(axiosInstance: AxiosInstance) {
    this.axiosInstance = axiosInstance;
  }

  // Get available activities from backend
  async getAvailableActivities(): Promise<ApiResponse<{ activities: AdminActivity[] }>> {
    try {
      console.log("🔍 [DEV] Getting available activities from /health/activities-available");
      const response = await this.axiosInstance.get("/health/activities-available");

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      console.error("Get available activities error:", error);

      const backendError = error.response?.data;
      const errorMessage =
        backendError?.message || error.message || "Failed to get available activities";
      const customCode = backendError?.custom_code;

      return {
        success: false,
        error: errorMessage,
        customCode,
        status: error.response?.status,
      };
    }
  }

  // Admin Authentication
  async adminLogin(credentials: AdminLoginRequest): Promise<ApiResponse<AdminLoginResponse>> {
    try {
      const response = await this.axiosInstance.post("/auth/admin-login", credentials);

      // Handle different response structures
      const responseData = response.data;
      return {
        success: responseData.success !== false, // Default to true if not specified
        data: responseData.data || responseData, // Handle direct data or nested data
        message: responseData.message,
        customCode: responseData.custom_code,
      };
    } catch (error: any) {
      console.error("Admin login error:", error);

      const backendError = error.response?.data;
      const errorMessage =
        backendError?.message || error.message || "Admin login failed";
      const customCode = backendError?.custom_code;

      return {
        success: false,
        error: errorMessage,
        customCode,
        status: error.response?.status,
      };
    }
  }

  // Get all activities (admin)
  async getAdminActivities(): Promise<ApiResponse<{ activities: AdminActivity[] }>> {
    try {
      const response = await this.axiosInstance.get("/admin/activities/");

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      console.error("Get admin activities error:", error);

      const backendError = error.response?.data;
      const errorMessage =
        backendError?.message || error.message || "Failed to get admin activities";
      const customCode = backendError?.custom_code;

      return {
        success: false,
        error: errorMessage,
        customCode,
        status: error.response?.status,
      };
    }
  }

  // Create new activity
  async createActivity(activityData: CreateActivityRequest): Promise<ApiResponse<{ activity: AdminActivity }>> {
    try {
      const response = await this.axiosInstance.post("/admin/activities/", activityData);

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

  // Update activity
  async updateActivity(activityId: string, activityData: UpdateActivityRequest): Promise<ApiResponse<{ activity: AdminActivity }>> {
    try {
      const response = await this.axiosInstance.put(`/admin/activities/${activityId}`, activityData);

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      console.error("Update activity error:", error);

      const backendError = error.response?.data;
      const errorMessage =
        backendError?.message || error.message || "Failed to update activity";
      const customCode = backendError?.custom_code;

      return {
        success: false,
        error: errorMessage,
        customCode,
        status: error.response?.status,
      };
    }
  }

  // Delete activity (soft delete)
  async deleteActivity(activityId: string): Promise<ApiResponse<{ message: string }>> {
    try {
      const response = await this.axiosInstance.delete(`/admin/activities/${activityId}`);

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

  // Get activities for users (unauthenticated - matches backend contract)
  async getUserActivities(): Promise<ApiResponse<{ activities: AdminActivity[] }>> {
    try {
      const response = await this.axiosInstance.get("/health/activities-available");

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      console.error("Get user activities error:", error);

      const backendError = error.response?.data;
      const errorMessage =
        backendError?.message || error.message || "Failed to get user activities";
      const customCode = backendError?.custom_code;

      return {
        success: false,
        error: errorMessage,
        customCode,
        status: error.response?.status,
      };
    }
  }

  // Get activities for users (unauthenticated - health check)
  async getHealthActivities(): Promise<ApiResponse<{ activities: AdminActivity[] }>> {
    try {
      const response = await this.axiosInstance.get("/health/activities-available");

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      console.error("Get health activities error:", error);

      const backendError = error.response?.data;
      const errorMessage =
        backendError?.message || error.message || "Failed to get health activities";
      const customCode = backendError?.custom_code;

      return {
        success: false,
        error: errorMessage,
        customCode,
        status: error.response?.status,
      };
    }
  }

  // Get activity by ID
  async getActivityById(activityId: string): Promise<ApiResponse<{ activity: AdminActivity }>> {
    try {
      const response = await this.axiosInstance.get(`/admin/activities/${activityId}`);

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      console.error("Get activity by ID error:", error);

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

  // Activate/deactivate activity
  async toggleActivityStatus(activityId: string): Promise<ApiResponse<{ activity: AdminActivity }>> {
    try {
      const response = await this.axiosInstance.post(`/admin/activities/${activityId}/activate`);

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      console.error("Toggle activity status error:", error);

      const backendError = error.response?.data;
      const errorMessage =
        backendError?.message || error.message || "Failed to toggle activity status";
      const customCode = backendError?.custom_code;

      return {
        success: false,
        error: errorMessage,
        customCode,
        status: error.response?.status,
      };
    }
  }

  // Get activity types
  async getActivityTypes(): Promise<ApiResponse<{ types: string[] }>> {
    try {
      const response = await this.axiosInstance.get("/admin/activities/types/list");

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      console.error("Get activity types error:", error);

      const backendError = error.response?.data;
      const errorMessage =
        backendError?.message || error.message || "Failed to get activity types";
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

let adminServiceInstance: AdminService | null = null;

export const initializeAdminService = (axiosInstance: AxiosInstance) => {
  adminServiceInstance = new AdminService(axiosInstance);
};

export const getAdminService = (): AdminService => {
  if (!adminServiceInstance) {
    throw new Error(
      "AdminService not initialized. Call initializeAdminService first."
    );
  }
  return adminServiceInstance;
};
