// API Response Types

export interface ApiResponse<T = any> {
  success: boolean;
  data: T;
  message?: string;
  error?: string;
}

export interface AuthProfile {
  id: string;
  username: string;
  email: string;
  first_name?: string;
  last_name?: string;
  role?: string;
  created_at: string;
  updated_at: string;
}

export interface Workday {
  id: string;
  user_id: string;
  start_ts: number; // Unix timestamp in milliseconds
  end_ts?: number | null; // Unix timestamp in milliseconds
  start_time: string; // ISO date string
  end_time?: string | null; // ISO date string
  status: 'active' | 'completed' | 'cancelled';
  total_duration?: number; // Duration in seconds
  total_duration_seconds?: number; // Duration in seconds
  created_at: string;
  updated_at: string;
}

export interface Activity {
  id: string;
  user_id: string;
  workday_id: string;
  activity_type: 'walking' | 'waiting' | 'assembly' | 'quality_task' | 'pause' | 'notify';
  start_ts: number; // Unix timestamp in milliseconds
  end_ts?: number | null; // Unix timestamp in milliseconds
  start_time: string; // ISO date string
  end_time?: string | null; // ISO date string
  duration?: number; // Duration in seconds
  reason?: string | null; // Required for waiting
  photo_url?: string | null; // Optional for pause, notify
  status: 'active' | 'completed' | 'cancelled';
  created_at: string;
  updated_at: string;
}

export interface WorkdayLog {
  workday: Workday;
  activities: Activity[];
  summary: {
    [activityType: string]: number; // Activity type percentage
  };
}

export interface ActivitySummary {
  type: string;
  duration_seconds: number;
  percent: number;
}

export interface WorkdaySummary {
  workday: Workday;
  activities: Activity[];
  summary: {
    by_type: ActivitySummary[];
    total_duration_seconds: number;
  };
}

// Request Types
export interface LoginRequest {
  username: string;
  password: string;
}

export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
  first_name?: string;
  last_name?: string;
}

export interface WorkdayStartRequest {
  start_ts: number;
  tz: string;
}

export interface WorkdayEndRequest {
  end_ts: number;
  tz: string;
  workday_id: string;
}

export interface ActivityStartRequest {
  activity_type: string;
  start_ts: number;
  tz: string;
  workday_id: string;
  reason?: string; // Required for waiting
  photo_url?: string; // Optional for pause, notify
}

export interface ActivityEndRequest {
  end_ts: number;
  tz: string;
  activity_id: string;
  reason?: string;
  photo_url?: string;
}

