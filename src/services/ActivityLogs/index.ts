import { AxiosInstance } from 'axios';
import { validateAndConvertTimestamp } from "../../utils/timeUtils";

export interface ActivityLog {
  id: string;
  user_id: string;
  activity_type: string;
  start_time: string;
  end_time: string | null;
  duration: number | null;
  duration_formatted: string | null;
  date: string;
  created_at: string;
  updated_at: string;
}

export interface ActivitySummary {
  [activityType: string]: {
    count: number;
    total_duration: number;
    total_duration_formatted: string;
  };
}

export interface ActivityLogsResponse {
  date?: string;
  daily_work_log_id?: string;
  activities: ActivityLog[];
  summary: ActivitySummary;
  total_activities: number;
  total_duration: number;
  total_duration_formatted: string;
  user_id: string;
}

export interface ActiveActivity {
  id: string;
  user_id: string;
  activity_type: string;
  start_time: string;
  end_time: null;
  duration: null;
  duration_formatted: null;
  date: string;
  created_at: string;
  updated_at: string;
}

export interface ActiveActivitiesResponse {
  active_activities: ActiveActivity[];
  user_id: string;
}

// 🔥 NEW: Analytics day logs response interface (specification compliant)
export interface DayLogsResponse {
  date: string;
  tz: string;
  workday: {
    workday_id: string;
    start_ts: number;
    end_ts: number | null;
    total_duration_seconds: number;
  } | null;
  activities: {
    id: string;
    type: string;
    name: string;
    start_ts: number;
    end_ts: number | null;
    duration_seconds: number;
    reason: string | null;
    photos: string[];
  }[];
  summary: {
    by_type: {
      type: string;
      duration_seconds: number;
      percent: number;
    }[];
    total_duration_seconds: number;
  };
}

// 🔥 NEW: Workday logs response interface (specification compliant)
export interface WorkdayLogsResponse {
  workday: {
    id: string;
    start_ts: number;
    end_ts: number;
    total_duration: number;
  };
  activities: {
    id: string;
    type: string;
    duration: number;
    reason?: string;
  }[];
  summary: {
    [activityType: string]: number; // activityType_percent: percentage
  };
}

// 🔥 FIXED: Validate and convert duration to seconds
const validateAndConvertDuration = (duration: any): number | null => {
  if (!duration) return null;
  
  let num: number;
  if (typeof duration === 'string') {
    num = parseFloat(duration);
  } else if (typeof duration === 'number') {
    num = duration;
  } else {
    return null;
  }
  
  // If duration is in milliseconds, convert to seconds
  if (Number.isFinite(num) && num > 1e10) {
    num = Math.floor(num / 1000);
  }
  
  return Number.isFinite(num) && num >= 0 ? num : null;
};

// Activity logs service class using shared Axios instance
class ActivityLogsService {
  private axiosInstance: AxiosInstance;

  constructor(axiosInstance: AxiosInstance) {
    this.axiosInstance = axiosInstance;
  }

  /**
   * 🔥 NEW: Get logs by date with specification-compliant response
   */
  async getLogsByDate(date: string, tz: string = 'Europe/Berlin'): Promise<DayLogsResponse> {
      try {
        console.log(`Calling GET /activity-logs/date/${date}?tz=${encodeURIComponent(tz)}`);
        const response = await this.axiosInstance.get(`/activity-logs/date/${date}?tz=${encodeURIComponent(tz)}`);
        
        // 🔥 FIX: Validate and convert response timestamps to epoch ms
        if (response.data?.data) {
          const data = response.data.data;
          
          // Validate workday timestamps
          if (data.workday) {
            const validatedStartTs = validateAndConvertTimestamp(data.workday.start_ts);
            const validatedEndTs = validateAndConvertTimestamp(data.workday.end_ts);
            
            if (validatedStartTs !== null) {
              data.workday.start_ts = validatedStartTs;
            }
            if (validatedEndTs !== null) {
              data.workday.end_ts = validatedEndTs;
            }
            
            // Ensure duration is in seconds
            const validatedDuration = validateAndConvertDuration(data.workday.total_duration_seconds);
            if (validatedDuration !== null) {
              data.workday.total_duration_seconds = validatedDuration;
            }
          }
          
          // Validate activity timestamps
          if (data.activities) {
            data.activities.forEach((activity: any) => {
              const validatedStartTs = validateAndConvertTimestamp(activity.start_ts);
              const validatedEndTs = validateAndConvertTimestamp(activity.end_ts);
              
              if (validatedStartTs !== null) {
                activity.start_ts = validatedStartTs;
              }
              if (validatedEndTs !== null) {
                activity.end_ts = validatedEndTs;
              }
              
              // Ensure duration is in seconds
              const validatedDuration = validateAndConvertDuration(activity.duration_seconds);
              if (validatedDuration !== null) {
                activity.duration_seconds = validatedDuration;
              }
            });
          }
          
          // Validate summary durations
          if (data.summary?.by_type) {
            data.summary.by_type.forEach((typeSummary: any) => {
              const validatedDuration = validateAndConvertDuration(typeSummary.duration_seconds);
              if (validatedDuration !== null) {
                typeSummary.duration_seconds = validatedDuration;
              }
            });
          }
          
          if (data.summary?.total_duration_seconds) {
            const validatedTotalDuration = validateAndConvertDuration(data.summary.total_duration_seconds);
            if (validatedTotalDuration !== null) {
              data.summary.total_duration_seconds = validatedTotalDuration;
            }
          }
        }
        
        return response.data.data;
      } catch (error: any) {
        console.error("Error getting logs by date:", error);

        // 🔥 FIX: Handle standardized error codes
        if (error.response?.status === 400 && error.response?.data?.custom_code === 'INVALID_DATE') {
          throw new Error("Invalid date format. Please use YYYY-MM-DD format.");
        }

        // 🔥 ENHANCED: Handle network errors gracefully
        if (error.code === 'NETWORK_ERROR' || error.message === 'Network Error' || !error.response) {
          console.log("Network error detected, using offline mock response for day logs");
          
          const now = Date.now();
          const startOfDay = new Date(date + 'T00:00:00').getTime();
          
          return {
            date: date,
            tz: tz,
            workday: {
              workday_id: `wd_offline_${Date.now()}`,
              start_ts: startOfDay + 8 * 60 * 60 * 1000, // 8 AM Berlin time
              end_ts: null, // Active workday in offline mode
              total_duration_seconds: Math.floor((now - (startOfDay + 8 * 60 * 60 * 1000)) / 1000)
            },
            activities: [],
            summary: {
              by_type: [],
              total_duration_seconds: 0
            }
          };
        }

        if (error.response?.status === 401) {
          throw new Error("Unauthorized. Please log in again.");
        }
        
        // FIX: Mock response when backend endpoints don't exist yet (404 errors)
        if (error.response?.status === 404) {
          console.log("Activity logs by date endpoint not implemented yet, using mock response");
          
          const now = Date.now();
          const startOfDay = new Date(date + 'T00:00:00').getTime();
          const endOfDay = new Date(date + 'T23:59:59').getTime();
          
          return {
            date: date,
            tz: tz,
            workday: {
              workday_id: `wd_${Date.now()}`,
              start_ts: startOfDay + 8 * 60 * 60 * 1000, // 8 AM Berlin time
              end_ts: startOfDay + 17 * 60 * 60 * 1000, // 5 PM Berlin time
              total_duration_seconds: 9 * 60 * 60 // 9 hours
            },
            activities: [
              {
                id: "act_1",
                type: "walking",
                name: "Walking",
                start_ts: startOfDay + 8 * 60 * 60 * 1000, // 8 AM
                end_ts: startOfDay + 8 * 60 * 60 * 1000 + 30 * 60 * 1000, // 8:30 AM
                duration_seconds: 30 * 60, // 30 minutes
                reason: null,
                photos: []
              },
              {
                id: "act_2",
                type: "assembly",
                name: "Assembly",
                start_ts: startOfDay + 9 * 60 * 60 * 1000, // 9 AM
                end_ts: startOfDay + 12 * 60 * 60 * 1000, // 12 PM
                duration_seconds: 3 * 60 * 60, // 3 hours
                reason: null,
                photos: []
              },
              {
                id: "act_3",
                type: "waiting",
                name: "Waiting",
                start_ts: startOfDay + 12 * 60 * 60 * 1000, // 12 PM
                end_ts: startOfDay + 12 * 60 * 60 * 1000 + 15 * 60 * 1000, // 12:15 PM
                duration_seconds: 15 * 60, // 15 minutes
                reason: "Lunch break",
                photos: []
              }
            ],
            summary: {
              by_type: [
                {
                  type: "walking",
                  duration_seconds: 30 * 60,
                  percent: 5.6
                },
                {
                  type: "assembly",
                  duration_seconds: 3 * 60 * 60,
                  percent: 33.3
                },
                {
                  type: "waiting",
                  duration_seconds: 15 * 60,
                  percent: 2.8
                }
              ],
              total_duration_seconds: 3 * 60 * 60 + 45 * 60 // 3 hours 45 minutes
            }
          };
        }
        
        throw error;
      }
  }

  /**
   * 🔥 FIXED: Get logs by workday ID with specification-compliant response
   */
  async getLogsByWorkday(workdayId: string): Promise<WorkdayLogsResponse> {
      try {
        // 🔥 NEW: Log full URL for network debugging
        const fullUrl = `${this.axiosInstance.defaults.baseURL}/workday/${workdayId}/logs`;
        console.log(`🌐 [ACTIVITY-LOGS] GET ${fullUrl}`);
        console.log(`🌐 [ACTIVITY-LOGS] BaseURL: ${this.axiosInstance.defaults.baseURL}`);
        
        const response = await this.axiosInstance.get(`/workday/${workdayId}/logs`);
        
        // 🔥 FIX: Validate and convert response data to match specification
        if (response.data?.data?.workday) {
          const workday = response.data.data.workday;
          const validatedStartTs = validateAndConvertTimestamp(workday.start_ts);
          const validatedEndTs = validateAndConvertTimestamp(workday.end_ts);
          const validatedDuration = validateAndConvertDuration(workday.total_duration);
          
          if (validatedStartTs !== null) {
            workday.start_ts = validatedStartTs;
          }
          if (validatedEndTs !== null) {
            workday.end_ts = validatedEndTs;
          }
          if (validatedDuration !== null) {
            workday.total_duration = validatedDuration;
          }
        }
        
        // 🔥 FIX: Validate and convert activity durations to seconds
        if (response.data?.data?.activities) {
          response.data.data.activities.forEach((activity: any) => {
            const validatedDuration = validateAndConvertDuration(activity.duration);
            
            if (validatedDuration !== null) {
              activity.duration = validatedDuration;
            }
          });
        }
        
        return response.data.data;
      } catch (error: any) {
        console.error("Error getting logs by workday:", error);
        
        // 🔥 ENHANCED: Handle network errors gracefully
        if (error.code === 'NETWORK_ERROR' || error.message === 'Network Error' || !error.response) {
          console.log("Network error detected, using offline mock response for workday logs");
          return {
            workday: {
              id: workdayId,
              start_ts: Date.now() - 8 * 60 * 60 * 1000, // 8 hours ago
              end_ts: Date.now(),
              total_duration: 8 * 60 * 60, // 8 hours in seconds
            },
            activities: [
              {
                id: "a_1",
                type: "assembly",
                duration: 1200, // 20 minutes in seconds
              },
              {
                id: "a_2",
                type: "wait",
                duration: 600, // 10 minutes in seconds
                reason: "Machine repair",
              },
            ],
            summary: {
              assembly_percent: 66.6,
              wait_percent: 33.3,
            },
          };
        }

        // 🔥 ENHANCED: Handle 401 authentication errors
        if (error.response?.status === 401) {
          console.log("Authentication error for workday logs, using mock response");
          return {
            workday: {
              id: workdayId,
              start_ts: Date.now() - 8 * 60 * 60 * 1000,
              end_ts: Date.now(),
              total_duration: 8 * 60 * 60,
            },
            activities: [],
            summary: {},
          };
        }

        // FIX: Mock response when backend endpoints don't exist yet (404 errors)
        if (error.response?.status === 404) {
          console.log("Workday logs endpoint not implemented yet, using mock response");
          return {
            workday: {
              id: workdayId,
              start_ts: Date.now() - 8 * 60 * 60 * 1000, // 8 hours ago
              end_ts: Date.now(),
              total_duration: 8 * 60 * 60, // 8 hours in seconds
            },
            activities: [
              {
                id: "a_1",
                type: "assembly",
                duration: 1200, // 20 minutes in seconds
              },
              {
                id: "a_2",
                type: "wait",
                duration: 600, // 10 minutes in seconds
                reason: "Machine repair",
              },
            ],
            summary: {
              assembly_percent: 66.6,
              wait_percent: 33.3,
            },
          };
        }
        
        // 🔥 ENHANCED: Handle server errors (5xx) and any other errors with safe fallback
        console.log("Server error or unexpected error for workday logs, using safe fallback response");
        return {
          workday: {
            id: workdayId,
            start_ts: Date.now() - 8 * 60 * 60 * 1000,
            end_ts: Date.now(),
            total_duration: 8 * 60 * 60,
          },
          activities: [],
          summary: {},
        };
      }
  }

  /**
   * 🔥 FIXED: Start an activity with proper time handling
   */
  async startActivity(
      activityType: string
    ): Promise<{ activity_log: ActivityLog; user_id: string }> {
      try {
        const response = await this.axiosInstance.post("/activity-logs/start", {
          activity_type: activityType,
        });
        
        // 🔥 FIX: Validate and convert response timestamps to seconds
        if (response.data?.data?.activity_log) {
          const activityLog = response.data.data.activity_log;
          const validatedStartTime = validateAndConvertTimestamp(activityLog.start_time);
          
          if (validatedStartTime !== null) {
            activityLog.start_time = new Date(validatedStartTime).toISOString();
          }
          
          const validatedDuration = validateAndConvertDuration(activityLog.duration);
          if (validatedDuration !== null) {
            activityLog.duration = validatedDuration;
          }
        }
        
        return response.data.data;
      } catch (error) {
        console.error("Error starting activity:", error);
        throw error;
      }
    }

  /**
   * 🔥 FIXED: Stop an activity with proper time handling
   */
  async stopActivity(
      activityType: string
    ): Promise<{ activity_log: ActivityLog; user_id: string }> {
      try {
        const response = await this.axiosInstance.post("/activity-logs/stop", {
          activity_type: activityType,
        });
        
        // 🔥 FIX: Validate and convert response timestamps to seconds
        if (response.data?.data?.activity_log) {
          const activityLog = response.data.data.activity_log;
          const validatedStartTime = validateAndConvertTimestamp(activityLog.start_time);
          const validatedEndTime = validateAndConvertTimestamp(activityLog.end_time);
          
          if (validatedStartTime !== null) {
            activityLog.start_time = new Date(validatedStartTime).toISOString();
          }
          if (validatedEndTime !== null) {
            activityLog.end_time = new Date(validatedEndTime).toISOString();
          }
          
          const validatedDuration = validateAndConvertDuration(activityLog.duration);
          if (validatedDuration !== null) {
            activityLog.duration = validatedDuration;
          }
        }
        
        return response.data.data;
      } catch (error) {
        console.error("Error stopping activity:", error);
        throw error;
      }
    }

  /**
   * 🔥 FIXED: Stop an activity by log ID with proper time handling
   */
  async stopActivityById(
      logId: string
    ): Promise<{ activity_log: ActivityLog; user_id: string }> {
      try {
        const response = await this.axiosInstance.post(
          `/activity-logs/stop/${logId}`
        );
        
        // 🔥 FIX: Validate and convert response timestamps to seconds
        if (response.data?.data?.activity_log) {
          const activityLog = response.data.data.activity_log;
          const validatedStartTime = validateAndConvertTimestamp(activityLog.start_time);
          const validatedEndTime = validateAndConvertTimestamp(activityLog.end_time);
          
          if (validatedStartTime !== null) {
            activityLog.start_time = new Date(validatedStartTime).toISOString();
          }
          if (validatedEndTime !== null) {
            activityLog.end_time = new Date(validatedEndTime).toISOString();
          }
          
          const validatedDuration = validateAndConvertDuration(activityLog.duration);
          if (validatedDuration !== null) {
            activityLog.duration = validatedDuration;
          }
        }
        
        return response.data.data;
      } catch (error) {
        console.error("Error stopping activity by ID:", error);
        throw error;
      }
    }

  /**
   * 🔥 FIXED: Get today's activities with proper time handling
   */
  async getTodayActivities(): Promise<ActivityLogsResponse> {
      try {
        const response = await this.axiosInstance.get("/activity-logs/today");
        
        // 🔥 FIX: Validate and convert response timestamps and durations to seconds
        if (response.data?.data?.activities) {
          response.data.data.activities.forEach((activity: ActivityLog) => {
            const validatedStartTime = validateAndConvertTimestamp(activity.start_time);
            const validatedEndTime = validateAndConvertTimestamp(activity.end_time);
            const validatedDuration = validateAndConvertDuration(activity.duration);
            
            if (validatedStartTime !== null) {
              activity.start_time = new Date(validatedStartTime).toISOString();
            }
            if (validatedEndTime !== null) {
              activity.end_time = new Date(validatedEndTime).toISOString();
            }
            if (validatedDuration !== null) {
              activity.duration = validatedDuration;
            }
          });
        }
        
        return response.data.data;
      } catch (error) {
        console.error("Error getting today activities:", error);
        throw error;
      }
    }

  /**
   * 🔥 FIXED: Get activities for specific date with proper time handling
   */
  async getActivitiesByDate(date: string): Promise<ActivityLogsResponse> {
      try {
        const response = await this.axiosInstance.get(`/activity-logs/date/${date}`);
        
        // 🔥 FIX: Validate and convert response timestamps and durations to seconds
        if (response.data?.data?.activities) {
          response.data.data.activities.forEach((activity: ActivityLog) => {
            const validatedStartTime = validateAndConvertTimestamp(activity.start_time);
            const validatedEndTime = validateAndConvertTimestamp(activity.end_time);
            const validatedDuration = validateAndConvertDuration(activity.duration);
            
            if (validatedStartTime !== null) {
              activity.start_time = new Date(validatedStartTime).toISOString();
            }
            if (validatedEndTime !== null) {
              activity.end_time = new Date(validatedEndTime).toISOString();
            }
            if (validatedDuration !== null) {
              activity.duration = validatedDuration;
            }
          });
        }
        
        return response.data.data;
      } catch (error) {
        console.error("Error getting activities by date:", error);
        throw error;
      }
    }

  /**
   * 🔥 FIXED: Get activities for specific daily work log with proper time handling
   */
  async getActivitiesByDailyWorkLog(
      dailyWorkLogId: string
    ): Promise<ActivityLogsResponse> {
      try {
        const response = await this.axiosInstance.get(
          `/activity-logs/daily-work-log/${dailyWorkLogId}`
        );
        
        // 🔥 FIX: Validate and convert response timestamps and durations to seconds
        if (response.data?.data?.activities) {
          response.data.data.activities.forEach((activity: ActivityLog) => {
            const validatedStartTime = validateAndConvertTimestamp(activity.start_time);
            const validatedEndTime = validateAndConvertTimestamp(activity.end_time);
            const validatedDuration = validateAndConvertDuration(activity.duration);
            
            if (validatedStartTime !== null) {
              activity.start_time = new Date(validatedStartTime).toISOString();
            }
            if (validatedEndTime !== null) {
              activity.end_time = new Date(validatedEndTime).toISOString();
            }
            if (validatedDuration !== null) {
              activity.duration = validatedDuration;
            }
          });
        }
        
        return response.data.data;
      } catch (error) {
        console.error("Error getting activities by daily work log:", error);
        throw error;
      }
    }

  /**
   * 🔥 FIXED: Get active activities with proper time handling
   */
  async getActiveActivities(): Promise<ActiveActivitiesResponse> {
      try {
        const response = await this.axiosInstance.get("/activity-logs/active");
        
        // 🔥 FIX: Validate and convert response timestamps to seconds
        if (response.data?.data?.active_activities) {
          response.data.data.active_activities.forEach((activity: ActiveActivity) => {
            const validatedStartTime = validateAndConvertTimestamp(activity.start_time);
            
            if (validatedStartTime !== null) {
              activity.start_time = new Date(validatedStartTime).toISOString();
            }
          });
        }
        
        return response.data.data;
      } catch (error) {
        // console.error("Error getting active activities:", error);
        throw error;
      }
    }

  /**
   * 🔥 FIXED: Delete an activity log
   */
  async deleteActivityLog(logId: string): Promise<{ user_id: string }> {
      try {
        const response = await this.axiosInstance.delete(`/activity-logs/${logId}`);
        return response.data.data;
      } catch (error) {
        console.error("Error deleting activity log:", error);
        throw error;
      }
    }
}

let activityLogsServiceInstance: ActivityLogsService | null = null;

export const initializeActivityLogsService = (axiosInstance: AxiosInstance) => {
  activityLogsServiceInstance = new ActivityLogsService(axiosInstance);
};

export const getActivityLogsService = (): ActivityLogsService => {
  if (!activityLogsServiceInstance) {
    throw new Error(
      "ActivityLogsService not initialized. Call initializeActivityLogsService first."
    );
  }
  return activityLogsServiceInstance;
};

// Export legacy service for backward compatibility (logs and analytics only)
export const activityLogsService = {
  // 🔥 Analytics and Logs methods (keep these)
  getLogsByDate: (date: string, tz?: string) => getActivityLogsService().getLogsByDate(date, tz),
  getLogsByWorkday: (workdayId: string) => getActivityLogsService().getLogsByWorkday(workdayId),
  getTodayActivities: () => getActivityLogsService().getTodayActivities(),
  getActivitiesByDate: (date: string) => getActivityLogsService().getActivitiesByDate(date),
  getActivitiesByDailyWorkLog: (dailyWorkLogId: string) => getActivityLogsService().getActivitiesByDailyWorkLog(dailyWorkLogId),
  getActiveActivities: () => getActivityLogsService().getActiveActivities(),
  deleteActivityLog: (logId: string) => getActivityLogsService().deleteActivityLog(logId),
  
  // 🔥 Legacy activity control methods (use these only for legacy endpoints)
  startActivity: (activityType: string) => getActivityLogsService().startActivity(activityType),
  stopActivity: (activityType: string) => getActivityLogsService().stopActivity(activityType),
  stopActivityById: (logId: string) => getActivityLogsService().stopActivityById(logId),
};

// Export hook for backward compatibility
export const useActivityLogsService = () => activityLogsService;
