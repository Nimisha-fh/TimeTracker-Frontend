import * as React from "react";
import { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
  Modal,
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { Icon } from "@rneui/themed";
import CustomHeader from "@/components/CustomHeader";
import { horizontalScale, verticalScale, moderateScale } from "@/utils/scaleUtils";
import {
  PRIMARY_ORANGE,
  DARK_GRAY,
  MEDIUM_GRAY,
  LIGHT_GRAY,
  WHITE,
  BLACK,
} from "@/constants/colors";
import { useActivityLogsService, DayLogsResponse } from "@/services/ActivityLogs";
import { 
  epochToBerlinDate, 
  epochToBerlinTime, 
  epochToBerlinTimeWithSeconds,
  formatDuration, 
  getTodayBerlinDate,
  epochToBerlinDateWithDay 
} from "@/utils/timeUtils";
import { devReport } from "@/utils/devReport";
import { calculateBufferTime, calculateEnhancedBufferTime, EnhancedWorkdaySummary } from "@/utils/analyticsUtils";
import { generateActivityPDFReport } from "@/utils/pdfReportGenerator";
import { useAppSelector } from "@/store/hooks";
import { getNoticesService } from "@/services/notices";
import ReportDetailsModal from "@/components/ReportDetailsModal";

/**
 * Helper function to detect if an activity is auto-started
 * Auto-start activities have start_ts that's 1-3 hours behind current time
 */
const isAutoStartActivity = (start_ts: number): boolean => {
  const currentTime = Date.now();
  const timeDiff = currentTime - start_ts;
  const hoursDiff = timeDiff / (1000 * 60 * 60);
  return hoursDiff > 1 && hoursDiff < 3;
};

/**
 * Helper function to calculate activity duration
 * Priority: Use backend duration_seconds if available (most accurate), otherwise calculate from timestamps
 * For auto-start activities: subtract 2 hours from duration
 * For regular activities: use duration as-is
 */
const calculateActivityDuration = (activity: any): number => {
  // Priority 1: Calculate from timestamps if both start_ts and end_ts exist
  if (activity.start_ts && activity.end_ts) {
    const baseDuration = Math.floor((activity.end_ts - activity.start_ts) / 1000);
    
    // Check if this is an auto-start activity
    if (isAutoStartActivity(activity.start_ts)) {
      // For auto-start activities: subtract 2 hours (7200 seconds) from duration
      const correctedDuration = baseDuration - 7200;
      if (__DEV__) {
        console.log('🔍 Auto-start activity duration correction (from timestamps):', {
          activity_type: activity.type,
          start_ts: activity.start_ts,
          end_ts: activity.end_ts,
          base_duration_seconds: baseDuration,
          corrected_duration_seconds: correctedDuration,
          adjustment: '-2 hours (7200 seconds)'
        });
      }
      return Math.max(0, correctedDuration); // Ensure non-negative duration
    }
    
    // For regular activities: use calculated duration
    return baseDuration;
  }

  // Priority 2: Use backend duration_seconds if available and positive
  if (activity.duration_seconds && activity.duration_seconds > 0) {
    // Still check for auto-start correction if needed
    if (isAutoStartActivity(activity.start_ts)) {
      const correctedDuration = activity.duration_seconds - 7200;
      if (__DEV__) {
        console.log('🔍 Auto-start activity duration correction:', {
          activity_type: activity.type,
          backend_duration_seconds: activity.duration_seconds,
          corrected_duration_seconds: correctedDuration,
          adjustment: '-2 hours (7200 seconds)'
        });
      }
      return Math.max(0, correctedDuration);
    }
    return activity.duration_seconds;
  }

  // No valid duration available
  return 0;
};

const AnalyticsScreen: React.FC = () => {
  const [dayLogs, setDayLogs] = useState<DayLogsResponse | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(getTodayBerlinDate());
  const [isLoading, setIsLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [showActivityModal, setShowActivityModal] = useState(false);
  const [selectedActivity, setSelectedActivity] = useState<any>(null);
  const [isExportingPDF, setIsExportingPDF] = useState(false);
  const [notices, setNotices] = useState<any[]>([]);
  const [showReportDetailsModal, setShowReportDetailsModal] = useState(false);

  const activityLogsService = useActivityLogsService();
  const { user, isAuthenticated, authReady } = useAppSelector((state) => state.auth);
  const { recentNotices: reduxNotices } = useAppSelector((state) => state.notices);
  const noticesService = getNoticesService();

  // ✅ FIX: Use ref to track if fetch is in progress and prevent race conditions
  const fetchInProgressRef = React.useRef(false);
  const fetchTimeoutRef = React.useRef<NodeJS.Timeout | null>(null);
  const lastFetchDateRef = React.useRef<string>('');

  useEffect(() => {
    // ✅ FIX: Only fetch when auth is ready to prevent race conditions
    if (authReady && isAuthenticated) {
      // ✅ FIX: Debounce rapid tab switches (prevent multiple simultaneous calls)
      if (fetchTimeoutRef.current) {
        clearTimeout(fetchTimeoutRef.current);
      }
      
      fetchTimeoutRef.current = setTimeout(() => {
        // Only fetch if date changed or first time
        if (lastFetchDateRef.current !== selectedDate || !dayLogs) {
          fetchDayLogs();
        }
      }, 300); // 300ms debounce
    }
    
    return () => {
      if (fetchTimeoutRef.current) {
        clearTimeout(fetchTimeoutRef.current);
      }
    };
  }, [selectedDate, authReady, isAuthenticated]);

  // 🔥 NEW: Fetch data when screen comes into focus (with debouncing)
  useFocusEffect(
    React.useCallback(() => {
      // ✅ FIX: Only fetch when auth is ready and not already fetching
      if (authReady && isAuthenticated && !fetchInProgressRef.current) {
        // ✅ FIX: Debounce focus events (prevent duplicate calls on rapid tab switches)
        if (fetchTimeoutRef.current) {
          clearTimeout(fetchTimeoutRef.current);
        }
        
        fetchTimeoutRef.current = setTimeout(() => {
          // Only fetch if date changed or no data yet
          if (lastFetchDateRef.current !== selectedDate || !dayLogs) {
            fetchDayLogs();
          }
        }, 200); // 200ms debounce for focus
      }
    }, [selectedDate, authReady, isAuthenticated, dayLogs])
  );

  const fetchDayLogs = async () => {
    // ✅ FIX: Prevent concurrent fetches (race condition protection)
    if (fetchInProgressRef.current) {
      if (__DEV__) console.log('📊 [Analytics] Fetch already in progress, skipping duplicate call');
      return;
    }
    
    try {
      fetchInProgressRef.current = true;
      setIsLoading(true);
      lastFetchDateRef.current = selectedDate;
      
      // Fetch activity logs (notices will come from Redux instead of backend)
      const response = await activityLogsService.getLogsByDate(selectedDate, 'Europe/Berlin');
      
      setDayLogs(response);
      
      // Fetch actual notices from backend to get photo URLs
      // Then merge with Redux data for accurate timestamps and activity names
      let fetchedNotices = [];
      
      // ✅ FIX: Declare variables in outer scope to avoid ReferenceError
      let backendNotices: any[] = [];
      let workdayStartTs: number | undefined = undefined;
      let workdayEndTs: number | undefined = undefined;
      
      try {
        // ✅ FIX: authReady flag guarantees user is authenticated with valid token
        // No need for additional checks since useEffect already verified authReady
        // ✅ FIX: Add retry logic for 401 errors (token refresh will handle it)
        let noticesResponse;
        let retryCount = 0;
        const maxRetries = 2;
        
        while (retryCount <= maxRetries) {
          try {
            noticesResponse = await noticesService.getNotices({
              date: selectedDate,
              scope: 'mine', // ✅ CRITICAL: Only fetch current user's notices, not all users!
              limit: 50,
            });
            break; // Success, exit retry loop
          } catch (error: any) {
            if (error?.response?.status === 401 && retryCount < maxRetries) {
              if (__DEV__) console.log(`📋 [Analytics] Notices 401, waiting for token refresh (retry ${retryCount + 1}/${maxRetries})...`);
              await new Promise(resolve => setTimeout(resolve, 1000)); // Wait for token refresh
              retryCount++;
              continue;
            }
            throw error; // Re-throw if not 401 or max retries reached
          }
        }
        
        if (!noticesResponse) {
          if (__DEV__) console.warn('📋 [Analytics] Notices fetch failed after retries, using empty array');
          noticesResponse = { items: [], nextCursor: undefined };
        }
        
        backendNotices = noticesResponse.items || [];
        
        // Get session time boundaries
        workdayStartTs = response?.workday?.start_ts;
        workdayEndTs = response?.workday?.end_ts;
        
        console.log('🔍 [NOTICE FILTER] Session boundaries:', {
          start: workdayStartTs ? new Date(workdayStartTs).toISOString() : 'null',
          end: workdayEndTs ? new Date(workdayEndTs).toISOString() : 'null',
          startTs: workdayStartTs,
          endTs: workdayEndTs,
          backendNoticesCount: backendNotices.length,
        });
        
        console.log('🔍 [NOTICE FILTER] Backend notices details:', 
          backendNotices.map(n => ({
            id: n.id?.substring(0, 8),
            createdAt: n.createdAt,
            createdAtMs: new Date(n.createdAt).getTime(),
            authorUserId: n.authorUserId,
          }))
        );
        
        // Filter backend notices to only include those in Redux (current session)
        const reduxNoticeIds = new Set(reduxNotices.map(n => n.id));
        
        fetchedNotices = backendNotices
          .filter(notice => {
            // FILTER 0: ONLY show current user's notices (security check)
            if (notice.authorUserId && user?.id && notice.authorUserId !== user.id) {
              console.log('🚫 [EXCLUDE] Notice from different user:', {
                noticeAuthor: notice.authorUserId,
                currentUser: user.id,
              });
              return false; // EXCLUDE notices from other users!
            }
            
            // FILTER 1: Show notices created DURING the current workday session (if available)
            // Workday session = from start_ts to end_ts (from database)
            
            // ✅ FIX: If no workday session, show ALL notices for the selected date (less strict)
            if (!workdayStartTs || !workdayEndTs) {
              if (__DEV__) console.warn('⚠️ [NOTICE FILTER] No workday session found - showing ALL notices for selected date');
              // ✅ FIX: Still show notices even without workday session (filter by date only)
              const noticeDate = new Date(notice.createdAt).toISOString().split('T')[0];
              if (noticeDate === selectedDate) {
                console.log('✅ [INCLUDE] Notice matches selected date (no workday session):', {
                  noticeId: notice.id?.substring(0, 8),
                  noticeDate: noticeDate,
                  selectedDate: selectedDate,
                });
                return true; // INCLUDE - matches date
              } else {
                console.log('🚫 [EXCLUDE] Notice date mismatch:', {
                  noticeId: notice.id?.substring(0, 8),
                  noticeDate: noticeDate,
                  selectedDate: selectedDate,
                });
                return false; // EXCLUDE - different date
              }
            }
            
            // Get notice timestamp (prefer Redux clickTime for accuracy)
            const reduxNotice = reduxNotices.find(n => n.id === notice.id);
            const noticeTimestamp = reduxNotice?.clickTime || new Date(notice.createdAt).getTime();
            
            // FILTER 2: Notice must be WITHIN workday window (if workday session exists)
            // start_ts <= notice_timestamp <= end_ts
            const isWithinWorkday = noticeTimestamp >= workdayStartTs && noticeTimestamp <= workdayEndTs;
            
            if (!isWithinWorkday) {
              console.log('🚫 [EXCLUDE] Notice OUTSIDE workday session:', {
                noticeId: notice.id?.substring(0, 8),
                noticeTime: new Date(noticeTimestamp).toISOString(),
                workdayStart: new Date(workdayStartTs).toISOString(),
                workdayEnd: new Date(workdayEndTs).toISOString(),
                beforeStart: noticeTimestamp < workdayStartTs ? 'YES' : 'NO',
                afterEnd: noticeTimestamp > workdayEndTs ? 'YES' : 'NO',
              });
              return false; // EXCLUDE this notice
            }
            
            console.log('✅ [INCLUDE] Notice within workday session:', {
              noticeId: notice.id?.substring(0, 8),
              noticeTime: new Date(noticeTimestamp).toISOString(),
              sessionDuration: `${Math.floor((workdayEndTs - workdayStartTs) / 1000)}s`,
            });
            
            return true; // INCLUDE this notice
          })
          .map(notice => {
            // Merge backend data (photos) with Redux data (accurate timestamps, activity names)
            const reduxNotice = reduxNotices.find(n => n.id === notice.id);
            
            return {
              ...notice,
              activityName: reduxNotice?.activityName || notice.activityName || 'Unknown Activity',
              // Keep backend photo URLs and other data
            };
          });
        
        console.log('═══════════════════════════════════════════════════');
        console.log(`📸 [NOTICE FILTER SUMMARY]`);
        console.log(`   Backend returned: ${backendNotices.length} notices (entire day)`);
        console.log(`   Redux notices: ${reduxNotices.length}`);
        console.log(`   Filtered to: ${fetchedNotices.length} notices (current workday session ONLY)`);
        if (workdayStartTs && workdayEndTs) {
          console.log(`   Workday: ${new Date(workdayStartTs).toLocaleTimeString()} → ${new Date(workdayEndTs).toLocaleTimeString()}`);
        } else {
          console.log(`   Workday: No active session (showing all notices for selected date)`);
        }
        console.log(`   Excluded: ${backendNotices.length - fetchedNotices.length} notices (before/after session)`);
        if (fetchedNotices.length === 0 && backendNotices.length > 0) {
          console.warn('⚠️ [NOTICE PROBLEM] Notices exist but ALL were filtered out!');
          console.warn('   Check: Are notice timestamps OUTSIDE workday window?');
          console.warn('   Redux notices:', reduxNotices.map(n => ({ id: n.id, clickTime: new Date(n.clickTime).toISOString() })));
        }
        console.log('═══════════════════════════════════════════════════');
        
      } catch (err) {
        console.warn('Failed to fetch notices from backend, using Redux only (no photos):', err);
        
        // Fallback: Keep existing notices if already loaded (preserve photos)
        // Only create from Redux if no existing notices
        if (notices.length > 0) {
          console.log('[FALLBACK] Keeping existing notices with photos:', notices.length);
          fetchedNotices = notices; // Keep old data with photos
        } else {
          console.log('[FALLBACK] Creating notices from Redux (no photos available)');
          fetchedNotices = reduxNotices.map(reduxNotice => ({
            id: reduxNotice.id || '',
            text: reduxNotice.type === 'comment' ? 'Comment added' : 'Photo captured',
            createdAt: reduxNotice.createdAt || new Date(reduxNotice.clickTime).toISOString(),
            activityName: reduxNotice.activityName,
            activityId: '',
            activityType: '',
            authorUserId: user?.id || '',
            author: {
              username: user?.username || 'User',
              fullName: user?.fullName || user?.username || 'User',
            },
            attachments: [],
            workdayId: response?.workday?.workday_id,
          }));
        }
      }
      
      // Only update state if we have new data
      // ✅ FIX: Always update notices state (even if empty) to reflect current state
      setNotices(fetchedNotices);
      
      if (__DEV__) {
        console.log('📊 [Analytics] Notices state updated:', {
          fetchedCount: fetchedNotices.length,
          backendCount: backendNotices.length,
          reduxCount: reduxNotices.length,
          hasWorkday: !!(workdayStartTs && workdayEndTs),
        });
      }
    } catch (error: any) {
      console.error("Error getting day logs:", error);
      
      // 🔥 ENHANCED: Handle network errors gracefully
      if (error?.message?.includes('Network Error') || !error?.response) {
        Alert.alert(
          "Network Issue", 
          "Unable to connect to server. Please check your internet connection and try again.",
          [{ text: "OK" }]
        );
      } else if (error?.response?.status === 401) {
        Alert.alert(
          "Authentication Error", 
          "Your session has expired. Please log in again.",
          [{ text: "OK" }]
        );
      } else {
        Alert.alert(
          "Error", 
          "Failed to load day analytics. Please try again later.",
          [{ text: "OK" }]
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchDayLogs();
    setRefreshing(false);
  };

  const handleDateChange = (newDate: string) => {
    if (__DEV__) {
      devReport.trackUiAction("AnalyticsScreen", "Date Change", "handleDateChange");
    }
    setSelectedDate(newDate);
  };

  const handleActivityPress = (activity: any) => {
    setSelectedActivity(activity);
    setShowActivityModal(true);
  };

  const handleExportPDF = () => {
    console.log('🚀 [AnalyticsScreen] handleExportPDF called');
    console.log('🚀 [AnalyticsScreen] dayLogs:', {
      hasDayLogs: !!dayLogs,
      hasWorkday: !!dayLogs?.workday,
      workdayId: dayLogs?.workday?.workday_id,
      activitiesCount: dayLogs?.activities?.length || 0,
    });
    
    if (!dayLogs || !dayLogs.workday) {
      Alert.alert(
        "No Data",
        "No workday data available to export. Please ensure there is activity data for the selected date.",
        [{ text: "OK" }]
      );
      return;
    }

    // Show modal to collect report details
    setShowReportDetailsModal(true);
  };

  const handleGeneratePDFWithDetails = async (
    addresses: number,
    articles: number,
    rfidPercentage: number,
    isCaptain?: boolean,
    productivityLevel?: 'high' | 'low',
    meetingsCount?: number,
    comments?: string,
    photoUri?: string,
    lqtPhotoUri?: string
  ) => {
    // Close modal first
    setShowReportDetailsModal(false);

    try {
      setIsExportingPDF(true);
      console.log('🚀 [AnalyticsScreen] Starting PDF generation...');
      console.log('🚀 [AnalyticsScreen] Current notices state:', notices.length);
      
      if (__DEV__) {
        devReport.trackUiAction("AnalyticsScreen", "Export PDF", "handleExportPDF");
      }

      // Use notices from Analytics state (already filtered and loaded)
      // If state is empty, fetch fresh data
      let pdfNotices = [];
      
      if (notices.length > 0) {
        // Use existing filtered notices from Analytics state
        pdfNotices = [...notices];
        console.log(`[PDF] Using ${pdfNotices.length} notices from Analytics state`);
      } else {
        // State is empty, fetch notices directly
        console.log('[PDF] Notices state empty, fetching fresh data...');
        try {
          // ✅ FIX: No need to check auth here - function only called when authReady is true
          const noticesService = getNoticesService();
          const noticesResponse = await noticesService.getNotices({
            date: selectedDate,
            scope: 'mine',
            limit: 50,
          });
          
          const backendNotices = noticesResponse.items || [];
          const workdayStartTs = dayLogs.workday?.start_ts;
          const workdayEndTs = dayLogs.workday?.end_ts;
          
          pdfNotices = backendNotices.filter(notice => {
            if (!workdayStartTs || !workdayEndTs) return false;
            const reduxNotice = reduxNotices.find(n => n.id === notice.id);
            const noticeTimestamp = reduxNotice?.clickTime || new Date(notice.createdAt).getTime();
            return noticeTimestamp >= workdayStartTs && noticeTimestamp <= workdayEndTs;
          }).map(notice => {
            const reduxNotice = reduxNotices.find(n => n.id === notice.id);
            return {
              ...notice,
              activityName: reduxNotice?.activityName || notice.activityName || 'Unknown Activity',
            };
          });
          
          console.log(`[PDF] Fetched and filtered: ${backendNotices.length} → ${pdfNotices.length}`);
        } catch (err) {
          console.warn('[PDF] Failed to fetch notices (401), will use Redux metadata only:', err);
          // Create notices from Redux (no photos, but at least show the timeline)
          pdfNotices = [];
        }
      }
      
      console.log('[PDF] Notice data check:', {
        count: pdfNotices.length,
        notices: pdfNotices.map(n => ({
          id: n.id?.substring(0, 8),
          hasPhotoUrl: !!n.photoUrl,
          hasAttachments: !!n.attachments?.length,
          photoUrl: n.photoUrl?.substring(0, 50),
          attachmentUrl: n.attachments?.[0]?.url?.substring(0, 50),
        }))
      });
      
      console.log('[PDF] Converting notice images to base64 for embedding...');
      
      // Convert image URLs to base64 data URLs for PDF embedding
      for (let i = 0; i < pdfNotices.length; i++) {
        const notice = pdfNotices[i];
        let imageUrl = notice.photoUrl || notice.attachments?.[0]?.url;
        
        console.log(`[PDF] Notice ${i + 1} imageUrl:`, imageUrl?.substring(0, 80));
        
        if (imageUrl) {
          try {
            console.log(`[PDF] Converting image ${i + 1}/${pdfNotices.length}...`);
            const response = await fetch(imageUrl);
            
            if (response.ok) {
              const blob = await response.blob();
              const base64Data = await new Promise<string>((resolve) => {
                const reader = new FileReader();
                reader.onloadend = () => resolve(reader.result as string);
                reader.readAsDataURL(blob);
              });
              
              // Store base64 in photoUrl for PDF rendering
              (pdfNotices[i] as any).photoUrl = base64Data;
              console.log(`[PDF] ✅ Image ${i + 1} converted to base64`);
            } else {
              console.warn(`[PDF] ⚠️ Failed to fetch image ${i + 1}:`, response.status);
            }
          } catch (imgErr) {
            console.error(`[PDF] ❌ Error converting image ${i + 1}:`, imgErr);
          }
        }
      }
      
      console.log('[PDF] Image conversion complete. Generating PDF...');

      const result = await generateActivityPDFReport({
        dayLogs: dayLogs!,
        getActivityName,
        username: user?.username || 'User',
        notices: pdfNotices, // ✅ Use filtered notices (current user + current session only)
        reduxNotices, // Pass Redux notices for accurate activity name and click time display
        pickingAddresses: addresses,
        articlesPicked: articles,
        rfidPercentage: rfidPercentage,
        isCaptain: isCaptain,
        productivityLevel: productivityLevel,
        meetingsCount: meetingsCount,
        captainComments: comments,
        captainPhotoUri: photoUri,
        captainLqtPhotoUri: lqtPhotoUri,
      });

      console.log('🚀 [AnalyticsScreen] PDF generation completed. Result:', result);
      
      // Note: Sharing dialog was already opened by pdfReportGenerator
      // Show success message after sharing dialog closes (user will see this)
      const uploadMessage = result?.uploadedToBackend 
        ? '\n\n✅ PDF uploaded to server successfully!\nAdmins can view it in the Admin Panel.'
        : '\n\n⚠️ Could not upload to server, but PDF is saved locally.';
      
      Alert.alert(
        "PDF Generated Successfully!",
        `PDF report generated successfully!${uploadMessage}\n\n📄 INSTRUCTIONS:\n1. Use the sharing dialog that opened\n2. Choose an option:\n   • Drive → Google Drive (Recommended)\n   • Save to device or Files → Downloads\n   • Or any other app\n3. After saving, find it in:\n   • Google Drive (if using Drive)\n   • File Manager → Downloads (Android)\n   • Files app (iOS)`,
        [{ text: "OK" }]
      );
    } catch (error: any) {
      console.error("Error exporting PDF:", error);
      Alert.alert(
        "Export Failed",
        `Failed to generate PDF report: ${error.message || 'Unknown error'}`,
        [{ text: "OK" }]
      );
    } finally {
      setIsExportingPDF(false);
    }
  };

  const getActivityIcon = (activityType: string) => {
    switch (activityType) {
      case "walking":
        return "pulse";
      case "waiting":
        return "time";
      case "assembly":
        return "cube";
      case "quality_task":
        return "warning";
      case "inspection":
        return "eye";
      case "maintenance":
        return "construct";
      default:
        return "help-circle";
    }
  };

  const getActivityColor = (activityType: string) => {
    switch (activityType) {
      case "walking":
        return "#007AFF";
      case "waiting":
        return "#FFCC00";
      case "assembly":
        return "#34C759";
      case "quality_task":
        return "#FF2D92";
      case "inspection":
        return "#AF52DE";
      case "maintenance":
        return "#FF9500";
      default:
        return MEDIUM_GRAY;
    }
  };

  const getActivityName = (activityType: string) => {
    switch (activityType) {
      case "walking":
        return "Walking";
      case "waiting":
        return "Waiting";
      case "assembly":
        return "Assembly";
      case "quality_task":
        return "Quality Task";
      case "inspection":
        return "Inspection";
      case "maintenance":
        return "Maintenance";
      default:
        return activityType;
    }
  };

  const renderDatePicker = () => (
    <View style={styles.datePickerContainer}>
      <Text style={styles.datePickerLabel}>Select Date:</Text>
      <TouchableOpacity
        style={styles.datePickerButton}
        onPress={() => {
          // Simple date picker - in a real app, you'd use a proper date picker
          const today = getTodayBerlinDate();
          const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
          const yesterdayStr = yesterday.toISOString().split('T')[0];
          
          Alert.alert(
            "Select Date",
            "Choose a date to view analytics",
            [
              { text: "Cancel", style: "cancel" },
              { 
                text: "Today", 
                onPress: () => handleDateChange(today) 
              },
              { 
                text: "Yesterday", 
                onPress: () => handleDateChange(yesterdayStr) 
              },
            ]
          );
        }}
      >
        <Text style={styles.datePickerText}>
          {epochToBerlinDateWithDay(new Date(selectedDate + 'T00:00:00').getTime())}
        </Text>
        <Icon name="calendar-outline" type="ionicon" size={20} color={PRIMARY_ORANGE} />
      </TouchableOpacity>
    </View>
  );

  const renderWorkdayHeader = () => {
    if (!dayLogs?.workday) return null;

    const { workday } = dayLogs;
    const startTime = epochToBerlinTimeWithSeconds(workday.start_ts);
    const endTime = workday.end_ts ? epochToBerlinTimeWithSeconds(workday.end_ts) : "—";
    
    // Debug timestamp display
    console.log('🔍 Analytics timestamp debugging:', {
      workday_start_ts: workday.start_ts,
      workday_end_ts: workday.end_ts,
      start_time_display: startTime,
      end_time_display: endTime,
      current_time: Date.now(),
      current_berlin: epochToBerlinTimeWithSeconds(Date.now())
    });
    // Calculate duration manually if backend value seems wrong
    const backendDuration = workday.total_duration_seconds || 0;
    const calculatedDuration = workday.end_ts ? Math.floor((workday.end_ts - workday.start_ts) / 1000) : 0;
    
    // Use calculated duration if backend duration seems significantly wrong
    const finalDuration = Math.abs(backendDuration - calculatedDuration) > 60 ? calculatedDuration : backendDuration;
    const totalWorked = formatDuration(finalDuration);
    
    // Debug duration calculation
    console.log('🔍 Workday duration debug:', {
      start_ts: workday.start_ts,
      end_ts: workday.end_ts,
      backend_duration_seconds: backendDuration,
      calculated_seconds: calculatedDuration,
      difference_seconds: Math.abs(backendDuration - calculatedDuration),
      using_calculated: Math.abs(backendDuration - calculatedDuration) > 60,
      final_duration: finalDuration,
      formatted: totalWorked
    });

    return (
      <View style={styles.workdayHeader}>
        <Text style={styles.workdayTitle}>Workday Summary</Text>
        <View style={styles.workdayDetails}>
          <View style={styles.workdayRow}>
            <Icon name="time-outline" type="ionicon" size={16} color={MEDIUM_GRAY} />
            <Text style={styles.workdayLabel}>Day started at:</Text>
            <Text style={styles.workdayValue}>{startTime}</Text>
          </View>
          <View style={styles.workdayRow}>
            <Icon name="time-outline" type="ionicon" size={16} color={MEDIUM_GRAY} />
            <Text style={styles.workdayLabel}>Day ended at:</Text>
            <Text style={styles.workdayValue}>{endTime}</Text>
          </View>
          <View style={styles.workdayRow}>
            <Icon name="timer-outline" type="ionicon" size={16} color={PRIMARY_ORANGE} />
            <Text style={styles.workdayLabel}>Total worked:</Text>
            <Text style={[styles.workdayValue, styles.totalWorkedText]}>{totalWorked}</Text>
          </View>
        </View>
      </View>
    );
  };

  const renderActivity = (activity: any, index: number) => (
    <TouchableOpacity
      key={activity.id}
      style={styles.activityItem}
      onPress={() => handleActivityPress(activity)}
      activeOpacity={0.7}
    >
      <View style={styles.activityHeader}>
        <View style={styles.activityTypeContainer}>
          <View
            style={[
              styles.activityIcon,
              { backgroundColor: getActivityColor(activity.type) },
            ]}
          >
            <Icon
              name={getActivityIcon(activity.type)}
              type="ionicon"
              size={16}
              color={WHITE}
            />
          </View>
          <Text style={styles.activityName}>
            {activity.name || getActivityName(activity.type)}
          </Text>
        </View>
        <Text style={styles.activityDuration}>
          {formatDuration(calculateActivityDuration(activity))}
        </Text>
      </View>

      <View style={styles.activityDetails}>
        <View style={styles.timeRow}>
          <Icon
            name="time-outline"
            type="ionicon"
            size={14}
            color={MEDIUM_GRAY}
          />
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}>
            <Text style={styles.timeText}>
              {epochToBerlinTimeWithSeconds(activity.start_ts)} - {(() => {
                // Check if backend has auto-linked (last activity end_ts = workday end_ts)
                const isLastActivity = index === (dayLogs?.activities?.length || 0) - 1;
                const isAutoLinked = isLastActivity && dayLogs?.workday?.end_ts && 
                  activity.end_ts && Math.abs(activity.end_ts - dayLogs.workday.end_ts) < 1000;
                
                if (isAutoLinked && activity.end_ts && activity.duration_seconds) {
                  // Calculate actual end time from start_ts + duration
                  const actualEndTs = activity.start_ts + (activity.duration_seconds * 1000);
                  return epochToBerlinTimeWithSeconds(actualEndTs);
                }
                
                return activity.end_ts ? epochToBerlinTimeWithSeconds(activity.end_ts) : "—";
              })()}
            </Text>
            {(() => {
              // Show "(estimated)" indicator if backend auto-linked
              const isLastActivity = index === (dayLogs?.activities?.length || 0) - 1;
              const isAutoLinked = isLastActivity && dayLogs?.workday?.end_ts && 
                activity.end_ts && Math.abs(activity.end_ts - dayLogs.workday.end_ts) < 1000;
              
              if (isAutoLinked && activity.end_ts && activity.duration_seconds) {
                return (
                  <Text style={{ color: '#FF6B00', fontSize: 10, marginLeft: 4 }}>
                    (estimated)
                  </Text>
                );
              }
              return null;
            })()}
          </View>
        </View>

        {activity.reason && (
          <View style={styles.reasonRow}>
            <Icon
              name="chatbubble-outline"
              type="ionicon"
              size={14}
              color={MEDIUM_GRAY}
            />
            <Text style={styles.reasonText}>{activity.reason}</Text>
          </View>
        )}

        {activity.photos && activity.photos.length > 0 && (
          <View style={styles.photosRow}>
            <Icon
              name="camera-outline"
              type="ionicon"
              size={14}
              color={MEDIUM_GRAY}
            />
            <View style={styles.photoThumbnailsContainer}>
              {activity.photos.slice(0, 3).map((photoUrl: string, index: number) => (
                <Image
                  key={index}
                  source={{ uri: photoUrl }}
                  style={styles.photoThumbnailSmall}
                  resizeMode="cover"
                />
              ))}
              {activity.photos.length > 3 && (
                <View style={styles.morePhotosIndicator}>
                  <Text style={styles.morePhotosText}>+{activity.photos.length - 3}</Text>
                </View>
              )}
            </View>
            <Text style={styles.photosText}>{activity.photos.length} photo(s)</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );

  const renderSummary = () => {
    if (!dayLogs?.summary) return null;

    const { summary } = dayLogs;
    // Recalculate total duration from activities to avoid backend timezone issues
    const recalculatedTotalDuration = dayLogs.activities?.reduce((total, activity) => {
      const activityDuration = calculateActivityDuration(activity);
      return total + activityDuration;
    }, 0) || 0;
    
    const totalDuration = formatDuration(recalculatedTotalDuration);
    
    // Calculate buffer time analysis - prioritize buffer_breakdown from backend
    let bufferAnalysis = null;
    
    // Log what we received from backend
    console.log('🔍 [BUFFER DEBUG] Summary received:', {
      has_buffer_breakdown: 'buffer_breakdown' in (summary || {}),
      has_buffer_times: 'buffer_times' in (summary || {}),
      buffer_breakdown: summary?.buffer_breakdown,
      buffer_times_count: summary?.buffer_times?.length || 0,
    });
    
    // 🔥 NEW: Check if backend provides buffer_breakdown directly (from /activities/workday/{id}/summary)
    if (summary && 'buffer_breakdown' in summary && summary.buffer_breakdown) {
      const breakdown = summary.buffer_breakdown;
      console.log('✅ [BUFFER] Using backend buffer_breakdown:', breakdown);
      
      // Use backend's pre-calculated breakdown
      bufferAnalysis = {
        totalBufferSeconds: (breakdown.pre_work_idle || 0) + (breakdown.between_activities || 0) + (breakdown.post_work_idle || 0),
        preWorkIdleSeconds: breakdown.pre_work_idle || 0,
        interActivityIdleSeconds: breakdown.between_activities || 0,
        postWorkIdleSeconds: breakdown.post_work_idle || 0,
        bufferPercentage: summary.buffer_percentage || 0,
        activePercentage: summary.work_percentage || 0,
        gaps: [] // Not needed when using direct breakdown
      };
      
      console.log('📊 [IDLE TIME BREAKDOWN] From backend buffer_breakdown:', {
        'Pre-work': formatDuration(bufferAnalysis.preWorkIdleSeconds),
        'Between activities': formatDuration(bufferAnalysis.interActivityIdleSeconds),
        'Post-work': formatDuration(bufferAnalysis.postWorkIdleSeconds),
        'Total': formatDuration(bufferAnalysis.totalBufferSeconds),
      });
    }
    // Fallback: Calculate from buffer_times array (old method)
    else if (summary && 'buffer_times' in summary && Array.isArray(summary.buffer_times) && summary.buffer_times.length > 0) {
      try {
        console.log('⚠️ [BUFFER] No buffer_breakdown in response, calculating from buffer_times array');
        console.log('🔍 [BUFFER DEBUG] Backend buffer_times:', {
          buffer_times_count: summary.buffer_times.length,
          buffer_times: summary.buffer_times.map((bt: any) => ({
            buffer_type: bt.buffer_type,
            start_ts: bt.start_ts,
            end_ts: bt.end_ts,
            duration_seconds: bt.duration_seconds,
            start_time: new Date(bt.start_ts).toISOString(),
            end_time: new Date(bt.end_ts).toISOString(),
          })),
          end_of_day_buffers: summary.buffer_times.filter((bt: any) => bt.buffer_type === 'end_of_day'),
          last_activity_end_ts: dayLogs.activities && dayLogs.activities.length > 0 
            ? dayLogs.activities[dayLogs.activities.length - 1].end_ts 
            : null,
          workday_end_ts: dayLogs.workday?.end_ts,
        });
        
        bufferAnalysis = calculateEnhancedBufferTime(summary as any, getActivityName, dayLogs);
        
        // Debug calculated buffer analysis
        if (bufferAnalysis) {
          console.log('🔍 [BUFFER DEBUG] Calculated buffer analysis:', {
            totalBufferSeconds: bufferAnalysis.totalBufferSeconds,
            postWorkIdleSeconds: bufferAnalysis.postWorkIdleSeconds,
            interActivityIdleSeconds: bufferAnalysis.interActivityIdleSeconds,
            preWorkIdleSeconds: bufferAnalysis.preWorkIdleSeconds,
          });
          console.log('📊 [IDLE TIME BREAKDOWN]:', {
            'Pre-work': formatDuration(bufferAnalysis.preWorkIdleSeconds || 0),
            'Between activities': formatDuration(bufferAnalysis.interActivityIdleSeconds || 0),
            'Post-work': formatDuration(bufferAnalysis.postWorkIdleSeconds || 0),
            'Total': formatDuration(bufferAnalysis.totalBufferSeconds),
          });
        } else {
          console.warn('❌ [BUFFER] calculateEnhancedBufferTime returned null!');
        }
      } catch (error) {
        console.warn('❌ [BUFFER] Enhanced buffer analysis failed, using legacy:', error);
        bufferAnalysis = calculateBufferTime(dayLogs, getActivityName);
      }
    } else {
      console.log('⚠️ [BUFFER] No buffer_times in summary or empty array, using legacy calculation');
      bufferAnalysis = calculateBufferTime(dayLogs, getActivityName);
      
      if (bufferAnalysis) {
        console.log('📊 [IDLE TIME BREAKDOWN] From legacy calculation:', {
          'Pre-work': formatDuration(bufferAnalysis.preWorkIdleSeconds || 0),
          'Between activities': formatDuration(bufferAnalysis.interActivityIdleSeconds || 0),
          'Post-work': formatDuration(bufferAnalysis.postWorkIdleSeconds || 0),
          'Total': formatDuration(bufferAnalysis.totalBufferSeconds),
        });
      }
    }
    
    // Calculate workday total duration (this is the TRUE total)
    const workdayTotalSeconds = dayLogs.workday?.end_ts && dayLogs.workday?.start_ts
      ? Math.floor((dayLogs.workday.end_ts - dayLogs.workday.start_ts) / 1000)
      : 0;
    
    // Calculate actual active time from activities
    const actualActiveSeconds = recalculatedTotalDuration;
    
    // Get buffer time from analysis
    const actualBufferSeconds = bufferAnalysis?.totalBufferSeconds || 0;
    
    // Calculate unaccounted time (rounding differences, timing precision, etc.)
    const accountedSeconds = actualActiveSeconds + actualBufferSeconds;
    const unaccountedSeconds = Math.max(0, workdayTotalSeconds - accountedSeconds);
    
    // Calculate percentages correctly based on workday total
    const activePercentage = workdayTotalSeconds > 0 
      ? (actualActiveSeconds / workdayTotalSeconds) * 100 
      : 0;
    const bufferPercentage = workdayTotalSeconds > 0 
      ? (actualBufferSeconds / workdayTotalSeconds) * 100 
      : 0;
    const unaccountedPercentage = workdayTotalSeconds > 0 
      ? (unaccountedSeconds / workdayTotalSeconds) * 100 
      : 0;
    
    // Debug activity duration calculation
    console.log('🔍 Activity duration debug - BACKEND DATA:', {
      workday_total_seconds: workdayTotalSeconds,
      actual_active_seconds: actualActiveSeconds,
      actual_buffer_seconds: actualBufferSeconds,
      unaccounted_seconds: unaccountedSeconds,
      accounted_seconds: accountedSeconds,
      active_percentage: activePercentage.toFixed(2),
      buffer_percentage: bufferPercentage.toFixed(2),
      unaccounted_percentage: unaccountedPercentage.toFixed(2),
      total_percentage: (activePercentage + bufferPercentage + unaccountedPercentage).toFixed(2),
      summary_total_duration_seconds: summary.total_duration_seconds,
      formatted: totalDuration,
      by_type: summary.by_type?.map(type => ({
        type: type.type,
        duration_seconds: type.duration_seconds,
        percent: type.percent
      })),
      activities_from_backend: dayLogs.activities?.map(activity => ({
        type: activity.type,
        start_ts: activity.start_ts,
        end_ts: activity.end_ts,
        duration_seconds: activity.duration_seconds,
        calculated_duration: calculateActivityDuration(activity)
      })),
      buffer_analysis: bufferAnalysis
    });

    return (
      <View style={styles.summaryContainer}>
        <Text style={styles.summaryTitle}>Time Analysis</Text>
        
        {/* Workday Total */}
        {workdayTotalSeconds > 0 && (
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Total Workday:</Text>
            <Text style={styles.summaryValue}>{formatDuration(workdayTotalSeconds)}</Text>
          </View>
        )}
        
        {/* Active Time */}
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Active Time:</Text>
          <Text style={[styles.summaryValue, { color: '#4CAF50' }]}>
            {totalDuration} ({activePercentage.toFixed(1)}%)
          </Text>
        </View>
        
        {/* Buffer/Idle Time */}
        {bufferAnalysis && actualBufferSeconds > 0 && (
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Buffer/Idle Time:</Text>
            <Text style={[styles.summaryValue, { color: '#FF9800' }]}>
              {formatDuration(actualBufferSeconds)} ({bufferPercentage.toFixed(1)}%)
            </Text>
          </View>
        )}
        
        {/* Unaccounted Time (shows rounding differences) */}
        {unaccountedSeconds > 0 && unaccountedPercentage > 0.1 && (
          <View style={styles.summaryRow}>
            <Text style={[styles.summaryLabel, { fontSize: moderateScale(12), color: MEDIUM_GRAY }]}>
              Other/Unaccounted:
            </Text>
            <Text style={[styles.summaryValue, { fontSize: moderateScale(12), color: MEDIUM_GRAY }]}>
              {formatDuration(unaccountedSeconds)} ({unaccountedPercentage.toFixed(1)}%)
            </Text>
          </View>
        )}
        
        {/* Buffer Time Breakdown - Always show all 3 categories */}
        {bufferAnalysis && actualBufferSeconds > 0 && (
          <View style={styles.bufferBreakdown}>
            <View style={styles.bufferBreakdownRow}>
              <Text style={styles.bufferBreakdownLabel}>• Pre-work idle:</Text>
              <Text style={styles.bufferBreakdownValue}>
                {formatDuration(bufferAnalysis.preWorkIdleSeconds || 0)}
              </Text>
            </View>
            <View style={styles.bufferBreakdownRow}>
              <Text style={styles.bufferBreakdownLabel}>• Between activities:</Text>
              <Text style={styles.bufferBreakdownValue}>
                {formatDuration(bufferAnalysis.interActivityIdleSeconds || 0)}
              </Text>
            </View>
            <View style={styles.bufferBreakdownRow}>
              <Text style={styles.bufferBreakdownLabel}>• Post-work idle:</Text>
              <Text style={styles.bufferBreakdownValue}>
                {formatDuration(bufferAnalysis.postWorkIdleSeconds || 0)}
              </Text>
            </View>
          </View>
        )}
        
        {/* Activity Gaps Info - REMOVED per user request */}
        
        {/* Simple Activity Count */}
        <View style={styles.summaryDivider} />
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Total Activities:</Text>
          <Text style={styles.summaryValue}>{dayLogs.activities?.length || 0}</Text>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <CustomHeader title="Analytics" />
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        <View style={styles.header}>
          <View style={styles.headerContent}>
            <View style={styles.headerText}>
              <Text style={styles.title}>Daily Analytics</Text>
              <Text style={styles.subtitle}>
                View your work activities and time breakdown
              </Text>
            </View>
            {dayLogs?.workday && (
              <TouchableOpacity
                style={styles.exportButton}
                onPress={handleExportPDF}
                disabled={isExportingPDF || isLoading}
                activeOpacity={0.7}
              >
                <Icon
                  name={isExportingPDF ? "hourglass-outline" : "document-text-outline"}
                  type="ionicon"
                  size={20}
                  color={WHITE}
                />
                <Text style={styles.exportButtonText}>
                  {isExportingPDF ? "Generating..." : "Export PDF"}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {renderDatePicker()}

        {isLoading ? (
          <View style={styles.loadingContainer}>
            <Text style={styles.loadingText}>Loading analytics...</Text>
          </View>
        ) : !dayLogs?.workday ? (
          <View style={styles.emptyContainer}>
            <Icon
              name="analytics-outline"
              type="ionicon"
              size={64}
              color={MEDIUM_GRAY}
            />
            <Text style={styles.emptyTitle}>No Workday Found</Text>
            <Text style={styles.emptySubtitle}>
              No workday found for this date
            </Text>
          </View>
        ) : (
          <View style={styles.content}>
            {renderWorkdayHeader()}
            {renderSummary()}
            
            <Text style={styles.sectionTitle}>Activities</Text>
            <Text style={styles.sectionSubtitle}>
              Tap on any activity to view details
            </Text>
            {(dayLogs.activities ?? []).map(renderActivity)}
            
             {/* Notices Section - Show first 5 only */}
             {(() => {
               if (notices.length === 0) return null;
               
               // Show only first 5 notices for Analytics (PDF shows all)
               const displayNotices = notices.slice(0, 5);
               
               return (
                <>
                  <Text style={[styles.sectionTitle, { marginTop: verticalScale(30) }]}>
                    📸 Photos & Comments
                  </Text>
                  <Text style={styles.sectionSubtitle}>
                    Showing {displayNotices.length} of {notices.length} {notices.length === 1 ? 'notice' : 'notices'}
                    {notices.length > 5 && ' (See PDF for all)'}
                  </Text>
                  {displayNotices.map((notice, index) => (
                  <View key={notice.id || index} style={styles.noticeCard}>
                    {/* Notice Header */}
                    <View style={styles.noticeHeader}>
                      <Text style={styles.noticeAuthor}>
                        👤 {notice.author?.fullName || notice.author?.username || 'User'}
                      </Text>
                      {(() => {
                        // Get EXACT frontend data from Redux (no backend dependency!)
                        let activityName = 'Idle time';
                        let iconType = (notice.photoUrl || notice.attachments?.length > 0) ? 'camera' : 'chatbubble-ellipses';
                        let clickTime = null;
                        
                        // Find this notice in Redux by ID
                        const reduxNotice = reduxNotices.find(n => n.id === notice.id);
                        
                        if (index === 0) {
                          console.log('📸 [REDUX CHECK] Notice display:', {
                            noticeId: notice.id,
                            reduxNoticesCount: reduxNotices.length,
                            foundInRedux: !!reduxNotice,
                            reduxNotice: reduxNotice,
                            allReduxIds: reduxNotices.map(n => n.id)
                          });
                        }
                        
                        if (reduxNotice) {
                          // Use EXACT data from frontend (Main screen) - NO conversions!
                          activityName = reduxNotice.activityName;
                          iconType = reduxNotice.type === 'camera' ? 'camera' : 'chatbubble-ellipses';
                          clickTime = epochToBerlinTimeWithSeconds(reduxNotice.clickTime);
                          
                          if (index === 0) {
                            console.log('📸 [REDUX DISPLAY] Using Redux data:', {
                              activityName,
                              clickTime,
                              iconType
                            });
                          }
                        } else {
                          // Fallback for old notices not in Redux
                          const noticeTimestamp = new Date(notice.createdAt).getTime();
                          clickTime = epochToBerlinTimeWithSeconds(noticeTimestamp);
                          
                          if (index === 0) {
                            console.log('📸 [FALLBACK] Notice not in Redux, using createdAt');
                          }
                        }
                        
                        
                        return (
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: horizontalScale(6) }}>
                            <Icon name={iconType} type="ionicon" size={14} color={MEDIUM_GRAY} />
                            <Text style={styles.noticeActivityName}>
                              {activityName}
                            </Text>
                            {clickTime && (
                              <Text style={[styles.noticeActivityName, { color: MEDIUM_GRAY, fontWeight: '400', marginLeft: horizontalScale(4) }]}>
                                • {clickTime}
                              </Text>
                            )}
                          </View>
                        );
                      })()}
                    </View>
                    
                    {/* REMOVED: Activity Association badge - info already in header */}
                    
                    {/* Photo */}
                    {(notice.photoUrl || (notice.attachments && notice.attachments.length > 0)) && (
                      <View style={styles.noticePhotoContainer}>
                        <Image 
                          source={{ uri: notice.photoUrl || notice.attachments[0].url }} 
                          style={styles.noticePhoto}
                          resizeMode="cover"
                        />
                      </View>
                    )}
                    
                    {/* Comment Text */}
                    {notice.text && (
                      <View style={styles.noticeTextContainer}>
                        <Text style={styles.noticeText}>{notice.text}</Text>
                      </View>
                    )}
                  </View>
                ))}
                </>
              );
            })()}
          </View>
        )}
      </ScrollView>

      {/* Report Details Modal */}
      <ReportDetailsModal
        visible={showReportDetailsModal}
        onComplete={handleGeneratePDFWithDetails}
        onCancel={() => setShowReportDetailsModal(false)}
      />

      {/* Activity Detail Modal */}
      <Modal
        visible={showActivityModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowActivityModal(false)}
      >
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setShowActivityModal(false)}
            >
              <Icon name="close" type="ionicon" size={24} color={DARK_GRAY} />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>
              {selectedActivity ? getActivityName(selectedActivity.type) : "Activity Details"}
            </Text>
            <View style={styles.headerSpacer} />
          </View>

          <ScrollView style={styles.modalContent}>
            {selectedActivity && (
              <View style={styles.activityDetailContainer}>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Type:</Text>
                  <Text style={styles.detailValue}>
                    {getActivityName(selectedActivity.type)}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Start Time:</Text>
                  <Text style={styles.detailValue}>
                    {epochToBerlinTimeWithSeconds(selectedActivity.start_ts)}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>End Time:</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Text style={styles.detailValue}>
                      {(() => {
                        if (!selectedActivity.end_ts) return "—";
                        
                        // Check if backend has auto-linked (last activity end_ts = workday end_ts)
                        const activities = dayLogs?.activities || [];
                        const isLastActivity = activities.length > 0 && 
                          selectedActivity.id === activities[activities.length - 1].id;
                        const isAutoLinked = isLastActivity && dayLogs?.workday?.end_ts && 
                          selectedActivity.end_ts && Math.abs(selectedActivity.end_ts - dayLogs.workday.end_ts) < 1000;
                        
                        if (isAutoLinked && selectedActivity.duration_seconds) {
                          // Calculate actual end time from start_ts + duration
                          const actualEndTs = selectedActivity.start_ts + (selectedActivity.duration_seconds * 1000);
                          return epochToBerlinTimeWithSeconds(actualEndTs);
                        }
                        
                        return epochToBerlinTimeWithSeconds(selectedActivity.end_ts);
                      })()}
                    </Text>
                    {(() => {
                      if (!selectedActivity.end_ts) return null;
                      
                      const activities = dayLogs?.activities || [];
                      const isLastActivity = activities.length > 0 && 
                        selectedActivity.id === activities[activities.length - 1].id;
                      const isAutoLinked = isLastActivity && dayLogs?.workday?.end_ts && 
                        selectedActivity.end_ts && Math.abs(selectedActivity.end_ts - dayLogs.workday.end_ts) < 1000;
                      
                      if (isAutoLinked && selectedActivity.duration_seconds) {
                        return (
                          <Text style={{ color: '#FF6B00', fontSize: 12, marginLeft: 6 }}>
                            (estimated - backend auto-linked)
                          </Text>
                        );
                      }
                      return null;
                    })()}
                  </View>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Duration:</Text>
                  <Text style={styles.detailValue}>
                    {formatDuration(calculateActivityDuration(selectedActivity))}
                  </Text>
                </View>
                {selectedActivity.reason && (
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Reason:</Text>
                    <Text style={styles.detailValue}>{selectedActivity.reason}</Text>
                  </View>
                )}
                {selectedActivity.photos && selectedActivity.photos.length > 0 && (
                  <View style={styles.detailColumn}>
                    <Text style={styles.detailLabel}>Photos ({selectedActivity.photos.length}):</Text>
                    <View style={styles.photoGallery}>
                      {selectedActivity.photos.map((photoUrl: string, index: number) => (
                        <Image
                          key={index}
                          source={{ uri: photoUrl }}
                          style={styles.photoThumbnailMedium}
                          resizeMode="cover"
                        />
                      ))}
                    </View>
                  </View>
                )}
              </View>
            )}
          </ScrollView>
        </SafeAreaView>
              </Modal>
        
      </SafeAreaView>
    );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: WHITE,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: horizontalScale(20),
    paddingTop: verticalScale(20),
    paddingBottom: verticalScale(30),
  },
  header: {
    marginBottom: verticalScale(20),
  },
  headerContent: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: horizontalScale(12),
  },
  headerText: {
    flex: 1,
  },
  title: {
    fontSize: moderateScale(24),
    fontWeight: "bold",
    color: DARK_GRAY,
    marginBottom: verticalScale(8),
  },
  subtitle: {
    fontSize: moderateScale(16),
    color: MEDIUM_GRAY,
    lineHeight: moderateScale(22),
  },
  exportButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: PRIMARY_ORANGE,
    paddingHorizontal: horizontalScale(16),
    paddingVertical: verticalScale(10),
    borderRadius: moderateScale(8),
    gap: horizontalScale(6),
    shadowColor: BLACK,
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 3,
  },
  exportButtonText: {
    color: WHITE,
    fontSize: moderateScale(13),
    fontWeight: "600",
  },
  datePickerContainer: {
    marginBottom: verticalScale(20),
  },
  datePickerLabel: {
    fontSize: moderateScale(16),
    fontWeight: "600",
    color: DARK_GRAY,
    marginBottom: verticalScale(8),
  },
  datePickerButton: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: LIGHT_GRAY,
    borderRadius: moderateScale(10),
    padding: verticalScale(15),
  },
  datePickerText: {
    fontSize: moderateScale(16),
    color: DARK_GRAY,
    fontWeight: "500",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: verticalScale(40),
  },
  loadingText: {
    fontSize: moderateScale(16),
    color: MEDIUM_GRAY,
    marginTop: verticalScale(16),
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: verticalScale(60),
  },
  emptyTitle: {
    fontSize: moderateScale(20),
    fontWeight: "600",
    color: DARK_GRAY,
    marginTop: verticalScale(16),
    marginBottom: verticalScale(8),
  },
  emptySubtitle: {
    fontSize: moderateScale(14),
    color: MEDIUM_GRAY,
    textAlign: "center",
    lineHeight: moderateScale(20),
  },
  content: {
    flex: 1,
  },
  workdayHeader: {
    backgroundColor: LIGHT_GRAY,
    borderRadius: moderateScale(12),
    padding: verticalScale(20),
    marginBottom: verticalScale(24),
  },
  workdayTitle: {
    fontSize: moderateScale(18),
    fontWeight: "600",
    color: DARK_GRAY,
    marginBottom: verticalScale(12),
  },
  workdayDetails: {
    gap: verticalScale(8),
  },
  workdayRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: horizontalScale(8),
  },
  workdayLabel: {
    fontSize: moderateScale(14),
    color: MEDIUM_GRAY,
    flex: 1,
  },
  workdayValue: {
    fontSize: moderateScale(14),
    fontWeight: "500",
    color: DARK_GRAY,
    flex: 1,
  },
  totalWorkedText: {
    color: PRIMARY_ORANGE,
    fontWeight: "600",
  },
  summaryContainer: {
    backgroundColor: WHITE,
    borderRadius: moderateScale(12),
    padding: verticalScale(16),
    marginBottom: verticalScale(24),
    borderWidth: 1,
    borderColor: LIGHT_GRAY,
  },
  summaryTitle: {
    fontSize: moderateScale(16),
    fontWeight: "600",
    color: DARK_GRAY,
    marginBottom: verticalScale(12),
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: verticalScale(4),
  },
  summaryLabel: {
    fontSize: moderateScale(14),
    color: MEDIUM_GRAY,
  },
  summaryValue: {
    fontSize: moderateScale(14),
    fontWeight: "500",
    color: DARK_GRAY,
  },
  summarySubtitle: {
    fontSize: moderateScale(15),
    fontWeight: "600",
    color: DARK_GRAY,
    marginTop: verticalScale(8),
    marginBottom: verticalScale(8),
  },
  summaryDivider: {
    height: 1,
    backgroundColor: LIGHT_GRAY,
    marginVertical: verticalScale(12),
  },
  bufferBreakdown: {
    marginTop: verticalScale(12),
    paddingLeft: horizontalScale(8),
    gap: verticalScale(6),
  },
  bufferBreakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  bufferBreakdownLabel: {
    fontSize: moderateScale(13),
    color: MEDIUM_GRAY,
    flex: 1,
  },
  bufferBreakdownValue: {
    fontSize: moderateScale(13),
    fontWeight: '500',
    color: '#FF9800',
  },
  gapsInfoRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: verticalScale(8),
    paddingHorizontal: horizontalScale(12),
    backgroundColor: '#FFF3E0',
    borderRadius: moderateScale(8),
    marginTop: verticalScale(8),
    gap: horizontalScale(8),
  },
  gapsInfoText: {
    fontSize: moderateScale(12),
    color: '#F57C00',
    fontWeight: "500",
    flex: 1,
  },
  sectionTitle: {
    fontSize: moderateScale(18),
    fontWeight: "600",
    color: DARK_GRAY,
    marginBottom: verticalScale(8),
  },
  sectionSubtitle: {
    fontSize: moderateScale(14),
    color: MEDIUM_GRAY,
    marginBottom: verticalScale(16),
  },
  activityItem: {
    backgroundColor: WHITE,
    borderRadius: moderateScale(12),
    padding: verticalScale(16),
    marginBottom: verticalScale(12),
    borderWidth: 1,
    borderColor: LIGHT_GRAY,
    elevation: 2,
    shadowColor: BLACK,
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  activityHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: verticalScale(12),
  },
  activityTypeContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  activityIcon: {
    width: moderateScale(32),
    height: moderateScale(32),
    borderRadius: moderateScale(16),
    justifyContent: "center",
    alignItems: "center",
    marginRight: horizontalScale(12),
  },
  activityName: {
    fontSize: moderateScale(16),
    fontWeight: "600",
    color: DARK_GRAY,
  },
  activityDuration: {
    fontSize: moderateScale(14),
    fontWeight: "600",
    color: PRIMARY_ORANGE,
  },
  activityDetails: {
    gap: verticalScale(8),
  },
  timeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: horizontalScale(8),
  },
  timeText: {
    fontSize: moderateScale(14),
    color: DARK_GRAY,
  },
  reasonRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: horizontalScale(8),
  },
  reasonText: {
    fontSize: moderateScale(14),
    color: MEDIUM_GRAY,
    fontStyle: "italic",
  },
  photosRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: horizontalScale(8),
  },
  photosText: {
    fontSize: moderateScale(14),
    color: MEDIUM_GRAY,
  },
  photoThumbnailsContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: horizontalScale(4),
  },
  photoThumbnailSmall: {
    width: moderateScale(24),
    height: moderateScale(24),
    borderRadius: moderateScale(4),
    backgroundColor: LIGHT_GRAY,
  },
  morePhotosIndicator: {
    width: moderateScale(24),
    height: moderateScale(24),
    borderRadius: moderateScale(4),
    backgroundColor: MEDIUM_GRAY,
    justifyContent: "center",
    alignItems: "center",
  },
  morePhotosText: {
    fontSize: moderateScale(10),
    color: WHITE,
    fontWeight: "600",
  },
  // Notices Styles
  noticeCard: {
    backgroundColor: WHITE,
    borderRadius: moderateScale(12),
    padding: moderateScale(16),
    marginBottom: verticalScale(12),
    shadowColor: BLACK,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  noticeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: verticalScale(10),
  },
  noticeAuthor: {
    fontSize: moderateScale(14),
    fontWeight: '600',
    color: DARK_GRAY,
  },
  noticeTime: {
    fontSize: moderateScale(12),
    color: MEDIUM_GRAY,
  },
  noticeActivityName: {
    fontSize: moderateScale(12),
    color: DARK_GRAY,
    fontWeight: '600',
  },
  noticeActivityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e3f2fd',
    borderColor: '#2196F3',
    borderWidth: 1,
    borderRadius: moderateScale(6),
    paddingVertical: verticalScale(6),
    paddingHorizontal: horizontalScale(10),
    marginBottom: verticalScale(10),
    gap: horizontalScale(6),
  },
  noticeActivityText: {
    fontSize: moderateScale(12),
    color: '#1976D2',
    fontWeight: '600',
  },
  noticeActivityTimestamp: {
    fontSize: moderateScale(10),
    color: '#666',
    marginTop: verticalScale(4),
  },
  noticePhotoContainer: {
    marginVertical: verticalScale(10),
    borderRadius: moderateScale(8),
    overflow: 'hidden',
  },
  noticePhoto: {
    width: '100%',
    height: verticalScale(200),
    borderRadius: moderateScale(8),
  },
  noticeTextContainer: {
    backgroundColor: '#f8f9fa',
    padding: moderateScale(12),
    borderRadius: moderateScale(6),
    borderLeftWidth: 3,
    borderLeftColor: '#667eea',
    marginTop: verticalScale(10),
  },
  noticeText: {
    fontSize: moderateScale(14),
    color: '#444',
    lineHeight: moderateScale(20),
  },
  // Modal Styles
  modalContainer: {
    flex: 1,
    backgroundColor: WHITE,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: horizontalScale(20),
    paddingVertical: verticalScale(15),
    borderBottomWidth: 1,
    borderBottomColor: LIGHT_GRAY,
  },
  closeButton: {
    padding: verticalScale(8),
  },
  modalTitle: {
    fontSize: moderateScale(18),
    fontWeight: "600",
    color: DARK_GRAY,
  },
  headerSpacer: {
    width: horizontalScale(40),
  },
  modalContent: {
    flex: 1,
    paddingHorizontal: horizontalScale(20),
    paddingTop: verticalScale(20),
  },
  activityDetailContainer: {
    backgroundColor: LIGHT_GRAY,
    borderRadius: moderateScale(12),
    padding: verticalScale(16),
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: verticalScale(8),
    borderBottomWidth: 1,
    borderBottomColor: WHITE,
  },
  detailLabel: {
    fontSize: moderateScale(14),
    color: MEDIUM_GRAY,
    flex: 1,
  },
  detailValue: {
    fontSize: moderateScale(14),
    fontWeight: "500",
    color: DARK_GRAY,
    flex: 1,
    textAlign: "right",
  },
  detailColumn: {
    paddingVertical: verticalScale(8),
    borderBottomWidth: 1,
    borderBottomColor: WHITE,
  },
  photoGallery: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: horizontalScale(8),
    marginTop: verticalScale(8),
  },
  photoThumbnailMedium: {
    width: moderateScale(60),
    height: moderateScale(60),
    borderRadius: moderateScale(8),
    backgroundColor: LIGHT_GRAY,
  },
});

export default AnalyticsScreen;
