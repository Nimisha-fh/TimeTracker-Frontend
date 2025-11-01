import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";
import { getWorkdayService } from "@/services/Workday";

export interface Workday {
  id: string;
  start_ts: number; // Epoch milliseconds
  end_ts?: number; // Epoch milliseconds
  status: 'active' | 'completed';
  total_duration_seconds?: number; // Only for completed workdays
}

export interface WorkdayState {
  currentWorkday: Workday | null;
  isActive: boolean;
  loading: boolean;
  error: string | null;
}

const initialState: WorkdayState = {
  currentWorkday: null,
  isActive: false,
  loading: false,
  error: null,
};

// 🔥 FIX: Get current workday on app start or when needed
export const getCurrentWorkday = createAsyncThunk(
  "workday/getCurrent",
  async (_, { rejectWithValue }) => {
    try {
      const workdayService = getWorkdayService();
      const response = await workdayService.getCurrentWorkday();

      if (response.success) {
        return response.data?.workday || null;
      } else {
        return rejectWithValue(response.error || "Failed to get current workday");
      }
    } catch (error: any) {
      // Pass status through so we can handle 401 specially
      return rejectWithValue({
        message: error.message || "Failed to get current workday",
        status: error.status || error.response?.status
      });
    }
  }
);

// 🔥 FIX: Start workday with proper payload format
export const startWorkday = createAsyncThunk(
  "workday/start",
  async (
    { start_ts, tz = "Europe/Berlin", first_activity_start_ts }: { start_ts: number; tz?: string; first_activity_start_ts?: number },
    { rejectWithValue }
  ) => {
    try {
      const workdayService = getWorkdayService();
      const response = await workdayService.startWorkday(start_ts, tz);

      if (response.success && response.data?.workday) {
        return response.data.workday;
      } else {
        return rejectWithValue({
          error: response.error || "Failed to start workday",
          customCode: response.customCode,
          status: response.status,
        });
      }
    } catch (error: any) {
      return rejectWithValue({
        error: error.message || "Failed to start workday",
        customCode: error.customCode,
        status: error.status,
      });
    }
  }
);

// 🔥 FIX: End workday
export const endWorkday = createAsyncThunk(
  "workday/end",
  async (
    { workday_id, end_ts, tz = "Europe/Berlin", last_activity_end_ts }: { workday_id: string; end_ts: number; tz?: string; last_activity_end_ts?: number },
    { rejectWithValue }
  ) => {
    try {
      const workdayService = getWorkdayService();
      const response = await workdayService.endWorkday(workday_id, end_ts, tz, last_activity_end_ts);

      if (response.success && response.data?.workday) {
        return response.data.workday;
      } else {
        return rejectWithValue(response.error || "Failed to end workday");
      }
    } catch (error: any) {
      return rejectWithValue(error.message || "Failed to end workday");
    }
  }
);

const workdaySlice = createSlice({
  name: "workday",
  initialState,
  reducers: {
    // 🔥 FIX: Clear workday state
    clearWorkday: (state) => {
      state.currentWorkday = null;
      state.isActive = false;
      state.error = null;
    },
    // 🔥 FIX: Set loading state
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload;
    },
    // 🔥 FIX: Set error state
    setError: (state, action: PayloadAction<string | null>) => {
      state.error = action.payload;
    },
    // 🔥 FIX: Clear error state
    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // Get current workday
      .addCase(getCurrentWorkday.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(getCurrentWorkday.fulfilled, (state, action) => {
        state.loading = false;
        state.currentWorkday = action.payload;
        state.isActive = action.payload?.status === 'active';
        state.error = null;
      })
      .addCase(getCurrentWorkday.rejected, (state, action) => {
        state.loading = false;
        const errorPayload = action.payload as any;
        // Don't clear workday state for 401 (token expired during background refresh)
        if (errorPayload?.status === 401) {
          state.error = null; // Silently ignore
          // Keep existing workday state completely unchanged
          if (__DEV__) console.log('🔍 [REDUX] getCurrentWorkday 401 - keeping existing state');
        } else {
          state.error = errorPayload?.message || errorPayload || "Failed to get current workday";
          state.currentWorkday = null;
          state.isActive = false;
        }
      })
      // Start workday
      .addCase(startWorkday.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(startWorkday.fulfilled, (state, action) => {
        state.loading = false;
        state.currentWorkday = action.payload;
        state.isActive = true;
        state.error = null;
      })
      .addCase(startWorkday.rejected, (state, action) => {
        state.loading = false;
        const errorPayload = action.payload as any;
        state.error = errorPayload?.error || "Failed to start workday";
        
        // 🔥 FIX: Handle ACTIVE_WORKDAY_EXISTS error specially
        if (errorPayload?.customCode === 'ACTIVE_WORKDAY_EXISTS') {
          // Don't clear workday state, let the UI handle re-fetching current workday
          state.error = null;
        }
      })
      // End workday
      .addCase(endWorkday.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(endWorkday.fulfilled, (state, action) => {
        state.loading = false;
        state.currentWorkday = action.payload;
        state.isActive = false;
        state.error = null;
      })
      .addCase(endWorkday.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });
  },
});

export const { clearWorkday, setLoading, setError, clearError } = workdaySlice.actions;
export default workdaySlice.reducer;

