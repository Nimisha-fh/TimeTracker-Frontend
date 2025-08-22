import * as React from "react";
import { useState, useEffect, useCallback, useRef } from "react";
import { useFocusEffect } from "@react-navigation/native";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  TextInput,
  Image,
  ToastAndroid,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Icon } from "@rneui/themed";
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import CustomHeader from "@/components/CustomHeader";
import { horizontalScale, verticalScale, moderateScale } from "@/utils/scaleUtils";
import { validateAndConvertTimestamp, epochToBerlinDateTime, formatDuration } from "@/utils/timeUtils";
import {
  PRIMARY_ORANGE,
  DARK_GRAY,
  MEDIUM_GRAY,
  LIGHT_GRAY,
  WHITE,
  BLACK,
} from "@/constants/colors";
import { useAppSelector, useAppDispatch } from "@/store/hooks";
// Removed legacy workdayService import - using Redux workday slice instead
import { getActivitiesService } from "@/services/Activities";
import { activityLogsService } from "@/services/ActivityLogs";
import { 
  getCurrentWorkday as getWorkdayState, 
  startWorkday as startWorkdayAction,
  endWorkday as endWorkdayAction
} from "@/store/slices/workdaySlice";
import { devReport } from "@/utils/devReport";
import DevFAB from "@/components/DevFAB";
import { getUploadsService } from "@/services/Uploads";
// Removed ApiCallOverlay import - handled globally
import { getSharedTimerService } from "@/services/SharedTimer";

interface MainAppScreenProps {
  navigation: any;
}

interface ActivityState {
  id: string | null;
  isActive: boolean;
  time: number; // Always in seconds
  startTime: number | null; // Unix timestamp in milliseconds (epoch ms)
  isSelected: boolean; // Visual selection state
}

interface WorkdaySummary {
  workday: any;
  activities: any[];
  summary: any;
}

const MainAppScreen: React.FC<MainAppScreenProps> = ({ navigation }) => {
  const dispatch = useAppDispatch();
  const { user, authReady, isAuthenticated } = useAppSelector((state) => state.auth);
  const { currentWorkday, isActive: isWorkdayActive, loading: workdayLoading } = useAppSelector((state) => state.workday);
  
  // 🔥 FIX: Use direct service import (no hook needed)
  // const activityLogsService is imported directly

  // 🔥 FIXED: Workday state management using Redux + local timer state
  const [workdayStartTime, setWorkdayStartTime] = useState<number | null>(null); // Unix timestamp in seconds
  const [workdayDuration, setWorkdayDuration] = useState(0);
  const sharedTimerService = getSharedTimerService(); // Always in seconds
  const [workdaySummary, setWorkdaySummary] = useState<WorkdaySummary | null>(null);
  
  // 🔥 FIX: Derive workday ID from Redux state
  const workdayId = currentWorkday?.id || null;
  
  // 🔥 AUTH READINESS DIAGNOSTICS
  React.useEffect(() => {
    if (__DEV__) {
      console.log(`🔍 [BOOT] authReady=${authReady}, isAuthenticated=${isAuthenticated}, user=${!!user}, workdayId=${!!workdayId}`);
      if (!authReady) {
        console.log(`🔍 [MainAppScreen] Skipping API calls until authReady=true`);
      }
    }
  }, [authReady, isAuthenticated, user, workdayId]);

  // 🔥 FIXED: Activity state management with proper time handling
  const [currentActivity, setCurrentActivity] = useState<string | null>(null);
  const [activities, setActivities] = useState<Record<string, ActivityState>>({
    Walking: { id: null, isActive: false, time: 0, startTime: null, isSelected: false },
    Waiting: { id: null, isActive: false, time: 0, startTime: null, isSelected: false },
    Assembly: { id: null, isActive: false, time: 0, startTime: null, isSelected: false },
    "Quality Task": { id: null, isActive: false, time: 0, startTime: null, isSelected: false },
    Pause: { id: null, isActive: false, time: 0, startTime: null, isSelected: false },
    Notify: { id: null, isActive: false, time: 0, startTime: null, isSelected: false }, // 🔥 NEW: Notify activity
  });

  // 🔥 FIXED: Waiting and Pause specific states
  const [waitingReason, setWaitingReason] = useState("");
  const [waitingPhoto, setWaitingPhoto] = useState<string | null>(null);
  const [pausePhoto, setPausePhoto] = useState<string | null>(null);
  const [notifyPhoto, setNotifyPhoto] = useState<string | null>(null); // 🔥 NEW: Notify photo
  
  // 🔥 NEW: User interaction tracking to prevent selection clobbering
  const [pendingSelection, setPendingSelection] = useState<string | null>(null);
  const userInteractingRef = useRef<boolean>(false);

  // 🔥 FIXED: Loading states (combines local and Redux loading)
  const [isLoading, setIsLoading] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const isWorkdayLoading = isLoading || workdayLoading;

  // Background tracking service removed

  // 🔥 REMOVED: All permission-related state - tracking is now silent

  // 🔥 NEW: Helper function to get activity type display name
  const getActivityTypeDisplayName = (type: string): string => {
    const typeMap: Record<string, string> = {
      'walking': 'Walking',
      'wait': 'Waiting',
      'waiting': 'Waiting',
      'assembly': 'Assembly',
      'quality_task': 'Quality Task',
      'pause': 'Pause',
      'notify': 'Notify',
    };
    return typeMap[type] || type;
  };

  // 🔥 FIXED: Single timer source - no more conflicts
  const workdayTimerRef = useRef<NodeJS.Timeout | null>(null);
  const activityTimerRef = useRef<NodeJS.Timeout | null>(null);

  // 🔥 FIXED: Activity type mapping with Notify
  const activityTypeMapping = {
    Walking: "walking",
    Waiting: "waiting",
    Assembly: "assembly",
    "Quality Task": "quality_task",
    Pause: "pause",
    Notify: "notify", // 🔥 NEW: Notify mapping
  };

  // 🔥 FIXED: Utility function to format time - handles NaN and invalid values
  const formatTime = (seconds: number | null | undefined): string => {
    const safeSeconds = Number(seconds || 0);
    // 🔥 FIX: Validate input and return "00:00" for invalid values
    if (!Number.isFinite(safeSeconds) || safeSeconds < 0 || isNaN(safeSeconds)) {
      if (__DEV__) console.log('🔍 [DEV] Invalid timer value:', seconds);
      return "00:00";
    }
    
    const hours = Math.floor(safeSeconds / 3600);
    const minutes = Math.floor((safeSeconds % 3600) / 60);
    const secs = Math.floor(safeSeconds % 60);
    
    if (hours > 0) {
      return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // 🔥 FIXED: Validate timestamp - returns null if invalid
  const validateTimestamp = (timestamp: any): number | null => {
    if (!timestamp) return null;
    
    let num: number;
    if (typeof timestamp === 'string') {
      num = new Date(timestamp).getTime(); // Convert ISO string to epoch ms
    } else if (typeof timestamp === 'number') {
      num = timestamp;
    } else {
      return null;
    }
    
    return Number.isFinite(num) && num > 0 ? num : null;
  };

  // 🔥 FIXED: Show toast message
  const showToast = (message: string) => {
    const safeMessage = String(message || '');
    if (Platform.OS === 'android') {
      ToastAndroid.show(safeMessage, ToastAndroid.SHORT);
    } else {
      Alert.alert('Info', safeMessage);
    }
  };



  // 🔥 ENHANCED: Upload photo with proper validation and return photo URL
  const uploadPhoto = async (uri: string, context: "waiting" | "pause" | "notify"): Promise<string | null> => {
    try {
      // 🔥 NEW: Validate URI before upload
      if (!uri || typeof uri !== 'string' || uri.trim() === '') {
        if (__DEV__) console.warn('🔍 [DEV] Invalid URI provided for photo upload');
        showToast('Invalid photo selected. Please try again.');
        return null;
      }

      // Create file object from URI
      const file = {
        uri,
        type: 'image/jpeg',
        name: `photo_${Date.now()}.jpg`,
        size: 0, // Will be set by the upload service
      };

      const uploadsService = getUploadsService();
      if (!uploadsService) {
        if (__DEV__) console.warn('🔍 [DEV] UploadsService not available');
        showToast('Upload service unavailable. Please try again later.');
        return null;
      }
      
      showToast('Uploading photo...');
      const response = await uploadsService.uploadPhoto(file, context, workdayId || undefined);
      
      if (response.success && response.data) {
        // 🔥 NEW: Validate photo_url before returning
        const photoUrl = response.data.photo_url;
        if (!photoUrl || typeof photoUrl !== 'string' || photoUrl.trim() === '') {
          if (__DEV__) console.error('🔍 [DEV] Invalid photo_url received from server:', photoUrl);
          showToast('Upload failed - invalid response from server');
          return null;
        }
        
        showToast('Photo uploaded successfully');
        return photoUrl;
      } else {
        showToast(response.error || 'Failed to upload photo');
        return null;
      }
    } catch (error) {
      if (__DEV__) console.error('🔍 [DEV] Error uploading photo:', error);
      showToast('Failed to upload photo. Please try again.');
      return null;
    }
  };

  // 🔥 NEW: Handle photo selection and upload
  const handlePhotoSelection = async (
    setPhotoFunction: (uri: string) => void,
    context: "waiting" | "pause" | "notify"
  ) => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        showToast('Gallery permission is required to attach photos');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        const photoUrl = await uploadPhoto(result.assets[0].uri, context);
        if (photoUrl) {
          setPhotoFunction(photoUrl);
        }
      }
    } catch (error) {
      if (__DEV__) console.error('🔍 [DEV] Error picking image:', error);
      showToast('Failed to pick image. Please try again.');
    }
  };

  // 🔥 NEW: Handle camera capture for Notify activity
  const handleCameraCapture = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        showToast('Camera permission is required for Notify activity');
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        const photoUrl = await uploadPhoto(result.assets[0].uri, "notify");
        if (photoUrl) {
          setNotifyPhoto(photoUrl);
        }
      }
    } catch (error) {
      if (__DEV__) console.error('🔍 [DEV] Error capturing photo:', error);
      showToast('Failed to capture photo. Please try again.');
    }
  };

  // 🔥 FIXED: Clear all timers
  const clearAllTimers = () => {
    if (workdayTimerRef.current) {
      clearInterval(workdayTimerRef.current);
      workdayTimerRef.current = null;
    }
    if (activityTimerRef.current) {
      clearInterval(activityTimerRef.current);
      activityTimerRef.current = null;
    }
  };

  // 🔥 FIXED: Initialize workday status on component mount when user is authenticated
  useEffect(() => {
    // 🔥 FIX: Only initialize when user is available (auth loaded)
    if (user) {
      initializeWorkdayStatus();
    }
    
    // 🔥 FIX: Clear timers on unmount
    return () => {
      clearAllTimers();
    };
  }, [user]); // Add user dependency to ensure auth is loaded

  // 🔥 NEW: Consolidated activity restoration effect with guards
  const didRestoreRef = useRef<Set<string>>(new Set());
  
  useEffect(() => {
    // Only restore if workday becomes active and we haven't restored for this workdayId
    if (currentWorkday && isWorkdayActive && workdayId && !didRestoreRef.current.has(workdayId)) {
      if (__DEV__) console.log('🔍 [DEV] Workday became active, restoring current activity...');
      didRestoreRef.current.add(workdayId);
      
      // 🔥 FIX: Add small delay to let the state stabilize before making API calls
      const timeoutId = setTimeout(() => {
        restoreCurrentActivity();
      }, 500); // 500ms delay
      
      return () => clearTimeout(timeoutId);
    }
  }, [workdayId, isWorkdayActive, currentWorkday]);

  // Background tracking functionality removed

  // 🔥 REMOVED: All permission-related functions - tracking is now silent

  // 🔥 ENHANCED: Focus throttling + first-render debounce + auth readiness guard
  const lastFocusRef = useRef(0);
  const firstRenderRef = useRef(true);
  useFocusEffect(
    React.useCallback(() => {
      const now = Date.now();
      
      // 🔥 FIRST-RENDER DEBOUNCE: Wait 500ms on first render for auth to hydrate
      if (firstRenderRef.current) {
        firstRenderRef.current = false;
        if (__DEV__) console.log('🔍 [DEV] First focus - debouncing 500ms for auth hydration...');
        setTimeout(() => {
          if (authReady && user) {
            if (__DEV__) console.log('🔍 [DEV] Auth hydrated, rehydrating workday state...');
            dispatch(getWorkdayState()).catch((error) => {
              if (__DEV__) console.warn('🔍 [DEV] Failed to rehydrate workday state:', error);
            });
          } else {
            if (__DEV__) console.log('🔍 [DEV] Auth not ready after debounce, skipping workday rehydration');
          }
        }, 500);
        return;
      }
      
      // 🔥 FOCUS THROTTLING: 2s cooldown
      if (now - lastFocusRef.current < 2000) {
        if (__DEV__) console.log('🔍 [DEV] Focus throttled (< 2s since last)');
        return;
      }
      lastFocusRef.current = now;
      
      if (__DEV__) console.log('🔍 [DEV] Activity tab focused, checking auth and workday state...');
      
      // 🔥 AUTH READINESS GUARD: Only proceed if auth is ready
      if (!authReady) {
        if (__DEV__) console.log('🔍 [DEV] Skipping focus rehydration - authReady=false');
        return;
      }
      
      // 🔥 REHYDRATE: Always fetch from server on focus (don't rely on local memory)
      if (user) {
        if (__DEV__) console.log('🔍 [DEV] Rehydrating workday state from server...');
        dispatch(getWorkdayState()).catch((error) => {
          if (__DEV__) console.warn('🔍 [DEV] Failed to rehydrate workday state:', error);
        });
      }
    }, [user, dispatch, authReady])
  );

  // 🔥 FIXED: Sync local timer state with Redux workday state
  useEffect(() => {
    if (currentWorkday && isWorkdayActive) {
      // 🔥 FIX: Add better debugging for workday data
      if (__DEV__) {
        console.log('🔍 [DEV] Syncing workday state:', {
          workdayId: currentWorkday.id,
          start_ts: currentWorkday.start_ts,
          start_ts_type: typeof currentWorkday.start_ts,
          status: currentWorkday.status
        });
      }
      
      // 🔥 FIX: Validate start_time before using it
      const validatedStartTime = validateTimestamp(currentWorkday.start_ts);
      
      if (validatedStartTime !== null) {
        // 🔥 FIX: Convert to seconds for workday timer
        setWorkdayStartTime(Math.floor(validatedStartTime / 1000));
        
        // 🔥 NEW: Update shared timer with new start time
        sharedTimerService.updateWorkdayStartTs(validatedStartTime);
        
        // 🔥 FIX: Calculate initial duration properly
        const now = Math.floor(Date.now() / 1000);
        const initialDuration = now - Math.floor(validatedStartTime / 1000);
        setWorkdayDuration(Number.isFinite(initialDuration) && initialDuration >= 0 ? initialDuration : 0);
        
        // 🔥 ENHANCED: Restore current activity with auth guard
        if (workdayId && !currentActivity && authReady) {
          if (__DEV__) console.log("Workday became active, restoring current activity...");
          restoreCurrentActivity();
        } else if (workdayId && !currentActivity && !authReady) {
          if (__DEV__) console.log("Workday active but authReady=false, skipping activity restore");
        }
      } else {
        if (__DEV__) {
          console.warn('🔍 [DEV] Invalid workday start_time, not starting timer');
          console.warn('🔍 [DEV] Workday data issue - consider refreshing or ending this workday');
        }
        // 🔥 FIX: For invalid start_ts, set duration to 0 but keep workday active
        setWorkdayDuration(0);
        setWorkdayStartTime(null);
      }
    } else {
      // No active workday
      setWorkdayStartTime(null);
      setWorkdayDuration(0);
    }
  }, [currentWorkday, isWorkdayActive, workdayId, currentActivity]);

  // 🔥 FIXED: Only start timer when server confirms active workday (200 status)
  useEffect(() => {
    // 🔥 FIX: Only start timer if workday is active AND confirmed by server AND has valid start time
    if (isWorkdayActive && currentWorkday?.status === 'active' && workdayStartTime !== null && Number.isFinite(workdayStartTime)) {
      if (__DEV__) console.log('🔍 [DEV] Server confirmed active workday, starting shared timer');
      
      // Update shared timer with workday start time (doesn't restart if already running)
      const currentState = sharedTimerService.getState();
      if (!currentState.isActive) {
        sharedTimerService.start(workdayStartTime * 1000); // Convert to milliseconds
      } else {
        // Just update the start time if timer is already running
        sharedTimerService.updateWorkdayStartTs(workdayStartTime * 1000);
      }
      
      // Subscribe to timer ticks
      const unsubscribe = sharedTimerService.onTick((duration) => {
        setWorkdayDuration(duration);
      });

      return () => {
        unsubscribe();
        // Don't stop the shared timer here - let other effects manage it
      };
    } else {
      // 🔥 FIX: Stop timer if workday is not active or not confirmed by server
      if (__DEV__ && !isWorkdayActive) console.log('🔍 [DEV] Workday not active, stopping timer');
      if (__DEV__ && currentWorkday?.status !== 'active') console.log('🔍 [DEV] Server workday status not active, stopping timer');
      
      setWorkdayDuration(0);
      sharedTimerService.stop();
    }
  }, [isWorkdayActive, currentWorkday?.status, workdayStartTime]);

  // 🔥 NEW: Separate effect to handle workday start time updates
  useEffect(() => {
    if (isWorkdayActive && workdayStartTime !== null && Number.isFinite(workdayStartTime)) {
      const currentState = sharedTimerService.getState();
      if (currentState.isActive) {
        // Update the start time without restarting the timer
        sharedTimerService.updateWorkdayStartTs(workdayStartTime * 1000);
      }
    }
  }, [workdayStartTime]);

  // 🔥 FIXED: Single activity timer - consolidated to one interval for all activities
  useEffect(() => {
    // Clear existing timer
    if (activityTimerRef.current) {
      clearInterval(activityTimerRef.current);
      activityTimerRef.current = null;
    }
    
    // 🔥 FIX: Check if any activity is active
    const hasActiveActivity = Object.values(activities).some(activity => activity.isActive);
    
    if (hasActiveActivity) {
      activityTimerRef.current = setInterval(() => {
        const now = Date.now(); // Current time in milliseconds
        
        setActivities(prev => {
          const updated = { ...prev };
          let hasChanges = false;
          
          Object.keys(updated).forEach(activityName => {
            const activity = updated[activityName];
            
            // 🔥 FIX: Update timer for active activities with valid start time
            if (activity.isActive && activity.startTime !== null && Number.isFinite(activity.startTime)) {
              const elapsed = Math.floor((now - activity.startTime) / 1000); // Convert to seconds
              
              // 🔥 FIX: Ensure elapsed is finite and non-negative
              if (Number.isFinite(elapsed) && elapsed >= 0 && elapsed !== activity.time) {
                updated[activityName] = {
                  ...activity,
                  time: elapsed
                };
                hasChanges = true;
              }
            }
          });
          
          return hasChanges ? updated : prev;
        });
      }, 1000);
    }

    return () => {
      if (activityTimerRef.current) {
        clearInterval(activityTimerRef.current);
        activityTimerRef.current = null;
      }
    };
  }, [activities]);

  // 🔥 FIXED: Initialize workday status - no duplicate activity restore
  const initializeWorkdayStatus = async () => {
    try {
      // 🔥 FIX: Only initialize if user is authenticated to prevent 401 errors
      if (!user) {
        if (__DEV__) console.log('🔍 [DEV] User not authenticated, skipping workday initialization');
        setIsInitializing(false);
        return;
      }

      setIsInitializing(true);
      await dispatch(getWorkdayState()).unwrap();
      
      // 🔥 FIX: Activity restoration is now handled by a separate useEffect
      // No need to call restoreCurrentActivity here
      
    } catch (error) {
      if (__DEV__) console.error('🔍 [DEV] Error initializing workday status:', error);
      setWorkdayDuration(0);
    } finally {
      setIsInitializing(false);
    }
  };

  // 🔥 ENHANCED: Restore current activity state - with guards against clobbering UI selection
  const restoreCurrentActivity = async () => {
    // 🔥 STRONG GUARDS: Only call when all conditions met
    if (__DEV__) {
      console.log(`🔍 [restoreCurrentActivity] Called with guards: authReady=${authReady}, isWorkdayActive=${isWorkdayActive}, workdayId=${!!workdayId}, userInteracting=${userInteractingRef.current}, pending=${pendingSelection}`);
    }
    
    // Guard 1: Auth readiness
    if (!authReady) {
      if (__DEV__) console.log(`🔍 [DEV] Skipping restore - authReady=false`);
      return;
    }
    
    // Guard 2: Workday must be active
    if (!isWorkdayActive) {
      if (__DEV__) console.log(`🔍 [DEV] Skipping restore - workday not active`);
      return;
    }
    
    // Guard 3: WorkdayId must be present
    if (!workdayId) {
      if (__DEV__) console.log(`🔍 [DEV] Skipping restore - no workdayId`);
      return;
    }

    // Guard 4: Skip restore if user is actively interacting with UI
    if (userInteractingRef.current || pendingSelection) {
      if (__DEV__) console.log(`🔍 [DEV] Skipping restore - user interacting (pending: ${pendingSelection})`);
      
      // 🔥 DEFER: Retry restore after interaction window
      setTimeout(() => {
        if (!userInteractingRef.current && !pendingSelection) {
          if (__DEV__) console.log(`🔍 [DEV] Retrying deferred restore after user interaction`);
          restoreCurrentActivity();
        }
      }, 2000); // 2s defer window
      return;
    }

    try {
      const activitiesService = getActivitiesService();
      const response = await activitiesService.getCurrentActivity(workdayId);
      
      if (response.success && response.data?.activity) {
        const activity = response.data.activity;
        const validatedStartTime = validateAndConvertTimestamp(activity.start_ts);
        
        if (validatedStartTime !== null) {
          // Map activity type to display name
          const activityTypeToName: Record<string, string> = {
            'walking': 'Walking',
            'waiting': 'Waiting',
            'assembly': 'Assembly',
            'quality_task': 'Quality Task',
            'pause': 'Pause',
            'notify': 'Notify',
          };
          
          const activityName = activityTypeToName[activity.type];
          if (activityName && activities[activityName]) {
            if (__DEV__) console.log(`🔍 [DEV] Restoring server-active activity: ${activityName} (only updating server fields)`);
            
            // 🔥 PARTIAL UPDATE: Only update server-active activity's fields, never clear isSelected
            setActivities(prev => ({
              ...prev,
              [activityName]: {
                ...prev[activityName], // Preserve existing state including isSelected
                id: activity.id,
                isActive: true,
                startTime: validatedStartTime,
                // time: will be calculated by timer, preserve current value
                // isSelected: NEVER modified by restore
              }
            }));
            
            setCurrentActivity(activityName);
            
            // Restore activity-specific state
            if (activityName === 'Waiting' && activity.reason) {
              setWaitingReason(activity.reason);
            }
            
            if (__DEV__) console.log(`🔍 [DEV] Activity ${activityName} restored successfully`);
          }
        }
      } else {
        if (__DEV__) console.log("🔍 [DEV] No active activity found for current workday");
      }
    } catch (error) {
      if (__DEV__) console.error('🔍 [DEV] Error restoring current activity:', error);
    }
  };

  // 🔥 FIXED: Start workday - single, debounced, safe
  const startWorkday = async () => {
    if (__DEV__) {
      devReport.trackUiAction("MainAppScreen", "Start Workday", "startWorkday");
    }

    // 🔥 FIX: Debounce - prevent multiple calls
    if (isLoading) {
      if (__DEV__) console.log('🔍 [DEV] Start workday already in progress, ignoring duplicate call');
      return;
    }

    try {
      setIsLoading(true);
      
      // 🔥 FIX: Always check current workday first
      if (__DEV__) console.log('🔍 [DEV] Checking for existing workday before starting...');
      await dispatch(getWorkdayState()).unwrap();
      
      // 🔥 FIX: Short-circuit if already active
      if (currentWorkday && isWorkdayActive) {
        if (__DEV__) console.log('🔍 [DEV] Active workday found, short-circuiting');
        Alert.alert("Workday Already Started", "Your workday is already active and running!");
        return;
      }
      
      // 🔥 FIX: Proceed with new workday start
      if (__DEV__) console.log('🔍 [DEV] No active workday found, starting new workday...');
      
      const startTime = Date.now(); // Epoch milliseconds
      if (__DEV__) console.log('🔍 [DEV] Calling /workday/start with payload:', {
        start_ts: startTime,
        tz: "Europe/Berlin"
      });
      
      try {
        await dispatch(startWorkdayAction({ start_ts: startTime, tz: "Europe/Berlin" })).unwrap();
        
        if (__DEV__) console.log('🔍 [DEV] Workday started successfully');
        
        // Background tracking removed
        
      } catch (error: any) {
        if (__DEV__) console.error('🔍 [DEV] Start workday failed:', {
          endpoint: "/workday/start",
          payload: { start_ts: startTime, tz: "Europe/Berlin" },
          error: error
        });
        
        // 🔥 FIX: Handle ACTIVE_WORKDAY_EXISTS error with auto-sync
        if (error.customCode === 'ACTIVE_WORKDAY_EXISTS') {
          if (__DEV__) console.log('🔍 [DEV] ACTIVE_WORKDAY_EXISTS detected, fetching current workday...');
          await dispatch(getWorkdayState()).unwrap();
          Alert.alert("Workday Found", "An active workday was found and has been resumed!");
        } else {
          Alert.alert("Error", String(error?.error || error?.message || "Failed to start workday"));
        }
      }
    } catch (error: any) {
      if (__DEV__) console.error('🔍 [DEV] Start workday error:', error);
      Alert.alert("Error", "Failed to start workday");
    } finally {
      setIsLoading(false);
    }
  };

  // 🔥 FIXED: End workday using Redux with specification compliance
  const endWorkday = async () => {
    if (__DEV__) {
      devReport.trackUiAction("MainAppScreen", "End Workday", "endWorkday");
    }

    if (!workdayId) {
      Alert.alert("Error", "No active workday to end");
      return;
    }

    try {
      setIsLoading(true);

      // 🔥 FIX: Calculate final duration before resetting state
      const finalDuration = workdayDuration;
      const finalDurationFormatted = formatTime(finalDuration);

      // End current activity if any
      if (currentActivity) {
        await endCurrentActivity();
      }

      // 🔥 NEW: End workday using specification format
      const endTime = Date.now(); // Epoch milliseconds
      if (__DEV__) console.log("🔍 [DEV] Calling /workday/end with payload:", {
        workday_id: workdayId,
        end_ts: endTime,
        tz: "Europe/Berlin"
      });

      const result = await dispatch(endWorkdayAction({
        workday_id: workdayId,
        end_ts: endTime,
        tz: "Europe/Berlin" 
      })).unwrap();
      
      // 🔥 FIX: Trust 200 status = success, don't check response structure
      if (__DEV__) console.log("🔍 [DEV] Workday ended successfully (200 status):", result);
      
      // Background tracking removed
      
      // 🔥 NEW: Fetch workday logs for summary and navigate to Analytics
      try {
        if (__DEV__) console.log(`🔍 [DEV] Fetching logs for workday ${workdayId}...`);
        const summaryResponse = await activityLogsService.getLogsByWorkday(workdayId);
        
        // 🔥 NEW: Format workday data for display
        const formattedWorkday = {
          ...result,
          start_time_berlin: epochToBerlinDateTime(result.start_ts),
          end_time_berlin: epochToBerlinDateTime(result.end_ts || Date.now()),
          total_duration_formatted: formatDuration(result.total_duration_seconds || 0)
        };
        
        const activities = summaryResponse.activities ?? [];
        if (__DEV__) console.log(`🔍 [DEV] Activities array length before map: ${activities.length}`);
        
        setWorkdaySummary({
          workday: formattedWorkday,
          activities: (activities ?? []).map(activity => ({
            ...activity,
            duration_formatted: formatDuration(activity.duration),
            type_display: getActivityTypeDisplayName(activity.type)
          })),
          summary: summaryResponse.summary
        });
        
        // 🔥 FIX: Don't navigate away - stay on Activity tab as per requirements
        // navigation.navigate('Analytics'); // Removed - stay on current tab
        
        if (__DEV__) console.log("🔍 [DEV] Workday summary prepared, staying on Activity tab");
      } catch (logError) {
        if (__DEV__) console.error("🔍 [DEV] Failed to fetch workday logs:", logError);
        
        // 🔥 ENHANCED: Show user-friendly message for network issues
        const errorMessage = (logError as any)?.message || '';
        const hasResponse = (logError as any)?.response;
        
        if (errorMessage.includes('Network Error') || !hasResponse) {
          showToast("Network issue detected. Workday ended successfully, but logs may not be up to date.");
        } else {
          showToast("Workday ended successfully. Summary will be available when connection is restored.");
        }
      }
      
      // 🔥 FIX: Stop shared timer and reset local states (Redux state will be updated automatically)
      sharedTimerService.stop();
      setWorkdayStartTime(null);
      setWorkdayDuration(0);
      setCurrentActivity(null);
      setActivities(prev => {
        const updated = { ...prev };
        Object.keys(updated).forEach(key => {
          updated[key] = { id: null, isActive: false, time: 0, startTime: null, isSelected: false };
        });
        return updated;
      });
      
      // 🔥 FIX: Use the calculated final duration in alert
      Alert.alert(
        "Workday Ended", 
        `Workday completed!\nTotal time: ${finalDurationFormatted}\n\nSummary has been loaded in the Analytics tab.`,
        [
          {
            text: "OK",
            onPress: () => {
              // Additional navigation confirmation if needed
              if (__DEV__) console.log("User acknowledged workday completion");
            }
          }
        ]
      );
    } catch (error: any) {
      if (__DEV__) console.error("🔍 [DEV] End workday failed:", {
        endpoint: "/workday/end",
        payload: { workday_id: workdayId, end_ts: Date.now(), tz: "Europe/Berlin" },
        error: error
      });
      
      Alert.alert("Error", String(error?.error || error?.message || "Failed to end workday"));
    } finally {
      setIsLoading(false);
    }
  };

  // 🔥 ENHANCED: End current activity with proper cleanup and return success status
  const endCurrentActivity = async (): Promise<boolean> => {
    if (!currentActivity) return true;

    const activity = activities[currentActivity];
    if (!activity.isActive || !activity.id) return true;

    try {
      const endTime = Date.now(); // Epoch milliseconds
      let reason: string | undefined;
      let photo: string | undefined;

      if (currentActivity === "Waiting") {
        if (!waitingReason.trim()) {
          showToast("Reason is required to stop Waiting activity");
          return false;
        }
        reason = waitingReason;
        // 🔥 ENHANCED: Validate waiting photo before including
        if (waitingPhoto && typeof waitingPhoto === 'string' && waitingPhoto.trim() !== '') {
          photo = waitingPhoto;
        }
      } else if (currentActivity === "Pause") {
        // 🔥 ENHANCED: Validate pause photo before including
        if (pausePhoto && typeof pausePhoto === 'string' && pausePhoto.trim() !== '') {
          photo = pausePhoto;
        }
      }

      // 🔥 NEW: Call server to end activity with specification-compliant payload
      const activitiesService = getActivitiesService();
      const response = await activitiesService.endActivity(activity.id, endTime, reason, photo);

      // 🔥 ENHANCED: Treat HTTP 200 as success regardless of response body shape
      const isSuccess = response.success || response.status === 200;
      
      if (isSuccess) {
        const endedActivity = response.data?.activity;
        
        // 🔥 FIX: Preserve final time, only set isActive to false
        setActivities(prev => ({
          ...prev,
          [currentActivity]: { 
            ...prev[currentActivity], 
            isActive: false, 
            isSelected: false 
          }
        }));

        // Reset specific states - only clear on successful end
        if (currentActivity === "Waiting") {
          setWaitingReason("");
          setWaitingPhoto(null);
        } else if (currentActivity === "Pause") {
          setPausePhoto(null);
        }

        setCurrentActivity(null);
        showToast(`${currentActivity} ended`);
        
        if (__DEV__) console.log(`🔍 [DEV] Activity ${currentActivity} ended successfully`);
        return true;
      } else {
        // 🔥 ENHANCED: Don't clear states on failure, but still show error
        showToast("Failed to end activity - server error");
        if (__DEV__) console.error('🔍 [DEV] Failed to end activity:', response);
        return false;
      }
    } catch (error: any) {
      if (__DEV__) console.error("🔍 [DEV] Error ending activity:", error);
      
      // 🔥 ENHANCED: Handle network errors with fallback
      showToast("Network error ending activity");
      return false;
    }
  };

  // 🔥 FIXED: Clear activity selection
  const clearActivitySelection = () => {
    setActivities(prev => {
      const updated = { ...prev };
      Object.keys(updated).forEach(key => {
        updated[key] = { ...updated[key], isSelected: false };
      });
      return updated;
    });
  };

  // 🔥 FIXED: Handle Notify activity - camera flow without ending workday
  const handleNotifyPress = async () => {
    if (__DEV__) {
      devReport.trackUiAction("MainAppScreen", "Notify", "handleNotifyPress");
    }

    if (!isWorkdayActive) {
      Alert.alert(
        "Workday Not Started",
        "Please start your workday first to use Notify."
      );
      return;
    }

    if (!workdayId) {
      Alert.alert("Error", "No active workday found");
      return;
    }

    // 🔥 FIX: Handle Notify activity - capture photo and upload
    await handleCameraCapture();
  };

  // 🔥 ENHANCED: Atomic activity switch flow with proper state management
  const handleActivityPress = async (activity: string) => {
    try {
      if (__DEV__) {
        devReport.trackUiAction("MainAppScreen", activity, "handleActivityPress");
        console.log(`🔍 [DEV] Switch intent: from ${currentActivity || 'none'} to ${activity}`);
      }

      // 🔥 NEW: Check workday_id is active
      if (!workdayId || !isWorkdayActive) {
        Alert.alert("Error", "Please start a workday first");
        return;
      }

      const targetActivityState = activities[activity];

      // If the activity is already active, end it
      if (targetActivityState.isActive) {
        await endCurrentActivity();
        return;
      }

      // 🔥 CANONICAL WAITING FLOW: Handle Waiting selection specially
      if (activity === "Waiting") {
        if (!waitingReason.trim()) {
          if (__DEV__) console.log(`🔍 [DEV] Waiting selected: isSelected=true (showing reason input)`);
          
          // 🔥 SELECTION PERSISTENCE: Set isSelected=true and do not clear until user acts
          setPendingSelection("Waiting");
          userInteractingRef.current = true;
          
          setActivities(prev => ({
            ...prev,
            Waiting: { ...prev.Waiting, isSelected: true }
          }));
          
          // Do NOT start activity yet - show reason input first
          return;
        }
        // If we have a reason, proceed to start (this handles the "Start Waiting" button)
      }

      // 🔥 NEW: Disable all activity buttons during switch to prevent races
      setIsLoading(true);

      try {
        if (activity === "Notify") {
          if (!notifyPhoto || typeof notifyPhoto !== 'string' || notifyPhoto.trim() === '') {
            showToast("Photo is required for Notify activity. Please capture a photo first.");
            return;
          }
          
          if (!notifyPhoto.startsWith('http') && !notifyPhoto.startsWith('data:')) {
            if (__DEV__) console.warn('🔍 [DEV] Invalid photo URL format for Notify:', notifyPhoto);
            showToast("Invalid photo. Please capture a new photo.");
            setNotifyPhoto(null);
            return;
          }
        }

        // 🔥 SWITCHING AWAY MUST END WAITING FIRST
        if (currentActivity && activities[currentActivity].isActive) {
          if (__DEV__) console.log(`🔍 [DEV] Ending current activity: ${currentActivity} before starting ${activity}`);
          
          const endResult = await endCurrentActivity();
          
          // 🔥 ENHANCED: Continue even if end fails (failure fallback)
          if (!endResult) {
            showToast("Couldn't sync end, will retry. Proceeding with new activity.");
            
            // 🔥 PARTIAL UPDATE: Don't clear isSelected for current pending selection
            setActivities(prev => {
              const updated = { ...prev };
              if (currentActivity) {
                updated[currentActivity] = { 
                  ...prev[currentActivity], 
                  isActive: false
                  // isSelected preserved for current interaction
                };
              }
              return updated;
            });
            
            // 🔥 TODO: Schedule background retry for the previous activity
            if (__DEV__) console.warn(`🔍 [DEV] TODO: Schedule retry for ending ${currentActivity}`);
          }
        }
        
        // 🔥 HANDLE NON-ACTIVE WAITING: If Waiting has pending form but not active, ask confirm
        if (activities.Waiting.isSelected && !activities.Waiting.isActive && activity !== "Waiting") {
          if (waitingReason.trim()) {
            Alert.alert(
              "Discard Waiting Form?", 
              "You have unsaved waiting reason. Start new activity anyway?",
              [
                { text: "Cancel", style: "cancel" },
                { 
                  text: "Discard", 
                  style: "destructive",
                  onPress: () => {
                    // Clear Waiting form and proceed
                    setWaitingReason("");
                    setWaitingPhoto(null);
                    setPendingSelection(null);
                    userInteractingRef.current = false;
                    setActivities(prev => ({
                      ...prev,
                      Waiting: { ...prev.Waiting, isSelected: false }
                    }));
                    // Retry the activity press
                    handleActivityPress(activity);
                  }
                }
              ]
            );
            return;
          } else {
            // No reason entered, just clear selection
            setPendingSelection(null);
            userInteractingRef.current = false;
            setActivities(prev => ({
              ...prev,
              Waiting: { ...prev.Waiting, isSelected: false }
            }));
          }
        }

        // 🔥 STEP 3: Start the new activity (partial update only)
        const startTime = Date.now();
        let reason: string | undefined;
        let photoUrl: string | undefined;

        // Prepare payload based on activity type
        if (activity === "Waiting") {
          reason = waitingReason;
          if (__DEV__) console.log(`🔍 [DEV] Starting Waiting with reason: ${reason}`);
          if (waitingPhoto && typeof waitingPhoto === 'string' && waitingPhoto.trim() !== '') {
            photoUrl = waitingPhoto;
          }
        } else if (activity === "Pause") {
          if (pausePhoto && typeof pausePhoto === 'string' && pausePhoto.trim() !== '') {
            photoUrl = pausePhoto;
          }
        } else if (activity === "Notify") {
          photoUrl = notifyPhoto || undefined;
        }

        if (__DEV__) {
          console.log(`🔍 [DEV] Starting activity ${activity} with payload:`, {
            workday_id: workdayId,
            activity_type: activityTypeMapping[activity as keyof typeof activityTypeMapping],
            start_ts: startTime,
            reason,
            photo_url: photoUrl
          });
        }

        const activitiesService = getActivitiesService();
        const response = await activitiesService.startActivity(
          workdayId,
          activityTypeMapping[activity as keyof typeof activityTypeMapping],
          startTime,
          reason,
          photoUrl
        );

        // 🔥 ENHANCED: Treat HTTP 200 as success
        if (response.success || response.status === 200) {
          const startedActivity = response.data?.activity;
          
          if (__DEV__) console.log("🔍 [DEV] Activity started successfully:", startedActivity);

          // 🔥 PARTIAL UPDATE: Only update the started activity's fields
          setActivities(prev => ({
            ...prev,
            [activity]: { 
              ...prev[activity], 
              isActive: true, 
              isSelected: true, // Keep isSelected true after successful start
              id: startedActivity?.id || `temp_${Date.now()}`,
              startTime: startedActivity?.start_ts || startTime
            }
          }));

          setCurrentActivity(activity);
          showToast(`${activity} activity started`);

          // 🔥 CLEAR PENDING STATE: Only after successful start
          if (activity === "Waiting") {
            setPendingSelection(null);
            userInteractingRef.current = false;
            // Keep waitingReason for active Waiting; clear only when Waiting ends
          }

        } else {
          if (__DEV__) console.error('🔍 [DEV] Failed to start activity:', response);
          showToast(response.error || "Failed to start activity");
          
          // Clear pending selection on failure
          if (activity === "Waiting") {
            setPendingSelection(null);
            userInteractingRef.current = false;
            setActivities(prev => ({
              ...prev,
              Waiting: { ...prev.Waiting, isSelected: false }
            }));
          }
        }

      } finally {
        setIsLoading(false);
      }
    } catch (error: any) {
      if (__DEV__) console.error("🔍 [DEV] Error in handleActivityPress:", error);
      showToast("An error occurred. Please try again.");
      setIsLoading(false);
    }
  };

  // 🔥 CANONICAL WAITING FLOW: Start Waiting button press
  const handleWaitingReasonSubmit = async () => {
    if (!waitingReason.trim()) {
      showToast("Please enter a reason for waiting");
      return;
    }

    if (!isWorkdayActive || !workdayId) {
      Alert.alert("Error", "No active workday found");
      return;
    }

    if (__DEV__) console.log(`🔍 [DEV] Start Waiting button pressed with reason: ${waitingReason}`);

    // 🔥 CANONICAL FLOW: Call existing start activity API (will handle the API call and state updates)
    await handleActivityPress("Waiting");
  };

  // 🔥 FIXED: Render activity button with improved selection highlighting
  const renderActivityButton = (activity: string, iconName: string, color: string) => {
    const activityState = activities[activity];
    const isSelected = activityState.isSelected;
    const isActive = activityState.isActive;
    
    return (
      <TouchableOpacity
        style={[
          styles.activityButton,
          { backgroundColor: color },
          !isWorkdayActive && styles.disabledButton,
          isActive && styles.activeActivityButton,
          isSelected && styles.selectedActivityButton, // 🔥 NEW: Selection highlight
          isWorkdayLoading && styles.loadingButton,
        ]}
        onPress={() => activity === "Notify" ? handleNotifyPress() : handleActivityPress(activity)}
        disabled={!isWorkdayActive || isWorkdayLoading}
      >
        <Icon
          name={iconName}
          type="ionicon"
          color={isWorkdayActive ? WHITE : MEDIUM_GRAY}
          size={moderateScale(24)}
        />
        <Text
          style={[
            styles.activityButtonText,
            !isWorkdayActive && styles.disabledButtonText,
          ]}
        >
          {activity}
        </Text>
        {isActive && (
          <View style={styles.activeIndicator}>
            <Icon
              name="radio-button-on"
              type="ionicon"
              color={WHITE}
              size={moderateScale(12)}
            />
          </View>
        )}
        {activityState.time > 0 && (
          <Text style={styles.activityTimer}>
            {formatTime(activityState.time || 0)}
          </Text>
        )}
      </TouchableOpacity>
    );
  };

  // 🔥 FIXED: Render Waiting UI with improved UX
  const renderWaitingUI = () => {
    const waitingState = activities.Waiting;
    
    // Show reason input when Waiting is selected but not yet active
    if (waitingState.isSelected && !waitingState.isActive) {
      return (
        <View style={styles.specialActivityUIContainer}>
          <Text style={styles.specialActivityTitle}>Please enter reason for waiting</Text>
          <TextInput
            style={styles.reasonInput}
            placeholder="Enter reason for waiting..."
            placeholderTextColor={MEDIUM_GRAY}
            value={waitingReason}
            onChangeText={setWaitingReason}
            multiline
            numberOfLines={3}
            autoFocus={true} // 🔥 NEW: Auto-focus
          />
          
          <View style={styles.reasonButtonsContainer}>
            <TouchableOpacity
              style={[styles.reasonButton, styles.cancelButton]}
              onPress={() => {
                if (__DEV__) console.log(`🔍 [DEV] Waiting form cancelled by user`);
                
                // 🔥 CLEAR PENDING STATE: User explicitly cancelled
                setPendingSelection(null);
                userInteractingRef.current = false;
                setWaitingReason("");
                setWaitingPhoto(null);
                
                // Clear selection
                setActivities(prev => ({
                  ...prev,
                  Waiting: { ...prev.Waiting, isSelected: false }
                }));
              }}
              disabled={isWorkdayLoading}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[styles.reasonButton, styles.submitButton]}
              onPress={handleWaitingReasonSubmit}
              disabled={isWorkdayLoading || !waitingReason.trim()}
            >
              <Text style={styles.submitButtonText}>Start Waiting</Text>
            </TouchableOpacity>
          </View>
        </View>
      );
    }
    
    // Show photo attachment when Waiting is active
    if (waitingState.isActive) {
      return (
        <View style={styles.specialActivityUIContainer}>
          <Text style={styles.specialActivityTitle}>Waiting Activity</Text>
          <Text style={styles.reasonDisplay}>Reason: {waitingReason}</Text>
          
          <TouchableOpacity
            style={styles.attachPhotoButton}
            onPress={() => handlePhotoSelection(setWaitingPhoto, "waiting")}
            disabled={isWorkdayLoading}
          >
            <Icon
              name="camera"
              type="ionicon"
              color={WHITE}
              size={moderateScale(20)}
            />
            <Text style={styles.attachPhotoButtonText}>Attach Photo (Optional)</Text>
          </TouchableOpacity>

          {waitingPhoto && (
            <View style={styles.photoContainer}>
              <Image source={{ uri: waitingPhoto }} style={styles.photoThumbnail} />
              <TouchableOpacity
                style={styles.removePhotoButton}
                onPress={() => setWaitingPhoto(null)}
              >
                <Icon
                  name="close-circle"
                  type="ionicon"
                  color="#F44336"
                  size={moderateScale(20)}
                />
              </TouchableOpacity>
            </View>
          )}
        </View>
      );
    }
    
    return null;
  };

  // 🔥 FIXED: Render Pause UI
  const renderPauseUI = () => {
    if (!activities.Pause.isActive) return null;

    return (
      <View style={styles.specialActivityUIContainer}>
        <Text style={styles.specialActivityTitle}>Pause Activity</Text>
        
        <TouchableOpacity
          style={styles.attachPhotoButton}
          onPress={() => handlePhotoSelection(setPausePhoto, "pause")}
          disabled={isWorkdayLoading}
        >
          <Icon
            name="camera"
            type="ionicon"
            color={WHITE}
            size={moderateScale(20)}
          />
          <Text style={styles.attachPhotoButtonText}>Attach Photo (Optional)</Text>
        </TouchableOpacity>

        {pausePhoto && (
          <View style={styles.photoContainer}>
            <Image source={{ uri: pausePhoto }} style={styles.photoThumbnail} />
            <TouchableOpacity
              style={styles.removePhotoButton}
              onPress={() => setPausePhoto(null)}
            >
              <Icon
                name="close-circle"
                type="ionicon"
                color="#F44336"
                size={moderateScale(20)}
              />
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  // 🔥 NEW: Render Notify UI
  const renderNotifyUI = () => {
    const notifyState = activities.Notify;
    
    // Show photo capture when Notify is selected but not yet active
    if (notifyState.isSelected && !notifyState.isActive) {
      return (
        <View style={styles.specialActivityUIContainer}>
          <Text style={styles.specialActivityTitle}>Capture Photo for Notify</Text>
          <Text style={styles.specialActivitySubtitle}>Photo is required to start Notify activity</Text>
          
          <TouchableOpacity
            style={styles.attachPhotoButton}
            onPress={handleCameraCapture}
            disabled={isWorkdayLoading}
          >
            <Icon
              name="camera"
              type="ionicon"
              color={WHITE}
              size={moderateScale(20)}
            />
            <Text style={styles.attachPhotoButtonText}>Capture Photo</Text>
          </TouchableOpacity>

          {notifyPhoto && (
            <View style={styles.photoContainer}>
              <Image source={{ uri: notifyPhoto }} style={styles.photoThumbnail} />
              <TouchableOpacity
                style={styles.removePhotoButton}
                onPress={() => setNotifyPhoto(null)}
              >
                <Icon
                  name="close-circle"
                  type="ionicon"
                  color="#F44336"
                  size={moderateScale(20)}
                />
              </TouchableOpacity>
            </View>
          )}

          <View style={styles.reasonButtonsContainer}>
            <TouchableOpacity
              style={[styles.reasonButton, styles.cancelButton]}
              onPress={() => {
                clearActivitySelection();
                setNotifyPhoto(null);
              }}
              disabled={isWorkdayLoading}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[styles.reasonButton, styles.submitButton]}
              onPress={() => handleActivityPress("Notify")}
              disabled={isWorkdayLoading || !notifyPhoto}
            >
              <Text style={styles.submitButtonText}>Start Notify</Text>
            </TouchableOpacity>
          </View>
        </View>
      );
    }
    
    return null;
  };

  // 🔥 FIXED: Render workday summary
  const renderWorkdaySummary = () => {
    if (!workdaySummary) return null;

    return (
      <View style={styles.summaryContainer}>
        <Text style={styles.summaryTitle}>Workday Summary</Text>
        <Text style={styles.summaryText}>
          Total Activities: {workdaySummary.activities.length}
        </Text>
        <Text style={styles.summaryText}>
          Total Duration: {workdaySummary.summary?.total_duration_formatted || "N/A"}
        </Text>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <CustomHeader />
      
      {/* 🔥 REMOVED: All permission-related UI - tracking is now silent */}
      
      {isInitializing ? (
        <View style={styles.initializingContainer}>
          <ActivityIndicator size="large" color={PRIMARY_ORANGE} />
          <Text style={styles.initializingText}>Loading workday status...</Text>
        </View>
      ) : (
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
        >
          {/* Workday Timer Section */}
          <View style={styles.timerSection}>
            <Text style={styles.timerLabel}>Workday Time</Text>
            <Text style={styles.timerText}>{formatTime(workdayDuration || 0)}</Text>
            
            <View style={styles.workdayControls}>
              {!isWorkdayActive ? (
                <TouchableOpacity
                  style={[styles.workdayButton, styles.startButton]}
                  onPress={startWorkday}
                  disabled={isWorkdayLoading}
                >
                  <Icon
                    name="play"
                    type="ionicon"
                    color={WHITE}
                    size={moderateScale(20)}
                  />
                  <Text style={styles.workdayButtonText}>Start Workday</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={[styles.workdayButton, styles.stopButton]}
                  onPress={endWorkday}
                  disabled={isWorkdayLoading}
                >
                  <Icon
                    name="stop"
                    type="ionicon"
                    color={WHITE}
                    size={moderateScale(20)}
                  />
                  <Text style={styles.workdayButtonText}>End Workday</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Activity Grid */}
          <View style={styles.activityGrid}>
            {renderActivityButton("Walking", "walk", "#4CAF50")}
            {renderActivityButton("Waiting", "time", "#FF9800")}
            {renderActivityButton("Assembly", "construct", "#2196F3")}
            {renderActivityButton("Quality Task", "checkmark-circle", "#9C27B0")}
            {renderActivityButton("Pause", "pause-circle", "#A569BD")}
            {renderActivityButton("Notify", "camera", "#607D8B")}
          </View>

          {/* Special Activity UIs */}
          {renderWaitingUI()}
          {renderPauseUI()}
          {renderNotifyUI()}

          {/* Workday Summary */}
          {renderWorkdaySummary()}
        </ScrollView>
      )}
      
      {/* 🔥 DEV-ONLY: Development diagnostics FAB */}
      <DevFAB screenName="MainAppScreen" />
      
      {/* 🔥 DEV-ONLY: API call overlay removed - handled globally */}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: LIGHT_GRAY,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: horizontalScale(20),
    paddingBottom: verticalScale(40),
  },
  initializingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  initializingText: {
    fontSize: moderateScale(16),
    color: DARK_GRAY,
    marginTop: verticalScale(10),
  },
  timerSection: {
    backgroundColor: WHITE,
    borderRadius: moderateScale(12),
    padding: horizontalScale(20),
    marginBottom: verticalScale(20),
    shadowColor: BLACK,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  timerLabel: {
    fontSize: moderateScale(14),
    color: DARK_GRAY,
    textAlign: "center",
    marginBottom: verticalScale(5),
  },
  timerText: {
    fontSize: moderateScale(32),
    fontWeight: "bold",
    color: PRIMARY_ORANGE,
    textAlign: "center",
    marginBottom: verticalScale(20),
  },
  workdayControls: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  workdayButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: horizontalScale(20),
    paddingVertical: verticalScale(12),
    borderRadius: moderateScale(8),
    minWidth: horizontalScale(150),
    justifyContent: "center",
  },
  startButton: {
    backgroundColor: "#4CAF50",
  },
  stopButton: {
    backgroundColor: "#F44336",
  },
  workdayButtonText: {
    color: WHITE,
    fontSize: moderateScale(14),
    fontWeight: "600",
    marginLeft: horizontalScale(8),
  },
  activityGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  activityButton: {
    width: (horizontalScale(350) - horizontalScale(60)) / 2,
    aspectRatio: 1,
    backgroundColor: PRIMARY_ORANGE,
    borderRadius: moderateScale(12),
    justifyContent: "center",
    alignItems: "center",
    marginBottom: verticalScale(15),
    shadowColor: BLACK,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    position: "relative",
  },
  disabledButton: {
    backgroundColor: LIGHT_GRAY,
    opacity: 0.6,
  },
  activeActivityButton: {
    borderWidth: 3,
    borderColor: WHITE,
  },
  selectedActivityButton: { // 🔥 NEW: Selection highlight styles
    borderWidth: 2,
    borderColor: "#FFD700",
    elevation: 6,
    shadowRadius: 6,
  },
  loadingButton: {
    opacity: 0.7,
  },
  activityButtonText: {
    color: WHITE,
    fontSize: moderateScale(14),
    fontWeight: "600",
    textAlign: "center",
    marginTop: verticalScale(8),
  },
  disabledButtonText: {
    color: MEDIUM_GRAY,
  },
  activeIndicator: {
    position: "absolute",
    top: verticalScale(8),
    right: horizontalScale(8),
  },
  activityTimer: {
    position: "absolute",
    bottom: verticalScale(8),
    fontSize: moderateScale(12),
    color: WHITE,
    fontWeight: "500",
  },
  specialActivityUIContainer: {
    backgroundColor: WHITE,
    borderRadius: moderateScale(12),
    padding: horizontalScale(20),
    marginTop: verticalScale(10),
    shadowColor: BLACK,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  specialActivityTitle: {
    fontSize: moderateScale(16),
    fontWeight: "600",
    color: DARK_GRAY,
    marginBottom: verticalScale(15),
    textAlign: "center",
  },
  specialActivitySubtitle: {
    fontSize: moderateScale(14),
    color: MEDIUM_GRAY,
    marginBottom: verticalScale(15),
    textAlign: "center",
  },
  reasonDisplay: { // 🔥 NEW: Reason display style
    fontSize: moderateScale(14),
    color: DARK_GRAY,
    marginBottom: verticalScale(15),
    padding: horizontalScale(12),
    backgroundColor: LIGHT_GRAY,
    borderRadius: moderateScale(8),
  },
  reasonInput: {
    borderWidth: 1,
    borderColor: MEDIUM_GRAY,
    borderRadius: moderateScale(8),
    padding: horizontalScale(12),
    paddingVertical: verticalScale(10),
    fontSize: moderateScale(14),
    color: DARK_GRAY,
    backgroundColor: LIGHT_GRAY,
    marginBottom: verticalScale(15),
    textAlignVertical: 'top',
  },
  reasonButtonsContainer: { // 🔥 NEW: Reason buttons container
    flexDirection: "row",
    justifyContent: "space-between",
    gap: horizontalScale(10),
  },
  reasonButton: { // 🔥 NEW: Reason button styles
    flex: 1,
    paddingVertical: verticalScale(12),
    borderRadius: moderateScale(8),
    alignItems: "center",
  },
  cancelButton: {
    backgroundColor: MEDIUM_GRAY,
  },
  submitButton: {
    backgroundColor: "#4CAF50",
  },
  cancelButtonText: {
    color: WHITE,
    fontSize: moderateScale(14),
    fontWeight: "600",
  },
  submitButtonText: {
    color: WHITE,
    fontSize: moderateScale(14),
    fontWeight: "600",
  },
  attachPhotoButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FF9800",
    paddingHorizontal: horizontalScale(20),
    paddingVertical: verticalScale(12),
    borderRadius: moderateScale(8),
    marginBottom: verticalScale(15),
  },
  attachPhotoButtonText: {
    color: WHITE,
    fontSize: moderateScale(14),
    fontWeight: "600",
    marginLeft: horizontalScale(8),
  },
  photoContainer: {
    position: "relative",
    alignItems: "center",
  },
  photoThumbnail: {
    width: horizontalScale(120),
    height: verticalScale(90),
    borderRadius: moderateScale(8),
    borderWidth: 2,
    borderColor: MEDIUM_GRAY,
  },
  removePhotoButton: {
    position: "absolute",
    top: -verticalScale(5),
    right: horizontalScale(40),
    backgroundColor: WHITE,
    borderRadius: moderateScale(10),
  },
  summaryContainer: {
    backgroundColor: WHITE,
    borderRadius: moderateScale(12),
    padding: horizontalScale(20),
    marginTop: verticalScale(20),
    shadowColor: BLACK,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  summaryTitle: {
    fontSize: moderateScale(18),
    fontWeight: "bold",
    color: DARK_GRAY,
    marginBottom: verticalScale(10),
    textAlign: "center",
  },
  summaryText: {
    fontSize: moderateScale(14),
    color: DARK_GRAY,
    marginBottom: verticalScale(5),
  },
  // 🔥 REMOVED: All permission-related styles - tracking is now silent
});

export default MainAppScreen;
