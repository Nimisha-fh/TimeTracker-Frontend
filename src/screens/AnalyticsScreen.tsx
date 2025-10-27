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
import { calculateBufferTime } from "@/utils/analyticsUtils";
import { generateActivityPDFReport } from "@/utils/pdfReportGenerator";
import { useAppSelector } from "@/store/hooks";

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
 * Helper function to calculate activity duration with auto-start correction
 * For auto-start activities: subtract 2 hours from duration
 * For regular activities: use duration as-is
 */
const calculateActivityDuration = (activity: any): number => {
  if (!activity.end_ts) {
    return activity.duration_seconds || 0;
  }

  // Calculate base duration
  const baseDuration = Math.floor((activity.end_ts - activity.start_ts) / 1000);
  
  // Check if this is an auto-start activity
  if (isAutoStartActivity(activity.start_ts)) {
    // For auto-start activities: subtract 2 hours (7200 seconds) from duration
    const correctedDuration = baseDuration - 7200;
    console.log('🔍 Auto-start activity duration correction:', {
      activity_type: activity.type,
      start_ts: activity.start_ts,
      end_ts: activity.end_ts,
      base_duration_seconds: baseDuration,
      corrected_duration_seconds: correctedDuration,
      adjustment: '-2 hours (7200 seconds)'
    });
    return Math.max(0, correctedDuration); // Ensure non-negative duration
  } else {
    // For regular activities: use duration as-is
    return baseDuration;
  }
};

const AnalyticsScreen: React.FC = () => {
  const [dayLogs, setDayLogs] = useState<DayLogsResponse | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(getTodayBerlinDate());
  const [isLoading, setIsLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [showActivityModal, setShowActivityModal] = useState(false);
  const [selectedActivity, setSelectedActivity] = useState<any>(null);
  const [isExportingPDF, setIsExportingPDF] = useState(false);

  const activityLogsService = useActivityLogsService();
  const { user } = useAppSelector((state) => state.auth);

  useEffect(() => {
    fetchDayLogs();
  }, [selectedDate]);

  // 🔥 NEW: Fetch data when screen comes into focus
  useFocusEffect(
    React.useCallback(() => {
      fetchDayLogs();
    }, [selectedDate])
  );

  const fetchDayLogs = async () => {
    try {
      setIsLoading(true);
      const response = await activityLogsService.getLogsByDate(selectedDate, 'Europe/Berlin');
      setDayLogs(response);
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

  const handleExportPDF = async () => {
    if (!dayLogs || !dayLogs.workday) {
      Alert.alert(
        "No Data",
        "No workday data available to export. Please ensure there is activity data for the selected date.",
        [{ text: "OK" }]
      );
      return;
    }

    try {
      setIsExportingPDF(true);
      
      if (__DEV__) {
        devReport.trackUiAction("AnalyticsScreen", "Export PDF", "handleExportPDF");
      }

      await generateActivityPDFReport({
        dayLogs,
        getActivityName,
        username: user?.username || 'User',
      });

      Alert.alert(
        "Success",
        "PDF report generated successfully! You can now view or share it.",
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
          <Text style={styles.timeText}>
            {epochToBerlinTimeWithSeconds(activity.start_ts)} - {activity.end_ts ? epochToBerlinTimeWithSeconds(activity.end_ts) : "—"}
          </Text>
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
    
    // Calculate buffer time analysis
    const bufferAnalysis = calculateBufferTime(dayLogs, getActivityName);
    
    // Calculate workday total duration
    const workdayTotalSeconds = dayLogs.workday?.end_ts && dayLogs.workday?.start_ts
      ? Math.floor((dayLogs.workday.end_ts - dayLogs.workday.start_ts) / 1000)
      : 0;
    
    // Debug activity duration calculation
    console.log('🔍 Activity duration debug - BACKEND DATA:', {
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
            {totalDuration}
            {bufferAnalysis && ` (${bufferAnalysis.activePercentage.toFixed(1)}%)`}
          </Text>
        </View>
        
        {/* Buffer/Idle Time */}
        {bufferAnalysis && bufferAnalysis.totalBufferSeconds > 0 && (
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Buffer/Idle Time:</Text>
            <Text style={[styles.summaryValue, { color: '#FF9800' }]}>
              {formatDuration(bufferAnalysis.totalBufferSeconds)} ({bufferAnalysis.bufferPercentage.toFixed(1)}%)
            </Text>
          </View>
        )}
        
        {/* Activity Gaps Info */}
        {bufferAnalysis && bufferAnalysis.gaps.length > 0 && (
          <View style={styles.gapsInfoRow}>
            <Icon name="info-outline" type="ionicon" size={16} color={MEDIUM_GRAY} />
            <Text style={styles.gapsInfoText}>
              {bufferAnalysis.gaps.length} activity gap{bufferAnalysis.gaps.length > 1 ? 's' : ''} detected
            </Text>
          </View>
        )}
        
        {/* Activity Breakdown */}
        <View style={styles.summaryDivider} />
        <Text style={styles.summarySubtitle}>Activity Breakdown</Text>
        
        {(summary.by_type ?? []).map((typeSummary, index) => (
          <View key={index} style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>
              {getActivityName(typeSummary.type)}:
            </Text>
            <Text style={styles.summaryValue}>
              {formatDuration(calculateActivityDuration(dayLogs.activities?.find(activity => activity.type === typeSummary.type) || typeSummary))} ({typeSummary.percent.toFixed(1)}%)
            </Text>
          </View>
        ))}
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
                disabled={isExportingPDF}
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
          </View>
        )}
      </ScrollView>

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
                  <Text style={styles.detailValue}>
                    {selectedActivity.end_ts ? epochToBerlinTimeWithSeconds(selectedActivity.end_ts) : "—"}
                  </Text>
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
