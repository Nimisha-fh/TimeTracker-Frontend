import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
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
import { useAppSelector } from "@/store/hooks";
import { getWorkTimesService } from "@/services/WorkTimes";
import { useActivityLogsService } from "@/services/ActivityLogs";

interface MainAppScreenProps {
  navigation: any;
}

interface ActivityState {
  isActive: boolean;
  time: number;
  startTime: Date | null;
}

const MainAppScreen: React.FC<MainAppScreenProps> = ({ navigation }) => {
  const { user } = useAppSelector((state) => state.auth);
  const [isWorking, setIsWorking] = useState(false);
  const [workTime, setWorkTime] = useState(0);
  const [workStartTime, setWorkStartTime] = useState<Date | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSyncingActivities, setIsSyncingActivities] = useState(false);

  // Activity logs service
  const activityLogsService = useActivityLogsService();

  // Activity states
  const [activities, setActivities] = useState<Record<string, ActivityState>>({
    Walking: { isActive: false, time: 0, startTime: null },
    Waiting: { isActive: false, time: 0, startTime: null },
    Assembly: { isActive: false, time: 0, startTime: null },
    "Quality Task": { isActive: false, time: 0, startTime: null },
  });

  // Activity type mapping for API calls
  const activityTypeMapping = {
    Walking: "walking",
    Waiting: "waiting",
    Assembly: "assembly",
    "Quality Task": "quality_task",
  };

  // Start with clean state - don't auto-fetch on mount
  // This prevents state persistence issues
  useEffect(() => {
    // Reset to clean state on mount
    resetFrontendState();
  }, []);

  // Timer effect for work time
  useEffect(() => {
    let interval: NodeJS.Timeout;

    if (isWorking) {
      interval = setInterval(() => {
        setWorkTime((prev) => prev + 1);
      }, 1000);
    }

    return () => {
      if (interval) {
        clearInterval(interval);
      }
    };
  }, [isWorking]);

  // Timer effect for active activities
  useEffect(() => {
    let interval: NodeJS.Timeout;

    const hasActiveActivity = Object.values(activities).some(
      (activity) => activity.isActive
    );

    if (hasActiveActivity) {
      interval = setInterval(() => {
        setActivities((prevActivities) => {
          const updatedActivities = { ...prevActivities };
          Object.keys(updatedActivities).forEach((activityName) => {
            if (updatedActivities[activityName].isActive) {
              updatedActivities[activityName].time += 1;
            }
          });
          return updatedActivities;
        });
      }, 1000);
    }

    return () => {
      if (interval) {
        clearInterval(interval);
      }
    };
  }, [activities]);

  const getWorkStatus = async (forceRefresh = false) => {
    try {
      const workTimesService = getWorkTimesService();
      const response = await workTimesService.getWorkStatus();

      if (response.success && response.data) {
        const { is_working, work_completed, current_duration_seconds } =
          response.data;

        // Only update state if explicitly requested or if work is actually active
        if (forceRefresh || is_working) {
          setIsWorking(is_working);
          setWorkTime(current_duration_seconds);

          // If currently working, set the start time for accurate timer
          if (is_working && response.data.start_work_time) {
            setWorkStartTime(new Date(response.data.start_work_time));
          }
        }

        // If work is completed, show a message
        if (work_completed) {
          console.log("Work day already completed today");
        }

        // Log the response for debugging
        if (forceRefresh) {
          console.log("Force refresh work status:", response.data);
        }
      }
    } catch (error) {
      console.error("Error getting work status:", error);
    }
  };

  const getActiveActivities = async () => {
    try {
      setIsSyncingActivities(true);
      const response = await activityLogsService.getActiveActivities();

      if (response.active_activities) {
        // Update local activity states based on backend data
        const updatedActivities = { ...activities };

        // Reset all activities to inactive first
        Object.keys(updatedActivities).forEach((activityName) => {
          updatedActivities[activityName] = {
            ...updatedActivities[activityName],
            isActive: false,
            time: 0,
            startTime: null,
          };
        });

        // Set active activities from backend
        response.active_activities.forEach((activeActivity) => {
          const activityName = Object.keys(activityTypeMapping).find(
            (key) =>
              activityTypeMapping[key as keyof typeof activityTypeMapping] ===
              activeActivity.activity_type
          );

          if (activityName) {
            updatedActivities[activityName] = {
              ...updatedActivities[activityName],
              isActive: true,
              time: 0, // Will be calculated by timer
              startTime: new Date(activeActivity.start_time),
            };
          }
        });

        setActivities(updatedActivities);
      }
    } catch (error) {
      console.error("Error getting active activities:", error);
    } finally {
      setIsSyncingActivities(false);
    }
  };

  // Helper function to check for active activities
  const getActiveActivitiesList = () => {
    return Object.entries(activities)
      .filter(([_, act]) => act.isActive)
      .map(([name, _]) => name);
  };

  // Function to reset all frontend state
  const resetFrontendState = () => {
    setIsWorking(false);
    setWorkTime(0);
    setWorkStartTime(null);
    setActivities({
      Walking: { isActive: false, time: 0, startTime: null },
      Waiting: { isActive: false, time: 0, startTime: null },
      Assembly: { isActive: false, time: 0, startTime: null },
      "Quality Task": { isActive: false, time: 0, startTime: null },
    });
  };

  const handleWorkToggle = async () => {
    if (isLoading) return;

    if (isWorking) {
      // Check if any activity is currently active
      const activeActivities = getActiveActivitiesList();

      if (activeActivities.length > 0) {
        Alert.alert(
          "Active Activities Found",
          `You have ${activeActivities.length} active activity${
            activeActivities.length > 1 ? "ies" : "y"
          }: ${activeActivities.join(
            ", "
          )}\n\nPlease stop all activities before ending your work day.\n\nTap on each active activity button to stop it.`,
          [{ text: "OK", style: "default" }]
        );
        return;
      }

      // Stop work - show confirmation
      Alert.alert(
        "End Work Day",
        "Are you sure you want to end your work day?",
        [
          {
            text: "Cancel",
            style: "cancel",
          },
          {
            text: "End Work",
            style: "destructive",
            onPress: async () => {
              await endWork();
            },
          },
        ]
      );
    } else {
      // Start work directly without checking previous status
      // This prevents state persistence issues

      // Start work - show confirmation with caution
      Alert.alert(
        "Start Work Day",
        "Are you sure you want to start your work day?\n\n⚠️ Caution: Your activities will be monitored and logged. Please ensure you have proper authorization.",
        [
          {
            text: "Cancel",
            style: "cancel",
          },
          {
            text: "Start Work",
            style: "default",
            onPress: async () => {
              await startWork();
            },
          },
        ]
      );
    }
  };

  const startWork = async () => {
    try {
      setIsLoading(true);
      const workTimesService = getWorkTimesService();
      console.log("Starting work - calling daily logs API...");
      const response = await workTimesService.startWork();

      console.log("Start work response:", response);

      if (response.success && response.data) {
        const { start_work_time, work_date } = response.data;
        setIsWorking(true);
        setWorkTime(0);
        setWorkStartTime(new Date(start_work_time));

        console.log("Daily log created successfully:", {
          start_work_time,
          work_date,
        });

        // Show success message with daily log information
        const today = new Date().toLocaleDateString();
        Alert.alert(
          "Work Started Successfully! 🎯",
          `Daily work log created for ${today}\n\nStart Time: ${new Date(
            start_work_time
          ).toLocaleTimeString()}\n\nYour work time is now being tracked.`,
          [{ text: "OK", style: "default" }]
        );
      } else {
        console.error("Start work failed:", response);
        Alert.alert(
          "Error",
          response.message || response.error || "Failed to start work"
        );
      }
    } catch (error: any) {
      console.error("Error starting work:", error);
      Alert.alert("Error", "Failed to start work");
    } finally {
      setIsLoading(false);
    }
  };

  const endWork = async () => {
    try {
      setIsLoading(true);
      const workTimesService = getWorkTimesService();
      const response = await workTimesService.endWork();

      if (response.success && response.data) {
        const {
          duration_formatted,
          work_date,
          start_work_time,
          end_work_time,
        } = response.data;
        setIsWorking(false);
        setWorkTime(0);
        setWorkStartTime(null);

        // Reset all activities
        setActivities({
          Walking: { isActive: false, time: 0, startTime: null },
          Waiting: { isActive: false, time: 0, startTime: null },
          Assembly: { isActive: false, time: 0, startTime: null },
          "Quality Task": { isActive: false, time: 0, startTime: null },
        });

        // Show detailed completion message
        const today = new Date().toLocaleDateString();
        const startTime = new Date(start_work_time).toLocaleTimeString();
        const endTime = new Date(end_work_time).toLocaleTimeString();

        Alert.alert(
          "Work Session Completed! ✅",
          `Daily work log updated for ${today}\n\nStart Time: ${startTime}\nEnd Time: ${endTime}\nTotal Duration: ${duration_formatted}\n\nYour work session has been saved.`,
          [{ text: "OK", style: "default" }]
        );
      } else {
        Alert.alert(
          "Error",
          response.message || response.error || "Failed to end work"
        );
      }
    } catch (error: any) {
      console.error("Error ending work:", error);
      Alert.alert("Error", "Failed to end work");
    } finally {
      setIsLoading(false);
    }
  };

  const handleActivityPress = async (activity: string) => {
    if (!isWorking) {
      Alert.alert(
        "Work Not Started",
        "Please start your work day first to track activities."
      );
      return;
    }

    const currentActivity = activities[activity];
    const activityType =
      activityTypeMapping[activity as keyof typeof activityTypeMapping];

    if (currentActivity.isActive) {
      // Stop the activity
      try {
        setIsLoading(true);

        // Call the API to stop the activity
        const response = await activityLogsService.stopActivity(activityType);

        // Update local state
        setActivities((prevActivities) => ({
          ...prevActivities,
          [activity]: {
            ...prevActivities[activity],
            isActive: false,
            startTime: null,
          },
        }));

        Alert.alert(
          "Activity Stopped",
          `${activity} activity has been stopped successfully.\nDuration: ${formatTime(
            currentActivity.time
          )}`,
          [{ text: "OK", style: "default" }]
        );
      } catch (error: any) {
        console.error("Error stopping activity:", error);
        Alert.alert(
          "Error",
          error.response?.data?.message || "Failed to stop activity"
        );
      } finally {
        setIsLoading(false);
      }
    } else {
      // Check if any other activity is active
      const hasActiveActivity = Object.values(activities).some(
        (act) => act.isActive
      );

      if (hasActiveActivity) {
        Alert.alert(
          "Activity Already Active",
          "Please stop the current activity before starting a new one.",
          [{ text: "OK", style: "default" }]
        );
        return;
      }

      // Start the activity
      try {
        setIsLoading(true);

        // Call the API to start the activity
        const response = await activityLogsService.startActivity(activityType);

        // Update local state
        setActivities((prevActivities) => ({
          ...prevActivities,
          [activity]: {
            ...prevActivities[activity],
            isActive: true,
            time: 0,
            startTime: new Date(),
          },
        }));

        Alert.alert(
          "Activity Started",
          `${activity} activity has been started successfully.`,
          [{ text: "OK", style: "default" }]
        );
      } catch (error: any) {
        console.error("Error starting activity:", error);
        Alert.alert(
          "Error",
          error.response?.data?.message || "Failed to start activity"
        );
      } finally {
        setIsLoading(false);
      }
    }
  };

  const getDailyLogs = async () => {
    // Navigate to Analytics tab
    navigation.navigate("Analytics");
  };

  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hours.toString().padStart(2, "0")}:${minutes
      .toString()
      .padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const displayName =
    user?.first_name || user?.last_name
      ? `${user?.first_name || ""} ${user?.last_name || ""}`.trim()
      : user?.username || "User";

  return (
    <SafeAreaView style={styles.container}>
      <CustomHeader />
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Timer Section */}
        <View style={styles.timerSection}>
          <Text style={styles.userNameText}>{displayName}</Text>
          <Text style={styles.timerText}>{formatTime(workTime)}</Text>
          <View style={styles.workButtonContainer}>
            <TouchableOpacity
              style={[
                styles.workButton,
                isWorking && styles.stopButton,
                isLoading && styles.loadingButton,
              ]}
              onPress={handleWorkToggle}
              disabled={isLoading}
            >
              <Icon
                name={isWorking ? "pause" : "play"}
                type="ionicon"
                color={WHITE}
                size={moderateScale(20)}
              />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.refreshButton}
              onPress={() => {
                resetFrontendState();
                getWorkStatus(true);
                getActiveActivities();
              }}
              disabled={isLoading}
            >
              <Icon
                name="refresh"
                type="ionicon"
                color={DARK_GRAY}
                size={moderateScale(16)}
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* Active Activities Warning */}
        {isWorking && getActiveActivitiesList().length > 0 && (
          <View style={styles.activeActivitiesWarning}>
            <Icon
              name="warning"
              type="ionicon"
              color="#FF9500"
              size={moderateScale(16)}
            />
            <Text style={styles.activeActivitiesWarningText}>
              Stop all activities before ending work day
            </Text>
          </View>
        )}

        {/* State Info */}
        <View style={styles.stateInfo}>
          <Text style={styles.stateInfoText}>
            💡 Tap refresh button to sync with backend
          </Text>
        </View>

        {/* Activity Buttons Grid */}
        <View style={styles.activityGrid}>
          {/* Walking Button */}
          <TouchableOpacity
            style={[
              styles.activityButton,
              styles.walkingButton,
              !isWorking && styles.disabledButton,
              activities.Walking.isActive && styles.activeActivityButton,
              isLoading && styles.loadingButton,
            ]}
            onPress={() => handleActivityPress("Walking")}
            disabled={!isWorking || isLoading}
          >
            <Icon
              name="pulse"
              type="ionicon"
              color={isWorking ? WHITE : MEDIUM_GRAY}
              size={moderateScale(24)}
            />
            <Text
              style={[
                styles.activityButtonText,
                !isWorking && styles.disabledButtonText,
              ]}
            >
              Walking
            </Text>
            {activities.Walking.isActive && (
              <View style={styles.activeIndicator}>
                <Icon
                  name="radio-button-on"
                  type="ionicon"
                  color={WHITE}
                  size={moderateScale(12)}
                />
              </View>
            )}
          </TouchableOpacity>

          {/* Waiting Button */}
          <TouchableOpacity
            style={[
              styles.activityButton,
              styles.waitingButton,
              !isWorking && styles.disabledButton,
              activities.Waiting.isActive && styles.activeActivityButton,
              isLoading && styles.loadingButton,
            ]}
            onPress={() => handleActivityPress("Waiting")}
            disabled={!isWorking || isLoading}
          >
            <Icon
              name="time"
              type="ionicon"
              color={isWorking ? WHITE : MEDIUM_GRAY}
              size={moderateScale(24)}
            />
            <Text
              style={[
                styles.activityButtonText,
                !isWorking && styles.disabledButtonText,
              ]}
            >
              Waiting
            </Text>
            {activities.Waiting.isActive && (
              <View style={styles.activeIndicator}>
                <Icon
                  name="radio-button-on"
                  type="ionicon"
                  color={WHITE}
                  size={moderateScale(12)}
                />
              </View>
            )}
          </TouchableOpacity>

          {/* Assembly Button */}
          <TouchableOpacity
            style={[
              styles.activityButton,
              styles.assemblyButton,
              !isWorking && styles.disabledButton,
              activities.Assembly.isActive && styles.activeActivityButton,
              isLoading && styles.loadingButton,
            ]}
            onPress={() => handleActivityPress("Assembly")}
            disabled={!isWorking || isLoading}
          >
            <Icon
              name="cube"
              type="ionicon"
              color={isWorking ? WHITE : MEDIUM_GRAY}
              size={moderateScale(24)}
            />
            <Text
              style={[
                styles.activityButtonText,
                !isWorking && styles.disabledButtonText,
              ]}
            >
              Assembly
            </Text>
            {activities.Assembly.isActive && (
              <View style={styles.activeIndicator}>
                <Icon
                  name="radio-button-on"
                  type="ionicon"
                  color={WHITE}
                  size={moderateScale(12)}
                />
              </View>
            )}
          </TouchableOpacity>

          {/* Quality Task Button */}
          <TouchableOpacity
            style={[
              styles.activityButton,
              styles.qualityButton,
              !isWorking && styles.disabledButton,
              activities["Quality Task"].isActive &&
                styles.activeActivityButton,
              isLoading && styles.loadingButton,
            ]}
            onPress={() => handleActivityPress("Quality Task")}
            disabled={!isWorking || isLoading}
          >
            <Icon
              name="warning"
              type="ionicon"
              color={isWorking ? WHITE : MEDIUM_GRAY}
              size={moderateScale(24)}
            />
            <Text
              style={[
                styles.activityButtonText,
                !isWorking && styles.disabledButtonText,
              ]}
            >
              Quality Task
            </Text>
            {activities["Quality Task"].isActive && (
              <View style={styles.activeIndicator}>
                <Icon
                  name="radio-button-on"
                  type="ionicon"
                  color={WHITE}
                  size={moderateScale(12)}
                />
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* Activity Timer Display */}
        {Object.values(activities).some((activity) => activity.isActive) && (
          <View style={styles.activityTimerSection}>
            <Text style={styles.activityTimerTitle}>Active Activity Timer</Text>
            {Object.entries(activities).map(
              ([activityName, activity]) =>
                activity.isActive && (
                  <View
                    key={activityName}
                    style={styles.activityTimerContainer}
                  >
                    <View style={styles.activityTimerHeader}>
                      <Text style={styles.activityTimerName}>
                        {activityName}
                      </Text>
                      <TouchableOpacity
                        style={[
                          styles.stopActivityButton,
                          isLoading && styles.loadingButton,
                        ]}
                        onPress={() => handleActivityPress(activityName)}
                        disabled={isLoading}
                      >
                        <Icon
                          name="stop"
                          type="ionicon"
                          color={WHITE}
                          size={moderateScale(16)}
                        />
                      </TouchableOpacity>
                    </View>
                    <Text style={styles.activityTimerText}>
                      {formatTime(activity.time)}
                    </Text>
                  </View>
                )
            )}
          </View>
        )}

        {/* Activity History Section */}
        <View style={styles.historySection}>
          <View style={styles.historyHeader}>
            <Text style={styles.historyTitle}>Activity History</Text>
            <Text style={styles.syncStatus}>
              {isSyncingActivities ? "Syncing..." : "Synced"}
            </Text>
          </View>
          <View style={styles.noHistoryContainer}>
            <Text style={styles.noHistoryText}>No activity history yet</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: WHITE,
  },
  scrollContent: {
    paddingHorizontal: horizontalScale(20),
    paddingTop: verticalScale(20),
    paddingBottom: verticalScale(30),
  },
  timerSection: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: LIGHT_GRAY,
    borderRadius: moderateScale(12),
    padding: verticalScale(15),
    marginBottom: verticalScale(20),
  },
  userNameText: {
    fontSize: moderateScale(16),
    fontWeight: "600",
    color: DARK_GRAY,
    flex: 1,
  },
  timerText: {
    fontSize: moderateScale(20),
    fontWeight: "bold",
    color: DARK_GRAY,
    fontFamily: "monospace",
    flex: 1,
    textAlign: "center",
  },
  workButton: {
    backgroundColor: PRIMARY_ORANGE,
    width: moderateScale(44),
    height: moderateScale(44),
    borderRadius: moderateScale(22),
    justifyContent: "center",
    alignItems: "center",
  },
  stopButton: {
    backgroundColor: "#FF3B30",
  },
  loadingButton: {
    backgroundColor: MEDIUM_GRAY,
  },
  historyButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: LIGHT_GRAY,
    borderRadius: moderateScale(12),
    paddingVertical: verticalScale(12),
    paddingHorizontal: horizontalScale(15),
    marginBottom: verticalScale(20),
    alignSelf: "flex-start",
  },
  historyButtonText: {
    marginLeft: horizontalScale(10),
    fontSize: moderateScale(14),
    fontWeight: "600",
    color: DARK_GRAY,
  },
  activityGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginBottom: verticalScale(30),
  },
  activityButton: {
    width: horizontalScale(150),
    height: verticalScale(120),
    borderRadius: moderateScale(12),
    justifyContent: "center",
    alignItems: "center",
    marginBottom: verticalScale(15),
    elevation: 3,
    shadowColor: BLACK,
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
  },
  walkingButton: {
    backgroundColor: "#007AFF", // Blue
  },
  waitingButton: {
    backgroundColor: "#FFCC00", // Yellow
  },
  assemblyButton: {
    backgroundColor: "#34C759", // Green
  },
  qualityButton: {
    backgroundColor: "#FF2D92", // Pink/Magenta
  },
  activityButtonText: {
    color: WHITE,
    fontSize: moderateScale(14),
    fontWeight: "600",
    marginTop: verticalScale(8),
    textAlign: "center",
  },
  historySection: {
    marginTop: verticalScale(10),
  },
  historyHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: verticalScale(15),
  },
  historyTitle: {
    fontSize: moderateScale(16),
    fontWeight: "600",
    color: DARK_GRAY,
  },
  syncStatus: {
    fontSize: moderateScale(12),
    color: MEDIUM_GRAY,
  },
  noHistoryContainer: {
    alignItems: "center",
    paddingVertical: verticalScale(40),
  },
  noHistoryText: {
    fontSize: moderateScale(14),
    color: MEDIUM_GRAY,
  },
  disabledButton: {
    opacity: 0.5,
  },
  disabledButtonText: {
    color: MEDIUM_GRAY,
  },
  activeActivityButton: {
    borderWidth: 3,
    borderColor: WHITE,
    elevation: 5,
    shadowOpacity: 0.3,
    shadowRadius: 5,
  },
  activeIndicator: {
    position: "absolute",
    top: verticalScale(8),
    right: horizontalScale(8),
  },
  activityTimerSection: {
    backgroundColor: LIGHT_GRAY,
    borderRadius: moderateScale(12),
    padding: verticalScale(15),
    marginBottom: verticalScale(20),
  },
  activityTimerTitle: {
    fontSize: moderateScale(16),
    fontWeight: "600",
    color: DARK_GRAY,
    marginBottom: verticalScale(10),
  },
  activityTimerContainer: {
    backgroundColor: WHITE,
    borderRadius: moderateScale(8),
    padding: verticalScale(12),
    marginBottom: verticalScale(8),
  },
  activityTimerHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: verticalScale(8),
  },
  activityTimerName: {
    fontSize: moderateScale(14),
    fontWeight: "600",
    color: DARK_GRAY,
  },
  stopActivityButton: {
    backgroundColor: "#FF3B30",
    width: moderateScale(28),
    height: moderateScale(28),
    borderRadius: moderateScale(14),
    justifyContent: "center",
    alignItems: "center",
  },
  activityTimerText: {
    fontSize: moderateScale(18),
    fontWeight: "bold",
    color: DARK_GRAY,
    fontFamily: "monospace",
    textAlign: "center",
  },
  activeActivitiesWarning: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF3CD",
    borderColor: "#FFEAA7",
    borderWidth: 1,
    borderRadius: moderateScale(8),
    padding: verticalScale(12),
    marginBottom: verticalScale(15),
  },
  activeActivitiesWarningText: {
    fontSize: moderateScale(14),
    fontWeight: "500",
    color: "#856404",
    marginLeft: horizontalScale(8),
    flex: 1,
  },
  workButtonContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: horizontalScale(8),
  },
  refreshButton: {
    width: moderateScale(32),
    height: moderateScale(32),
    borderRadius: moderateScale(16),
    backgroundColor: LIGHT_GRAY,
    justifyContent: "center",
    alignItems: "center",
  },
  stateInfo: {
    backgroundColor: LIGHT_GRAY,
    borderRadius: moderateScale(8),
    padding: verticalScale(8),
    marginBottom: verticalScale(15),
    alignItems: "center",
  },
  stateInfoText: {
    fontSize: moderateScale(12),
    color: MEDIUM_GRAY,
    textAlign: "center",
  },
});

export default MainAppScreen;
