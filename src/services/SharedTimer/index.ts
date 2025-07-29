import { useState, useEffect, useRef } from "react";

interface SharedTimerService {
  startTimer: (initialTime?: number) => void;
  stopTimer: () => void;
  getCurrentTime: () => number;
  subscribe: (callback: (time: number) => void) => () => void;
}

class SharedTimerServiceImpl implements SharedTimerService {
  private timerRef: NodeJS.Timeout | null = null;
  private currentTime: number = 0;
  private subscribers: Set<(time: number) => void> = new Set();
  private isRunning: boolean = false;

  startTimer(initialTime: number = 0): void {
    if (this.isRunning) return;

    this.currentTime = initialTime;
    this.isRunning = true;

    this.timerRef = setInterval(() => {
      this.currentTime += 1;
      this.notifySubscribers();
    }, 1000);
  }

  stopTimer(): void {
    if (this.timerRef) {
      clearInterval(this.timerRef);
      this.timerRef = null;
    }
    this.isRunning = false;
  }

  getCurrentTime(): number {
    return this.currentTime;
  }

  subscribe(callback: (time: number) => void): () => void {
    this.subscribers.add(callback);

    // Immediately call with current time
    callback(this.currentTime);

    // Return unsubscribe function
    return () => {
      this.subscribers.delete(callback);
    };
  }

  private notifySubscribers(): void {
    this.subscribers.forEach((callback) => {
      callback(this.currentTime);
    });
  }
}

// Export singleton instance
export const sharedTimerService = new SharedTimerServiceImpl();

// React hook for using shared timer
export const useSharedTimer = (isActive: boolean, initialTime: number = 0) => {
  const [time, setTime] = useState(initialTime);

  useEffect(() => {
    if (isActive) {
      sharedTimerService.startTimer(initialTime);
      const unsubscribe = sharedTimerService.subscribe(setTime);
      return unsubscribe;
    } else {
      sharedTimerService.stopTimer();
    }
  }, [isActive, initialTime]);

  return time;
};
