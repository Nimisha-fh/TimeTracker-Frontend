import * as React from "react";
import { useState, useEffect, useCallback } from "react";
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
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Icon } from "@rneui/themed";
import * as ImagePicker from 'expo-image-picker';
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
import { useAppSelector } from "@/store/hooks";
import { getWorkdayService } from "@/services/Workday";
import { getActivitiesService } from "@/services/Activities";
import { useActivityLogsService } from "@/services/ActivityLogs";
import { activityTimerService } from "@/services/ActivityTimer";

interface MainAppScreenProps {
  navigation: any;
}

interface ActivityState {
  id: string | null;
  isActive: boolean;
  time: number;
  startTime: Date | null;
}

interface WorkdaySummary {
  workday: any;
  activities: any[];
  summary: any;
}

const MainAppScreen: React.FC<MainAppScreenProps> = ({ navigation }) => {
  const { user } = useAppSelector((state) => state.auth);

  // 🔥 NEW: Workday state management
  const [workdayId, setWorkdayId] = useState<string | null>(null);
  const [isWorkdayActive, setIsWorkdayActive] = useState(false);
  const [workdayStartTime, setWorkdayStartTime] = useState<Date | null>(null);
  const [workdayDuration, setWorkdayDuration] = useState(0);
  const [workdaySummary, setWorkdaySummary] = useState<WorkdaySummary | null>(null);

  // 🔥 NEW: Activity state management
  const [currentActivity, setCurrentActivity] = useState<string | null>(null);
  const [activities, setActivities] = useState<Record<string, ActivityState>>({
    Walking: { id: null, isActive: false, time: 0, startTime: null },
    Waiting: { id: null, isActive: false, time: 0, startTime: null },
    Assembly: { id: null, isActive: false, time: 0, startTime: null },
    "Quality Task": { id: null, isActive: false, time: 0, startTime: null },
    Pause: { id: null, isActive: false, time: 0, startTime: null },
  });

  // 🔥 NEW: Waiting and Pause specific states
  const [waitingReason, setWaitingReason] = useState("");
  const [waitingPhoto, setWaitingPhoto] = useState<string | null>(null);
  const [pausePhoto, setPausePhoto] = useState<string | null>(null);

  // 🔥 NEW: Loading states
  const [isLoading, setIsLoading] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);

  // 🔥 NEW: Services
  const workdayService = getWorkdayService();
  const activitiesService = getActivitiesService();
  const activityLogsService = useActivityLogsService();

  // 🔥 NEW: Activity type mapping
  const activityTypeMapping = {
    Walking: "walking",
    Waiting: "waiting",
    Assembly: "assembly",
    "Quality Task": "quality_task",
    Pause: "pause",
  };

  // 🔥 NEW: Utility function to format time
  const formatTime = (seconds: number): string => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    if (hours > 0) {
      return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // 🔥 NEW: Image picker for photos
  const handleImagePicker = async (setPhotoFunction: (uri: string | null) => void) => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission needed', 'Please grant camera roll permissions to attach photos.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        setPhotoFunction(result.assets[0].uri);
      }
    } catch (error) {
      console.error('Error picking image:', error);
      Alert.alert('Error', 'Failed to pick image. Please try again.');
    }
  };

  // 🔥 NEW: Initialize workday status on component mount
  useEffect(() => {
    initializeWorkdayStatus();
  }, []);

  // 🔥 NEW: Timer effect for workday duration
  useEffect(() => {
    let interval: NodeJS.Timeout;
    
    if (isWorkdayActive && workdayStartTime) {
      interval = setInterval(() => {
        const now = new Date();
        const elapsed = Math.floor((now.getTime() - workdayStartTime.getTime()) / 1000);
        setWorkdayDuration(elapsed);
      }, 1000);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isWorkdayActive, workdayStartTime]);

  // 🔥 NEW: Timer effect for activities
  useEffect(() => {
    const intervals: NodeJS.Timeout[] = [];

    Object.entries(activities).forEach(([activityName, activity]) => {
      if (activity.isActive && activity.startTime) {
        const interval = setInterval(() => {
          setActivities(prev => ({
            ...prev,
            [activityName]: {
              ...prev[activityName],
              time: Math.floor((new Date().getTime() - activity.startTime!.getTime()) / 1000)
            }
          }));
        }, 1000);
        intervals.push(interval);
      }
    });

    return () => {
      intervals.forEach(interval => clearInterval(interval));
    };
  }, [activities]);

  // 🔥 NEW: Initialize workday status
  const initializeWorkdayStatus = async () => {
    try {
      setIsInitializing(true);
      const response = await workdayService.getCurrentWorkday();
      
      if (response.success && response.data?.workday) {
        const workday = response.data.workday;
        if (workday.status === 'active') {
          setWorkdayId(workday.id);
          setIsWorkdayActive(true);
          setWorkdayStartTime(new Date(workday.start_time));
          setWorkdayDuration(workday.duration_seconds || 0);
        }
      }
    } catch (error) {
      console.error('Error initializing workday status:', error);
    } finally {
      setIsInitializing(false);
    }
  };

  // 🔥 NEW: Start workday
  const startWorkday = async () => {
    try {
      setIsLoading(true);
      const startTime = new Date().toISOString();
      const response = await workdayService.startWorkday(startTime);
      
      if (response.success && response.data?.workday) {
        const workday = response.data.workday;
        setWorkdayId(workday.id);
        setIsWorkdayActive(true);
        setWorkdayStartTime(new Date(workday.start_time));
        setWorkdayDuration(0);
        
        Alert.alert("Work Started", "Your workday has begun!");
      } else {
        Alert.alert("Error", response.error || "Failed to start workday");
      }
    } catch (error: any) {
      Alert.alert("Error", "Failed to start workday");
    } finally {
      setIsLoading(false);
    }
  };

  // 🔥 NEW: End workday
  const endWorkday = async () => {
    if (!workdayId) {
      Alert.alert("Error", "No active workday to end");
      return;
    }

    try {
      setIsLoading(true);

      // End current activity if any
      if (currentActivity) {
        await endCurrentActivity();
      }

      // End workday
      const endTime = new Date().toISOString();
      const response = await workdayService.endWorkday(workdayId, endTime);
      
      if (response.success) {
        // Fetch workday summary
        const summaryResponse = await activityLogsService.getLogsByWorkday(workdayId);
        setWorkdaySummary({
          workday: response.data?.workday,
          activities: summaryResponse.activities,
          summary: summaryResponse.summary
        });
        
        // Reset states
        setWorkdayId(null);
        setIsWorkdayActive(false);
        setWorkdayStartTime(null);
        setWorkdayDuration(0);
        setCurrentActivity(null);
        setActivities(prev => {
          const updated = { ...prev };
          Object.keys(updated).forEach(key => {
            updated[key] = { id: null, isActive: false, time: 0, startTime: null };
          });
          return updated;
        });
        
        Alert.alert("Workday Ended", `Workday completed!\nTotal time: ${formatTime(workdayDuration)}`);
      } else {
        Alert.alert("Error", response.error || "Failed to end workday");
      }
    } catch (error: any) {
      Alert.alert("Error", "Failed to end workday");
    } finally {
      setIsLoading(false);
    }
  };

  // 🔥 NEW: End current activity
  const endCurrentActivity = async () => {
    if (!currentActivity) return;

    const activity = activities[currentActivity];
    if (!activity.isActive || !activity.id) return;

    try {
      const endTime = new Date().toISOString();
      let reason: string | undefined;
      let photo: string | undefined;

      if (currentActivity === "Waiting") {
        if (!waitingReason.trim()) {
          Alert.alert("Reason Required", "Reason is required to stop Waiting activity.");
          return;
        }
        reason = waitingReason;
        photo = waitingPhoto || undefined;
      } else if (currentActivity === "Pause") {
        photo = pausePhoto || undefined;
      }

      await activitiesService.endActivity(activity.id, endTime, reason, photo);

      // Reset activity state
      setActivities(prev => ({
        ...prev,
        [currentActivity]: { id: null, isActive: false, time: 0, startTime: null }
      }));

      // Reset specific states
      if (currentActivity === "Waiting") {
        setWaitingReason("");
        setWaitingPhoto(null);
      } else if (currentActivity === "Pause") {
        setPausePhoto(null);
      }

      setCurrentActivity(null);
    } catch (error) {
      console.error("Error ending activity:", error);
      Alert.alert("Error", "Failed to end activity");
    }
  };

  // 🔥 NEW: Handle activity press
  const handleActivityPress = async (activity: string) => {
    if (!isWorkdayActive) {
      Alert.alert(
        "Workday Not Started",
        "Please start your workday first to track activities."
      );
      return;
    }

    if (!workdayId) {
      Alert.alert("Error", "No active workday found");
      return;
    }

    const currentActivityState = activities[activity];

    if (currentActivityState.isActive) {
      // End the activity
      await endCurrentActivity();
    } else {
      // Start the activity
      try {
        setIsLoading(true);

        // End current activity if any
        if (currentActivity) {
          await endCurrentActivity();
        }

        // Start new activity
        const startTime = new Date().toISOString();
        const response = await activitiesService.startActivity(
          workdayId,
          activityTypeMapping[activity as keyof typeof activityTypeMapping],
          startTime
        );

        if (response.success && response.data?.activity) {
          const newActivity = response.data.activity;
          
          setActivities(prev => ({
            ...prev,
            [activity]: {
              id: newActivity.id,
              isActive: true,
              time: 0,
              startTime: new Date(newActivity.start_time)
            }
          }));

          setCurrentActivity(activity);

          // Start timer for this activity
          activityTimerService.startTimer((elapsed) => {
            setActivities(prev => ({
              ...prev,
              [activity]: {
                ...prev[activity],
                time: elapsed
              }
            }));
          });

          Alert.alert("Activity Started", `${activity} started successfully.`);
        } else {
          Alert.alert("Error", response.error || "Failed to start activity");
        }
      } catch (error: any) {
        Alert.alert("Error", "Failed to start activity");
      } finally {
        setIsLoading(false);
      }
    }
  };

  // 🔥 NEW: Render activity button
  const renderActivityButton = (activity: string, iconName: string, color: string) => (
    <TouchableOpacity
      style={[
        styles.activityButton,
        { backgroundColor: color },
        !isWorkdayActive && styles.disabledButton,
        activities[activity].isActive && styles.activeActivityButton,
        isLoading && styles.loadingButton,
      ]}
      onPress={() => handleActivityPress(activity)}
      disabled={!isWorkdayActive || isLoading}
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
      {activities[activity].isActive && (
        <View style={styles.activeIndicator}>
          <Icon
            name="radio-button-on"
            type="ionicon"
            color={WHITE}
            size={moderateScale(12)}
          />
        </View>
      )}
      {activities[activity].time > 0 && (
        <Text style={styles.activityTimer}>
          {formatTime(activities[activity].time)}
        </Text>
      )}
    </TouchableOpacity>
  );

  // 🔥 NEW: Render Waiting UI
  const renderWaitingUI = () => {
    if (!activities.Waiting.isActive) return null;

    return (
      <View style={styles.specialActivityUIContainer}>
        <Text style={styles.specialActivityTitle}>Waiting Activity</Text>
        <TextInput
          style={styles.reasonInput}
          placeholder="Enter reason for waiting..."
          placeholderTextColor={MEDIUM_GRAY}
          value={waitingReason}
          onChangeText={setWaitingReason}
          multiline
          numberOfLines={3}
        />
        
        <TouchableOpacity
          style={styles.attachPhotoButton}
          onPress={() => handleImagePicker(setWaitingPhoto)}
          disabled={isLoading}
        >
          <Icon
            name="camera"
            type="ionicon"
            color={WHITE}
            size={moderateScale(20)}
          />
          <Text style={styles.attachPhotoButtonText}>Attach Photo</Text>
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
  };

  // 🔥 NEW: Render Pause UI
  const renderPauseUI = () => {
    if (!activities.Pause.isActive) return null;

    return (
      <View style={styles.specialActivityUIContainer}>
        <Text style={styles.specialActivityTitle}>Pause Activity</Text>
        
        <TouchableOpacity
          style={styles.attachPhotoButton}
          onPress={() => handleImagePicker(setPausePhoto)}
          disabled={isLoading}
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

  // 🔥 NEW: Render workday summary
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
            <Text style={styles.timerText}>{formatTime(workdayDuration)}</Text>
            
            <View style={styles.workdayControls}>
              {!isWorkdayActive ? (
                <TouchableOpacity
                  style={[styles.workdayButton, styles.startButton]}
                  onPress={startWorkday}
                  disabled={isLoading}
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
                  disabled={isLoading}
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
          </View>

          {/* Special Activity UIs */}
          {renderWaitingUI()}
          {renderPauseUI()}

          {/* Workday Summary */}
          {renderWorkdaySummary()}
        </ScrollView>
      )}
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
});

export default MainAppScreen;
