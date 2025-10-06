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

// New Dashboard Interfaces
export interface UserActivity {
  activity_name: string;
  duration: string;
  status: string;
  start_time: string;
  end_time: string | null;
}

export interface DashboardUser {
  user_id: string;
  username: string;
  status: "currently_logged_in" | "recently_logged_in";
  last_login: string;
  login_ago: string;
  activities: UserActivity[];
}

export interface ActiveUsersResponse {
  users: DashboardUser[];
  currently_logged_in_count: number;
  recently_logged_in_count: number;
  total_users: number;
  empty_state: boolean;
  message?: string;
}

export interface DashboardPicture {
  id: string;
  photo_url: string;
  thumbnail_url: string;
  user_info: {
    id: string;
    username: string;
    name: string;
  };
  activity_info: {
    id: string;
    type: string;
    name: string;
    start_time: string;
    status: string;
  };
  upload_metadata: {
    upload_time: string;
    context: string;
    file_size: number;
    width: number;
    height: number;
    mime_type: string;
  };
}

export interface SystemOverview {
  total_users: number;
  active_users: number;
  users_working: number;
  users_on_break: number;
  total_activities_today: number;
  system_health: string;
  last_updated: string;
}

export interface PaginationInfo {
  total: number;
  page: number;
  limit: number;
  has_more: boolean;
  total_pages: number;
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
      console.log(`[AdminService] Updating activity ${activityId} with data:`, activityData);
      const response = await this.axiosInstance.put(`/admin/activities/${activityId}`, activityData);
      console.log(`[AdminService] Update activity response:`, response.data);

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      console.error("Update activity error:", error);
      console.error("Error response:", error.response?.data);
      console.error("Error status:", error.response?.status);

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

  // ==================== DASHBOARD ENDPOINTS ====================

  // Get users list for dashboard
  async getDashboardUsers(
    page: number = 1,
    limit: number = 20,
    filters: { status?: string; search?: string } = {}
  ): Promise<ApiResponse<{ users: DashboardUser[]; pagination: PaginationInfo }>> {
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
        ...(filters.status && { status: filters.status }),
        ...(filters.search && { search: filters.search }),
      });

      const response = await this.axiosInstance.get(`/admin/dashboard/users?${params}`);

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      console.error("Get dashboard users error:", error);

      const backendError = error.response?.data;
      const errorMessage =
        backendError?.message || error.message || "Failed to get dashboard users";
      const customCode = backendError?.custom_code;

      return {
        success: false,
        error: errorMessage,
        customCode,
        status: error.response?.status,
      };
    }
  }

  // Get user details
  async getDashboardUserDetails(userId: string): Promise<ApiResponse<{ user: DashboardUser }>> {
    try {
      const response = await this.axiosInstance.get(`/admin/dashboard/users/${userId}`);

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      console.error("Get dashboard user details error:", error);

      const backendError = error.response?.data;
      const errorMessage =
        backendError?.message || error.message || "Failed to get user details";
      const customCode = backendError?.custom_code;

      return {
        success: false,
        error: errorMessage,
        customCode,
        status: error.response?.status,
      };
    }
  }

  // Get user activities
  async getDashboardUserActivities(
    userId: string,
    page: number = 1,
    limit: number = 10
  ): Promise<ApiResponse<{ activities: any[]; pagination: PaginationInfo }>> {
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
      });

      const response = await this.axiosInstance.get(
        `/admin/dashboard/users/${userId}/activities?${params}`
      );

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      console.error("Get dashboard user activities error:", error);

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

  // Get pictures list for dashboard
  async getDashboardPictures(
    page: number = 1,
    limit: number = 20,
    filters: {
      user_id?: string;
      activity_type?: string;
      date_from?: string;
      date_to?: string;
    } = {}
  ): Promise<ApiResponse<{ pictures: DashboardPicture[]; pagination: PaginationInfo }>> {
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
        ...(filters.user_id && { user_id: filters.user_id }),
        ...(filters.activity_type && { activity_type: filters.activity_type }),
        ...(filters.date_from && { date_from: filters.date_from }),
        ...(filters.date_to && { date_to: filters.date_to }),
      });

      const response = await this.axiosInstance.get(`/admin/dashboard/pictures?${params}`);

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      console.error("Get dashboard pictures error:", error);

      const backendError = error.response?.data;
      const errorMessage =
        backendError?.message || error.message || "Failed to get dashboard pictures";
      const customCode = backendError?.custom_code;

      return {
        success: false,
        error: errorMessage,
        customCode,
        status: error.response?.status,
      };
    }
  }

  // Get picture details
  async getDashboardPictureDetails(imageId: string): Promise<ApiResponse<{ picture: DashboardPicture }>> {
    try {
      const response = await this.axiosInstance.get(`/admin/dashboard/pictures/${imageId}`);

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      console.error("Get dashboard picture details error:", error);

      const backendError = error.response?.data;
      const errorMessage =
        backendError?.message || error.message || "Failed to get picture details";
      const customCode = backendError?.custom_code;

      return {
        success: false,
        error: errorMessage,
        customCode,
        status: error.response?.status,
      };
    }
  }

  // Get picture file (data URL for React Native)
  async getDashboardPictureFile(imageId: string): Promise<string> {
    try {
      const response = await this.axiosInstance.get(`/admin/dashboard/pictures/${imageId}/file`, {
        responseType: 'arraybuffer',
      });

      // Convert ArrayBuffer to base64 data URL (handle large files)
      const uint8Array = new Uint8Array(response.data);
      let binaryString = '';
      const chunkSize = 8192; // Process in 8KB chunks to avoid stack overflow
      
      for (let i = 0; i < uint8Array.length; i += chunkSize) {
        const chunk = uint8Array.slice(i, i + chunkSize);
        binaryString += String.fromCharCode(...chunk);
      }
      
      const base64 = btoa(binaryString);
      const mimeType = response.headers['content-type'] || 'image/jpeg';
      return `data:${mimeType};base64,${base64}`;
    } catch (error: any) {
      console.error("Get dashboard picture file error:", error);
      throw new Error("Failed to get picture file");
    }
  }

  // Get picture thumbnail (data URL for React Native)
  async getDashboardPictureThumbnail(imageId: string, size: number = 300): Promise<string> {
    try {
      const params = new URLSearchParams({ size: size.toString() });
      const response = await this.axiosInstance.get(
        `/admin/dashboard/pictures/${imageId}/thumbnail?${params}`,
        { responseType: 'arraybuffer' }
      );

      // Convert ArrayBuffer to base64 data URL (handle large files)
      const uint8Array = new Uint8Array(response.data);
      let binaryString = '';
      const chunkSize = 8192; // Process in 8KB chunks to avoid stack overflow
      
      for (let i = 0; i < uint8Array.length; i += chunkSize) {
        const chunk = uint8Array.slice(i, i + chunkSize);
        binaryString += String.fromCharCode(...chunk);
      }
      
      const base64 = btoa(binaryString);
      const mimeType = response.headers['content-type'] || 'image/jpeg';
      return `data:${mimeType};base64,${base64}`;
    } catch (error: any) {
      console.error("Get dashboard picture thumbnail error:", error);
      throw new Error("Failed to get picture thumbnail");
    }
  }

  // Get system overview
  async getDashboardSystemOverview(): Promise<ApiResponse<{ overview: SystemOverview }>> {
    try {
      const response = await this.axiosInstance.get("/admin/dashboard/monitoring/overview");

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      console.error("Get dashboard system overview error:", error);

      const backendError = error.response?.data;
      const errorMessage =
        backendError?.message || error.message || "Failed to get system overview";
      const customCode = backendError?.custom_code;

      return {
        success: false,
        error: errorMessage,
        customCode,
        status: error.response?.status,
      };
    }
  }

  // Get active and recent users (updated API)
  async getDashboardActiveUsers(): Promise<ApiResponse<ActiveUsersResponse>> {
    try {
      console.log(`[AdminService] Getting active and recent users from monitoring API`);
      const response = await this.axiosInstance.get("/admin/dashboard/monitoring/active-users");
      
      // Enhanced debugging
      console.log(`[AdminService] Raw response:`, response);
      console.log(`[AdminService] Response status:`, response.status);
      console.log(`[AdminService] Response data:`, response.data);
      console.log(`[AdminService] Response data structure:`, {
        success: response.data.success,
        hasData: !!response.data.data,
        dataKeys: response.data.data ? Object.keys(response.data.data) : 'no data',
        message: response.data.message
      });

      return {
        success: response.data.success,
        data: response.data.data, // The actual data is in response.data.data
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      console.error("Get dashboard active users error:", error);
      console.error("Error response:", error.response?.data);
      console.error("Error status:", error.response?.status);

      const backendError = error.response?.data;
      const errorMessage =
        backendError?.message || error.message || "Failed to get active users";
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
