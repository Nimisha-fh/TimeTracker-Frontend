import { NavigationProp } from "@react-navigation/native";

export interface ActivityTrackingService {
  startActivity: (
    activityType: string,
    navigation: NavigationProp<any>
  ) => void;
  stopActivity: () => void;
  isTracking: boolean;
  currentActivity: string | null;
}

class ActivityTrackingServiceImpl implements ActivityTrackingService {
  private _isTracking: boolean = false;
  private _currentActivity: string | null = null;

  get isTracking(): boolean {
    return this._isTracking;
  }

  get currentActivity(): string | null {
    return this._currentActivity;
  }

  startActivity(activityType: string, navigation: NavigationProp<any>): void {
    this._isTracking = true;
    this._currentActivity = activityType;

    // Navigate to tracking screen
    navigation.navigate("Tracking");
  }

  stopActivity(): void {
    this._isTracking = false;
    this._currentActivity = null;
  }
}

// Export singleton instance
export const activityTrackingService = new ActivityTrackingServiceImpl();
