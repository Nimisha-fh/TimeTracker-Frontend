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
import { getSharedTimerService } from "@/services/SharedTimer";

interface MainAppScreenProps {
  navigation: any;
}

interface ActivityState {
  id: string | null;
  isActive: boolean;
  time: number; // seconds
  startTime: number | null; // epoch ms
  isSelected: boolean;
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

  const [workdayStartTime, setWorkdayStartTime] = useState<number | null>(null);
  const [workdayDuration, setWorkdayDuration] = useState(0);
  const sharedTimerService = getSharedTimerService();
  const [workdaySummary, setWorkdaySummary] = useState<WorkdaySummary | null>(null);

  const workdayId = currentWorkday?.id || null;

  React.useEffect(() => {
    if (__DEV__) {
      console.log(`🔍 [BOOT] authReady=${authReady}, isAuthenticated=${isAuthenticated}, user=${!!user}, workdayId=${!!workdayId}`);
      if (!authReady) console.log(`🔍 [MainAppScreen] Skipping API calls until authReady=true`);
    }
  }, [authReady, isAuthenticated, user, workdayId]);

  const [currentActivity, setCurrentActivity] = useState<string | null>(null);
  const [activities, setActivities] = useState<Record<string, ActivityState>>({
    Walking: { id: null, isActive: false, time: 0, startTime: null, isSelected: false },
    Waiting: { id: null, isActive: false, time: 0, startTime: null, isSelected: false },
    Assembly: { id: null, isActive: false, time: 0, startTime: null, isSelected: false },
    "Quality Task": { id: null, isActive: false, time: 0, startTime: null, isSelected: false },
    Pause: { id: null, isActive: false, time: 0, startTime: null, isSelected: false },
    Notify: { id: null, isActive: false, time: 0, startTime: null, isSelected: false },
  });

  const [waitingReason, setWaitingReason] = useState("");
  const [waitingPhoto, setWaitingPhoto] = useState<string | null>(null);
  const [pausePhoto, setPausePhoto] = useState<string | null>(null);
  const [notifyPhoto, setNotifyPhoto] = useState<string | null>(null);

  const [pendingSelection, setPendingSelection] = useState<string | null>(null);
  const userInteractingRef = useRef<boolean>(false);

  const [isLoading, setIsLoading] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const isWorkdayLoading = isLoading || workdayLoading;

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

  const workdayTimerRef = useRef<NodeJS.Timeout | null>(null);
  const activityTimerRef = useRef<NodeJS.Timeout | null>(null);

  const activityTypeMapping = {
    Walking: "walking",
    Waiting: "waiting",
    Assembly: "assembly",
    "Quality Task": "quality_task",
    Pause: "pause",
    Notify: "notify",
  };

  const formatTime = (seconds: number | null | undefined): string => {
    const safeSeconds = Number(seconds || 0);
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

  const validateTimestamp = (timestamp: any): number | null => {
    if (!timestamp) return null;
    let num: number;
    if (typeof timestamp === 'string') {
      num = new Date(timestamp).getTime();
    } else if (typeof timestamp === 'number') {
      num = timestamp;
    } else {
      return null;
    }
    return Number.isFinite(num) && num > 0 ? num : null;
  };

  const showToast = (message: string) => {
    const safeMessage = String(message || '');
    if (Platform.OS === 'android') {
      ToastAndroid.show(safeMessage, ToastAndroid.SHORT);
    } else {
      Alert.alert('Info', safeMessage);
    }
  };

  const uploadPhoto = async (uri: string, context: "waiting" | "pause" | "notify"): Promise<string | null> => {
    try {
      if (!uri || typeof uri !== 'string' || uri.trim() === '') {
        if (__DEV__) console.warn('🔍 [DEV] Invalid URI provided for photo upload');
        showToast('Invalid photo selected. Please try again.');
        return null;
      }
      const file = {
        uri,
        type: 'image/jpeg',
        name: `photo_${Date.now()}.jpg`,
        size: 0,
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
        if (photoUrl) setPhotoFunction(photoUrl);
      }
    } catch (error) {
      if (__DEV__) console.error('🔍 [DEV] Error picking image:', error);
      showToast('Failed to pick image. Please try again.');
    }
  };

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
        if (photoUrl) setNotifyPhoto(photoUrl);
      }
    } catch (error) {
      if (__DEV__) console.error('🔍 [DEV] Error capturing photo:', error);
      showToast('Failed to capture photo. Please try again.');
    }
  };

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

  useEffect(() => {
    if (user) initializeWorkdayStatus();
    return () => { clearAllTimers(); };
  }, [user]);

  const didRestoreRef = useRef<Set<string>>(new Set());
  const newlyStartedWorkdayRef = useRef<string | null>(null);

  useEffect(() => {
    if (currentWorkday && isWorkdayActive && workdayId && !didRestoreRef.current.has(workdayId)) {
      if (newlyStartedWorkdayRef.current === workdayId || newlyStartedWorkdayRef.current === 'NEW_WORKDAY_STARTING') {
        if (__DEV__) console.log('🔍 [DEV] Skipping restore for newly started workday - no activity yet');
        return;
      }
      if (__DEV__) console.log('🔍 [DEV] Workday became active, restoring current activity...');
      didRestoreRef.current.add(workdayId);
      const timeoutId = setTimeout(() => { restoreCurrentActivity(); }, 500);
      return () => clearTimeout(timeoutId);
    }
  }, [workdayId, isWorkdayActive, currentWorkday]);

  useEffect(() => {
    return () => {
      didRestoreRef.current.clear();
      newlyStartedWorkdayRef.current = null;
      if (__DEV__) console.log('🔍 [DEV] Cleared activity restoration refs on unmount');
    };
  }, []);

  const lastFocusRef = useRef(0);
  const firstRenderRef = useRef(true);
  useFocusEffect(
    React.useCallback(() => {
      const now = Date.now();
      if (firstRenderRef.current) {
        firstRenderRef.current = false;
        if (__DEV__) console.log('🔍 [DEV] First focus - debouncing 500ms for auth hydration...');
        setTimeout(() => {
          if (authReady && user) {
            if (__DEV__) console.log('🔍 [DEV] Auth hydrated, rehydrating workday state...');
            dispatch(getWorkdayState()).catch((e) => { if (__DEV__) console.warn('rehydrate err', e); });
          }
        }, 500);
        return;
      }
      if (now - lastFocusRef.current < 2000) {
        if (__DEV__) console.log('🔍 [DEV] Focus throttled (< 2s since last)');
        return;
      }
      lastFocusRef.current = now;
      if (!authReady) return;
      if (user) dispatch(getWorkdayState()).catch((e) => { if (__DEV__) console.warn('rehydrate err', e); });
    }, [user, dispatch, authReady])
  );

  useEffect(() => {
    if (currentWorkday && isWorkdayActive) {
      if (__DEV__) {
        console.log('🔍 [DEV] Syncing workday state:', {
          workdayId: currentWorkday.id,
          start_ts: currentWorkday.start_ts,
          start_ts_type: typeof currentWorkday.start_ts,
          status: currentWorkday.status
        });
      }
      const validatedStartTime = validateTimestamp(currentWorkday.start_ts);
      if (validatedStartTime !== null) {
        setWorkdayStartTime(Math.floor(validatedStartTime / 1000));
        sharedTimerService.updateWorkdayStartTs(validatedStartTime);
        const now = Math.floor(Date.now() / 1000);
        const initialDuration = now - Math.floor(validatedStartTime / 1000);
        setWorkdayDuration(Number.isFinite(initialDuration) && initialDuration >= 0 ? initialDuration : 0);

        if (workdayId && !currentActivity && authReady) {
          if (newlyStartedWorkdayRef.current === workdayId || newlyStartedWorkdayRef.current === 'NEW_WORKDAY_STARTING') return;
          if (__DEV__) console.log("Workday became active, restoring current activity...");
          restoreCurrentActivity();
        }
      } else {
        if (__DEV__) console.warn('🔍 [DEV] Invalid workday start_time, not starting timer');
        setWorkdayDuration(0);
        setWorkdayStartTime(null);
      }
    } else {
      setWorkdayStartTime(null);
      setWorkdayDuration(0);
      if (newlyStartedWorkdayRef.current) {
        newlyStartedWorkdayRef.current = null;
        if (__DEV__) console.log('🔍 [DEV] Cleared newly started workday ref - workday inactive');
      }
    }
  }, [currentWorkday, isWorkdayActive, workdayId, currentActivity]);

  useEffect(() => {
    if (isWorkdayActive && currentWorkday?.status === 'active' && workdayStartTime !== null && Number.isFinite(workdayStartTime)) {
      if (__DEV__) console.log('🔍 [DEV] Server confirmed active workday, starting shared timer');
      const currentState = sharedTimerService.getState();
      if (!currentState.isActive) {
        sharedTimerService.start(workdayStartTime * 1000);
      } else {
        sharedTimerService.updateWorkdayStartTs(workdayStartTime * 1000);
      }
      const unsubscribe = sharedTimerService.onTick((duration) => { setWorkdayDuration(duration); });
      return () => { unsubscribe(); };
    } else {
      setWorkdayDuration(0);
      sharedTimerService.stop();
    }
  }, [isWorkdayActive, currentWorkday?.status, workdayStartTime]);

  useEffect(() => {
    if (isWorkdayActive && workdayStartTime !== null && Number.isFinite(workdayStartTime)) {
      const currentState = sharedTimerService.getState();
      if (currentState.isActive) {
        sharedTimerService.updateWorkdayStartTs(workdayStartTime * 1000);
      }
    }
  }, [workdayStartTime]);

  useEffect(() => {
    if (activityTimerRef.current) {
      clearInterval(activityTimerRef.current);
      activityTimerRef.current = null;
    }
    const hasActiveActivity = Object.values(activities).some(activity => activity.isActive);
    if (hasActiveActivity) {
      activityTimerRef.current = setInterval(() => {
        const now = Date.now();
        setActivities(prev => {
          const updated = { ...prev };
          let hasChanges = false;
          Object.keys(updated).forEach(activityName => {
            const activity = updated[activityName];
            if (activity.isActive && activity.startTime !== null && Number.isFinite(activity.startTime)) {
              const elapsed = Math.floor((now - activity.startTime) / 1000);
              if (Number.isFinite(elapsed) && elapsed >= 0 && elapsed !== activity.time) {
                updated[activityName] = { ...activity, time: elapsed };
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

  const initializeWorkdayStatus = async () => {
    try {
      if (!user) {
        if (__DEV__) console.log('🔍 [DEV] User not authenticated, skipping workday initialization');
        setIsInitializing(false);
        return;
      }
      setIsInitializing(true);
      await dispatch(getWorkdayState()).unwrap();
    } catch (error) {
      if (__DEV__) console.error('🔍 [DEV] Error initializing workday status:', error);
      setWorkdayDuration(0);
    } finally {
      setIsInitializing(false);
    }
  };

  const restoreCurrentActivity = async () => {
    if (__DEV__) {
      console.log(`🔍 [restoreCurrentActivity] Called with guards: authReady=${authReady}, isWorkdayActive=${isWorkdayActive}, workdayId=${!!workdayId}, userInteracting=${userInteractingRef.current}, pending=${pendingSelection}`);
    }
    if (!authReady) return;
    if (!isWorkdayActive) return;
    if (!workdayId) return;
    if (newlyStartedWorkdayRef.current === workdayId || newlyStartedWorkdayRef.current === 'NEW_WORKDAY_STARTING') return;
    if (userInteractingRef.current || pendingSelection) {
      setTimeout(() => {
        if (!userInteractingRef.current && !pendingSelection) restoreCurrentActivity();
      }, 2000);
      return;
    }
    try {
      const activitiesService = getActivitiesService();
      const response = await activitiesService.getCurrentActivity(workdayId);
      if (response.success && response.data?.activity) {
        const activity = response.data.activity;
        const validatedStartTime = validateAndConvertTimestamp(activity.start_ts);
        if (validatedStartTime !== null) {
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
            setActivities(prev => ({
              ...prev,
              [activityName]: {
                ...prev[activityName],
                id: activity.id,
                isActive: true,
                startTime: validatedStartTime,
              }
            }));
            setCurrentActivity(activityName);
            if (activityName === 'Waiting' && activity.reason) {
              setWaitingReason(activity.reason);
            }
          }
        }
      }
    } catch (error: any) {
      if (error?.response?.status === 401) {
        if (__DEV__) console.log('🔍 [DEV] 401 error on getCurrentActivity - no active activity found (expected)');
      } else {
        if (__DEV__) console.error('🔍 [DEV] Unexpected error restoring current activity:', error);
      }
    }
  };

  const startWorkday = async () => {
    if (__DEV__) devReport.trackUiAction("MainAppScreen", "Start Workday", "startWorkday");
    if (isLoading) return;
    try {
      setIsLoading(true);
      await dispatch(getWorkdayState()).unwrap();
      if (currentWorkday && isWorkdayActive) {
        Alert.alert("Workday Already Started", "Your workday is already active and running!");
        return;
      }
      newlyStartedWorkdayRef.current = 'NEW_WORKDAY_STARTING';
      const startTime = Date.now();
      try {
        await dispatch(startWorkdayAction({ start_ts: startTime, tz: "Europe/Berlin" })).unwrap();
        if (currentWorkday?.id) {
          newlyStartedWorkdayRef.current = currentWorkday.id;
        }
      } catch (error: any) {
        if (error.customCode === 'ACTIVE_WORKDAY_EXISTS') {
          await dispatch(getWorkdayState()).unwrap();
          Alert.alert("Workday Found", "An active workday was found and has been resumed!");
        } else {
          Alert.alert("Error", String(error?.error || error?.message || "Failed to start workday"));
        }
      }
    } catch (error: any) {
      Alert.alert("Error", "Failed to start workday");
    } finally {
      setIsLoading(false);
    }
  };

  const endWorkday = async () => {
    if (__DEV__) devReport.trackUiAction("MainAppScreen", "End Workday", "endWorkday");
    if (!workdayId) {
      Alert.alert("Error", "No active workday to end");
      return;
    }
    try {
      setIsLoading(true);
      const finalDuration = workdayDuration;
      const finalDurationFormatted = formatTime(finalDuration);
      if (currentActivity) await endCurrentActivity();
      const endTime = Date.now();
      const result = await dispatch(endWorkdayAction({
        workday_id: workdayId,
        end_ts: endTime,
        tz: "Europe/Berlin" 
      })).unwrap();

      newlyStartedWorkdayRef.current = null;

      try {
        const summaryResponse = await activityLogsService.getLogsByWorkday(workdayId);
        const formattedWorkday = {
          ...result,
          start_time_berlin: epochToBerlinDateTime(result.start_ts),
          end_time_berlin: epochToBerlinDateTime(result.end_ts || Date.now()),
          total_duration_formatted: formatDuration(result.total_duration_seconds || 0)
        };
        const activities = summaryResponse.activities ?? [];
        setWorkdaySummary({
          workday: formattedWorkday,
          activities: (activities ?? []).map(activity => ({
            ...activity,
            duration_formatted: formatDuration(activity.duration),
            type_display: getActivityTypeDisplayName(activity.type)
          })),
          summary: summaryResponse.summary
        });
      } catch (logError) {
        const errorMessage = (logError as any)?.message || '';
        const hasResponse = (logError as any)?.response;
        if (errorMessage.includes('Network Error') || !hasResponse) {
          showToast("Network issue detected. Workday ended successfully, but logs may not be up to date.");
        } else {
          showToast("Workday ended successfully. Summary will be available when connection is restored.");
        }
      }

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

      Alert.alert(
        "Workday Ended", 
        `Workday completed!\nTotal time: ${finalDurationFormatted}\n\nSummary has been loaded in the Analytics tab.`
      );
    } catch (error: any) {
      Alert.alert("Error", String(error?.error || error?.message || "Failed to end workday"));
    } finally {
      setIsLoading(false);
    }
  };

  const endCurrentActivity = async (): Promise<boolean> => {
    if (!currentActivity) return true;
    const activity = activities[currentActivity];
    if (!activity.isActive || !activity.id) return true;

    try {
      const endTime = Date.now();
      let reason: string | undefined;
      let photo: string | undefined;

      if (currentActivity === "Waiting") {
        if (!waitingReason.trim()) {
          showToast("Reason is required to stop Waiting activity");
          return false;
        }
        reason = waitingReason;
        if (waitingPhoto && typeof waitingPhoto === 'string' && waitingPhoto.trim() !== '') {
          photo = waitingPhoto;
        }
      } else if (currentActivity === "Pause") {
        if (pausePhoto && typeof pausePhoto === 'string' && pausePhoto.trim() !== '') {
          photo = pausePhoto;
        }
      }

      const activitiesService = getActivitiesService();
      const response = await activitiesService.endActivity(activity.id, endTime, reason, photo);
      const isSuccess = response.success || response.status === 200;

      if (isSuccess) {
        setActivities(prev => ({
          ...prev,
          [currentActivity]: { 
            ...prev[currentActivity], 
            isActive: false, 
            isSelected: false 
          }
        }));
        if (currentActivity === "Waiting") {
          setWaitingReason("");
          setWaitingPhoto(null);
        } else if (currentActivity === "Pause") {
          setPausePhoto(null);
        }
        setCurrentActivity(null);
        showToast(`${currentActivity} ended`);
        return true;
      } else {
        showToast("Failed to end activity - server error");
        return false;
      }
    } catch (error: any) {
      showToast("Network error ending activity");
      return false;
    }
  };

  const clearActivitySelection = () => {
    setActivities(prev => {
      const updated = { ...prev };
      Object.keys(updated).forEach(key => {
        updated[key] = { ...updated[key], isSelected: false };
      });
      return updated;
    });
  };

  const handleNotifyPress = async () => {
    if (__DEV__) devReport.trackUiAction("MainAppScreen", "Notify", "handleNotifyPress");
    if (!isWorkdayActive) {
      Alert.alert("Workday Not Started","Please start your workday first to use Notify.");
      return;
    }
    if (!workdayId) {
      Alert.alert("Error", "No active workday found");
      return;
    }
    await handleCameraCapture();
  };

  const handleActivityPress = async (activity: string) => {
    try {
      if (__DEV__) {
        devReport.trackUiAction("MainAppScreen", activity, "handleActivityPress");
        console.log(`🔍 [DEV] Switch intent: from ${currentActivity || 'none'} to ${activity}`);
      }
      if (!workdayId || !isWorkdayActive) {
        Alert.alert("Error", "Please start a workday first");
        return;
      }
      const targetActivityState = activities[activity];

      if (targetActivityState.isActive) {
        await endCurrentActivity();
        return;
      }

      if (activity === "Waiting") {
        if (!waitingReason.trim()) {
          setPendingSelection("Waiting");
          userInteractingRef.current = true;
          setActivities(prev => ({ ...prev, Waiting: { ...prev.Waiting, isSelected: true } }));
          return;
        }
      }

      setIsLoading(true);
      try {
        if (activity === "Notify") {
          if (!notifyPhoto || typeof notifyPhoto !== 'string' || notifyPhoto.trim() === '') {
            showToast("Photo is required for Notify activity. Please capture a photo first.");
            return;
          }
          if (!notifyPhoto.startsWith('http') && !notifyPhoto.startsWith('data:')) {
            showToast("Invalid photo. Please capture a new photo.");
            setNotifyPhoto(null);
            return;
          }
        }

        if (currentActivity && activities[currentActivity].isActive) {
          const endResult = await endCurrentActivity();
          if (!endResult) {
            showToast("Couldn't sync end, will retry. Proceeding with new activity.");
            setActivities(prev => {
              const updated = { ...prev };
              if (currentActivity) {
                updated[currentActivity] = { ...prev[currentActivity], isActive: false };
              }
              return updated;
            });
          }
        }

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
                    setWaitingReason("");
                    setWaitingPhoto(null);
                    setPendingSelection(null);
                    userInteractingRef.current = false;
                    setActivities(prev => ({ ...prev, Waiting: { ...prev.Waiting, isSelected: false } }));
                    handleActivityPress(activity);
                  }
                }
              ]
            );
            return;
          } else {
            setPendingSelection(null);
            userInteractingRef.current = false;
            setActivities(prev => ({ ...prev, Waiting: { ...prev.Waiting, isSelected: false } }));
          }
        }

        const startTime = Date.now();
        let reason: string | undefined;
        let photoUrl: string | undefined;

        if (activity === "Waiting") {
          reason = waitingReason;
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

        const activitiesService = getActivitiesService();
        const response = await activitiesService.startActivity(
          workdayId,
          activityTypeMapping[activity as keyof typeof activityTypeMapping],
          startTime,
          reason,
          photoUrl
        );

        if (response.success || response.status === 200) {
          const startedActivity = response.data?.activity;
          setActivities(prev => ({
            ...prev,
            [activity]: { 
              ...prev[activity], 
              isActive: true, 
              isSelected: true,
              id: startedActivity?.id || `temp_${Date.now()}`,
              startTime: startedActivity?.start_ts || startTime
            }
          }));
          setCurrentActivity(activity);
          showToast(`${activity} activity started`);

          if (activity === "Waiting") {
            setPendingSelection(null);
            userInteractingRef.current = false;
          }
        } else {
          showToast(response.error || "Failed to start activity");
          if (activity === "Waiting") {
            setPendingSelection(null);
            userInteractingRef.current = false;
            setActivities(prev => ({ ...prev, Waiting: { ...prev.Waiting, isSelected: false } }));
          }
        }
      } finally {
        setIsLoading(false);
      }
    } catch (error: any) {
      showToast("An error occurred. Please try again.");
      setIsLoading(false);
    }
  };

  const handleWaitingReasonSubmit = async () => {
    if (!waitingReason.trim()) {
      showToast("Please enter a reason for waiting");
      return;
    }
    if (!isWorkdayActive || !workdayId) {
      Alert.alert("Error", "No active workday found");
      return;
    }
    await handleActivityPress("Waiting");
  };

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
          isSelected && styles.selectedActivityButton,
          isWorkdayLoading && styles.loadingButton,
        ]}
        onPress={() => activity === "Notify" ? handleNotifyPress() : handleActivityPress(activity)}
        disabled={!isWorkdayActive || isWorkdayLoading}
      >
        <Icon name={iconName} type="ionicon" color={isWorkdayActive ? WHITE : MEDIUM_GRAY} size={moderateScale(24)} />
        <Text style={[styles.activityButtonText, !isWorkdayActive && styles.disabledButtonText]}>
          {activity}
        </Text>
        {isActive && (
          <View style={styles.activeIndicator}>
            <Icon name="checkmark-circle" type="ionicon" color={WHITE} size={moderateScale(16)} />
          </View>
        )}
        {activityState.time > 0 && (
          <Text style={styles.activityTimer}>{formatTime(activityState.time || 0)}</Text>
        )}
      </TouchableOpacity>
    );
  };

  const renderWaitingUI = () => {
    const waitingState = activities.Waiting;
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
            numberOfLines={2}
            autoFocus={true}
          />
          <View style={styles.reasonButtonsContainer}>
            <TouchableOpacity
              style={[styles.reasonButton, styles.cancelButton]}
              onPress={() => {
                setPendingSelection(null);
                userInteractingRef.current = false;
                setWaitingReason("");
                setWaitingPhoto(null);
                setActivities(prev => ({ ...prev, Waiting: { ...prev.Waiting, isSelected: false } }));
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
            <Icon name="camera" type="ionicon" color={WHITE} size={moderateScale(20)} />
            <Text style={styles.attachPhotoButtonText}>Attach Photo (Optional)</Text>
          </TouchableOpacity>
          {waitingPhoto && (
            <View style={styles.photoContainer}>
              <Image source={{ uri: waitingPhoto }} style={styles.photoThumbnail} />
              <TouchableOpacity style={styles.removePhotoButton} onPress={() => setWaitingPhoto(null)}>
                <Icon name="close-circle" type="ionicon" color="#F44336" size={moderateScale(20)} />
              </TouchableOpacity>
            </View>
          )}
        </View>
      );
    }
    return null;
  };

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
          <Icon name="camera" type="ionicon" color={WHITE} size={moderateScale(20)} />
          <Text style={styles.attachPhotoButtonText}>Attach Photo (Optional)</Text>
        </TouchableOpacity>
        {pausePhoto && (
          <View style={styles.photoContainer}>
            <Image source={{ uri: pausePhoto }} style={styles.photoThumbnail} />
            <TouchableOpacity style={styles.removePhotoButton} onPress={() => setPausePhoto(null)}>
              <Icon name="close-circle" type="ionicon" color="#F44336" size={moderateScale(20)} />
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  const renderNotifyUI = () => {
    const notifyState = activities.Notify;
    if (notifyState.isSelected && !notifyState.isActive) {
      return (
        <View style={styles.specialActivityUIContainer}>
          <Text style={styles.specialActivityTitle}>Capture Photo for Notify</Text>
          <Text style={styles.specialActivitySubtitle}>Photo required</Text>
          <TouchableOpacity style={styles.attachPhotoButton} onPress={handleCameraCapture} disabled={isWorkdayLoading}>
            <Icon name="camera" type="ionicon" color={WHITE} size={moderateScale(20)} />
            <Text style={styles.attachPhotoButtonText}>Capture Photo</Text>
          </TouchableOpacity>
          {notifyPhoto && (
            <View style={styles.photoContainer}>
              <Image source={{ uri: notifyPhoto }} style={styles.photoThumbnail} />
              <TouchableOpacity style={styles.removePhotoButton} onPress={() => setNotifyPhoto(null)}>
                <Icon name="close-circle" type="ionicon" color="#F44336" size={moderateScale(20)} />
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

                    {/* Special Activity UIs - Reduced spacing */}
          <View style={styles.specialUIsContainer}>
            {renderWaitingUI()}
            {renderPauseUI()}
            {renderNotifyUI()}
          </View>

                            {/* GPS Tracking Button */}
                  <View style={styles.trackingButtonContainer}>
                    <TouchableOpacity
                      style={styles.trackingButton}
                      onPress={() => navigation.navigate('Tracking' as never)}
                    >
                      <Text style={styles.trackingButtonText}>📍 GPS Tracking</Text>
                    </TouchableOpacity>
                  </View>

          {/* Workday Summary */}
          {renderWorkdaySummary()}
        </ScrollView>
      )}
      
      {/* DEV-ONLY: Development diagnostics FAB */}
      <DevFAB screenName="MainAppScreen" />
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
    padding: horizontalScale(16),
    paddingBottom: verticalScale(30),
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
    padding: horizontalScale(16),
    marginBottom: verticalScale(15),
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
    fontSize: moderateScale(28),
    fontWeight: "bold",
    color: PRIMARY_ORANGE,
    textAlign: "center",
    marginBottom: verticalScale(15),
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
    marginBottom: verticalScale(8),
    gap: verticalScale(8),
  },
  specialUIsContainer: {
    marginTop: verticalScale(4),
  },
  activityButton: {
    width: (horizontalScale(350) - horizontalScale(60)) / 2,
    aspectRatio: 1,
    backgroundColor: PRIMARY_ORANGE,
    borderRadius: moderateScale(12),
    justifyContent: "center",
    alignItems: "center",
    marginBottom: verticalScale(6),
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
    borderWidth: 4,
    borderColor: "#00FF00",
    elevation: 8,
    shadowColor: "#00FF00",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.6,
    shadowRadius: 8,
    transform: [{ scale: 1.05 }],
  },
  selectedActivityButton: {
    borderWidth: 3,
    borderColor: "#FFD700",
    elevation: 6,
    shadowColor: "#FFD700",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.4,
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
    top: verticalScale(6),
    right: horizontalScale(6),
    backgroundColor: "#00FF00",
    borderRadius: moderateScale(8),
    padding: horizontalScale(2),
    elevation: 4,
    shadowColor: "#00FF00",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.8,
    shadowRadius: 4,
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
    padding: horizontalScale(12),
    marginTop: verticalScale(4),
    shadowColor: BLACK,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  specialActivityTitle: {
    fontSize: moderateScale(14),
    fontWeight: "600",
    color: DARK_GRAY,
    marginBottom: verticalScale(6),
    textAlign: "center",
  },
  specialActivitySubtitle: {
    fontSize: moderateScale(12),
    color: MEDIUM_GRAY,
    marginBottom: verticalScale(6),
    textAlign: "center",
  },
  reasonDisplay: {
    fontSize: moderateScale(13),
    color: DARK_GRAY,
    marginBottom: verticalScale(6),
    padding: horizontalScale(8),
    backgroundColor: LIGHT_GRAY,
    borderRadius: moderateScale(6),
  },
  reasonInput: {
    borderWidth: 1,
    borderColor: MEDIUM_GRAY,
    borderRadius: moderateScale(6),
    padding: horizontalScale(8),
    paddingVertical: verticalScale(6),
    fontSize: moderateScale(13),
    color: DARK_GRAY,
    backgroundColor: LIGHT_GRAY,
    marginBottom: verticalScale(6),
    textAlignVertical: 'top',
    minHeight: verticalScale(40),
  },
  reasonButtonsContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: horizontalScale(6),
  },
  reasonButton: {
    flex: 1,
    paddingVertical: verticalScale(8),
    borderRadius: moderateScale(6),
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
    fontSize: moderateScale(13),
    fontWeight: "600",
  },
  submitButtonText: {
    color: WHITE,
    fontSize: moderateScale(13),
    fontWeight: "600",
  },
  attachPhotoButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FF9800",
    paddingHorizontal: horizontalScale(16),
    paddingVertical: verticalScale(10),
    borderRadius: moderateScale(8),
    marginBottom: verticalScale(10),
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
  trackingButtonContainer: {
    marginTop: verticalScale(10),
    marginBottom: verticalScale(10),
  },
  trackingButton: {
    backgroundColor: PRIMARY_ORANGE,
    borderRadius: moderateScale(12),
    paddingVertical: verticalScale(12),
    paddingHorizontal: horizontalScale(20),
    alignItems: 'center',
    elevation: 3,
    shadowColor: PRIMARY_ORANGE,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  trackingButtonText: {
    fontSize: moderateScale(16),
    fontWeight: "600",
    color: WHITE,
  },
});

export default MainAppScreen;
