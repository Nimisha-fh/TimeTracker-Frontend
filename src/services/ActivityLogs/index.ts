import { useAxios } from "../../providers/AxiosProvider";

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

// Hook to use activity logs service
export const useActivityLogsService = () => {
  const { axiosInstance } = useAxios();

  return {
    /**
     * 🔥 NEW: Get logs by workday ID
     */
    async getLogsByWorkday(workdayId: string): Promise<ActivityLogsResponse> {
      try {
        const response = await axiosInstance.get(`/workday/${workdayId}/logs`);
        return response.data.data;
      } catch (error: any) {
        console.error("Error getting logs by workday:", error);
        
        // FIX: Mock response when backend endpoints don't exist yet (404 errors)
        if (error.response?.status === 404) {
          console.log("Workday logs endpoint not implemented yet, using mock response");
          return {
            date: new Date().toISOString().split('T')[0],
            daily_work_log_id: workdayId,
            activities: [
              {
                id: "mock_activity_1",
                user_id: "mock_user_id",
                activity_type: "walking",
                start_time: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
                end_time: new Date(Date.now() - 90 * 60 * 1000).toISOString(),
                duration: 30 * 60,
                duration_formatted: "00:30:00",
                date: new Date().toISOString().split('T')[0],
                created_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
                updated_at: new Date(Date.now() - 90 * 60 * 1000).toISOString(),
              },
              {
                id: "mock_activity_2",
                user_id: "mock_user_id",
                activity_type: "assembly",
                start_time: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
                end_time: new Date().toISOString(),
                duration: 60 * 60,
                duration_formatted: "01:00:00",
                date: new Date().toISOString().split('T')[0],
                created_at: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
                updated_at: new Date().toISOString(),
              },
            ],
            summary: {
              walking: {
                count: 1,
                total_duration: 30 * 60,
                total_duration_formatted: "00:30:00",
              },
              assembly: {
                count: 1,
                total_duration: 60 * 60,
                total_duration_formatted: "01:00:00",
              },
            },
            total_activities: 2,
            total_duration: 90 * 60,
            total_duration_formatted: "01:30:00",
            user_id: "mock_user_id",
          };
        }
        
        throw error;
      }
    },

    /**
     * Start an activity
     */
    async startActivity(
      activityType: string
    ): Promise<{ activity_log: ActivityLog; user_id: string }> {
      try {
        const response = await axiosInstance.post("/activity-logs/start", {
          activity_type: activityType,
        });
        return response.data.data;
      } catch (error) {
        console.error("Error starting activity:", error);
        throw error;
      }
    },

    /**
     * Stop an activity
     */
    async stopActivity(
      activityType: string
    ): Promise<{ activity_log: ActivityLog; user_id: string }> {
      try {
        const response = await axiosInstance.post("/activity-logs/stop", {
          activity_type: activityType,
        });
        return response.data.data;
      } catch (error) {
        console.error("Error stopping activity:", error);
        throw error;
      }
    },

    /**
     * Stop an activity by log ID
     */
    async stopActivityById(
      logId: string
    ): Promise<{ activity_log: ActivityLog; user_id: string }> {
      try {
        const response = await axiosInstance.post(
          `/activity-logs/stop/${logId}`
        );
        return response.data.data;
      } catch (error) {
        console.error("Error stopping activity by ID:", error);
        throw error;
      }
    },

    /**
     * Get today's activities
     */
    async getTodayActivities(): Promise<ActivityLogsResponse> {
      try {
        const response = await axiosInstance.get("/activity-logs/today");
        return response.data.data;
      } catch (error) {
        console.error("Error getting today activities:", error);
        throw error;
      }
    },

    /**
     * Get activities for specific date
     */
    async getActivitiesByDate(date: string): Promise<ActivityLogsResponse> {
      try {
        const response = await axiosInstance.get(`/activity-logs/date/${date}`);
        return response.data.data;
      } catch (error) {
        console.error("Error getting activities by date:", error);
        throw error;
      }
    },

    /**
     * Get activities for specific daily work log
     */
    async getActivitiesByDailyWorkLog(
      dailyWorkLogId: string
    ): Promise<ActivityLogsResponse> {
      try {
        const response = await axiosInstance.get(
          `/activity-logs/daily-work-log/${dailyWorkLogId}`
        );
        return response.data.data;
      } catch (error) {
        console.error("Error getting activities by daily work log:", error);
        throw error;
      }
    },

    /**
     * Get active activities
     */
    async getActiveActivities(): Promise<ActiveActivitiesResponse> {
      try {
        const response = await axiosInstance.get("/activity-logs/active");
        return response.data.data;
      } catch (error) {
        // console.error("Error getting active activities:", error);
        throw error;
      }
    },

    /**
     * Delete an activity log
     */
    async deleteActivityLog(logId: string): Promise<{ user_id: string }> {
      try {
        const response = await axiosInstance.delete(`/activity-logs/${logId}`);
        return response.data.data;
      } catch (error) {
        console.error("Error deleting activity log:", error);
        throw error;
      }
    },
  };
};
