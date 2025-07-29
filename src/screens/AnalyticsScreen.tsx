import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
  Modal,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Icon } from "@rneui/themed";
import CustomHeader from "@/components/CustomHeader";
import { horizontalScale, verticalScale, moderateScale } from "@scaleUtils";
import {
  PRIMARY_ORANGE,
  DARK_GRAY,
  MEDIUM_GRAY,
  LIGHT_GRAY,
  WHITE,
  BLACK,
} from "@colors";
import { getWorkTimesService, DailyWorkLog } from "@/services/WorkTimes";

interface Activity {
  id: string;
  session_id: string;
  activity_type: string;
  start_time: string;
  end_time?: string;
  duration?: number;
  context_data?: any;
  location_id?: string;
  photo_filename?: string;
  remarks?: string;
  created_at: string;
  updated_at: string;
}

const AnalyticsScreen: React.FC = () => {
  const [workLogs, setWorkLogs] = useState<DailyWorkLog[]>([]);
  const [selectedDayActivities, setSelectedDayActivities] = useState<
    Activity[]
  >([]);
  const [selectedDay, setSelectedDay] = useState<DailyWorkLog | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [showActivityModal, setShowActivityModal] = useState(false);

  useEffect(() => {
    fetchWorkLogs();
  }, []);

  const fetchWorkLogs = async () => {
    try {
      setIsLoading(true);
      const workTimesService = getWorkTimesService();
      const response = await workTimesService.getDailyLogs(30); // Get last 30 days

      if (response.success && response.data) {
        const { logs } = response.data;
        setWorkLogs(logs);
      } else {
        console.error("Failed to get daily logs:", response);
        Alert.alert("Error", "Failed to load work history");
      }
    } catch (error) {
      console.error("Error getting daily logs:", error);
      Alert.alert("Error", "Failed to load work history");
    } finally {
      setIsLoading(false);
    }
  };

  const fetchDayActivities = async (workDate: string) => {
    try {
      // TODO: Implement activity fetching from backend for specific date
      // For now, showing mock data
      const mockActivities: Activity[] = [
        {
          id: "1",
          session_id: "session1",
          activity_type: "walking",
          start_time: "2024-01-15T09:00:00Z",
          end_time: "2024-01-15T09:15:00Z",
          duration: 900,
          context_data: {},
          created_at: "2024-01-15T09:00:00Z",
          updated_at: "2024-01-15T09:15:00Z",
        },
        {
          id: "2",
          session_id: "session1",
          activity_type: "assembly",
          start_time: "2024-01-15T09:15:00Z",
          end_time: "2024-01-15T10:30:00Z",
          duration: 4500,
          context_data: {},
          created_at: "2024-01-15T09:15:00Z",
          updated_at: "2024-01-15T10:30:00Z",
        },
        {
          id: "3",
          session_id: "session1",
          activity_type: "waiting",
          start_time: "2024-01-15T10:30:00Z",
          end_time: "2024-01-15T10:45:00Z",
          duration: 900,
          context_data: { reason: "Waiting for Material" },
          created_at: "2024-01-15T10:30:00Z",
          updated_at: "2024-01-15T10:45:00Z",
        },
        {
          id: "4",
          session_id: "session1",
          activity_type: "quality_task",
          start_time: "2024-01-15T10:45:00Z",
          end_time: "2024-01-15T11:30:00Z",
          duration: 2700,
          context_data: {},
          remarks: "Quality check completed successfully",
          created_at: "2024-01-15T10:45:00Z",
          updated_at: "2024-01-15T11:30:00Z",
        },
      ];
      setSelectedDayActivities(mockActivities);
    } catch (error) {
      console.error("Error fetching day activities:", error);
      Alert.alert("Error", "Failed to load day activities");
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchWorkLogs();
    setRefreshing(false);
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const formatTime = (timeString: string) => {
    const date = new Date(timeString);
    return date.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const formatDuration = (seconds?: number) => {
    if (!seconds) return "N/A";
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return `${hours}h ${minutes}m`;
  };

  const getStatusColor = (log: DailyWorkLog) => {
    if (!log.end_time) return "#FF9500"; // Orange for in progress
    if (log.end_time) return "#34C759"; // Green for completed
    return MEDIUM_GRAY; // Gray for unknown
  };

  const getStatusText = (log: DailyWorkLog) => {
    if (!log.end_time) return "In Progress";
    if (log.end_time) return "Completed";
    return "Unknown";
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

  const handleDayPress = async (log: DailyWorkLog) => {
    setSelectedDay(log);
    await fetchDayActivities(log.work_date);
    setShowActivityModal(true);
  };

  const renderWorkLog = (log: DailyWorkLog, index: number) => (
    <TouchableOpacity
      key={log.id}
      style={styles.logItem}
      onPress={() => handleDayPress(log)}
      activeOpacity={0.7}
    >
      <View style={styles.logHeader}>
        <Text style={styles.logDate}>{formatDate(log.work_date)}</Text>
        <View
          style={[styles.statusBadge, { backgroundColor: getStatusColor(log) }]}
        >
          <Text style={styles.statusText}>{getStatusText(log)}</Text>
        </View>
      </View>

      <View style={styles.logDetails}>
        <View style={styles.timeRow}>
          <Icon
            name="time-outline"
            type="ionicon"
            size={16}
            color={MEDIUM_GRAY}
          />
          <Text style={styles.timeText}>
            {log.start_time ? formatTime(log.start_time) : "N/A"} -{" "}
            {log.end_time ? formatTime(log.end_time) : "Ongoing"}
          </Text>
        </View>

        <View style={styles.durationRow}>
          <Icon
            name="timer-outline"
            type="ionicon"
            size={16}
            color={PRIMARY_ORANGE}
          />
          <Text style={styles.durationText}>{log.duration_formatted}</Text>
        </View>

        <View style={styles.activityHint}>
          <Icon
            name="list-outline"
            type="ionicon"
            size={14}
            color={MEDIUM_GRAY}
          />
          <Text style={styles.activityHintText}>Tap to view activities</Text>
        </View>
      </View>
    </TouchableOpacity>
  );

  const renderActivity = (activity: Activity, index: number) => (
    <View key={activity.id} style={styles.activityItem}>
      <View style={styles.activityHeader}>
        <View style={styles.activityTypeContainer}>
          <View
            style={[
              styles.activityIcon,
              { backgroundColor: getActivityColor(activity.activity_type) },
            ]}
          >
            <Icon
              name={getActivityIcon(activity.activity_type)}
              type="ionicon"
              size={16}
              color={WHITE}
            />
          </View>
          <Text style={styles.activityName}>
            {getActivityName(activity.activity_type)}
          </Text>
        </View>
        <Text style={styles.activityTime}>
          {formatTime(activity.start_time)}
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
            {formatTime(activity.start_time)} -{" "}
            {activity.end_time ? formatTime(activity.end_time) : "Ongoing"}
          </Text>
        </View>

        <View style={styles.durationRow}>
          <Icon
            name="timer-outline"
            type="ionicon"
            size={14}
            color={PRIMARY_ORANGE}
          />
          <Text style={styles.durationText}>
            {formatDuration(activity.duration)}
          </Text>
        </View>

        {activity.context_data &&
          Object.keys(activity.context_data).length > 0 && (
            <View style={styles.contextRow}>
              <Icon
                name="information-circle-outline"
                type="ionicon"
                size={14}
                color={MEDIUM_GRAY}
              />
              <Text style={styles.contextText}>
                {JSON.stringify(activity.context_data)}
              </Text>
            </View>
          )}

        {activity.remarks && (
          <View style={styles.remarksRow}>
            <Icon
              name="chatbubble-outline"
              type="ionicon"
              size={14}
              color={MEDIUM_GRAY}
            />
            <Text style={styles.remarksText}>{activity.remarks}</Text>
          </View>
        )}
      </View>
    </View>
  );

  const getWorkStats = () => {
    const totalSessions = workLogs.length;
    const completedSessions = workLogs.filter((log) => log.end_time).length;
    const inProgressSessions = workLogs.filter((log) => !log.end_time).length;

    return { totalSessions, completedSessions, inProgressSessions };
  };

  const stats = getWorkStats();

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
          <Text style={styles.title}>Work Analytics</Text>
          <Text style={styles.subtitle}>
            Your daily work sessions and activities
          </Text>
        </View>

        {isLoading ? (
          <View style={styles.loadingContainer}>
            <Text style={styles.loadingText}>Loading work data...</Text>
          </View>
        ) : workLogs.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Icon
              name="analytics-outline"
              type="ionicon"
              size={64}
              color={MEDIUM_GRAY}
            />
            <Text style={styles.emptyTitle}>No Work Data</Text>
            <Text style={styles.emptySubtitle}>
              Start tracking your work time to see your analytics here
            </Text>
          </View>
        ) : (
          <View style={styles.content}>
            <View style={styles.statsContainer}>
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>{stats.totalSessions}</Text>
                <Text style={styles.statLabel}>Total Sessions</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>{stats.completedSessions}</Text>
                <Text style={styles.statLabel}>Completed</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>
                  {stats.inProgressSessions}
                </Text>
                <Text style={styles.statLabel}>In Progress</Text>
              </View>
            </View>

            <Text style={styles.sectionTitle}>Daily Work Sessions</Text>
            <Text style={styles.sectionSubtitle}>
              Tap on any day to view activities
            </Text>
            {workLogs.map(renderWorkLog)}
          </View>
        )}
      </ScrollView>

      {/* Activity Modal */}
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
              {selectedDay ? formatDate(selectedDay.work_date) : "Activities"}
            </Text>
            <View style={styles.headerSpacer} />
          </View>

          <ScrollView style={styles.modalContent}>
            {selectedDay && (
              <View style={styles.selectedDayInfo}>
                <Text style={styles.selectedDayTitle}>Work Session</Text>
                <View style={styles.selectedDayDetails}>
                  <View style={styles.selectedDayTime}>
                    <Icon
                      name="time-outline"
                      type="ionicon"
                      size={16}
                      color={MEDIUM_GRAY}
                    />
                    <Text style={styles.selectedDayTimeText}>
                      {selectedDay.start_time
                        ? formatTime(selectedDay.start_time)
                        : "N/A"}{" "}
                      -{" "}
                      {selectedDay.end_time
                        ? formatTime(selectedDay.end_time)
                        : "Ongoing"}
                    </Text>
                  </View>
                  <View style={styles.selectedDayDuration}>
                    <Icon
                      name="timer-outline"
                      type="ionicon"
                      size={16}
                      color={PRIMARY_ORANGE}
                    />
                    <Text style={styles.selectedDayDurationText}>
                      {selectedDay.duration_formatted}
                    </Text>
                  </View>
                </View>
              </View>
            )}

            <Text style={styles.activitiesTitle}>Activities</Text>
            {selectedDayActivities.length === 0 ? (
              <View style={styles.noActivitiesContainer}>
                <Icon
                  name="list-outline"
                  type="ionicon"
                  size={48}
                  color={MEDIUM_GRAY}
                />
                <Text style={styles.noActivitiesText}>
                  No activities recorded for this day
                </Text>
              </View>
            ) : (
              selectedDayActivities.map(renderActivity)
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
  statsContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: LIGHT_GRAY,
    borderRadius: moderateScale(12),
    padding: verticalScale(20),
    marginBottom: verticalScale(24),
  },
  statItem: {
    alignItems: "center",
    flex: 1,
  },
  statNumber: {
    fontSize: moderateScale(24),
    fontWeight: "bold",
    color: PRIMARY_ORANGE,
    marginBottom: verticalScale(4),
  },
  statLabel: {
    fontSize: moderateScale(12),
    color: MEDIUM_GRAY,
    textAlign: "center",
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
  logItem: {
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
  logHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: verticalScale(12),
  },
  logDate: {
    fontSize: moderateScale(16),
    fontWeight: "600",
    color: DARK_GRAY,
  },
  statusBadge: {
    paddingHorizontal: horizontalScale(12),
    paddingVertical: verticalScale(4),
    borderRadius: moderateScale(12),
  },
  statusText: {
    fontSize: moderateScale(12),
    fontWeight: "600",
    color: WHITE,
  },
  logDetails: {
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
  durationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: horizontalScale(8),
  },
  durationText: {
    fontSize: moderateScale(14),
    fontWeight: "600",
    color: PRIMARY_ORANGE,
  },
  activityHint: {
    flexDirection: "row",
    alignItems: "center",
    gap: horizontalScale(8),
    marginTop: verticalScale(4),
  },
  activityHintText: {
    fontSize: moderateScale(12),
    color: MEDIUM_GRAY,
    fontStyle: "italic",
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
  selectedDayInfo: {
    backgroundColor: LIGHT_GRAY,
    borderRadius: moderateScale(12),
    padding: verticalScale(16),
    marginBottom: verticalScale(20),
  },
  selectedDayTitle: {
    fontSize: moderateScale(16),
    fontWeight: "600",
    color: DARK_GRAY,
    marginBottom: verticalScale(8),
  },
  selectedDayDetails: {
    gap: verticalScale(8),
  },
  selectedDayTime: {
    flexDirection: "row",
    alignItems: "center",
    gap: horizontalScale(8),
  },
  selectedDayTimeText: {
    fontSize: moderateScale(14),
    color: DARK_GRAY,
  },
  selectedDayDuration: {
    flexDirection: "row",
    alignItems: "center",
    gap: horizontalScale(8),
  },
  selectedDayDurationText: {
    fontSize: moderateScale(14),
    fontWeight: "600",
    color: PRIMARY_ORANGE,
  },
  activitiesTitle: {
    fontSize: moderateScale(18),
    fontWeight: "600",
    color: DARK_GRAY,
    marginBottom: verticalScale(16),
  },
  noActivitiesContainer: {
    alignItems: "center",
    paddingVertical: verticalScale(40),
  },
  noActivitiesText: {
    fontSize: moderateScale(14),
    color: MEDIUM_GRAY,
    marginTop: verticalScale(16),
    textAlign: "center",
  },
  // Activity Styles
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
  activityTime: {
    fontSize: moderateScale(12),
    color: MEDIUM_GRAY,
  },
  activityDetails: {
    gap: verticalScale(8),
  },
  contextRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: horizontalScale(8),
  },
  contextText: {
    fontSize: moderateScale(12),
    color: MEDIUM_GRAY,
    flex: 1,
  },
  remarksRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: horizontalScale(8),
  },
  remarksText: {
    fontSize: moderateScale(12),
    color: MEDIUM_GRAY,
    flex: 1,
    fontStyle: "italic",
  },
});

export default AnalyticsScreen;
