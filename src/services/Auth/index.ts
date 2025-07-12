import AsyncStorage from "@react-native-async-storage/async-storage";
import { AxiosInstance } from "axios";
import { store } from "@/store";
import {
  setUser,
  setLoading,
  setError,
  clearError,
} from "@/store/slices/authSlice";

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
  last_login: string | null;
  first_name?: string | null;
  last_name?: string | null;
  contact_number?: string | null;
  gender?: string | null;
  preferred_language?: string;
  profile_picture?: string | null;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
  status?: number;
  customCode?: number;
}

class AuthService {
  private axiosInstance: AxiosInstance;

  constructor(axiosInstance: AxiosInstance) {
    this.axiosInstance = axiosInstance;
  }

  async login(credentials: LoginRequest): Promise<ApiResponse<AuthResponse>> {
    try {
      store.dispatch(setLoading(true));
      store.dispatch(clearError());

      const response = await this.axiosInstance.post(
        "/auth/login",
        credentials
      );

      // Handle backend response format
      if (response.data.success && response.data.data) {
        const authData = response.data.data;
        await this.setTokens(authData.access_token, authData.refresh_token);
        store.dispatch(setUser(authData.user));
      }

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      console.error("Login error details:", {
        message: error.message,
        code: error.code,
        response: error.response?.data,
        status: error.response?.status,
        config: error.config,
      });

      // Handle backend error response format
      const backendError = error.response?.data;
      const errorMessage =
        backendError?.message || error.message || "Login failed";
      const customCode = backendError?.custom_code;

      store.dispatch(setError(errorMessage));

      return {
        success: false,
        error: errorMessage,
        message: errorMessage,
        status: error.response?.status,
        customCode: customCode,
      };
    } finally {
      store.dispatch(setLoading(false));
    }
  }

  async register(
    userData: RegisterRequest
  ): Promise<ApiResponse<AuthResponse>> {
    try {
      store.dispatch(setLoading(true));
      store.dispatch(clearError());

      const response = await this.axiosInstance.post(
        "/auth/register",
        userData
      );

      // Handle backend response format
      if (response.data.success && response.data.data) {
        const authData = response.data.data;
        if (authData.access_token && authData.refresh_token) {
          await this.setTokens(authData.access_token, authData.refresh_token);
          store.dispatch(setUser(authData.user));
        } else {
          // For registration, we might not get tokens immediately
          store.dispatch(setUser(authData.user));
        }
      }

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      // Handle backend error response format
      const backendError = error.response?.data;
      const errorMessage = backendError?.message || "Registration failed";
      const customCode = backendError?.custom_code;

      store.dispatch(setError(errorMessage));

      return {
        success: false,
        error: errorMessage,
        message: errorMessage,
        status: error.response?.status,
        customCode: customCode,
      };
    } finally {
      store.dispatch(setLoading(false));
    }
  }

  async logout(): Promise<ApiResponse<{ message: string }>> {
    try {
      store.dispatch(setLoading(true));

      const response = await this.axiosInstance.post("/auth/logout");

      await this.clearTokens();

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      // Even if logout API fails, clear local tokens
      await this.clearTokens();

      return {
        success: false,
        error: "Logout failed",
        message: "Logout failed",
        status: error.response?.status,
      };
    } finally {
      store.dispatch(setLoading(false));
    }
  }

  async getProfile(): Promise<ApiResponse<{ user: UserData }>> {
    try {
      store.dispatch(setLoading(true));
      store.dispatch(clearError());

      const response = await this.axiosInstance.get("/auth/profile");

      // Handle backend response format
      if (response.data.success && response.data.data?.user) {
        store.dispatch(setUser(response.data.data.user));
      }

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      // Handle backend error response format
      const backendError = error.response?.data;
      const errorMessage = backendError?.message || "Failed to fetch profile";
      const customCode = backendError?.custom_code;

      store.dispatch(setError(errorMessage));

      return {
        success: false,
        error: errorMessage,
        message: errorMessage,
        status: error.response?.status,
        customCode: customCode,
      };
    } finally {
      store.dispatch(setLoading(false));
    }
  }

  async refreshToken(): Promise<ApiResponse<{ access_token: string }>> {
    try {
      const refreshToken = await this.getRefreshToken();
      if (!refreshToken) {
        return {
          success: false,
          error: "No refresh token available",
          message: "No refresh token available",
          status: 401,
        };
      }

      const response = await this.axiosInstance.post(
        "/auth/refresh",
        {},
        {
          headers: {
            Authorization: `Bearer ${refreshToken}`,
          },
        }
      );

      // Handle backend response format
      if (response.data.success && response.data.data?.access_token) {
        await this.setAccessToken(response.data.data.access_token);
      }

      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
        customCode: response.data.custom_code,
      };
    } catch (error: any) {
      // Handle backend error response format
      const backendError = error.response?.data;
      const errorMessage = backendError?.message || "Token refresh failed";
      const customCode = backendError?.custom_code;

      return {
        success: false,
        error: errorMessage,
        message: errorMessage,
        status: error.response?.status,
        customCode: customCode,
      };
    }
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

// This will be initialized with axios instance from AxiosProvider
let authService: AuthService;

export const initializeAuthService = (axiosInstance: AxiosInstance) => {
  authService = new AuthService(axiosInstance);
};

export const getAuthService = (): AuthService => {
  if (!authService) {
    throw new Error(
      "AuthService not initialized. Make sure to call initializeAuthService first."
    );
  }
  return authService;
};

export default getAuthService;
