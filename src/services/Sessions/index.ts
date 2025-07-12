import {
  ApiResponse,
  BackendResponse,
  parseBackendResponse,
  handleNetworkError,
  ResponseCodes,
} from "@/utils/responseHandler";

const API_BASE_URL = "http://localhost:5001";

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
  private async makeRequest<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    try {
      const url = `${API_BASE_URL}${endpoint}`;
      const response = await fetch(url, {
        headers: {
          "Content-Type": "application/json",
          ...options.headers,
        },
        ...options,
      });

      const data: BackendResponse<T> = await response.json();
      return parseBackendResponse(response, data);
    } catch (error) {
      return handleNetworkError();
    }
  }

  private async getAuthHeaders(): Promise<HeadersInit> {
    // This would typically get the token from your auth service
    const token = await this.getAccessToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  }

  private async getAccessToken(): Promise<string | null> {
    // This would typically get the token from AsyncStorage or your auth service
    // For now, returning null - you'll need to implement this
    return null;
  }

  async getSessions(
    page: number = 1,
    perPage: number = 50,
    status?: string
  ): Promise<ApiResponse<SessionsListResponse>> {
    const headers = await this.getAuthHeaders();
    const params = new URLSearchParams({
      page: page.toString(),
      per_page: perPage.toString(),
    });

    if (status) {
      params.append("status", status);
    }

    return this.makeRequest<SessionsListResponse>(`/sessions/?${params}`, {
      method: "GET",
      headers,
    });
  }

  async createSession(
    sessionData: CreateSessionRequest
  ): Promise<ApiResponse<{ session: Session }>> {
    const headers = await this.getAuthHeaders();
    return this.makeRequest<{ session: Session }>("/sessions/", {
      method: "POST",
      headers,
      body: JSON.stringify(sessionData),
    });
  }

  async getSession(
    sessionId: string
  ): Promise<ApiResponse<{ session: Session }>> {
    const headers = await this.getAuthHeaders();
    return this.makeRequest<{ session: Session }>(`/sessions/${sessionId}`, {
      method: "GET",
      headers,
    });
  }

  async updateSession(
    sessionId: string,
    sessionData: UpdateSessionRequest
  ): Promise<ApiResponse<{ session: Session }>> {
    const headers = await this.getAuthHeaders();
    return this.makeRequest<{ session: Session }>(`/sessions/${sessionId}`, {
      method: "PUT",
      headers,
      body: JSON.stringify(sessionData),
    });
  }

  async deleteSession(
    sessionId: string
  ): Promise<ApiResponse<{ message: string }>> {
    const headers = await this.getAuthHeaders();
    return this.makeRequest<{ message: string }>(`/sessions/${sessionId}`, {
      method: "DELETE",
      headers,
    });
  }

  async completeSession(
    sessionId: string
  ): Promise<ApiResponse<{ session: Session }>> {
    const headers = await this.getAuthHeaders();
    return this.makeRequest<{ session: Session }>(
      `/sessions/${sessionId}/complete`,
      {
        method: "POST",
        headers,
      }
    );
  }

  async pauseSession(
    sessionId: string
  ): Promise<ApiResponse<{ session: Session }>> {
    const headers = await this.getAuthHeaders();
    return this.makeRequest<{ session: Session }>(
      `/sessions/${sessionId}/pause`,
      {
        method: "POST",
        headers,
      }
    );
  }

  async resumeSession(
    sessionId: string
  ): Promise<ApiResponse<{ session: Session }>> {
    const headers = await this.getAuthHeaders();
    return this.makeRequest<{ session: Session }>(
      `/sessions/${sessionId}/resume`,
      {
        method: "POST",
        headers,
      }
    );
  }
}

export const sessionsService = new SessionsService();
export default sessionsService;
