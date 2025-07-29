import { useState, useEffect } from "react";
import { useActivityLogsService } from "@/services/ActivityLogs";

interface ActivityTimerService {
  getActivityTime: (activityType: string) => number;
  refreshActivityTime: (activityType: string) => Promise<void>;
  isRefreshing: boolean;
}

class ActivityTimerServiceImpl implements ActivityTimerService {
  private activityTimes: Map<string, number> = new Map();
  private refreshCallbacks: Set<() => void> = new Set();
  private isRefreshingState: boolean = false;

  getActivityTime(activityType: string): number {
    return this.activityTimes.get(activityType) || 0;
  }

  async refreshActivityTime(activityType: string): Promise<void> {
    this.isRefreshingState = true;
    this.notifySubscribers();

    try {
      const activityLogsService = useActivityLogsService();
      const response = await activityLogsService.getActiveActivities();

      if (response.active_activities) {
        const activity = response.active_activities.find(
          (a) => a.activity_type === activityType
        );

        if (activity) {
          // Calculate elapsed time from database
          const startTime = new Date(activity.start_time);
          const currentTime = new Date();
          const elapsedSeconds = Math.floor(
            (currentTime.getTime() - startTime.getTime()) / 1000
          );

          this.activityTimes.set(activityType, Math.max(0, elapsedSeconds));
        } else {
          this.activityTimes.set(activityType, 0);
        }
      } else {
        this.activityTimes.set(activityType, 0);
      }
    } catch (error) {
      console.error("Error refreshing activity time:", error);
      this.activityTimes.set(activityType, 0);
    }

    this.isRefreshingState = false;
    this.notifySubscribers();
  }

  subscribe(callback: () => void): () => void {
    this.refreshCallbacks.add(callback);
    return () => {
      this.refreshCallbacks.delete(callback);
    };
  }

  private notifySubscribers(): void {
    this.refreshCallbacks.forEach((callback) => callback());
  }

  get isRefreshing(): boolean {
    return this.isRefreshingState;
  }
}

// Export singleton instance
export const activityTimerService = new ActivityTimerServiceImpl();

// React hook for using activity timer
export const useActivityTimer = (activityType: string) => {
  const [time, setTime] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    const unsubscribe = activityTimerService.subscribe(() => {
      setTime(activityTimerService.getActivityTime(activityType));
      setIsRefreshing(activityTimerService.isRefreshing);
    });

    // Initial load
    activityTimerService.refreshActivityTime(activityType);

    return unsubscribe;
  }, [activityType]);

  return { time, isRefreshing };
};
