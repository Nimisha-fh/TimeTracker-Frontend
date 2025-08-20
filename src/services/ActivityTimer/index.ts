import { useState, useEffect } from "react";

interface ActivityTimerService {
  startTimer: (callback: (elapsed: number) => void) => void;
  stopTimer: () => void;
  getElapsed: () => number;
  getActivityTime: (activityType: string) => number;
  refreshActivityTime: (activityType: string) => Promise<void>;
  isRefreshing: boolean;
}

class ActivityTimerServiceImpl implements ActivityTimerService {
  private activityTimes: Map<string, number> = new Map();
  private refreshCallbacks: Set<() => void> = new Set();
  private isRefreshingState: boolean = false;
  
  // 🔥 NEW: Timer functionality
  private timerInterval: NodeJS.Timeout | null = null;
  private startTime: number = 0;
  private elapsedTime: number = 0;
  private timerCallback: ((elapsed: number) => void) | null = null;

  // 🔥 NEW: Start timer with callback
  startTimer(callback: (elapsed: number) => void): void {
    this.stopTimer(); // Stop any existing timer
    this.startTime = Date.now();
    this.elapsedTime = 0;
    this.timerCallback = callback;
    
    this.timerInterval = setInterval(() => {
      this.elapsedTime = Math.floor((Date.now() - this.startTime) / 1000);
      if (this.timerCallback) {
        this.timerCallback(this.elapsedTime);
      }
    }, 1000);
  }

  // 🔥 NEW: Stop timer
  stopTimer(): void {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
    this.timerCallback = null;
  }

  // 🔥 NEW: Get elapsed time
  getElapsed(): number {
    return this.elapsedTime;
  }

  getActivityTime(activityType: string): number {
    return this.activityTimes.get(activityType) || 0;
  }

  async refreshActivityTime(activityType: string): Promise<void> {
    this.isRefreshingState = true;
    this.notifySubscribers();

    try {
      // For now, we'll use the timer service instead of API calls
      // This can be enhanced later to sync with backend
      const currentTime = this.getElapsed();
      this.activityTimes.set(activityType, currentTime);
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
