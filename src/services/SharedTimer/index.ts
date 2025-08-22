interface TimerState {
  isActive: boolean;
  workdayStartTs: number | null;
  duration: number;
}

type TickCallback = (duration: number) => void;

class SharedTimerService {
  private listeners: TickCallback[] = [];
  private intervalId: NodeJS.Timeout | null = null;
  private state: TimerState = {
    isActive: false,
    workdayStartTs: null,
    duration: 0
  };

  // Start the shared timer
  start(workdayStartTs: number) {
    if (this.state.isActive) {
      if (__DEV__) console.log('🔍 [DEV] Shared timer already active');
      return;
    }

    this.state.isActive = true;
    this.state.workdayStartTs = workdayStartTs;
    this.state.duration = 0;

    if (__DEV__) console.log('🔍 [DEV] Starting shared timer with start time:', workdayStartTs);

    // Start interval that fires every second
    this.intervalId = setInterval(() => {
      if (this.state.isActive && this.state.workdayStartTs) {
        this.state.duration = Math.floor((Date.now() - this.state.workdayStartTs) / 1000);
        // Notify all listeners
        this.listeners.forEach(callback => {
          try {
            callback(this.state.duration);
          } catch (error) {
            if (__DEV__) console.error('🔍 [DEV] Error in timer callback:', error);
          }
        });
      }
    }, 1000);
  }

  // Stop the shared timer
  stop() {
    if (!this.state.isActive) {
      if (__DEV__) console.log('🔍 [DEV] Shared timer not active');
      return;
    }

    this.state.isActive = false;
    this.state.workdayStartTs = null;
    this.state.duration = 0;

    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }

    if (__DEV__) console.log('🔍 [DEV] Shared timer stopped');
  }

  // Update workday start time (for rehydration)
  updateWorkdayStartTs(workdayStartTs: number) {
    if (this.state.isActive) {
      this.state.workdayStartTs = workdayStartTs;
      if (__DEV__) console.log('🔍 [DEV] Updated shared timer start time:', workdayStartTs);
    }
  }

  // Get current state
  getState(): TimerState {
    return { ...this.state };
  }

  // Subscribe to timer ticks
  onTick(callback: TickCallback) {
    this.listeners.push(callback);
    return () => {
      const index = this.listeners.indexOf(callback);
      if (index > -1) {
        this.listeners.splice(index, 1);
      }
    };
  }

  // Hard reset - force stop and clear all state (for bootstrap/logout)
  hardReset() {
    if (__DEV__) console.log('🔍 [DEV] Shared timer hard reset');
    
    this.state.isActive = false;
    this.state.workdayStartTs = null;
    this.state.duration = 0;

    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }

    // Don't clear listeners - let components manage their own subscriptions
  }

  // Cleanup
  destroy() {
    this.stop();
    this.listeners = [];
  }
}

// Singleton instance
let sharedTimerService: SharedTimerService | null = null;

export const getSharedTimerService = (): SharedTimerService => {
  if (!sharedTimerService) {
    sharedTimerService = new SharedTimerService();
  }
  return sharedTimerService;
};

export const initializeSharedTimerService = (): SharedTimerService => {
  return getSharedTimerService();
};





