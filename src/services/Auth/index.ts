import AsyncStorage from "@react-native-async-storage/async-storage";

const API_BASE_URL = "http://localhost:5001"; // Update this with your backend URL

export interface LoginRequest {
  username: string;
  password: string;
}

export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
  role?: string;
}

export interface AuthResponse {
  message: string;
  access_token: string;
  refresh_token: string;
  user: UserData;
}

export interface UserData {
  id: string;
  username: string;
  email: string;
  role: string;
  is_active: boolean;
  created_at: string;
  last_login: string;
}

export interface ApiResponse<T> {
  data?: T;
  error?: string;
  status: number;
}

class AuthService {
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

      const data = await response.json();

      if (!response.ok) {
        return {
          error: data.error || "An error occurred",
          status: response.status,
        };
      }

      return {
        data,
        status: response.status,
      };
    } catch (error) {
      return {
        error: "Network error occurred",
        status: 0,
      };
    }
  }

  private async getAuthHeaders(): Promise<HeadersInit> {
    const token = await this.getAccessToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  }

  async login(credentials: LoginRequest): Promise<ApiResponse<AuthResponse>> {
    return this.makeRequest<AuthResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify(credentials),
    });
  }

  async register(
    userData: RegisterRequest
  ): Promise<ApiResponse<AuthResponse>> {
    return this.makeRequest<AuthResponse>("/auth/register", {
      method: "POST",
      body: JSON.stringify(userData),
    });
  }

  async logout(): Promise<ApiResponse<{ message: string }>> {
    const headers = await this.getAuthHeaders();
    const response = await this.makeRequest<{ message: string }>(
      "/auth/logout",
      {
        method: "POST",
        headers,
      }
    );

    if (response.data) {
      await this.clearTokens();
    }

    return response;
  }

  async getProfile(): Promise<ApiResponse<{ user: UserData }>> {
    const headers = await this.getAuthHeaders();
    return this.makeRequest<{ user: UserData }>("/auth/profile", {
      method: "GET",
      headers,
    });
  }

  async refreshToken(): Promise<ApiResponse<{ access_token: string }>> {
    const refreshToken = await this.getRefreshToken();
    if (!refreshToken) {
      return {
        error: "No refresh token available",
        status: 401,
      };
    }

    const response = await this.makeRequest<{ access_token: string }>(
      "/refresh",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${refreshToken}`,
        },
      }
    );

    if (response.data) {
      await this.setAccessToken(response.data.access_token);
    }

    return response;
  }

  // Token management
  async setTokens(accessToken: string, refreshToken: string): Promise<void> {
    await AsyncStorage.setItem("access_token", accessToken);
    await AsyncStorage.setItem("refresh_token", refreshToken);
  }

  async getAccessToken(): Promise<string | null> {
    return AsyncStorage.getItem("access_token");
  }

  async getRefreshToken(): Promise<string | null> {
    return AsyncStorage.getItem("refresh_token");
  }

  async setAccessToken(token: string): Promise<void> {
    await AsyncStorage.setItem("access_token", token);
  }

  async clearTokens(): Promise<void> {
    await AsyncStorage.removeItem("access_token");
    await AsyncStorage.removeItem("refresh_token");
  }

  async isAuthenticated(): Promise<boolean> {
    const token = await this.getAccessToken();
    return !!token;
  }
}

export const authService = new AuthService();
export default authService;
