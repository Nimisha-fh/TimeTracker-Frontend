import * as React from "react";
import { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from "react-native-maps";
import * as Location from "expo-location";
import CustomHeader from "@/components/CustomHeader";
import {
  PRIMARY_ORANGE,
  DARK_GRAY,
  MEDIUM_GRAY,
  LIGHT_GRAY,
  WHITE,
  BLACK,
} from "@/constants/colors";
import { horizontalScale, verticalScale, moderateScale } from "@/utils/scaleUtils";
import { activityTrackingService } from "@/services/ActivityTracking";
import { useActivityLogsService } from "@/services/ActivityLogs";

interface LocationData {
  latitude: number;
  longitude: number;
  timestamp: number;
}

const TrackingScreen: React.FC = () => {
  const [isTracking, setIsTracking] = useState(false);
  const [location, setLocation] = useState<Location.LocationObject | null>(
    null
  );
  const [locationHistory, setLocationHistory] = useState<LocationData[]>([]);
  const [hasLocationPermission, setHasLocationPermission] = useState(false);
  const [isGpsSignalAvailable, setIsGpsSignalAvailable] = useState(false);

  const locationSubscriptionRef = useRef<Location.LocationSubscription | null>(
    null
  );
  const mapRef = useRef<MapView>(null);
  const activityLogsService = useActivityLogsService();

  // Request location permissions and check for active tracking
  useEffect(() => {
    const initializeTracking = async () => {
      await requestLocationPermission();

      // Check if there's an active walking activity from both service and backend
      const hasActiveTracking =
        activityTrackingService.isTracking &&
        activityTrackingService.currentActivity === "walking";

      if (hasActiveTracking) {
        setIsTracking(true);
      } else {
        // Double check with backend API
        try {
          const response = await activityLogsService.getActiveActivities();
          if (response.active_activities) {
            const walkingActivity = response.active_activities.find(
              (activity) => activity.activity_type === "walking"
            );
            if (walkingActivity) {
              setIsTracking(true);
              console.log("Found active walking activity, starting tracking");
            }
          }
        } catch (error) {
          console.error("Error checking active activities on mount:", error);
        }
      }
    };

    initializeTracking();
  }, []);

  // Monitor walking activity status and start/stop tracking accordingly
  useEffect(() => {
    const checkWalkingActivityStatus = async () => {
      try {
        const response = await activityLogsService.getActiveActivities();

        if (response.active_activities) {
          const walkingActivity = response.active_activities.find(
            (activity) => activity.activity_type === "walking"
          );

          if (walkingActivity && !isTracking) {
            // Walking activity is active but we're not tracking - start tracking
            console.log("Walking activity started, starting tracking");
            setIsTracking(true);
            setLocationHistory([]);
            // Ensure location updates are started
            if (hasLocationPermission) {
              startLocationUpdates();
            }
          } else if (!walkingActivity && isTracking) {
            // No walking activity is active but we're still tracking - stop tracking
            console.log("Walking activity stopped, stopping tracking");
            stopTracking();
          }
        } else if (isTracking) {
          // No active activities at all, stop tracking
          console.log("No active activities found, stopping tracking");
          stopTracking();
        }
      } catch (error) {
        console.error("Error checking walking activity status:", error);
      }
    };

    // Check every 5 seconds if walking activity status has changed
    const interval = setInterval(checkWalkingActivityStatus, 5000);

    return () => {
      clearInterval(interval);
    };
  }, [isTracking, activityLogsService, hasLocationPermission]);

  const requestLocationPermission = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === "granted") {
        setHasLocationPermission(true);
        startLocationUpdates();
      } else {
        Alert.alert(
          "Permission Denied",
          "Location permission is required for tracking functionality."
        );
      }
    } catch (error) {
      console.error("Error requesting location permission:", error);
    }
  };

  const startLocationUpdates = async () => {
    try {
      // Check if location services are enabled
      const isEnabled = await Location.hasServicesEnabledAsync();
      if (!isEnabled) {
        Alert.alert(
          "Location Services Disabled",
          "Please enable location services to use tracking functionality."
        );
        return;
      }

      // Start location updates
      locationSubscriptionRef.current = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          timeInterval: 5000, // Update every 5 seconds
          distanceInterval: 10, // Update every 10 meters
        },
        (newLocation) => {
          setLocation(newLocation);
          setIsGpsSignalAvailable(true);

          // Add to location history
          setLocationHistory((prev) => [
            ...prev,
            {
              latitude: newLocation.coords.latitude,
              longitude: newLocation.coords.longitude,
              timestamp: Date.now(),
            },
          ]);

          // Center map on current location
          if (mapRef.current) {
            mapRef.current.animateToRegion({
              latitude: newLocation.coords.latitude,
              longitude: newLocation.coords.longitude,
              latitudeDelta: 0.01,
              longitudeDelta: 0.01,
            });
          }
        }
      );
    } catch (error) {
      console.error("Error starting location updates:", error);
      setIsGpsSignalAvailable(false);
    }
  };

  const stopLocationUpdates = () => {
    if (locationSubscriptionRef.current) {
      locationSubscriptionRef.current.remove();
      locationSubscriptionRef.current = null;
    }
  };

  const startTracking = () => {
    setIsTracking(true);
    setLocationHistory([]);
    Alert.alert("Tracking Started", "Your activity tracking has begun!");
  };

  const stopTracking = () => {
    setIsTracking(false);
    stopLocationUpdates();
    activityTrackingService.stopActivity();
    Alert.alert("Tracking Stopped", "Activity tracking has been stopped.");
  };

  const getStatusColor = () => {
    return isTracking ? "#4CAF50" : "#F44336";
  };

  const getStatusText = () => {
    return isTracking ? "Tracking Active" : "Tracking Inactive";
  };

  return (
    <SafeAreaView style={styles.container}>
      <CustomHeader title="Location Tracking" />

      <View style={styles.content}>
        {/* Location Tracking Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Location Tracking</Text>
            <View
              style={[styles.statusDot, { backgroundColor: getStatusColor() }]}
            />
          </View>

          {/* Location Data Card */}
          <View style={styles.card}>
            {isGpsSignalAvailable && location ? (
              <>
                <Text style={styles.locationText}>GPS Signal Available</Text>
                <Text style={styles.locationSubtext}>
                  Latitude: {location.coords.latitude.toFixed(6)}
                </Text>
                <Text style={styles.locationSubtext}>
                  Longitude: {location.coords.longitude.toFixed(6)}
                </Text>
              </>
            ) : (
              <>
                <Text style={styles.noLocationText}>
                  No location data available
                </Text>
                <Text style={styles.waitingText}>
                  Waiting for GPS signal...
                </Text>
              </>
            )}
          </View>

          {/* Interactive Map Card */}
          <View style={styles.card}>
            <View style={styles.mapIconContainer}>
              <Text style={styles.mapIcon}>📍</Text>
              <Text style={styles.mapText}>
                Interactive map will be available on mobile devices
              </Text>
            </View>
          </View>
        </View>

        {/* Map Section */}
        {hasLocationPermission && (
          <View style={styles.mapContainer}>
            <MapView
              ref={mapRef}
              style={styles.map}
              provider={PROVIDER_GOOGLE}
              showsUserLocation={true}
              showsMyLocationButton={true}
              initialRegion={{
                latitude: location?.coords.latitude || 37.78825,
                longitude: location?.coords.longitude || -122.4324,
                latitudeDelta: 0.0922,
                longitudeDelta: 0.0421,
              }}
            >
              {/* Draw route from location history */}
              {locationHistory.length > 1 && (
                <Polyline
                  coordinates={locationHistory.map((loc) => ({
                    latitude: loc.latitude,
                    longitude: loc.longitude,
                  }))}
                  strokeColor={PRIMARY_ORANGE}
                  strokeWidth={3}
                />
              )}

              {/* Mark start and end points */}
              {locationHistory.length > 0 && (
                <>
                  <Marker
                    coordinate={{
                      latitude: locationHistory[0].latitude,
                      longitude: locationHistory[0].longitude,
                    }}
                    title="Start Point"
                    pinColor="green"
                  />
                  {locationHistory.length > 1 && (
                    <Marker
                      coordinate={{
                        latitude:
                          locationHistory[locationHistory.length - 1].latitude,
                        longitude:
                          locationHistory[locationHistory.length - 1].longitude,
                      }}
                      title="Current Location"
                      pinColor="red"
                    />
                  )}
                </>
              )}
            </MapView>
          </View>
        )}

        {/* Tracking Status Section */}
        <View style={styles.statusSection}>
          <Text style={styles.statusTitle}>Tracking Status</Text>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Status:</Text>
            <Text style={[styles.statusValue, { color: getStatusColor() }]}>
              {getStatusText()}
            </Text>
          </View>
        </View>

        {/* Action Buttons */}
        <View style={styles.actionButtons}>
          {!isTracking ? (
            <TouchableOpacity
              style={styles.startButton}
              onPress={startTracking}
            >
              <Text style={styles.startButtonText}>Start Tracking</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity style={styles.stopButton} onPress={stopTracking}>
              <Text style={styles.stopButtonText}>Stop Tracking</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: LIGHT_GRAY,
  },
  content: {
    flex: 1,
    paddingHorizontal: horizontalScale(20),
    paddingTop: verticalScale(20),
  },
  section: {
    marginBottom: verticalScale(20),
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: verticalScale(15),
  },
  sectionTitle: {
    fontSize: moderateScale(20),
    fontWeight: "bold",
    color: DARK_GRAY,
    marginRight: horizontalScale(10),
  },
  statusDot: {
    width: moderateScale(12),
    height: moderateScale(12),
    borderRadius: moderateScale(6),
  },
  card: {
    backgroundColor: WHITE,
    borderRadius: moderateScale(10),
    padding: moderateScale(15),
    marginBottom: verticalScale(10),
    shadowColor: BLACK,
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  locationText: {
    fontSize: moderateScale(16),
    fontWeight: "bold",
    color: DARK_GRAY,
    marginBottom: verticalScale(5),
  },
  locationSubtext: {
    fontSize: moderateScale(14),
    color: MEDIUM_GRAY,
    marginBottom: verticalScale(2),
  },
  noLocationText: {
    fontSize: moderateScale(16),
    fontWeight: "bold",
    color: MEDIUM_GRAY,
    marginBottom: verticalScale(5),
  },
  waitingText: {
    fontSize: moderateScale(14),
    color: MEDIUM_GRAY,
  },
  mapIconContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  mapIcon: {
    fontSize: moderateScale(20),
    marginRight: horizontalScale(10),
  },
  mapText: {
    fontSize: moderateScale(14),
    color: PRIMARY_ORANGE,
    flex: 1,
  },
  mapContainer: {
    height: verticalScale(200),
    borderRadius: moderateScale(10),
    overflow: "hidden",
    marginBottom: verticalScale(20),
  },
  map: {
    flex: 1,
  },
  statusSection: {
    backgroundColor: WHITE,
    borderRadius: moderateScale(10),
    padding: moderateScale(15),
    marginBottom: verticalScale(20),
  },
  statusTitle: {
    fontSize: moderateScale(16),
    fontWeight: "bold",
    color: DARK_GRAY,
    marginBottom: verticalScale(10),
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  statusLabel: {
    fontSize: moderateScale(14),
    color: MEDIUM_GRAY,
    marginRight: horizontalScale(10),
  },
  statusValue: {
    fontSize: moderateScale(14),
    fontWeight: "bold",
  },
  actionButtons: {
    marginBottom: verticalScale(20),
  },
  startButton: {
    backgroundColor: PRIMARY_ORANGE,
    borderRadius: moderateScale(10),
    paddingVertical: verticalScale(15),
    alignItems: "center",
  },
  startButtonText: {
    color: WHITE,
    fontSize: moderateScale(16),
    fontWeight: "bold",
  },
  stopButton: {
    backgroundColor: "#F44336",
    borderRadius: moderateScale(10),
    paddingVertical: verticalScale(15),
    alignItems: "center",
  },
  stopButtonText: {
    color: WHITE,
    fontSize: moderateScale(16),
    fontWeight: "bold",
  },
});

export default TrackingScreen;
