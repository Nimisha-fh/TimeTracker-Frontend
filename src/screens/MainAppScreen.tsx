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
import { validateAndConvertTimestamp, epochToBerlinDateTime, epochToBerlinTimeWithSeconds, formatDuration } from "@/utils/timeUtils";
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
import { getAdminService, AdminActivity } from "@/services/AdminService";
import { 
  getCurrentWorkday as getWorkdayState, 
  startWorkday as startWorkdayAction,
  endWorkday as endWorkdayAction
} from "@/store/slices/workdaySlice";
import { addNoticeInfo, clearNotices } from "@/store/slices/noticesSlice";
import { devReport } from "@/utils/devReport";
import { getUploadsService } from "@/services/Uploads";
import { getSharedTimerService } from "@/services/SharedTimer";
import { getNoticesService } from "@/services/notices";
import ActivityRequirementsModal from "@/components/ActivityRequirementsModal";
import { secureTokenStorage } from "@/utils/secureStorage";

// Global backup storage (survives component unmount/remount)
let globalActivitiesBackup: Record<string, ActivityState> = {};
let globalCurrentActivity: string | null = null;

interface MainAppScreenProps {
  navigation: any;
}

interface ActivityState {
  id: string | null;
  isActive: boolean;
  time: number; // seconds
  startTime: number | null; // epoch ms
  isSelected: boolean;
  requiresReason?: boolean;
  requiresImage?: boolean;
  imageUri?: string | null;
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
  
  // Helper to get workday date in YYYY-MM-DD format (Berlin timezone)
  const getWorkdayDate = (): string | undefined => {
    if (!currentWorkday?.start_ts) return undefined;
    const date = new Date(currentWorkday.start_ts);
    // Format as YYYY-MM-DD in Berlin timezone
    return date.toISOString().split('T')[0];
  };

  React.useEffect(() => {
    if (__DEV__) {
      console.log(`🔍 [BOOT] authReady=${authReady}, isAuthenticated=${isAuthenticated}, user=${!!user}, workdayId=${!!workdayId}`);
      if (!authReady) console.log(`🔍 [MainAppScreen] Skipping API calls until authReady=true`);
    }
  }, [authReady, isAuthenticated, user, workdayId]);


  // Restore activities from AsyncStorage on mount (for camera-induced app reload)
  React.useEffect(() => {
    const restoreFromStorage = async () => {
      try {
        const backup = await secureTokenStorage.getItem('activities_backup');
        if (backup) {
          const parsed = JSON.parse(backup);
          const timeSinceBackup = Date.now() - (parsed.timestamp || 0);
          
          // Only restore if backup is less than 2 minutes old (camera scenario)
          if (timeSinceBackup < 120000) {
            globalActivitiesBackup = parsed.activities || {};
            globalCurrentActivity = parsed.currentActivity || null;
            console.log('💾 [RESTORE] Restored from AsyncStorage:', {
              activities: Object.keys(globalActivitiesBackup).filter(k => globalActivitiesBackup[k]?.isActive),
              currentActivity: globalCurrentActivity,
              age: `${Math.floor(timeSinceBackup / 1000)}s ago`,
            });
          } else {
            console.log('💾 [RESTORE] Backup too old, ignoring');
          }
        }
      } catch (error) {
        console.error('Failed to restore activities from storage:', error);
      }
    };
    
    restoreFromStorage();
  }, []);

  // Load admin activities when component mounts
  React.useEffect(() => {
    if (authReady && isAuthenticated) {
      loadAdminActivities();
    }
  }, [authReady, isAuthenticated]);

  // Sync activity state when workday is active
  React.useEffect(() => {
    if (workdayId && isWorkdayActive) {
      // Sync activity state after a short delay to ensure admin activities are loaded
      const timer = setTimeout(() => {
        syncActivityState();
      }, 1000);
      
      return () => clearTimeout(timer);
    }
  }, [workdayId, isWorkdayActive]);

  const [currentActivity, setCurrentActivity] = useState<string | null>(globalCurrentActivity); // Restore from global
  const [adminActivities, setAdminActivities] = useState<AdminActivity[]>([]);
  const [isLoadingAdminActivities, setIsLoadingAdminActivities] = useState(true);
  const [activities, setActivities] = useState<Record<string, ActivityState>>({});
  const [activityTimerKey, setActivityTimerKey] = useState(0); // Force timer component remount
  const [forceRenderKey, setForceRenderKey] = useState(0); // Force entire UI refresh without affecting timers


  const [pendingSelection, setPendingSelection] = useState<string | null>(null);
  const [pendingReason, setPendingReason] = useState<string>("");
  const [pendingPhoto, setPendingPhoto] = useState<string | null>(null);
  const [requirementsModalVisible, setRequirementsModalVisible] = useState(false);
  const [selectedActivityForRequirements, setSelectedActivityForRequirements] = useState<string>("");
  const userInteractingRef = useRef<boolean>(false);



  const [isLoading, setIsLoading] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const [previousActivityEndTs, setPreviousActivityEndTs] = useState<number | null>(null);
  const [firstActivityStartTs, setFirstActivityStartTs] = useState<number | null>(null);
  const [lastActivityEndTs, setLastActivityEndTs] = useState<number | null>(null);
  const isWorkdayLoading = isLoading || workdayLoading;

  // Comment overlay state (inline, no navigation)
  const [showCommentOverlay, setShowCommentOverlay] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [commentClickTimestamp, setCommentClickTimestamp] = useState<number | null>(null);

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
  const activitiesLoadedRef = useRef<boolean>(false);

  // Load admin activities
  const loadAdminActivities = async () => {
    // Skip if already loaded (prevents re-initialization during camera/focus changes)
    if (activitiesLoadedRef.current && Object.keys(activities).length > 0) {
      if (__DEV__) {
        console.log('🔍 [DEV] Skipping loadAdminActivities - already loaded and state exists');
      }
      return;
    }
    try {
      const adminService = getAdminService();
      const response = await adminService.getAvailableActivities();
      
      if (response.success && response.data && response.data.activities) {
        setAdminActivities(response.data.activities);
        
        // DON'T reset activities if API returns empty (can happen during focus changes)
        if (response.data.activities.length === 0 && Object.keys(activities).length > 0) {
          if (__DEV__) {
            console.log('🔍 [DEV] Skipping activities reset - API returned empty but we have existing activities');
          }
          return;
        }
        
        // Initialize activities state PRESERVING existing runtime state
        setActivities(prev => {
          // If prev is empty but we have a backup (component remounted), use backup
          const sourceState = Object.keys(prev).length > 0 ? prev : globalActivitiesBackup;
          
          const initialActivities: Record<string, ActivityState> = {};
          response.data.activities.forEach(activity => {
            const existing = sourceState[activity.name]; // Use current or backup state
            
            // Calculate current time if activity is active (fixes timer after app reload)
            let currentTime = existing?.time || 0;
            if (existing?.isActive && existing?.startTime) {
              const elapsed = Math.floor((Date.now() - existing.startTime) / 1000);
              currentTime = Math.max(0, elapsed);
              console.log(`⏱️ [RESTORE] Calculated time for ${activity.name}: ${currentTime}s (was ${existing.time}s)`);
            }
            
            initialActivities[activity.name] = {
              id: existing?.id || null,
              isActive: existing?.isActive || false, // Preserve isActive state
              time: currentTime, // Use calculated time to fix timer after reload
              startTime: existing?.startTime || null, // Preserve start time
              isSelected: existing?.isSelected || false, // Preserve selection
              requiresReason: activity.requires_reason,
              requiresImage: activity.requires_photo,
              imageUri: existing?.imageUri || null,
            };
          });
          
          if (__DEV__) {
            console.log(`🔍 [DEV] Loaded ${response.data.activities.length} admin activities:`, response.data.activities);
            const prevActive = Object.keys(prev).filter(k => prev[k]?.isActive);
            const backupActive = Object.keys(globalActivitiesBackup).filter(k => globalActivitiesBackup[k]?.isActive);
            console.log(`🔍 [DEV] Preserving state - prev active: [${prevActive}], GLOBAL backup active: [${backupActive}]`);
            console.log(`🔍 [DEV] Initialized activities state:`, initialActivities);
          }
          
          activitiesLoadedRef.current = true; // Mark as loaded
          
          // Restore currentActivity if component was remounted
          if (globalCurrentActivity && !currentActivity) {
            const restoredActivity = Object.keys(globalActivitiesBackup).find(k => globalActivitiesBackup[k]?.isActive);
            if (restoredActivity) {
              console.log('💾 [RESTORE] Restoring currentActivity from global:', restoredActivity);
              setCurrentActivity(restoredActivity);
            }
          }
          
          return initialActivities;
        });
        
        // Check specifically for call activity
        if (__DEV__) {
          const callActivity = response.data.activities.find(a => a.name === "call");
          if (callActivity) {
            console.log(`🔍 [DEV] Call activity found:`, callActivity);
          } else {
            console.log(`🔍 [DEV] Call activity NOT found in API response`);
          }
        }
      } else {
        // Use fallback activities if no admin activities available
        console.log('No admin activities available, using fallback');
        const fallbackActivities: AdminActivity[] = [
          {
            id: "1",
            name: "Assembly",
            type: "assembly",
            is_active: true,
            requires_reason: false,
            requires_photo: false,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
          {
            id: "2",
            name: "Quality Check",
            type: "quality_task",
            is_active: true,
            requires_reason: true,
            requires_photo: false,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
          {
            id: "3",
            name: "Machine Setup",
            type: "notify",
            is_active: true,
            requires_reason: false,
            requires_photo: true,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
          {
            id: "4",
            name: "Complex Task",
            type: "assembly",
            is_active: true,
            requires_reason: true,
            requires_photo: true,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
        ];
        setAdminActivities(fallbackActivities);
        
        // Initialize activities state with fallback activities
        const initialActivities: Record<string, ActivityState> = {};
        fallbackActivities.forEach(activity => {
          initialActivities[activity.name] = {
            id: null,
            isActive: false,
            time: activities[activity.name]?.time || 0, // Preserve existing timer
            startTime: null,
            isSelected: false,
            requiresReason: activity.requires_reason,
            requiresImage: activity.requires_photo,
            imageUri: null,
          };
        });
        
        setActivities(initialActivities);
        
        if (__DEV__) {
          console.log(`🔍 [DEV] Using fallback activities:`, fallbackActivities);
          console.log(`🔍 [DEV] Initialized fallback activities state:`, initialActivities);
        }
      }
    } catch (error) {
      console.error('Error loading admin activities:', error);
      // Use fallback activities on error
      const fallbackActivities: AdminActivity[] = [
        {
          id: "1",
          name: "Assembly",
          type: "assembly",
          is_active: true,
          requires_reason: false,
          requires_photo: false,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        {
          id: "2",
          name: "Quality Check",
          type: "quality_task",
          is_active: true,
          requires_reason: true,
          requires_photo: false,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        {
          id: "3",
          name: "Machine Setup",
          type: "notify",
          is_active: true,
          requires_reason: false,
          requires_photo: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        {
          id: "4",
          name: "Complex Task",
          type: "assembly",
          is_active: true,
          requires_reason: true,
          requires_photo: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ];
      setAdminActivities(fallbackActivities);
      
      // Initialize activities state with fallback activities
      const initialActivities: Record<string, ActivityState> = {};
      fallbackActivities.forEach(activity => {
        initialActivities[activity.name] = {
          id: null,
          isActive: false,
          time: activities[activity.name]?.time || 0, // Preserve existing timer
          startTime: null,
          isSelected: false,
          requiresReason: activity.requires_reason,
          requiresImage: activity.requires_photo,
          imageUri: null,
        };
      });
      
      setActivities(initialActivities);
      
      if (__DEV__) {
        console.log(`🔍 [DEV] Using error fallback activities:`, fallbackActivities);
        console.log(`🔍 [DEV] Initialized error fallback activities state:`, initialActivities);
      }
    } finally {
      setIsLoadingAdminActivities(false);
    }
  };


  // Get activity type mapping dynamically from admin activities
  const getActivityTypeMapping = (): Record<string, string> => {
    const mapping: Record<string, string> = {};
    adminActivities.forEach(activity => {
      // Use the exact type from backend response
      mapping[activity.name] = activity.type;
    });
    
    if (__DEV__) {
      console.log("🔍 [DEV] Activity type mapping created:", mapping);
      console.log("🔍 [DEV] Admin activities from /health/activities-available:", adminActivities.map(a => ({ name: a.name, type: a.type })));
    }
    
    return mapping;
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

  // Upload helper that returns image id for notice creation
  const uploadPhotoForNotice = async (uri: string, asset?: any): Promise<{ imageId: string; photoUrl: string } | null> => {
    try {
      // Create file object - match exact format from ActivityRequirementsModal
      const file = {
        uri,
        name: `photo_${Date.now()}.jpg`,
        type: 'image/jpeg'
      } as any;
      
      console.log('[UPLOAD] File object being sent:', file);
      
      const uploadsService = getUploadsService();
      const response = await uploadsService.uploadPhoto(file, 'notify', workdayId || undefined);
      if (response.success && response.data) {
        // Support both snake_case and camelCase
        const imageId = response.data.id || response.data.image_id;
        const photoUrl = response.data.photoUrl || response.data.photo_url;
        if (!imageId || !photoUrl) return null;
        return { imageId, photoUrl };
      }
      return null;
    } catch (e) {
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
            dispatch(getWorkdayState()).catch((e) => {
              // Silently ignore 401 on background refresh; token may have expired
              if (e?.status === 401) {
                if (__DEV__) console.log('🔍 [DEV] Workday refresh 401 (token expired), ignoring');
                return;
              }
              if (__DEV__) console.warn('rehydrate err', e);
            });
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
      if (user) dispatch(getWorkdayState()).catch((e) => {
        // Silently ignore 401 on background refresh
        if (e?.status === 401) {
          if (__DEV__) console.log('🔍 [DEV] Workday refresh 401 (token expired), ignoring');
          return;
        }
        if (__DEV__) console.warn('rehydrate err', e);
      });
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

  // Backup activities state and currentActivity whenever they change (survives component unmount AND app reload)
  useEffect(() => {
    if (Object.keys(activities).length > 0) {
      globalActivitiesBackup = activities; // Save to global variable
      globalCurrentActivity = currentActivity; // Save current activity
      
      // ALSO save to AsyncStorage to survive app reload (when Android kills app for camera)
      secureTokenStorage.setItem('activities_backup', JSON.stringify({
        activities,
        currentActivity,
        timestamp: Date.now(),
      })).catch(err => console.error('Failed to backup activities to storage:', err));
      
      if (__DEV__) {
        const activeOnes = Object.keys(activities).filter(k => activities[k]?.isActive);
        if (activeOnes.length > 0) {
          console.log('💾 [BACKUP] Saved to GLOBAL + AsyncStorage - activities:', activeOnes.map(k => `${k}(active, ${activities[k].time}s)`), 'currentActivity:', currentActivity);
        }
      }
    }
  }, [activities, currentActivity]);

  useEffect(() => {
    if (activityTimerRef.current) {
      clearInterval(activityTimerRef.current);
      activityTimerRef.current = null;
    }
    
    const hasActiveActivity = Object.values(activities).some(activity => activity && activity.isActive);
    console.log('🔍 Activity timer useEffect - hasActiveActivity:', hasActiveActivity, {
      activities: Object.keys(activities).map(key => ({
        name: key,
        isActive: activities[key]?.isActive,
        isSelected: activities[key]?.isSelected,
        startTime: activities[key]?.startTime,
        id: activities[key]?.id
      })),
      currentActivity: currentActivity
    });
    
    if (hasActiveActivity) {
      console.log('⏱️ Starting activity timer for active activities');
      activityTimerRef.current = setInterval(() => {
        const now = Date.now();
        setActivities(prev => {
          const updated = { ...prev };
          let hasChanges = false;
          Object.keys(updated).forEach(activityName => {
            const activity = updated[activityName];
            if (activity && activity.isActive && activity.startTime !== null && Number.isFinite(activity.startTime)) {
              const elapsed = Math.floor((now - activity.startTime) / 1000);
              if (Number.isFinite(elapsed) && elapsed >= 0 && elapsed !== activity.time) {
                console.log(`⏱️ Updating timer for ${activityName}:`, {
                  now: now,
                  startTime: activity.startTime,
                  startTimeDate: new Date(activity.startTime).toISOString(),
                  elapsed_seconds: elapsed,
                  current_time: new Date().toISOString(),
                  difference_hours: (now - activity.startTime) / (1000 * 60 * 60)
                });
                updated[activityName] = { ...activity, time: elapsed };
                hasChanges = true;
              }
            }
          });
          return hasChanges ? updated : prev;
        });
      }, 1000);
    } else {
      console.log('⏱️ No active activities, timer not started');
    }
    
    return () => {
      if (activityTimerRef.current) {
        console.log('⏱️ Cleaning up activity timer');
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
    } catch (error: any) {
      // Silently ignore 401 errors (token expired during background sync)
      if (error?.status === 401) {
        if (__DEV__) console.log('🔍 [DEV] Workday init 401 (token expired), ignoring');
      } else {
        if (__DEV__) console.error('🔍 [DEV] Error initializing workday status:', error);
      }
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
            console.log('🔄 restoreCurrentActivity: active activity restored from backend');
            console.log('🔍 Restored activity:', {
              name: activityName,
              id: activity.id,
              type: activity.type,
              start_ts: activity.start_ts,
              status: activity.status
            });
            
            setActivities(prev => ({
              ...prev,
              [activityName]: {
                ...(prev[activityName] || {}),
                id: activity.id,
                isActive: true,
                startTime: validatedStartTime,
              }
            }));
            setCurrentActivity(activityName);
            // Store activity reason if available
            if (activity.reason) {
              setPendingReason(activity.reason);
            }
          }
        }
      }
    } catch (error: any) {
      if (error?.response?.status === 401) {
        // Don't reset local state if we already have an active activity
        if (currentActivity && activities[currentActivity]?.isActive) {
          console.log('🔄 restoreCurrentActivity: keeping locally active activity despite 401');
          if (__DEV__) console.log('🔍 [DEV] 401 error but keeping locally active activity:', currentActivity);
        } else {
        if (__DEV__) console.log('🔍 [DEV] 401 error on getCurrentActivity - no active activity found (expected)');
        }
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
      await dispatch(getWorkdayState()).unwrap().catch((e) => {
        // Ignore 401 on pre-check; proceed to start if no active workday
        if (e?.status === 401) {
          if (__DEV__) console.log('🔍 [DEV] Workday pre-check 401, proceeding');
          return;
        }
        throw e;
      });
      if (currentWorkday && isWorkdayActive) {
        Alert.alert("Workday Already Started", "Your workday is already active and running!");
        return;
      }
      newlyStartedWorkdayRef.current = 'NEW_WORKDAY_STARTING';
      const startTime = Date.now();
      
      // Clear old notices from previous sessions
      dispatch(clearNotices());
      console.log('🗑️ [WORKDAY START] Cleared old notices from Redux');
      
      try {
        await dispatch(startWorkdayAction({ 
          start_ts: startTime, 
          tz: "Europe/Berlin",
          first_activity_start_ts: undefined // Will be updated when first activity starts
        })).unwrap();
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
      // End current activity if any
      if (currentActivity) {
        await endCurrentActivity();
        // Small delay to ensure state is updated
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      
      const endTime = Date.now();
      
      // Try to get last activity end time from multiple sources
      let finalLastActivityEndTs: number | undefined = undefined;
      
      // 1. First try: Use state variable if set
      if (lastActivityEndTs) {
        finalLastActivityEndTs = lastActivityEndTs;
      } else {
        // 2. Fallback: Get from activities list (find the activity with the latest end_ts)
        const allActivities = Object.values(activities);
        const activitiesWithEndTimes = allActivities.filter(a => a.id && a.startTime);
        
        if (activitiesWithEndTimes.length > 0) {
          // Fetch activities from backend to get accurate end_ts
          // Use getLogsByDate which returns DayLogsResponse with end_ts
          try {
            const today = new Date().toISOString().split('T')[0];
            const logsResponse = await activityLogsService.getLogsByDate(today, 'Europe/Berlin');
            
            if (logsResponse.activities && logsResponse.activities.length > 0) {
              // Find the activity with the latest end_ts
              const sortedActivities = [...logsResponse.activities]
                .filter(a => a.end_ts !== null)
                .sort((a, b) => (b.end_ts || 0) - (a.end_ts || 0));
              
              if (sortedActivities.length > 0 && sortedActivities[0].end_ts) {
                finalLastActivityEndTs = sortedActivities[0].end_ts;
                console.log('🔍 [BUFFER DEBUG] Got last activity end_ts from backend:', 
                  finalLastActivityEndTs, new Date(finalLastActivityEndTs).toISOString());
              }
            }
          } catch (fetchError) {
            console.warn('⚠️ Could not fetch activities to get last end_ts:', fetchError);
          }
        }
      }
      
      // Debug logging for buffer time calculation
      if (__DEV__) {
        console.log('🔍 [BUFFER DEBUG] Ending workday:');
        console.log('  - endTime (workday end):', endTime, new Date(endTime).toISOString());
        console.log('  - lastActivityEndTs (state):', lastActivityEndTs, lastActivityEndTs ? new Date(lastActivityEndTs).toISOString() : 'null');
        console.log('  - finalLastActivityEndTs (will send):', finalLastActivityEndTs, finalLastActivityEndTs ? new Date(finalLastActivityEndTs).toISOString() : 'undefined');
        if (finalLastActivityEndTs && finalLastActivityEndTs < endTime) {
          const bufferSeconds = Math.floor((endTime - finalLastActivityEndTs) / 1000);
          console.log('  - Expected end_of_day buffer:', bufferSeconds, 'seconds');
        } else if (!finalLastActivityEndTs) {
          console.warn('  - ⚠️ WARNING: No last activity end time found! Will use workday end time.');
        } else {
          console.warn('  - ⚠️ WARNING: Last activity end time >= workday end time! Something is wrong.');
        }
      }
      
      // Only send last_activity_end_ts if it's different from end_ts and valid
      const lastActivityEndTsToSend = finalLastActivityEndTs && finalLastActivityEndTs < endTime 
        ? finalLastActivityEndTs 
        : undefined;
      
      const result = await dispatch(endWorkdayAction({
        workday_id: workdayId,
        end_ts: endTime,
        tz: "Europe/Berlin",
        last_activity_end_ts: lastActivityEndTsToSend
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
          updated[key] = { 
            id: null, 
            isActive: false, 
            time: 0, 
            startTime: null, 
            isSelected: false,
            requiresReason: prev[key]?.requiresReason,  // Preserve requirement settings
            requiresImage: prev[key]?.requiresImage     // Preserve requirement settings
          };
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
    if (!activity || !activity.isActive || !activity.id) return true;

    try {
      const endTime = Date.now();
      let reason: string | undefined;
      let photo: string | undefined;

      // Get reason and photo from current activity state if available
      const currentActivityState = activities[currentActivity];
      if (currentActivityState?.requiresReason && pendingReason) {
        reason = pendingReason;
      }
      if (currentActivityState?.requiresImage && pendingPhoto) {
        photo = pendingPhoto;
      }

      // Check if activity ID is a temporary ID (starts with "temp_" or "local_")
      let activityIdToUse = activity.id;
      if (activityIdToUse.startsWith('temp_') || activityIdToUse.startsWith('local_')) {
        // Temporary ID - fetch current activity from backend to get real ID
        if (__DEV__) {
          console.warn(`⚠️ [DEV] Activity has temporary ID: ${activityIdToUse}, fetching real ID from backend...`);
        }
        
        try {
          const activitiesService = getActivitiesService();
          if (workdayId) {
            const currentActivityResponse = await activitiesService.getCurrentActivity(workdayId);
            if (currentActivityResponse.success && currentActivityResponse.data?.activity?.id) {
              activityIdToUse = currentActivityResponse.data.activity.id;
              // Update activity state with real ID
              setActivities(prev => ({
                ...prev,
                [currentActivity]: {
                  ...(prev[currentActivity] || {}),
                  id: activityIdToUse
                }
              }));
              if (__DEV__) {
                console.log(`✅ [DEV] Got real activity ID from backend: ${activityIdToUse}`);
              }
            } else {
              throw new Error('Could not fetch current activity from backend');
            }
          } else {
            throw new Error('No workday ID available');
          }
        } catch (fetchError) {
          if (__DEV__) {
            console.error(`❌ [DEV] Failed to fetch real activity ID:`, fetchError);
          }
          showToast("Cannot end activity - invalid activity ID");
          return false;
        }
      }

      if (__DEV__) {
        console.log(`🔍 [DEV] Ending activity: ${currentActivity}, id: ${activityIdToUse}, endTime: ${endTime}`);
      }

      const activitiesService = getActivitiesService();
      const response = await activitiesService.endActivity(activityIdToUse, endTime, reason, photo);
      const isSuccess = response.success || response.status === 200;

      if (__DEV__) {
        console.log(`🔍 [DEV] End activity response:`, response);
      }
        
      if (isSuccess) {
        // Store the end timestamp for the next activity
        setPreviousActivityEndTs(endTime);
        // Store as last activity end timestamp for workday end
        setLastActivityEndTs(endTime);
        // Update activity state to inactive
        setActivities(prev => ({
          ...prev,
          [currentActivity]: { 
            ...(prev[currentActivity] || {}), 
            isActive: false, 
            isSelected: false 
          }
        }));

        // Clear any pending data
        setPendingReason("");
        setPendingPhoto(null);
        setCurrentActivity(null);
        
        if (__DEV__) {
          console.log(`🔍 [DEV] Successfully ended activity: ${currentActivity}`);
        }
        
        showToast(`${currentActivity} ended`);
        return true;
      } else {
        if (__DEV__) {
          console.error(`🔍 [DEV] Failed to end activity:`, response);
        }
        showToast("Failed to end activity - server error");
        return false;
      }
    } catch (error: any) {
      if (__DEV__) {
        console.error(`🔍 [DEV] Error ending activity:`, error);
      }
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

  const syncActivityState = async () => {
    try {
      if (!workdayId) return;
      
      const activitiesService = getActivitiesService();
      const response = await activitiesService.getCurrentActivity(workdayId);
      
      if (response.success && response.data?.activity) {
        const activeActivity = response.data.activity;
        const activityName = Object.keys(activities).find(name => 
          activities[name].id === activeActivity.id
        );
        
        if (activityName) {
          setCurrentActivity(activityName);
          setActivities(prev => ({
            ...prev,
            [activityName]: {
              ...prev[activityName],
              isActive: true,
              id: activeActivity.id,
              // Only update startTime if we don't have a local timer running
              startTime: prev[activityName]?.startTime || activeActivity.start_ts
            }
          }));
          
          if (__DEV__) {
            console.log(`🔍 [DEV] Synced active activity: ${activityName}`);
          }
        }
      } else {
        // No active activity
        setCurrentActivity(null);
        setActivities(prev => {
          const updated = { ...prev };
          Object.keys(updated).forEach(key => {
            updated[key] = { ...updated[key], isActive: false };
          });
          return updated;
        });
        
        if (__DEV__) {
          console.log(`🔍 [DEV] No active activity found`);
        }
      }
    } catch (error) {
      if (__DEV__) {
        console.error(`🔍 [DEV] Error syncing activity state:`, error);
      }
    }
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
      
      if (!targetActivityState) {
        Alert.alert("Error", `Activity "${activity}" not found`);
        return;
      }

      if (targetActivityState.isActive) {
        await endCurrentActivity();
            return;
          }

      // FIRST: End any currently active activity before starting new one
      if (currentActivity && activities[currentActivity] && activities[currentActivity].isActive) {
        if (__DEV__) {
          console.log(`🔍 [DEV] Ending current activity: ${currentActivity} before starting: ${activity}`);
        }
        
        
        const endResult = await endCurrentActivity();
        if (!endResult) {
          showToast("Couldn't sync end, will retry. Proceeding with new activity.");
          setActivities(prev => {
            const updated = { ...prev };
            if (currentActivity) {
              updated[currentActivity] = { ...(prev[currentActivity] || {}), isActive: false };
            }
            return updated;
          });
        }
        
        // Add a small delay to ensure backend is ready for new activity
        await new Promise(resolve => setTimeout(resolve, 500));
        
        if (__DEV__) {
          console.log(`🔍 [DEV] Previous activity ended, ready to start: ${activity}`);
        }
      }

      // Check if activity requires reason or photo based on admin settings
      if (__DEV__) {
        console.log(`🔍 [DEV] Checking requirements for ${activity}:`, {
          requiresReason: targetActivityState.requiresReason,
          requiresImage: targetActivityState.requiresImage,
          fullState: targetActivityState,
          allActivities: activities
        });
      }
      
      // Check if activity requires reason or photo
      const needsReason = targetActivityState.requiresReason;
      const needsPhoto = targetActivityState.requiresImage;
      
      if (__DEV__) {
        console.log(`🔍 [DEV] Activity requirements check for ${activity}:`, {
          needsReason,
          needsPhoto,
          targetActivityState,
          allActivities: activities,
          activityName: activity,
          foundActivity: !!targetActivityState,
          requiresReasonValue: targetActivityState?.requiresReason,
          requiresImageValue: targetActivityState?.requiresImage
        });
      }
      
      if (needsReason || needsPhoto) {
        setSelectedActivityForRequirements(activity);
        setRequirementsModalVisible(true);
        return;
      }


          setIsLoading(true);
      try {


        const startTime = Date.now();
          let reason: string | undefined;
          let photoUrl: string | undefined;

        // Get reason and photo from activity requirements if needed
        const activityState = activities[activity];
        if (activityState?.requiresReason && pendingReason) {
          reason = pendingReason;
        }
        if (activityState?.requiresImage && pendingPhoto) {
          photoUrl = pendingPhoto;
          }

          const activitiesService = getActivitiesService();
        const activityTypeMapping = getActivityTypeMapping();
        const activityType = activityTypeMapping[activity as keyof typeof activityTypeMapping] || activity.toLowerCase().replace(/\s+/g, '_');
        
        if (__DEV__) {
          console.log(`🔍 [DEV] Starting activity: ${activity}, type: ${activityType}, workdayId: ${workdayId}`);
        }
        
          let response;
          try {
            response = await activitiesService.startActivity(
              workdayId,
              activityType,
              startTime,
              reason,
              photoUrl,
              previousActivityEndTs || undefined
            );
          } catch (apiError) {
            if (__DEV__) {
              console.log(`🔍 [DEV] API call failed, starting activity locally:`, apiError);
            }
            // If API fails, start locally
            response = { success: false, error: "API unavailable" };
          }

        if (__DEV__) {
          console.log(`🔍 [DEV] Start activity response:`, response);
        }

        if (response.success || response.status === 200) {
          const startedActivity = response.data?.activity;
          
          if (__DEV__) {
            console.log(`🔍 [DEV] Activity start response:`, {
              success: response.success,
              status: response.status,
              activity: startedActivity,
              activity_id: startedActivity?.id,
              activity_id_type: typeof startedActivity?.id,
            });
          }
          
          // Store first activity start timestamp if this is the first activity
          if (!firstActivityStartTs) {
            setFirstActivityStartTs(startTime);
          }
          
          // Update activity state to active
          // IMPORTANT: Only use temp ID if backend didn't return an ID
          const activityId = startedActivity?.id || (startedActivity as any)?.activity_id;
          if (!activityId && __DEV__) {
            console.warn(`⚠️ [DEV] Backend did not return activity ID! Response:`, response);
          }
          
              setActivities(prev => ({
                ...prev,
                [activity]: {
              ...(prev[activity] || {}), 
              isActive: true, 
              isSelected: true,
              id: activityId || `temp_${Date.now()}`, // Use real database ID from response
              startTime: startedActivity?.start_ts || startTime
                }
              }));
          
          // Set as current activity
          setCurrentActivity(activity);
          
          // Clear any pending selections
          setPendingSelection(null);
          setPendingReason("");
          setPendingPhoto(null);
          userInteractingRef.current = false;
          
          if (__DEV__) {
            console.log(`🔍 [DEV] Successfully started activity: ${activity}`);
          }
          
          showToast(`${activity} activity started`);
          } else {
          if (__DEV__) {
            console.error(`🔍 [DEV] Failed to start activity via API:`, response);
            console.log(`🔍 [DEV] Backend not ready, starting activity locally for testing`);
          }
          
          // Fallback: Start activity locally when backend is not ready
          const localActivityId = `local_${Date.now()}`;
          const localStartTime = Date.now();
          
          setActivities(prev => ({
            ...prev,
            [activity]: { 
              ...(prev[activity] || {}), 
              isActive: true, 
              isSelected: true,
              id: localActivityId,
              startTime: localStartTime
            }
          }));
          setCurrentActivity(activity);
          showToast(`${activity} activity started (local mode)`);
          
          // Clear any pending selections
          setPendingSelection(null);
          setPendingReason("");
          setPendingPhoto(null);
          userInteractingRef.current = false;
        }
      } finally {
        setIsLoading(false);
          }
        } catch (error: any) {
      if (__DEV__) {
        console.error(`🔍 [DEV] Error in handleActivityPress:`, error);
      }
      showToast("An error occurred. Please try again.");
      setIsLoading(false);
    }
  };


  const handleAutoStartSuccess = (activityData: any, activityName: string) => {
    console.log('🎯 handleAutoStartSuccess FUNCTION CALLED!');
    console.log('📤 Photo uploaded and activity started → updating state and timer');
    console.log('🔍 Auto-start activity data:', activityData);
    console.log('🔍 Activity name received:', activityName);
    console.log('🔍 Available activities in state:', Object.keys(activities));
    console.log('🔍 Activity state for this name:', activities[activityName]);
    
    // Handle new backend API format: start_ts (epoch milliseconds)
    const activityId = activityData.activity_id || activityData.id;
    const startTs = activityData.start_ts; // New API format - epoch milliseconds
    
    console.log('🔍 Backend timestamp data (NEW API):', {
      activityId,
      startTs,
      startTsType: typeof startTs,
      fullActivityData: activityData
    });
    
    // IMPORTANT: Use +2h adjusted backend timestamp ONLY for auto-start activities
    // Add 2 hours to backend timestamp to make it Berlin time for duration calculation
    let startTimestamp;
    if (typeof startTs === 'number' && Number.isFinite(startTs)) {
      // This is an auto-start activity, so add 2 hours for Berlin time conversion
      startTimestamp = startTs + (2 * 60 * 60 * 1000); // Backend timestamp + 2 hours for auto-start activities only
    } else {
      // Fallback to current time if start_ts is invalid
      console.warn('⚠️ Invalid start_ts from backend, using current time');
      startTimestamp = Date.now();
    }
    
    console.log('🔍 Final startTimestamp for timer (AUTO-START +2h ADJUSTMENT):', {
      originalBackendTs: startTs,
      adjustedTimestamp: startTimestamp,
      adjustment: '+2 hours (auto-start only)',
      isValid: Number.isFinite(startTimestamp),
      date: new Date(startTimestamp).toISOString(),
      localTime: new Date(startTimestamp).toLocaleString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }),
      currentTime: new Date().toLocaleString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }),
      source: 'photo-auto-start-backend-with-2h-adjustment' // Auto-start activities get +2h adjustment
    });
    
    // Update activity state
    setActivities(prev => {
      const updated = {
        ...prev,
        [activityName]: {
          ...prev[activityName],
          isActive: true,
          id: activityId,
          startTime: startTimestamp,
          isSelected: true,
          time: 0, // Initialize timer to 0
        }
      };
      
      const startTime = updated[activityName].startTime;
      console.log('🔍 Updated activity state - TIMER SHOULD START:', {
        activityName,
        isActive: updated[activityName].isActive,
        startTime: startTime,
        startTimeDate: startTime ? new Date(startTime).toISOString() : 'null',
        startTimeBerlin: startTime ? new Date(startTime).toLocaleString('en-US', { timeZone: 'Europe/Berlin' }) : 'null',
        time: updated[activityName].time,
        currentTime: Date.now(),
        currentDate: new Date().toISOString(),
        difference_ms: startTime ? Date.now() - startTime : 'null',
        expectedElapsed: startTime ? Math.floor((Date.now() - startTime) / 1000) : 'null'
      });
      
      return updated;
    });
    
    // Set as current activity
    setCurrentActivity(activityName);
    
    console.log('🔍 Auto-start state update complete:', {
      activityName,
      setCurrentActivityCalled: true,
      activityState: {
        isActive: true,
        isSelected: true,
        startTime: startTimestamp,
        id: activityId
      },
      currentActivities: Object.keys(activities).map(key => ({
        name: key,
        isActive: activities[key]?.isActive,
        isSelected: activities[key]?.isSelected
      }))
    });
    
    console.log('⏱️ Activity timer should start automatically via useEffect');
    showToast('✅ Activity started automatically after photo upload');
  };

  const handleRequirementsComplete = async (reason?: string, photoUri?: string) => {
    console.log('📋 Requirements completed:', {
      activity: selectedActivityForRequirements,
      reason: reason || 'none',
      photoUri: photoUri || 'none',
      workdayId,
      isWorkdayActive
    });

    if (!selectedActivityForRequirements) {
      console.error('❌ No selected activity for requirements');
      return;
    }

    setPendingReason(reason || "");
    setPendingPhoto(photoUri || null);
    setRequirementsModalVisible(false);

    // Add a small delay to ensure modal closes before starting activity
    setTimeout(async () => {
      console.log('🚀 Starting activity with requirements...');
      
      try {
        await startActivityWithRequirements(selectedActivityForRequirements, reason, photoUri);
        console.log('✅ Activity start completed successfully');
      } catch (error) {
        console.error('❌ Error in handleRequirementsComplete:', error);
        showToast("Failed to start activity. Please try again.");
      }
    }, 100); // Small delay to ensure modal closes
  };

  const startActivityWithRequirements = async (activity: string, reason?: string, photoUri?: string) => {
    console.log('🚀 Starting activity with requirements:', {
      activity,
      reason: reason || 'none',
      photoUri: photoUri || 'none',
      workdayId,
      isWorkdayActive
    });

    if (isLoading) {
      console.log('⏳ Already loading, skipping activity start');
      return;
    }

    if (!workdayId || !isWorkdayActive) {
      console.log('⚠️ Workday not active, attempting to start workday...');
      
      // Try to start workday automatically
      try {
        await startWorkday();
        console.log('✅ Workday started successfully, retrying activity start');
        // Retry the activity start after workday is started
        setTimeout(() => {
          startActivityWithRequirements(activity, reason, photoUri);
        }, 1000);
        return;
      } catch (workdayError) {
        console.error('❌ Failed to start workday:', workdayError);
        Alert.alert("Error", "Please start a workday first");
        return;
      }
    }

    const targetActivityState = activities[activity];
    if (!targetActivityState) {
      if (__DEV__) {
        console.log(`🔍 [DEV] Activity state not found for ${activity}`);
        console.log(`🔍 [DEV] Available activities:`, Object.keys(activities));
        console.log(`🔍 [DEV] Looking for exact match: "${activity}"`);
      }
      Alert.alert("Error", `Activity "${activity}" not found`);
      return;
    }

    // FIRST: End any currently active activity before starting new one
    if (currentActivity && activities[currentActivity] && activities[currentActivity].isActive) {
      if (__DEV__) {
        console.log(`🔍 [DEV] Ending current activity: ${currentActivity} before starting: ${activity}`);
      }
      
      const endResult = await endCurrentActivity();
      if (!endResult) {
        showToast("Couldn't sync end, will retry. Proceeding with new activity.");
        setActivities(prev => {
          const updated = { ...prev };
          if (currentActivity) {
            updated[currentActivity] = { ...(prev[currentActivity] || {}), isActive: false };
          }
          return updated;
        });
      }
      
      // Add a small delay to ensure backend is ready for new activity
      await new Promise(resolve => setTimeout(resolve, 500));
      
      if (__DEV__) {
        console.log(`🔍 [DEV] Previous activity ended, ready to start: ${activity}`);
      }
    }

      setIsLoading(true);
    try {
      const startTime = Date.now();
      let finalReason: string | undefined;
      let finalPhotoUrl: string | undefined;

      // Use provided reason and photo
      if (targetActivityState.requiresReason && reason) {
        finalReason = reason;
      }
      if (targetActivityState.requiresImage && photoUri) {
        finalPhotoUrl = photoUri;
      }

      const activitiesService = getActivitiesService();
      const activityTypeMapping = getActivityTypeMapping();
      const activityType = activityTypeMapping[activity as keyof typeof activityTypeMapping] || activity.toLowerCase().replace(/\s+/g, '_');
      
      if (__DEV__) {
        console.log(`🔍 [DEV] Starting activity with requirements: ${activity}, type: ${activityType}, workdayId: ${workdayId}`);
        console.log(`🔍 [DEV] Reason: ${finalReason}, Photo: ${finalPhotoUrl}`);
      }
      
      if (__DEV__) {
        console.log(`🔍 [DEV] About to call startActivity API with:`, {
          workdayId: workdayId,
          activityType: activityType,
          startTime: startTime,
          finalReason: finalReason,
          finalPhotoUrl: finalPhotoUrl
        });
      }

      // Try to start activity via API first
      const requestPayload = {
        workday_id: workdayId,
        activity_type: activityType,
        start_ts: startTime,
        tz: "Europe/Berlin",
        ...(finalReason && { reason: finalReason }),
        ...(finalPhotoUrl && { photo_url: finalPhotoUrl })
      };
      
      console.log('🔍 /activities/start request payload:', requestPayload);
      console.log('🚀 Calling /activities/start API...');
      
      // 🔍 DEBUG: Log exact timestamps for backend verification
      console.log('═══════════════════════════════════════════════════');
      console.log('🔍 FRONTEND SENDING start_ts:', startTime);
      console.log('🔍 FRONTEND start_ts as date:', new Date(startTime).toISOString());
      console.log('🔍 FRONTEND current time:', Date.now());
      console.log('═══════════════════════════════════════════════════');
      
      let response;
      try {
        response = await activitiesService.startActivity(
          workdayId,
          activityType,
          startTime,
          finalReason,
          finalPhotoUrl,
          previousActivityEndTs || undefined
        );
        console.log('🚀 /activities/start response received:', response);
        
        // 🔍 DEBUG: Verify backend returned same timestamp
        if (response.data?.activity) {
          const backendStartTs = response.data.activity.start_ts;
          console.log('═══════════════════════════════════════════════════');
          console.log('🔍 BACKEND RETURNED start_ts:', backendStartTs);
          console.log('🔍 BACKEND start_ts as date:', new Date(backendStartTs).toISOString());
          console.log('🔍 TIMESTAMP MATCH:', startTime === backendStartTs ? '✅ YES' : '❌ NO');
          if (startTime !== backendStartTs) {
            console.error('⚠️ WARNING: Backend changed the timestamp!');
            console.error('⚠️ Frontend sent:', startTime, 'Backend returned:', backendStartTs);
            console.error('⚠️ Difference (seconds):', Math.abs(startTime - backendStartTs) / 1000);
          }
          console.log('═══════════════════════════════════════════════════');
        }
      } catch (apiError) {
        console.log('⚠️ /activities/start API call failed, starting activity locally:', apiError);
        // If API fails, start locally
        response = { success: false, error: "API unavailable" };
      }

      if (response.success || response.status === 200) {
        const startedActivity = response.data?.activity;
        console.log('✅ Activity started successfully via API:', {
          activityId: startedActivity?.id,
          activityType: startedActivity?.type,
          startTime: startedActivity?.start_ts || startTime
        });
        
        // Store first activity start timestamp if this is the first activity
        if (!firstActivityStartTs) {
          setFirstActivityStartTs(startTime);
        }
        
        setActivities(prev => ({
          ...prev,
        [activity]: { 
          ...(prev[activity] || {}), 
          isActive: true, 
          isSelected: true,
          id: startedActivity?.id || `temp_${Date.now()}`, // Use real database ID from response
          startTime: startedActivity?.start_ts || startTime
          }
        }));
        setCurrentActivity(activity);
        showToast(`${activity} activity started`);

        // Clear any pending selections
        setPendingSelection(null);
        setPendingReason("");
        setPendingPhoto(null);
        userInteractingRef.current = false;
        
        console.log('✅ Activity state updated successfully');
      } else {
        console.error('❌ Activity start failed:', response);
        console.error('❌ Full activity start response:', response);
        console.log('⚠️ Starting activity locally as fallback');
        
        // Fallback: Start activity locally when backend is not ready
        const localActivityId = `local_${Date.now()}`;
        const localStartTime = Date.now();
        
        setActivities(prev => ({
          ...prev,
          [activity]: { 
            ...(prev[activity] || {}), 
            isActive: true, 
            isSelected: true,
            id: localActivityId,
            startTime: localStartTime
          }
        }));
        setCurrentActivity(activity);
        showToast(`${activity} activity started (local mode)`);

        // Clear any pending selections
        setPendingSelection(null);
        setPendingReason("");
        setPendingPhoto(null);
        userInteractingRef.current = false;
        
        if (__DEV__) {
          console.log(`🔍 [DEV] Successfully started activity locally: ${activity}`);
          console.log(`🔍 [DEV] Local activity state updated - isActive: true, currentActivity: ${activity}`);
        }
      }
    } catch (error: any) {
      if (__DEV__) {
        console.error(`🔍 [DEV] Error in startActivityWithRequirements:`, error);
        console.log(`🔍 [DEV] API error, starting activity locally for testing`);
      }
      
      // Fallback: Start activity locally when API throws error
      const localActivityId = `local_${Date.now()}`;
      const localStartTime = Date.now();
      
      setActivities(prev => ({
        ...prev,
        [activity]: { 
          ...(prev[activity] || {}), 
          isActive: true, 
          isSelected: true,
          id: localActivityId,
          startTime: localStartTime
        }
      }));
      setCurrentActivity(activity);
      showToast(`${activity} activity started (local mode)`);

      // Clear any pending selections
      setPendingSelection(null);
      setPendingReason("");
      setPendingPhoto(null);
      userInteractingRef.current = false;
      
      if (__DEV__) {
        console.log(`🔍 [DEV] Successfully started activity locally after error: ${activity}`);
        console.log(`🔍 [DEV] Error fallback activity state updated - isActive: true, currentActivity: ${activity}`);
      }
    } finally {
      setIsLoading(false);
      if (__DEV__) {
        console.log(`🔍 [DEV] startActivityWithRequirements completed for ${activity}`);
      }
    }
  };

  const handleRequirementsCancel = () => {
    setRequirementsModalVisible(false);
    setSelectedActivityForRequirements("");
    setPendingReason("");
    setPendingPhoto(null);
  };

  const renderActivityButton = (activity: string, iconName: string, color: string) => {
    const activityState = activities[activity];
    // Safety check for undefined activityState
    if (!activityState) {
      console.warn(`Activity state not found for: ${activity}`);
      return null;
    }
    
    const isSelected = typeof activityState.isSelected === 'boolean' ? activityState.isSelected : false;
    const isActive = typeof activityState.isActive === 'boolean' ? activityState.isActive : false;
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
        onPress={() => handleActivityPress(activity)}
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
          <Text key={`timer-${activity}-${activityTimerKey}`} style={styles.activityTimer}>
            {formatTime(activityState.time || 0)}
          </Text>
        )}
      </TouchableOpacity>
    );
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
            {isLoadingAdminActivities ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="small" color={PRIMARY_ORANGE} />
                <Text style={styles.loadingText}>Loading activities...</Text>
          </View>
            ) : Object.keys(activities).length > 0 ? (
              Object.keys(activities).map((activityName, index) => {
                const activity = activities[activityName];
                // Safety check for undefined activity
                if (!activity) {
                  console.warn(`Activity not found for: ${activityName}`);
                  return null;
                }
                const colors = ["#4CAF50", "#FF9800", "#2196F3", "#9C27B0", "#A569BD", "#607D8B", "#E91E63", "#00BCD4"];
                const icons = ["walk", "time", "construct", "checkmark-circle", "pause-circle", "camera", "call", "mail"];
                const color = colors[index % colors.length];
                const icon = icons[index % icons.length];
                
                return (
                  <View key={`activity-${activityName}-${index}-${forceRenderKey}`}>
                    {renderActivityButton(activityName, icon, color)}
                  </View>
                );
              }).filter(Boolean) // Remove null entries
            ) : (
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyText}>No activities available</Text>
                <Text style={styles.emptySubtext}>Please contact your administrator</Text>
              </View>
            )}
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
      
      {/* Camera Button (general notice - no comment) - Highlighted when workday is active */}
      <TouchableOpacity
        style={[
          styles.notifyCameraButton,
          !isWorkdayActive && styles.disabledNoticeButton
        ]}
        activeOpacity={0.8}
        disabled={!isWorkdayActive}
        onPress={async () => {
          if (!isWorkdayActive) {
            Alert.alert('Workday Not Started', 'Please start your workday first.');
            return;
          }
          
          // Track when camera icon was clicked
          const cameraClickTime = Date.now();
          const cameraClickTimeFormatted = epochToBerlinTimeWithSeconds(cameraClickTime);
          console.log('📸 [CAMERA CLICK] Camera icon clicked at:', cameraClickTimeFormatted, '(timestamp:', cameraClickTime, ')');
          
          // Store activities state BEFORE camera opens (to global variable)
          const activitiesSnapshot = { ...activities };
          globalActivitiesBackup = activitiesSnapshot; // Save to GLOBAL NOW
          globalCurrentActivity = currentActivity; // Save current activity
          console.log('[CAMERA] State BEFORE camera:', {
            activities: Object.keys(activitiesSnapshot).map(key => ({
              name: key,
              isActive: activitiesSnapshot[key]?.isActive,
              time: activitiesSnapshot[key]?.time
            })),
            currentActivity: currentActivity
          });
          console.log('💾 [BACKUP] Explicitly saved to GLOBAL backup before camera');
          
          try {
            const { status } = await ImagePicker.requestCameraPermissionsAsync();
            if (status !== 'granted') {
              Alert.alert('Permission Required', 'Camera permission is required to capture photos.');
              return;
            }

            const result = await ImagePicker.launchCameraAsync({
              mediaTypes: ImagePicker.MediaTypeOptions.Images,
              allowsEditing: false,
              quality: 0.7,
              base64: false,
              exif: false,
            });

            // Check activities state AFTER camera closes
            console.log('[CAMERA] Camera closed');
            console.log('[CAMERA] Activities state AFTER camera:', JSON.stringify(
              Object.keys(activities).map(key => ({
                name: key,
                isActive: activities[key]?.isActive,
                time: activities[key]?.time
              }))
            ));
            
            // Restore activities state and currentActivity if they were lost
            setActivities(prevActivities => {
              const needsRestore = Object.keys(activitiesSnapshot).some(key => 
                activitiesSnapshot[key]?.isActive && !prevActivities[key]?.isActive
              );
              
              if (needsRestore) {
                console.log('[CAMERA] ⚠️ State was lost! Restoring activities and currentActivity...');
                // Restore currentActivity from snapshot
                const activeKey = Object.keys(activitiesSnapshot).find(k => activitiesSnapshot[k]?.isActive);
                if (activeKey) {
                  setCurrentActivity(activeKey);
                  console.log('[CAMERA] Restored currentActivity:', activeKey);
                }
                return activitiesSnapshot;
              } else {
                console.log('[CAMERA] ✅ State preserved, forcing render update');
                // State is fine, just force a render by creating new object references
                const refreshed = {};
                Object.keys(prevActivities).forEach(key => {
                  refreshed[key] = { ...prevActivities[key] };
                });
                return refreshed;
              }
            });
            
            // Force UI refresh (but don't increment timer key to avoid resetting display)
            setForceRenderKey(prev => prev + 1);

            if (!result.canceled && result.assets && result.assets.length > 0) {
              const asset = result.assets[0];
              const uri = asset.uri;
              console.log('[NOTICE] Photo captured, uploading and creating notice (no comment)');
              console.log('[NOTICE] Asset info:', { 
                width: asset.width, 
                height: asset.height, 
                fileSize: asset.fileSize,
                type: asset.type 
              });
              
              // Upload and create notice in background (non-blocking)
              (async () => {
                try {
                  const uploaded = await uploadPhotoForNotice(uri, asset);
                  
                  if (uploaded && uploaded.imageId) {
                    const notices = getNoticesService();
                    
                    // Get current activity info for the notice
                    const activeActivity = Object.entries(activities).find(([_, act]) => act?.isActive);
                    const activityInfo = activeActivity ? {
                      activityId: activeActivity[1].id || undefined,
                      activityType: adminActivities.find(a => a.name === activeActivity[0])?.type,
                    } : {};
                    
                    console.log('[NOTICE] Creating photo notice - Current state:', {
                      activeActivity: activeActivity ? activeActivity[0] : 'none',
                      activityInfo,
                      currentActivity,
                      allActivities: Object.keys(activities).map(k => ({
                        name: k,
                        isActive: activities[k]?.isActive,
                        id: activities[k]?.id
                      }))
                    });
                    
                    // Store click time AND activity name in clientId
                    const activeActivityName = activeActivity ? activeActivity[0] : 'idle';
                    const clientIdData = JSON.stringify({
                      type: 'camera',
                      clickTime: cameraClickTime,
                      activity: activeActivityName
                    });
                    
                    console.log('📸 [NOTICE CREATE] Creating notice with clientId:', {
                      clientIdData,
                      parsed: JSON.parse(clientIdData),
                      activeActivity: activeActivityName,
                      clickTime: cameraClickTime,
                      clickTimeFormatted: epochToBerlinTimeWithSeconds(cameraClickTime)
                    });
                    
                    const createdNotice = await notices.createNotice({
                      mediaIds: [uploaded.imageId],
                      visibilityScope: 'org',
                      workdayId: workdayId || undefined,
                      workdayDate: getWorkdayDate(),
                      clientId: clientIdData, // Store click time + activity name
                      ...activityInfo,
                    });
                    
                    // Save to Redux so Analytics can access it
                    dispatch(addNoticeInfo({
                      id: createdNotice.id,
                      type: 'camera',
                      clickTime: cameraClickTime,
                      activityName: activeActivityName,
                      createdAt: createdNotice.createdAt,
                    }));
                    
                    showToast('Photo notice posted successfully');
                  } else {
                    showToast('Failed to upload photo. Please try again.');
                  }
                } catch (err) {
                  console.error('[CAMERA] Upload error:', err);
                  showToast('Failed to post notice. Please try again.');
                }
              })();
            } else {
              console.log('[CAMERA] User cancelled');
            }
          } catch (e) {
            console.error('Notify camera error', e);
            showToast('Failed to capture photo. Please try again.');
          }
        }}
      >
        <Icon name="camera-outline" type="ionicon" color={isWorkdayActive ? WHITE : MEDIUM_GRAY} size={moderateScale(24)} />
      </TouchableOpacity>

      {/* Comment Button (text-only notice) - Highlighted when workday is active */}
      <View style={styles.commentButtonContainer}>
        <TouchableOpacity
          style={[
            styles.commentButton,
            !isWorkdayActive && styles.disabledNoticeButton
          ]}
          activeOpacity={0.8}
          disabled={!isWorkdayActive}
          onPress={() => {
            if (!isWorkdayActive) {
              Alert.alert('Workday Not Started', 'Please start your workday first.');
              return;
            }
            
            // Track when comment icon was clicked
            const commentClickTime = Date.now();
            const commentClickTimeFormatted = epochToBerlinTimeWithSeconds(commentClickTime);
            console.log('💬 [COMMENT CLICK] Comment icon clicked at:', commentClickTimeFormatted, '(timestamp:', commentClickTime, ')');
            
            console.log('[COMMENT] Button pressed, opening overlay');
            setCommentText('');
            setCommentClickTimestamp(commentClickTime); // Store click time
            setShowCommentOverlay(true);
            console.log('[COMMENT] showCommentOverlay set to true');
          }}
        >
          <Icon name="chatbubble-ellipses-outline" type="ionicon" color={isWorkdayActive ? WHITE : MEDIUM_GRAY} size={moderateScale(24)} />
        </TouchableOpacity>
        <Text style={[styles.commentButtonLabel, !isWorkdayActive && styles.disabledButtonLabel]}>Add extra comment for a picture</Text>
      </View>

      {/* Comment Overlay (inline, no navigation) */}
      {showCommentOverlay && (
        <View style={styles.commentOverlayBackdrop} pointerEvents="auto">
          {console.log('[COMMENT] Rendering overlay')}
          <View style={styles.commentOverlayCard}>
            <Text style={styles.commentOverlayTitle}>Now you can add extra comment on photo</Text>
            <TextInput
              placeholder="Type your comment..."
              value={commentText}
              onChangeText={setCommentText}
              multiline
              maxLength={1000}
              autoFocus
              style={styles.commentOverlayInput}
            />
            <Text style={styles.commentOverlayCounter}>{commentText.length}/1000</Text>
            <View style={styles.commentOverlayActions}>
              <TouchableOpacity
                style={[styles.commentOverlayButton, styles.commentOverlaySecondary]}
                onPress={() => {
                  setShowCommentOverlay(false);
                  setCommentText('');
                }}
              >
                <Text style={styles.commentOverlaySecondaryText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.commentOverlayButton, styles.commentOverlayPrimary]}
                onPress={async () => {
                  const trimmed = commentText.trim();
                  if (!trimmed) {
                    showToast('Comment is empty. Please type something.');
                    return;
                  }
                  try {
                    setShowCommentOverlay(false);
                    const notices = getNoticesService();
                    
                    // Get current activity info for the comment
                    const activeActivity = Object.entries(activities).find(([_, act]) => act?.isActive);
                    const activityInfo = activeActivity ? {
                      activityId: activeActivity[1].id || undefined,
                      activityType: adminActivities.find(a => a.name === activeActivity[0])?.type,
                    } : {};
                    
                    console.log('[NOTICE] Creating comment notice with activity:', activityInfo);
                    
                    // Store click time AND activity name in clientId
                    const activeActivityName = activeActivity ? activeActivity[0] : 'idle';
                    const clientIdData = commentClickTimestamp ? JSON.stringify({
                      type: 'comment',
                      clickTime: commentClickTimestamp,
                      activity: activeActivityName
                    }) : undefined;
                    
                    const createdNotice = await notices.createNotice({
                      text: trimmed,
                      visibilityScope: 'org',
                      workdayId: workdayId || undefined,
                      workdayDate: getWorkdayDate(),
                      clientId: clientIdData, // Store click time + activity name
                      ...activityInfo,
                    });
                    
                    // Save to Redux so Analytics can access it
                    dispatch(addNoticeInfo({
                      id: createdNotice.id,
                      type: 'comment',
                      clickTime: commentClickTimestamp || Date.now(),
                      activityName: activeActivityName,
                      createdAt: createdNotice.createdAt,
                    }));
                    
                    setCommentText('');
                    Alert.alert('Posted', 'Your comment has been posted.');
                  } catch (err) {
                    Alert.alert('Error', 'Failed to post comment. Please try again.');
                  }
                }}
              >
                <Text style={styles.commentOverlayPrimaryText}>Post</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}



      {/* Activity Requirements Modal */}
      {requirementsModalVisible && (() => {
        console.log('🔍 [MAIN SCREEN] About to render modal for:', {
          activityName: selectedActivityForRequirements,
          activityData: activities[selectedActivityForRequirements],
          requiresReason: activities[selectedActivityForRequirements]?.requiresReason,
          requiresImage: activities[selectedActivityForRequirements]?.requiresImage,
          fallbackReason: selectedActivityForRequirements?.toLowerCase().includes('test'),
          finalRequiresReason: activities[selectedActivityForRequirements]?.requiresReason || 
            (selectedActivityForRequirements?.toLowerCase().includes('test') ? true : false),
          finalRequiresPhoto: activities[selectedActivityForRequirements]?.requiresImage || 
            (selectedActivityForRequirements?.toLowerCase().includes('test') ? true : false)
        });
        return null;
      })()}
      <ActivityRequirementsModal
        visible={requirementsModalVisible}
        activityName={selectedActivityForRequirements}
        requiresReason={(() => {
          const activityRequiresReason = activities[selectedActivityForRequirements]?.requiresReason;
          const isTestActivity = selectedActivityForRequirements?.toLowerCase().includes('test');
          const finalValue = activityRequiresReason || isTestActivity;
          console.log('🔍 [REQUIRES REASON] Calculation:', {
            activityName: selectedActivityForRequirements,
            activityRequiresReason,
            isTestActivity,
            finalValue
          });
          return finalValue;
        })()}
        requiresPhoto={(() => {
          const activityRequiresImage = activities[selectedActivityForRequirements]?.requiresImage;
          const isTestActivity = selectedActivityForRequirements?.toLowerCase().includes('test');
          const finalValue = activityRequiresImage || isTestActivity;
          console.log('🔍 [REQUIRES PHOTO] Calculation:', {
            activityName: selectedActivityForRequirements,
            activityRequiresImage,
            isTestActivity,
            finalValue
          });
          return finalValue;
        })()}
        onComplete={handleRequirementsComplete}
        onAutoStartSuccess={handleAutoStartSuccess}
        onCancel={handleRequirementsCancel}
        workdayId={workdayId || undefined}
        activityType={getActivityTypeMapping()[selectedActivityForRequirements] || undefined}
      />
      {/* Debug: Log activity data when modal opens */}
      {requirementsModalVisible && __DEV__ && (() => {
        const activity = activities[selectedActivityForRequirements];
        console.log('🔍 [DEBUG] Modal opening for activity:', selectedActivityForRequirements);
        console.log('🔍 [DEBUG] Activity data:', activity);
        console.log('🔍 [DEBUG] requiresReason:', activity?.requiresReason);
        console.log('🔍 [DEBUG] requiresImage:', activity?.requiresImage);
        console.log('🔍 [DEBUG] All activities:', Object.keys(activities));
        return null;
      })()}
      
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
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: verticalScale(20),
  },
  loadingText: {
    color: MEDIUM_GRAY,
    fontSize: moderateScale(14),
    marginLeft: horizontalScale(8),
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
  notifyCameraButton: {
    position: 'absolute',
    right: horizontalScale(10), // Aligned with comment button
    bottom: verticalScale(70), // Below comment button
    backgroundColor: PRIMARY_ORANGE,
    width: moderateScale(56),
    height: moderateScale(56),
    borderRadius: moderateScale(28),
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    zIndex: 1000,
  },
  commentButtonContainer: {
    position: 'absolute',
    right: horizontalScale(10),
    bottom: verticalScale(120),
    alignItems: 'flex-end',
    zIndex: 1000,
  },
  commentButton: {
    backgroundColor: '#607D8B',
    width: moderateScale(56),
    height: moderateScale(56),
    borderRadius: moderateScale(28),
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  commentButtonLabel: {
    marginTop: verticalScale(4),
    marginRight: horizontalScale(10),
    fontSize: moderateScale(10),
    fontWeight: '600',
    color: '#FF5252',
    textShadowColor: 'rgba(0,0,0,0.3)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
    textAlign: 'right',
  },
  disabledNoticeButton: {
    backgroundColor: '#BDBDBD',
    opacity: 0.5,
  },
  disabledButtonLabel: {
    color: MEDIUM_GRAY,
  },
  commentOverlayBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 9999,
    elevation: 9999,
  },
  commentOverlayCard: {
    width: '90%',
    backgroundColor: WHITE,
    borderRadius: moderateScale(12),
    padding: horizontalScale(16),
    elevation: 10000,
  },
  commentOverlayTitle: {
    fontSize: moderateScale(16),
    fontWeight: '700',
    color: DARK_GRAY,
    marginBottom: verticalScale(8),
  },
  commentOverlayInput: {
    minHeight: verticalScale(100),
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: moderateScale(8),
    padding: horizontalScale(12),
    textAlignVertical: 'top',
    color: DARK_GRAY,
    backgroundColor: WHITE,
  },
  commentOverlayCounter: {
    textAlign: 'right',
    marginTop: verticalScale(6),
    color: MEDIUM_GRAY,
    fontSize: moderateScale(12),
  },
  commentOverlayActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: verticalScale(12),
  },
  commentOverlayButton: {
    paddingVertical: verticalScale(10),
    paddingHorizontal: horizontalScale(14),
    borderRadius: moderateScale(8),
    marginLeft: horizontalScale(8),
  },
  commentOverlayPrimary: {
    backgroundColor: PRIMARY_ORANGE,
  },
  commentOverlayPrimaryText: {
    color: WHITE,
    fontWeight: '600',
  },
  commentOverlaySecondary: {
    backgroundColor: '#f1f1f1',
  },
  commentOverlaySecondaryText: {
    color: '#333',
    fontWeight: '600',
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
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: verticalScale(40),
  },
  emptyText: {
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    color: DARK_GRAY,
    textAlign: 'center',
    marginBottom: verticalScale(8),
  },
  emptySubtext: {
    fontSize: moderateScale(14),
    color: MEDIUM_GRAY,
    textAlign: 'center',
  },
});

export default MainAppScreen;
