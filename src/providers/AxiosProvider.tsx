import React, { createContext, useContext, useEffect, ReactNode } from "react";
import axios, {
  AxiosInstance,
  InternalAxiosRequestConfig,
  AxiosResponse,
  AxiosError,
} from "axios";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useDispatch } from "react-redux";
import { initializeAuthService } from "@/services/Auth";
import { initializeWorkTimesService } from "@/services/WorkTimes";
import { logout } from "@/store/slices/authSlice";
import { useAppDispatch } from "@/store/hooks";
import { Platform } from "react-native";

const API_BASE_URL =
  Platform.OS === "android"
    ? "http://192.168.0.65:5001"
    : "http://192.168.0.65:5001";

interface AxiosContextType {
  axiosInstance: AxiosInstance;
}

const AxiosContext = createContext<AxiosContextType | undefined>(undefined);

interface AxiosProviderProps {
  children: ReactNode;
}

export const AxiosProvider: React.FC<AxiosProviderProps> = ({ children }) => {
  const dispatch = useAppDispatch();

  // Create axios instance
  const axiosInstance = axios.create({
    baseURL: API_BASE_URL,
    timeout: 10000,
    headers: {
      "Content-Type": "application/json",
    },
  });

  // Initialize AuthService and WorkTimesService with axios instance
  useEffect(() => {
    initializeAuthService(axiosInstance);
    initializeWorkTimesService(axiosInstance);
  }, [axiosInstance]);

  useEffect(() => {
    // Request interceptor
    const requestInterceptor = axiosInstance.interceptors.request.use(
      async (config: InternalAxiosRequestConfig) => {
        try {
          const token = await AsyncStorage.getItem("access_token");
          if (token && config.headers) {
            config.headers.Authorization = `Bearer ${token}`;
          }
        } catch (error) {
          console.error("Error getting token for request:", error);
        }
        return config;
      },
      (error: AxiosError) => {
        console.error("Request interceptor error:", error);
        return Promise.reject(error);
      }
    );

    // Response interceptor
    const responseInterceptor = axiosInstance.interceptors.response.use(
      (response: AxiosResponse) => {
        return response;
      },
      async (error: AxiosError) => {
        const originalRequest = error.config as any;

        // Handle 401 errors (unauthorized)
        if (error.response?.status === 401 && !originalRequest._retry) {
          originalRequest._retry = true;

          try {
            const refreshToken = await AsyncStorage.getItem("refresh_token");

            if (refreshToken) {
              // Try to refresh the token
              const refreshResponse = await axios.post(
                `${API_BASE_URL}/auth/refresh`,
                {},
                {
                  headers: {
                    Authorization: `Bearer ${refreshToken}`,
                  },
                }
              );

              if (refreshResponse.data?.access_token) {
                await AsyncStorage.setItem(
                  "access_token",
                  refreshResponse.data.access_token
                );

                // Retry the original request with new token
                originalRequest.headers.Authorization = `Bearer ${refreshResponse.data.access_token}`;
                return axiosInstance(originalRequest);
              }
            }
          } catch (refreshError) {
            console.error("Token refresh failed:", refreshError);
          }

          // If refresh fails, clear tokens and logout
          await AsyncStorage.multiRemove(["access_token", "refresh_token"]);
          dispatch(logout());
        }

        // Handle other errors
        if (error.response?.status && error.response.status >= 500) {
          console.error("Server error:", error.response.data);
        } else if (error.response?.status && error.response.status >= 400) {
          console.error("Client error:", error.response.data);
        }

        return Promise.reject(error);
      }
    );

    // Cleanup interceptors on unmount
    return () => {
      axiosInstance.interceptors.request.eject(requestInterceptor);
      axiosInstance.interceptors.response.eject(responseInterceptor);
    };
  }, [axiosInstance, dispatch]);

  const value: AxiosContextType = {
    axiosInstance,
  };

  return (
    <AxiosContext.Provider value={value}>{children}</AxiosContext.Provider>
  );
};

export const useAxios = (): AxiosContextType => {
  const context = useContext(AxiosContext);
  if (context === undefined) {
    throw new Error("useAxios must be used within an AxiosProvider");
  }
  return context;
};
