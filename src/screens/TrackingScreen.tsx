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
import { useFocusEffect } from "@react-navigation/native";
import MapView, { Marker, Polyline, PROVIDER_DEFAULT, UrlTile } from "react-native-maps";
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
import { getTrackingService, LocationPoint } from "@/services/Tracking";
import { getTodayBerlinDate } from "@/utils/timeUtils";
import { devReport } from "@/utils/devReport";
import DevFAB from "@/components/DevFAB";
import { useAppSelector } from "@/store/hooks";

interface LocationData {
  latitude: number;
  longitude: number;
  timestamp: number;
  accuracy?: number;
  speed?: number;
  bearing?: number;
}

// 🔥 NEW: Point type matching the API contract
interface Point {
  lat: number;
  lon: number;
  ts: number;
  accuracy?: number;
  speed?: number;
  bearing?: number;
}

const TrackingScreen: React.FC = () => {
  const [currentLocation, setCurrentLocation] = useState<LocationData | null>(null);
  const [locationHistory, setLocationHistory] = useState<LocationData[]>([]);
  const [isTracking, setIsTracking] = useState(false);
  const [hasLocationPermission, setHasLocationPermission] = useState(false);
  const [todayPoints, setTodayPoints] = useState<Point[]>([]);
  const [currentDate, setCurrentDate] = useState(getTodayBerlinDate());
  const [syncMessage, setSyncMessage] = useState("");
  const [isSyncing, setIsSyncing] = useState(false);
  const [isGpsSignalAvailable, setIsGpsSignalAvailable] = useState(false);
  const trackingIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const locationSubscriptionRef = useRef<Location.LocationSubscription | null>(null);
  
  // 🔥 NEW: Max buffer size to prevent memory issues
  const MAX_BUFFER_SIZE = 300;
  
  // Get tracking service and current workday
  const trackingService = getTrackingService();
  const { currentWorkday } = useAppSelector((state) => state.workday);

  // Check for location permission
  useEffect(() => {
    checkLocationPermission();
  }, []);

  // 🔥 FIXED: Only fetch data on mount, request permission when needed
  useEffect(() => {
    fetchTodayPoints();
    return () => {
      // 🔥 ENHANCED: Cleanup all tracking resources
      stopTracking();
      stopLocationUpdates();
    };
  }, []);

  // 🔥 FIXED: Request permission when entering Tracking tab
  useFocusEffect(
    React.useCallback(() => {
      if (__DEV__) console.log('🔍 [DEV] Tracking tab focused, refreshing map data...');
      
      checkLocationPermission();
      fetchTodayPoints();
    }, [currentDate])
  );

  // 🔥 NEW: Fetch today's points from the server
  const fetchTodayPoints = async () => {
    try {
      const response = await trackingService.getPointsByDate(currentDate, 'Europe/Berlin');
      if (response.success && response.data) {
        const points = response.data.points || [];
        setTodayPoints(points);
        if (__DEV__) console.log(`🔍 [DEV] Fetched ${points.length} points for ${currentDate}`);
      } else {
        if (__DEV__) console.error("🔍 [DEV] Failed to fetch today's points:", response.error);
        setTodayPoints([]);
      }
    } catch (error) {
      if (__DEV__) console.error("🔍 [DEV] Error fetching today's points:", error);
      setTodayPoints([]);
    }
  };

  const checkLocationPermission = async () => {
    try {
      const { status } = await Location.getForegroundPermissionsAsync();
      setHasLocationPermission(status === 'granted');
      
      if (status !== 'granted') {
        const { status: newStatus } = await Location.requestForegroundPermissionsAsync();
        setHasLocationPermission(newStatus === 'granted');
      }
    } catch (error) {
      if (__DEV__) console.error("🔍 [DEV] Error checking location permission:", error);
      setHasLocationPermission(false);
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

      // Start location updates for map display
      locationSubscriptionRef.current = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          timeInterval: 5000, // Update every 5 seconds for map display
          distanceInterval: 10, // Update every 10 meters
        },
        (location) => {
          setCurrentLocation({
            latitude: location.coords.latitude,
            longitude: location.coords.longitude,
            timestamp: location.timestamp,
            accuracy: location.coords.accuracy || undefined,
            speed: location.coords.speed || undefined,
            bearing: location.coords.heading || undefined,
          });
          setIsGpsSignalAvailable(true);
        }
      );

      if (__DEV__) console.log("🔍 [DEV] Location updates started for map display");
    } catch (error) {
      if (__DEV__) console.error("🔍 [DEV] Error starting location updates:", error);
      setIsGpsSignalAvailable(false);
    }
  };

  const stopLocationUpdates = () => {
    if (locationSubscriptionRef.current) {
      locationSubscriptionRef.current.remove();
      locationSubscriptionRef.current = null;
    }
  };

  // 🔥 NEW: Core tracking functionality with proper start/stop toggle
  const toggleTracking = async () => {
    if (isTracking) {
      stopTracking();
    } else {
      await startTracking();
    }
  };

  const startTracking = async () => {
    if (!hasLocationPermission) {
      Alert.alert(
        "Permission Required", 
        "Location permission is required for tracking.",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Grant Permission", onPress: checkLocationPermission }
        ]
      );
      return;
    }

    // Check if location services are enabled
    const isEnabled = await Location.hasServicesEnabledAsync();
    if (!isEnabled) {
      Alert.alert(
        "Location Services Disabled",
        "Please enable location services to use tracking functionality."
      );
      return;
    }

    // 🔥 FIX: Prevent duplicate intervals
    if (trackingIntervalRef.current) {
      if (__DEV__) console.log('🔍 [DEV] Tracking already active, ignoring duplicate start');
      return;
    }

    setIsTracking(true);
    if (__DEV__) console.log('🔍 [DEV] Starting GPS tracking with 10s interval...');

    // Start location updates for map display
    await startLocationUpdates();

    // 🔥 NEW: Start ~10 second interval for GPS point collection
    trackingIntervalRef.current = setInterval(async () => {
      try {
        const location = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.High,
        });

        const point: LocationData = {
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
          timestamp: location.timestamp,
          accuracy: location.coords.accuracy || undefined,
          speed: location.coords.speed || undefined,
          bearing: location.coords.heading || undefined,
        };

        // Add to local buffer with size limiting
        addPointToBuffer(point);

        // Add to today's polyline state for real-time map update
        const mapPoint: Point = {
          lat: point.latitude,
          lon: point.longitude,
          ts: point.timestamp,
          accuracy: point.accuracy,
          speed: point.speed,
          bearing: point.bearing,
        };

        setTodayPoints(prev => [...prev, mapPoint]);
        setIsGpsSignalAvailable(true);

        if (__DEV__) console.log(`🔍 [DEV] GPS point collected: ${point.latitude.toFixed(6)}, ${point.longitude.toFixed(6)}`);

      } catch (error) {
        if (__DEV__) console.error("🔍 [DEV] Error getting location during tracking:", error);
        setIsGpsSignalAvailable(false);
        
        // Handle GPS unavailable gracefully
        setSyncMessage("GPS signal unavailable, retrying...");
        setTimeout(() => setSyncMessage(""), 3000);
      }
    }, 10000); // 10 seconds

    setSyncMessage("Tracking started");
    setTimeout(() => setSyncMessage(""), 2000);
  };

  const stopTracking = () => {
    setIsTracking(false);
    
    // 🔥 FIX: Clear interval and prevent duplication
    if (trackingIntervalRef.current) {
      clearInterval(trackingIntervalRef.current);
      trackingIntervalRef.current = null;
    }

    // Keep buffer for sync - don't clear it
    if (__DEV__) console.log(`🔍 [DEV] Tracking stopped. Buffer contains ${locationHistory.length} points.`);
    
    setSyncMessage("Tracking stopped");
    setTimeout(() => setSyncMessage(""), 2000);
  };

  // 🔥 NEW: Add point to buffer with size limiting
  const addPointToBuffer = (point: LocationData) => {
    setLocationHistory(prev => {
      const newBuffer = [...prev, point];
      
      // 🔥 FIX: Limit buffer size and auto-sync when approaching limit
      if (newBuffer.length >= MAX_BUFFER_SIZE) {
        if (__DEV__) console.log(`🔍 [DEV] Buffer size limit reached (${MAX_BUFFER_SIZE}), triggering auto-sync...`);
        
        // Trigger auto-sync in next tick to avoid state update conflicts
        setTimeout(() => {
          if (!isSyncing) {
            syncPoints();
          }
        }, 100);
        
        return newBuffer; // Keep buffer until sync completes
      }
      
      return newBuffer;
    });
  };

  const syncPoints = async () => {
    if (__DEV__) {
      devReport.trackUiAction("TrackingScreen", "Sync Points", "syncPoints");
    }

    if (locationHistory.length === 0) {
      Alert.alert("No Points", "No GPS points to sync.");
      return;
    }

    try {
      setIsSyncing(true);
      setSyncMessage("Syncing points...");

      // Convert location history to API format
      const points = locationHistory.map((location) => ({
        lat: location.latitude,
        lon: location.longitude,
        ts: location.timestamp,
        accuracy: location.accuracy,
        speed: location.speed,
        bearing: location.bearing,
      }));

      // Upload points to server with workday_id if available
      const response = await trackingService.uploadPointsBatch({
        workday_id: currentWorkday?.id, // Include workday_id if active workday exists
        date: currentDate,
        tz: 'Europe/Berlin',
        points,
      });

      if (response.success) {
        setLocationHistory([]);
        await fetchTodayPoints();
        setSyncMessage("Sync completed successfully");
        Alert.alert("Sync Complete", `Successfully synced ${points.length} GPS points.`);
      } else {
        setSyncMessage("Sync failed");
        Alert.alert("Sync Failed", response.error || "Failed to sync GPS points. Please try again.");
      }
    } catch (error) {
      if (__DEV__) console.error("🔍 [DEV] Error syncing points:", error);
      setSyncMessage("Sync failed");
      Alert.alert("Sync Failed", "Failed to sync GPS points. Please try again.");
    } finally {
      setIsSyncing(false);
    }
  };

  // Generate polyline from today's points for map display
  const generatePolyline = () => {
    if (todayPoints.length === 0) return [];
    
    return todayPoints.map(point => ({
      latitude: point.lat,
      longitude: point.lon,
    }));
  };

  // Get initial map region
  const getInitialRegion = () => {
    if (currentLocation) {
      return {
        latitude: currentLocation.latitude,
        longitude: currentLocation.longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      };
    }
    
    if (todayPoints.length > 0) {
      const firstPoint = todayPoints[0];
      return {
        latitude: firstPoint.lat,
        longitude: firstPoint.lon,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      };
    }
    
    // Default to Berlin if no location data
    return {
      latitude: 52.5200,
      longitude: 13.4050,
      latitudeDelta: 0.01,
      longitudeDelta: 0.01,
    };
  };

  return (
    <SafeAreaView style={styles.container}>
      <CustomHeader />
      
      <View style={styles.content}>
        {/* Current Location Info */}
        <View style={styles.locationCard}>
          {currentLocation ? (
            <>
              <Text style={styles.locationText}>Current Location</Text>
              <Text style={styles.locationSubtext}>
                Lat: {currentLocation.latitude.toFixed(6)}
              </Text>
              <Text style={styles.locationSubtext}>
                Lng: {currentLocation.longitude.toFixed(6)}
              </Text>
              {currentLocation.accuracy && (
                <Text style={styles.locationSubtext}>
                  Accuracy: ±{Math.round(currentLocation.accuracy)}m
                </Text>
              )}
            </>
          ) : (
            <>
              <Text style={styles.noLocationText}>No GPS Signal</Text>
              <Text style={styles.waitingText}>Waiting for location...</Text>
            </>
          )}
        </View>

        {/* Status Information */}
        <View style={styles.statusCard}>
          <Text style={styles.statusTitle}>Tracking Status</Text>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Tracking:</Text>
            <Text style={[styles.statusValue, { color: isTracking ? '#4CAF50' : '#F44336' }]}>
              {isTracking ? 'Active' : 'Stopped'}
            </Text>
          </View>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>GPS Signal:</Text>
            <Text style={[styles.statusValue, { color: isGpsSignalAvailable ? '#4CAF50' : '#F44336' }]}>
              {isGpsSignalAvailable ? 'Available' : 'Unavailable'}
            </Text>
          </View>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Location Permission:</Text>
            <Text style={[styles.statusValue, { color: hasLocationPermission ? '#4CAF50' : '#F44336' }]}>
              {hasLocationPermission ? 'Granted' : 'Denied'}
            </Text>
          </View>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Buffered Points:</Text>
            <Text style={styles.statusValue}>{locationHistory.length}</Text>
          </View>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Today's Points:</Text>
            <Text style={styles.statusValue}>{todayPoints.length}</Text>
          </View>
        </View>

        {/* Map */}
        <View style={styles.mapContainer}>
          <MapView
            style={styles.map}
            provider={PROVIDER_DEFAULT}
            showsUserLocation={true}
            showsMyLocationButton={true}
            followsUserLocation={false}
            initialRegion={getInitialRegion()}
          >
            {/* Today's tracking polyline */}
            {todayPoints.length > 1 && (
              <Polyline
                coordinates={generatePolyline()}
                strokeColor={PRIMARY_ORANGE}
                strokeWidth={3}
                lineDashPattern={[1]}
              />
            )}
            
            {/* Current location marker */}
            {currentLocation && (
              <Marker
                coordinate={{
                  latitude: currentLocation.latitude,
                  longitude: currentLocation.longitude,
                }}
                title="Current Location"
                description={`Accuracy: ±${Math.round(currentLocation.accuracy || 0)}m`}
              />
            )}
          </MapView>
        </View>

        {/* Action Buttons */}
        <View style={styles.actionButtons}>
          {/* 🔥 NEW: Start/Stop Tracking Toggle */}
          <TouchableOpacity
            style={[
              styles.trackingButton, 
              isTracking && styles.trackingButtonActive,
              !hasLocationPermission && styles.trackingButtonDisabled
            ]}
            onPress={toggleTracking}
            disabled={!hasLocationPermission}
          >
            <Text style={[
              styles.trackingButtonText,
              isTracking && styles.trackingButtonTextActive
            ]}>
              {isTracking ? "Stop Tracking" : "Start Tracking"}
            </Text>
          </TouchableOpacity>

          {/* Permission Denied Message */}
          {!hasLocationPermission && (
            <View style={styles.permissionMessage}>
              <Text style={styles.permissionMessageText}>
                Location permission is required for tracking
              </Text>
              <TouchableOpacity
                style={styles.permissionButton}
                onPress={checkLocationPermission}
              >
                <Text style={styles.permissionButtonText}>Grant Permission</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Sync Button */}
          {locationHistory.length > 0 && (
            <TouchableOpacity
              style={[styles.syncButton, isSyncing && styles.syncButtonDisabled]}
              onPress={syncPoints}
              disabled={isSyncing}
            >
              <Text style={styles.syncButtonText}>
                {isSyncing ? "Syncing..." : `Sync ${locationHistory.length} Points`}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Sync Message */}
        {syncMessage ? (
          <View style={styles.syncMessageContainer}>
            <Text style={styles.syncMessage}>{syncMessage}</Text>
          </View>
        ) : null}
      </View>
      
      {/* 🔥 DEV-ONLY: Development diagnostics FAB */}
      <DevFAB screenName="TrackingScreen" />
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
    padding: horizontalScale(20),
  },
  locationCard: {
    backgroundColor: WHITE,
    borderRadius: moderateScale(10),
    padding: horizontalScale(15),
    marginBottom: verticalScale(15),
    shadowColor: BLACK,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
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
  statusCard: {
    backgroundColor: WHITE,
    borderRadius: moderateScale(10),
    padding: horizontalScale(15),
    marginBottom: verticalScale(15),
    shadowColor: BLACK,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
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
    marginBottom: verticalScale(5),
  },
  statusLabel: {
    fontSize: moderateScale(14),
    color: MEDIUM_GRAY,
    marginRight: horizontalScale(10),
    flex: 1,
  },
  statusValue: {
    fontSize: moderateScale(14),
    fontWeight: "bold",
    flex: 1,
  },
  mapContainer: {
    height: verticalScale(300),
    borderRadius: moderateScale(10),
    overflow: "hidden",
    marginBottom: verticalScale(20),
  },
  map: {
    flex: 1,
  },
  actionButtons: {
    marginBottom: verticalScale(20),
    gap: verticalScale(10),
  },
  trackingButton: {
    backgroundColor: PRIMARY_ORANGE,
    borderRadius: moderateScale(10),
    paddingVertical: verticalScale(15),
    alignItems: "center",
  },
  trackingButtonActive: {
    backgroundColor: '#F44336', // Red for stop
  },
  trackingButtonDisabled: {
    backgroundColor: MEDIUM_GRAY,
    opacity: 0.6,
  },
  trackingButtonText: {
    color: WHITE,
    fontSize: moderateScale(16),
    fontWeight: "bold",
  },
  trackingButtonTextActive: {
    color: WHITE,
  },
  permissionMessage: {
    backgroundColor: '#FFF3CD',
    borderRadius: moderateScale(10),
    padding: verticalScale(15),
    alignItems: "center",
    borderWidth: 1,
    borderColor: '#FFEAA7',
  },
  permissionMessageText: {
    color: '#856404',
    fontSize: moderateScale(14),
    textAlign: "center",
    marginBottom: verticalScale(10),
  },
  permissionButton: {
    backgroundColor: PRIMARY_ORANGE,
    borderRadius: moderateScale(8),
    paddingVertical: verticalScale(8),
    paddingHorizontal: horizontalScale(16),
  },
  permissionButtonText: {
    color: WHITE,
    fontSize: moderateScale(14),
    fontWeight: "600",
  },
  syncButton: {
    backgroundColor: "#2196F3",
    borderRadius: moderateScale(10),
    paddingVertical: verticalScale(15),
    alignItems: "center",
  },
  syncButtonDisabled: {
    backgroundColor: MEDIUM_GRAY,
  },
  syncButtonText: {
    color: WHITE,
    fontSize: moderateScale(16),
    fontWeight: "bold",
  },
  syncMessageContainer: {
    backgroundColor: WHITE,
    borderRadius: moderateScale(10),
    padding: horizontalScale(15),
    alignItems: "center",
  },
  syncMessage: {
    fontSize: moderateScale(14),
    color: DARK_GRAY,
  },
});

export default TrackingScreen;