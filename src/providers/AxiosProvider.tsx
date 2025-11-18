import * as React from "react";
import { createContext, useContext, useEffect, ReactNode, useState } from "react";
import axios, {
  AxiosInstance,
  InternalAxiosRequestConfig,
  AxiosResponse,
  AxiosError,
} from "axios";
import { useDispatch } from "react-redux";
import { store } from "@/store";
import { initializeAuthService } from "@/services/Auth";
import { initializeWorkTimesService } from "@/services/WorkTimes";
import { initializeWorkdayService } from "@/services/Workday";
import { initializeActivitiesService } from "@/services/Activities";
import { initializeActivityLogsService } from "@/services/ActivityLogs";
import { initializeTrackingService } from "@/services/Tracking";
import { initializeUploadsService } from "@/services/Uploads";
import { initializeSessionsService } from "@/services/Sessions";
import { initializeAdminService } from "@/services/AdminService";
import { initializePhotoDatabaseService } from "@/services/PhotoDatabase";
import { initializeNoticesService } from "@/services/notices";
// Backend upload disabled - Reports service not needed
// import { initializeReportsService } from "@/services/Reports";

import { logout } from "@/store/slices/authSlice";
import { useAppDispatch } from "@/store/hooks";
import { secureTokenStorage } from "@/utils/secureStorage";
import { clearSession } from "@/utils/sessionUtils";
import { Platform } from "react-native";
import { getActiveBackendUrl } from '../../backend-config';

// Try to import expo-constants if available (optional)
let Constants: any = null;
try {
  Constants = require('expo-constants');
} catch {
  // expo-constants not available, will use fallback detection
}

// 🔥 SIMPLIFIED: Use backend-config.ts for flexible URL configuration
const API_BASE_URL = getActiveBackendUrl();

interface AxiosContextType {
  axiosInstance: AxiosInstance;
}

const AxiosContext = createContext<AxiosContextType | undefined>(undefined);

interface AxiosProviderProps {
  children: ReactNode;
}

export const AxiosProvider: React.FC<AxiosProviderProps> = ({ children }) => {
  const dispatch = useAppDispatch();
  
  // 🔥 NEW: API call tracking for dev diagnostics
  const [apiCalls, setApiCalls] = useState<Array<{method: string, url: string, status: number, timestamp: number}>>([]);
  
  // ✅ FIX: Token refresh queue to prevent race conditions
  const refreshTokenPromiseRef = React.useRef<Promise<string> | null>(null);

  // Create axios instance
  const axiosInstance = axios.create({
    baseURL: API_BASE_URL,
    timeout: 30000, // 30 seconds - increased for file uploads
    headers: {
      "Content-Type": "application/json",
      // ✅ FIX: Bypass ngrok browser warning page for API calls
      "ngrok-skip-browser-warning": "true",
    },
  });

  // Initialize all services with axios instance
  useEffect(() => {
    const initializeServices = async () => {
      try {
        // 🔥 NEW: Log runtime baseURL for debugging network issues
        console.log(`🌐 [AXIOS] Shared Axios Instance BaseURL: ${axiosInstance.defaults.baseURL}`);
        console.log(`🌐 [AXIOS] Platform: ${Platform.OS}`);
        console.log(`🌐 [AXIOS] Network mapping: ${Platform.OS === 'android' ? '10.0.2.2 for emulator' : 'localhost/LAN IP'}`);
        
        initializeAuthService(axiosInstance);
        initializeWorkTimesService(axiosInstance);
        initializeWorkdayService(axiosInstance);
        initializeActivitiesService(axiosInstance);
        initializeActivityLogsService(axiosInstance);
        initializeTrackingService(axiosInstance);
        initializeUploadsService(axiosInstance);
        initializeSessionsService(axiosInstance);
        initializeAdminService(axiosInstance);
        initializePhotoDatabaseService(axiosInstance);
        initializeNoticesService(axiosInstance);
        // Backend upload disabled - Reports service not needed
        // initializeReportsService(axiosInstance);
        
        // Background tracking service removed
        // SQLite storage service removed - using MongoDB backend instead
      } catch (error) {
        if (__DEV__) console.error('🔍 [DEV] Service initialization error:', error);
      }
    };

    initializeServices();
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

          // Check if this is an admin endpoint
          const isAdminEndpoint = config.url?.startsWith('/admin/');
          
          let token;
          if (isAdminEndpoint) {
            // Use admin token for admin endpoints
            token = await secureTokenStorage.getItem('admin_token');
            if (__DEV__) {
              console.log(`[API→] ${config.method?.toUpperCase()} ${config.url} (adminAuth=${!!token})`);
              if (token) {
                console.log(`[API→] Admin token found: ${token.substring(0, 20)}...`);
              } else {
                console.log(`[API→] No admin token found for endpoint: ${config.url}`);
              }
            }
          } else {
            // Use regular user token for other endpoints
            token = await secureTokenStorage.getAccessToken();
            if (__DEV__) {
              console.log(`[API→] ${config.method?.toUpperCase()} ${config.url} (hasAuth=${!!token})`);
            }
          }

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

    // Response interceptor with automatic token refresh
    const responseInterceptor = axiosInstance.interceptors.response.use(
      (response: AxiosResponse) => {
        // 🔥 NEW: Track API calls for dev diagnostics
        if (__DEV__) {
          const call = {
            method: response.config.method?.toUpperCase() || 'GET',
            url: response.config.url || '',
            status: response.status,
            timestamp: Date.now()
          };
          setApiCalls(prev => {
            const newCalls = [call, ...prev.slice(0, 4)]; // Keep last 5 calls
            return newCalls;
          });
          console.log(`[API] ${call.method} ${call.url} → ${call.status}`);
        }
        return response;
      },
      async (error: AxiosError) => {
        // 🔥 NEW: Track API call errors for dev diagnostics
        if (__DEV__ && error.config) {
          const call = {
            method: error.config.method?.toUpperCase() || 'GET',
            url: error.config.url || '',
            status: error.response?.status || 0,
            timestamp: Date.now()
          };
          setApiCalls(prev => {
            const newCalls = [call, ...prev.slice(0, 4)]; // Keep last 5 calls
            return newCalls;
          });
          console.log(`[API] ${call.method} ${call.url} → ${call.status} (ERROR)`);
        }
        
        const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

        // 🔥 ENHANCED: Handle 401 and 403 errors with automatic token refresh + auth readiness guard
        if ((error.response?.status === 401 || error.response?.status === 403) && !originalRequest._retry) {
          originalRequest._retry = true;

          // 🔥 AUTH READINESS GUARD: Don't auto-logout on first 401 during boot
          const authState = store.getState().auth;
          if (!authState.authReady) {
            if (__DEV__) console.log("Ignoring 401 during boot - authReady=false");
            return Promise.reject(error);
          }

          // 🔥 BACKGROUND REFRESH GUARD: Don't logout on background workday refresh 401
          const isBackgroundWorkdayRefresh = originalRequest.url === "/workday/current";
          if (isBackgroundWorkdayRefresh) {
            if (__DEV__) console.log("🔍 [DEV] Background workday refresh 401, will retry with token refresh");
            // Continue to token refresh attempt below, but don't show alerts
          }

          try {
            // Don't refresh if this is already a refresh request
            if (originalRequest.url === "/auth/refresh") {
              console.log("Refresh token failed, logging out user");
              dispatch(logout());
              return Promise.reject(error);
            }

            // ✅ FIX: Use refresh queue to prevent concurrent refresh attempts
            if (!refreshTokenPromiseRef.current) {
              console.log("Access token expired, starting token refresh...");
              
              // Create the refresh promise
              refreshTokenPromiseRef.current = (async () => {
                try {
                  // Get refresh token
                  const refreshToken = await secureTokenStorage.getRefreshToken();
                  if (!refreshToken) {
                    throw new Error("No refresh token available");
                  }

                  // Attempt to refresh the token
                  const refreshResponse = await axiosInstance.post("/auth/refresh", {
                    refresh_token: refreshToken,
                  });
                  
                  const newAccessToken = refreshResponse.data?.data?.access_token || refreshResponse.data?.access_token;
                  if (!newAccessToken) {
                    throw new Error("No access token in refresh response");
                  }
                  
                  // Store the new token
                  await secureTokenStorage.setAccessToken(newAccessToken);
                  console.log("✅ Token refreshed successfully");
                  
                  return newAccessToken;
                } catch (refreshError) {
                  console.error("Token refresh failed:", refreshError);
                  throw refreshError;
                } finally {
                  // Clear the promise ref after refresh completes (success or failure)
                  refreshTokenPromiseRef.current = null;
                }
              })();
            } else {
              console.log("⏳ Token refresh already in progress, waiting...");
            }
            
            // Wait for the refresh to complete (all concurrent requests wait here)
            const newAccessToken = await refreshTokenPromiseRef.current;
            
            if (!newAccessToken) {
              if (__DEV__) console.log("🔍 [DEV] Token refresh failed → logout util called");
              await clearSession();
              dispatch(logout());
              return Promise.reject(error);
            }
            
            // Update the original request with new token
            if (originalRequest.headers) {
              originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
            }

            console.log("✅ Token refreshed, retrying original request:", originalRequest.url);
            
            // Retry the original request with new token
            return axiosInstance(originalRequest);
          } catch (refreshError) {
            if (__DEV__) console.error("🔍 [DEV] Token refresh error → logout util called:", refreshError);
            await clearSession();
            dispatch(logout());
            return Promise.reject(error);
          }
        }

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
