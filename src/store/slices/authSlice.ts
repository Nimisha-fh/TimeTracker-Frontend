import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";
import { secureTokenStorage } from "@/utils/secureStorage";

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

export interface AuthState {
  user: UserData | null;
  isAuthenticated: boolean;
  authReady: boolean; // 🔥 NEW: Auth readiness gate
  loading: boolean;
  error: string | null;
}

const initialState: AuthState = {
  user: null,
  isAuthenticated: false,
  authReady: false, // 🔥 NEW: False until token loaded & axios configured
  loading: false,
  error: null,
};

// ✅ FIX: Added login async thunk to properly handle authentication
export const login = createAsyncThunk(
  "auth/login",
  async (
    credentials: { username?: string; email?: string; password: string },
    { rejectWithValue }
  ) => {
    try {
      const { getAuthService } = await import("@/services/Auth");
      const authService = getAuthService();
      const response = await authService.login(credentials);

      if (response.success && response.data) {
        // ✅ FIX: Validate tokens before storing
        const { access_token, refresh_token, user } = response.data;
        
        if (access_token && refresh_token && user) {
          // 🔥 SECURITY: Store tokens in secure storage
          await secureTokenStorage.setAccessToken(access_token);
          await secureTokenStorage.setRefreshToken(refresh_token);
          
          // Return user data
          return user;
        } else {
          return rejectWithValue("Invalid response: missing tokens or user data");
        }
      } else {
        return rejectWithValue(response.message || "Login failed");
      }
    } catch (error: any) {
      return rejectWithValue(error.message || "Login failed");
    }
  }
);

// ✅ FIX: Added register async thunk to properly handle registration
export const register = createAsyncThunk(
  "auth/register",
  async (
    userData: {
      username: string;
      email: string;
      password: string;
      first_name?: string;
      last_name?: string;
    },
    { rejectWithValue }
  ) => {
    try {
      const { getAuthService } = await import("@/services/Auth");
      const authService = getAuthService();
      const response = await authService.register(userData);

      if (response.success && response.data) {
        // ✅ FIX: Validate tokens before storing
        const { access_token, refresh_token, user } = response.data;
        
        if (access_token && refresh_token && user) {
          // 🔥 SECURITY: Store tokens in secure storage
          await secureTokenStorage.setAccessToken(access_token);
          await secureTokenStorage.setRefreshToken(refresh_token);
          
          // Return user data
          return user;
        } else {
          return rejectWithValue("Invalid response: missing tokens or user data");
        }
      } else {
        return rejectWithValue(response.message || "Registration failed");
      }
    } catch (error: any) {
      return rejectWithValue(error.message || "Registration failed");
    }
  }
);

// Get Profile API call
export const getProfile = createAsyncThunk(
  "auth/getProfile",
  async (_, { rejectWithValue }) => {
    try {
      const { getAuthService } = await import("@/services/Auth");
      const authService = getAuthService();
      const response = await authService.getProfile();

      if (response.success && response.data?.user) {
        return response.data.user;
      } else {
        return rejectWithValue("Failed to fetch profile");
      }
    } catch (error) {
      return rejectWithValue("Failed to fetch profile");
    }
  }
);

// Refresh token and get profile
export const refreshTokenAndGetProfile = createAsyncThunk(
  "auth/refreshTokenAndGetProfile",
  async (_, { rejectWithValue }) => {
    try {
      const { getAuthService } = await import("@/services/Auth");
      const authService = getAuthService();

      // First refresh the token
      const refreshResponse = await authService.refreshToken();

      if (!refreshResponse.success) {
        return rejectWithValue("Token refresh failed");
      }

      // Then get profile with new token
      const profileResponse = await authService.getProfile();

      if (profileResponse.success && profileResponse.data?.user) {
        return profileResponse.data.user;
      } else {
        return rejectWithValue("Failed to fetch profile after token refresh");
      }
    } catch (error) {
      console.error("Error in refreshTokenAndGetProfile:", error);
      return rejectWithValue("Failed to refresh token and get profile");
    }
  }
);

// Check auth status and get profile if authenticated
export const checkAuthStatus = createAsyncThunk(
  "auth/checkStatus",
  async (_, { dispatch, rejectWithValue }) => {
    try {
      const token = await secureTokenStorage.getAccessToken();
      const refreshToken = await secureTokenStorage.getRefreshToken();

      if (!token) {
        return { isAuthenticated: false, user: null };
      }

      // Check if we have both tokens
      if (!refreshToken) {
        await secureTokenStorage.removeItem("access_token");
        return { isAuthenticated: false, user: null };
      }

      try {
        // Try to get profile with current token
        const profileResult = await dispatch(getProfile()).unwrap();
        return { isAuthenticated: true, user: profileResult };
      } catch (profileError) {
        // If profile fetch fails, try to refresh token
        try {
          const refreshedProfile = await dispatch(
            refreshTokenAndGetProfile()
          ).unwrap();
          return { isAuthenticated: true, user: refreshedProfile };
        } catch (refreshError) {
          // If refresh also fails, clear all tokens and require login
          await secureTokenStorage.clearTokens();
          return { isAuthenticated: false, user: null };
        }
      }
    } catch (error) {
      // Clear tokens on any error and require login
      await secureTokenStorage.clearTokens();
      return { isAuthenticated: false, user: null };
    }
  }
);

export const logout = createAsyncThunk(
  "auth/logout",
  async (_, { rejectWithValue }) => {
    try {
      // Stop indoor navigation tracking before clearing tokens
      try {
        const { getIndoorNavigationService } = await import('@/services/IndoorNavigationService');
        const indoorNavService = getIndoorNavigationService();
        await indoorNavService.stopTracking();
        if (__DEV__) console.log('🔍 [AUTH] Indoor navigation tracking stopped on logout');
      } catch (error) {
        if (__DEV__) console.error('🔍 [AUTH] Error stopping indoor navigation:', error);
      }
      
      await secureTokenStorage.clearTokens();
      return true;
    } catch (error) {
      return rejectWithValue("Failed to logout");
    }
  }
);

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setUser: (state, action: PayloadAction<UserData>) => {
      state.user = action.payload;
      state.isAuthenticated = true;
      state.error = null;
    },
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload;
    },
    setError: (state, action: PayloadAction<string | null>) => {
      state.error = action.payload;
    },
    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // ✅ FIX: Added login cases to properly set authentication state
      .addCase(login.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(login.fulfilled, (state, action) => {
        state.user = action.payload;
        state.isAuthenticated = true;
        state.authReady = true; // 🔥 Auth ready after successful login
        state.loading = false;
        state.error = null;
      })
      .addCase(login.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
        state.isAuthenticated = false;
      })
      // ✅ FIX: Added register cases to properly set authentication state
      .addCase(register.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(register.fulfilled, (state, action) => {
        state.user = action.payload;
        state.isAuthenticated = true;
        state.authReady = true; // 🔥 Auth ready after successful registration
        state.loading = false;
        state.error = null;
      })
      .addCase(register.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
        state.isAuthenticated = false;
      })
      .addCase(checkAuthStatus.pending, (state) => {
        state.loading = true;
      })
      .addCase(checkAuthStatus.fulfilled, (state, action) => {
        state.isAuthenticated = action.payload.isAuthenticated;
        state.user = action.payload.user;
        state.authReady = action.payload.isAuthenticated; // 🔥 Auth ready if token valid
        state.loading = false;
      })
      .addCase(checkAuthStatus.rejected, (state, action) => {
        state.loading = false;
        state.authReady = false; // 🔥 Auth not ready if check failed
        state.error = action.payload as string;
      })
      .addCase(getProfile.pending, (state) => {
        state.loading = true;
      })
      .addCase(getProfile.fulfilled, (state, action) => {
        state.user = action.payload;
        state.loading = false;
        state.error = null;
      })
      .addCase(getProfile.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })
      .addCase(refreshTokenAndGetProfile.pending, (state) => {
        state.loading = true;
      })
      .addCase(refreshTokenAndGetProfile.fulfilled, (state, action) => {
        state.user = action.payload;
        state.loading = false;
        state.error = null;
      })
      .addCase(refreshTokenAndGetProfile.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })
      .addCase(logout.fulfilled, (state) => {
        state.user = null;
        state.isAuthenticated = false;
        state.authReady = false; // 🔥 Auth not ready after logout
        state.error = null;
      })
      .addCase(logout.rejected, (state, action) => {
        state.error = action.payload as string;
      });
  },
});

export const { setUser, setLoading, setError, clearError } = authSlice.actions;
export default authSlice.reducer;
