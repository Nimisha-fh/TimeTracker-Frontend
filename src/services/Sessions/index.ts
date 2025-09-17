import { AxiosInstance } from "axios";

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
  status?: number;
  customCode?: string | number;
}

export interface Session {
  id: string;
  user_id: string;
  title?: string;
  description?: string;
  start_time: string;
  end_time?: string;
  status: "active" | "paused" | "completed" | "stopped";
  location_type: string;
  created_at: string;
  updated_at: string;
}

export interface CreateSessionRequest {
  start_time: string;
  title?: string;
  description?: string;
  location_type?: string;
}

export interface UpdateSessionRequest {
  title?: string;
  description?: string;
  location_type?: string;
}

export interface SessionsListResponse {
  sessions: Session[];
  pagination: {
    page: number;
    per_page: number;
    total: number;
    pages: number;
    has_next: boolean;
    has_prev: boolean;
  };
}

class SessionsService {
  private axiosInstance: AxiosInstance;

  constructor(axiosInstance: AxiosInstance) {
    this.axiosInstance = axiosInstance;
  }

  async getSessions(
    page: number = 1,
    perPage: number = 50,
    status?: string
  ): Promise<ApiResponse<SessionsListResponse>> {
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        per_page: perPage.toString(),
      });

      if (status) {
        params.append("status", status);
      }

      const response = await this.axiosInstance.get(`/sessions/?${params}`);

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      console.error("Get sessions error:", error);

      const backendError = error.response?.data;
      const errorMessage =
        backendError?.message || error.message || "Failed to get sessions";
      const customCode = backendError?.custom_code;

      return {
        success: false,
        error: errorMessage,
        customCode,
        status: error.response?.status,
      };
    }
  }

  async createSession(
    sessionData: CreateSessionRequest
  ): Promise<ApiResponse<{ session: Session }>> {
    try {
      const response = await this.axiosInstance.post("/sessions/", sessionData);

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      console.error("Create session error:", error);

      const backendError = error.response?.data;
      const errorMessage =
        backendError?.message || error.message || "Failed to create session";
      const customCode = backendError?.custom_code;

      return {
        success: false,
        error: errorMessage,
        customCode,
        status: error.response?.status,
      };
    }
  }

  async getSession(
    sessionId: string
  ): Promise<ApiResponse<{ session: Session }>> {
    try {
      const response = await this.axiosInstance.get(`/sessions/${sessionId}`);

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      console.error("Get session error:", error);

      const backendError = error.response?.data;
      const errorMessage =
        backendError?.message || error.message || "Failed to get session";
      const customCode = backendError?.custom_code;

      return {
        success: false,
        error: errorMessage,
        customCode,
        status: error.response?.status,
      };
    }
  }

  async updateSession(
    sessionId: string,
    sessionData: UpdateSessionRequest
  ): Promise<ApiResponse<{ session: Session }>> {
    try {
      const response = await this.axiosInstance.put(`/sessions/${sessionId}`, sessionData);

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      console.error("Update session error:", error);

      const backendError = error.response?.data;
      const errorMessage =
        backendError?.message || error.message || "Failed to update session";
      const customCode = backendError?.custom_code;

      return {
        success: false,
        error: errorMessage,
        customCode,
        status: error.response?.status,
      };
    }
  }

  async deleteSession(
    sessionId: string
  ): Promise<ApiResponse<{ message: string }>> {
    try {
      const response = await this.axiosInstance.delete(`/sessions/${sessionId}`);

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      console.error("Delete session error:", error);

      const backendError = error.response?.data;
      const errorMessage =
        backendError?.message || error.message || "Failed to delete session";
      const customCode = backendError?.custom_code;

      return {
        success: false,
        error: errorMessage,
        customCode,
        status: error.response?.status,
      };
    }
  }

  async completeSession(
    sessionId: string
  ): Promise<ApiResponse<{ session: Session }>> {
    try {
      const response = await this.axiosInstance.post(`/sessions/${sessionId}/complete`);

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      console.error("Complete session error:", error);

      const backendError = error.response?.data;
      const errorMessage =
        backendError?.message || error.message || "Failed to complete session";
      const customCode = backendError?.custom_code;

      return {
        success: false,
        error: errorMessage,
        customCode,
        status: error.response?.status,
      };
    }
  }

  async pauseSession(
    sessionId: string
  ): Promise<ApiResponse<{ session: Session }>> {
    try {
      const response = await this.axiosInstance.post(`/sessions/${sessionId}/pause`);

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      console.error("Pause session error:", error);

      const backendError = error.response?.data;
      const errorMessage =
        backendError?.message || error.message || "Failed to pause session";
      const customCode = backendError?.custom_code;

      return {
        success: false,
        error: errorMessage,
        customCode,
        status: error.response?.status,
      };
    }
  }

  async resumeSession(
    sessionId: string
  ): Promise<ApiResponse<{ session: Session }>> {
    try {
      const response = await this.axiosInstance.post(`/sessions/${sessionId}/resume`);

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      console.error("Resume session error:", error);

      const backendError = error.response?.data;
      const errorMessage =
        backendError?.message || error.message || "Failed to resume session";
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

let sessionsServiceInstance: SessionsService | null = null;

export const initializeSessionsService = (axiosInstance: AxiosInstance) => {
  sessionsServiceInstance = new SessionsService(axiosInstance);
};

export const getSessionsService = (): SessionsService => {
  if (!sessionsServiceInstance) {
    throw new Error(
      "SessionsService not initialized. Call initializeSessionsService first."
    );
  }
  return sessionsServiceInstance;
};
