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
