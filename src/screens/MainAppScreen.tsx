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

interface MainAppScreenProps {
  navigation: any;
}

const MainAppScreen: React.FC<MainAppScreenProps> = ({ navigation }) => {
  const { user } = useAppSelector((state) => state.auth);
  const [isWorking, setIsWorking] = useState(false);
  const [workTime, setWorkTime] = useState(0);
  const [workStartTime, setWorkStartTime] = useState<Date | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Get work status on component mount
  useEffect(() => {
    getWorkStatus();
  }, []);

  // Timer effect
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

  const getWorkStatus = async () => {
    try {
      const workTimesService = getWorkTimesService();
      const response = await workTimesService.getWorkStatus();

      if (response.success && response.data) {
        const { is_working, current_duration_seconds } = response.data;
        setIsWorking(is_working);
        setWorkTime(current_duration_seconds);

        // If currently working, set the start time for accurate timer
        if (is_working && response.data.start_work_time) {
          setWorkStartTime(new Date(response.data.start_work_time));
        }
      }
    } catch (error) {
      console.error("Error getting work status:", error);
    }
  };

  const handleWorkToggle = async () => {
    if (isLoading) return;

    if (isWorking) {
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

  const handleActivityPress = (activity: string) => {
    console.log(`Activity pressed: ${activity}`);
    // Handle activity logging here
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
        </View>

        {/* Activity Buttons Grid */}
        <View style={styles.activityGrid}>
          {/* Walking Button */}
          <TouchableOpacity
            style={[
              styles.activityButton,
              styles.walkingButton,
              !isWorking && styles.disabledButton,
            ]}
            onPress={() => handleActivityPress("Walking")}
            disabled={!isWorking}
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
          </TouchableOpacity>

          {/* Waiting Button */}
          <TouchableOpacity
            style={[
              styles.activityButton,
              styles.waitingButton,
              !isWorking && styles.disabledButton,
            ]}
            onPress={() => handleActivityPress("Waiting")}
            disabled={!isWorking}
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
          </TouchableOpacity>

          {/* Assembly Button */}
          <TouchableOpacity
            style={[
              styles.activityButton,
              styles.assemblyButton,
              !isWorking && styles.disabledButton,
            ]}
            onPress={() => handleActivityPress("Assembly")}
            disabled={!isWorking}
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
          </TouchableOpacity>

          {/* Quality Task Button */}
          <TouchableOpacity
            style={[
              styles.activityButton,
              styles.qualityButton,
              !isWorking && styles.disabledButton,
            ]}
            onPress={() => handleActivityPress("Quality Task")}
            disabled={!isWorking}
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
          </TouchableOpacity>
        </View>

        {/* Activity History Section */}
        <View style={styles.historySection}>
          <View style={styles.historyHeader}>
            <Text style={styles.historyTitle}>Activity History</Text>
            <Text style={styles.syncStatus}>Never synced</Text>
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
});

export default MainAppScreen;
