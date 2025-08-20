import * as React from "react";
import { createContext, useContext, useEffect, ReactNode } from "react";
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
import { initializeWorkdayService } from "@/services/Workday";
import { initializeActivitiesService } from "@/services/Activities";
import { logout } from "@/store/slices/authSlice";
import { useAppDispatch } from "@/store/hooks";
import { Platform } from "react-native";

// 🔥 FIX: Use localhost for development when backend is not available
const API_BASE_URL =
  Platform.OS === "android"
    ? "http://192.168.178.157:8000"
    : "http://192.168.178.157:5001";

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

  // Initialize all services with axios instance
  useEffect(() => {
    initializeAuthService(axiosInstance);
    initializeWorkTimesService(axiosInstance);
    initializeWorkdayService(axiosInstance);
    initializeActivitiesService(axiosInstance);
  }, [axiosInstance]);

  useEffect(() => {
    // Request interceptor
    const requestInterceptor = axiosInstance.interceptors.request.use(
      async (config: InternalAxiosRequestConfig) => {
        try {
          // Don't add access token to refresh endpoint
          if (config.url === "/auth/refresh") {
            return config;
          }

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
        // 🔥 FIX: Better error handling for network errors
        if (error.code === "ERR_NETWORK") {
          console.warn("⚠️ Backend server not available. Using mock responses.");
          // Don't reject the promise, let the service handle it with mock data
          return Promise.resolve({
            data: {
              success: false,
              message: "Backend server not available. Using mock data.",
              custom_code: 9999,
            },
            status: 503,
          } as AxiosResponse);
        }

        // Handle other errors
        if (error.response?.status && error.response.status >= 500) {
          console.error("Server error:", error.response.data);
        } else if (error.response?.status && error.response.status >= 400) {
          // console.error("Client error:", error.response.data);
        }

        return Promise.reject(error);
      }
    );

    return () => {
      axiosInstance.interceptors.request.eject(requestInterceptor);
      axiosInstance.interceptors.response.eject(responseInterceptor);
    };
  }, [axiosInstance]);

  return (
    <AxiosContext.Provider value={{ axiosInstance }}>
      {children}
    </AxiosContext.Provider>
  );
};

export const useAxios = () => {
  const context = useContext(AxiosContext);
  if (context === undefined) {
    throw new Error("useAxios must be used within an AxiosProvider");
  }
  return context;
};
