import * as React from "react";
import { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Platform,
  ScrollView,
} from "react-native";
import { WebView } from "react-native-webview";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
// import MapView, { Marker, Polyline, PROVIDER_DEFAULT } from "react-native-maps";
import * as Location from "expo-location";
import CustomHeader from "../components/CustomHeader";
import {
  PRIMARY_ORANGE,
  DARK_GRAY,
  MEDIUM_GRAY,
  LIGHT_GRAY,
  WHITE,
  BLACK,
} from "../constants/colors";
import { horizontalScale, verticalScale, moderateScale } from "../utils/scaleUtils";
import { getTrackingService, LocationPoint } from "../services/Tracking";
import { getTodayBerlinDate } from "../utils/timeUtils";
import { devReport } from "../utils/devReport";
import { useAppSelector } from "../store/hooks";
import WebMap from "../components/WebMap";

interface LocationData {
  latitude: number;
  longitude: number;
  timestamp: number;
  accuracy?: number;
  speed?: number;
  bearing?: number;
}

// Point type matching the MongoDB API contract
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
  const webViewRef = useRef<WebView>(null);
  
  // Max buffer size to prevent memory issues
  const MAX_BUFFER_SIZE = 300;
  
  // Get tracking service and current workday
  const trackingService = getTrackingService();
  const { currentWorkday } = useAppSelector((state) => state.workday);

  // Check for location permission
  useEffect(() => {
    checkLocationPermission();
  }, []);

  // Only fetch data on mount, request permission when needed
  useEffect(() => {
    fetchTodayPoints();
    // Get current location immediately for map display
    getCurrentLocationForMap();
    return () => {
      // Cleanup all tracking resources
      stopTracking();
      stopLocationUpdates();
    };
  }, []);

  // Update GPS signal status when current location changes
  useEffect(() => {
    if (currentLocation) {
      // Real GPS location detected
      setIsGpsSignalAvailable(true);
      if (__DEV__) console.log(`🔍 [DEV] GPS Signal Updated: Available (REAL GPS)`);
      if (__DEV__) console.log(`🔍 [DEV] REAL Location: ${currentLocation.latitude.toFixed(6)}, ${currentLocation.longitude.toFixed(6)}`);
      if (__DEV__) console.log(`🔍 [DEV] Accuracy: ±${Math.round(currentLocation.accuracy || 0)}m`);
    } else {
      // No GPS signal
      setIsGpsSignalAvailable(false);
      if (__DEV__) console.log(`🔍 [DEV] GPS Signal Updated: Unavailable (no real GPS)`);
    }
  }, [currentLocation]);

  // Force location update when component mounts
  useEffect(() => {
    const forceLocationUpdate = async () => {
      if (__DEV__) console.log("🔍 [DEV] Force location update on mount");
      await getCurrentLocationForMap();
    };
    
    // Small delay to ensure component is fully mounted
    const timer = setTimeout(forceLocationUpdate, 1000);
    return () => clearTimeout(timer);
  }, []);

  // Auto-start tracking if we have location permission and an active workday
  useEffect(() => {
    if (hasLocationPermission && currentWorkday?.id && !isTracking) {
      if (__DEV__) console.log("🔍 [DEV] Auto-starting tracking - permission granted and workday active");
      // Small delay to ensure everything is ready
      const timer = setTimeout(() => {
        startTracking();
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [hasLocationPermission, currentWorkday?.id, isTracking]);

  // Request permission when entering Tracking tab
  useFocusEffect(
    React.useCallback(() => {
      if (__DEV__) console.log('🔍 [DEV] Tracking tab focused, refreshing map data...');
      
      checkLocationPermission();
      fetchTodayPoints();
      // Get current location when screen is focused
      getCurrentLocationForMap();
    }, [currentDate])
  );

  // Fetch today's points from MongoDB
  const fetchTodayPoints = async () => {
    try {
      // WAIT for token to be available before making API call
      const { default: AsyncStorage } = await import('@react-native-async-storage/async-storage');
      const token = await AsyncStorage.getItem('access_token');
      
      if (!token) {
        if (__DEV__) console.warn('[GPS] No access token available, skipping fetch');
        return;
      }
      
      if (__DEV__) console.log(`🔍 [DEV] Fetching points for date: ${currentDate}`);
      
      const response = await trackingService.getPointsByDate(currentDate, 'Europe/Berlin');
      if (response.success && response.data) {
        const points = response.data.points || [];
        setTodayPoints(points);
        if (__DEV__) console.log(`🔍 [DEV] Fetched ${points.length} points from MongoDB for ${currentDate}`);
      } else {
        if (__DEV__) console.log("🔍 [DEV] No points available from backend (expected for new users)");
        setTodayPoints([]);
      }
    } catch (error) {
      if (__DEV__) console.log("🔍 [DEV] Backend connection issue (expected for new users)");
      setTodayPoints([]);
    }
  };

  const checkLocationPermission = async () => {
    try {
      if (__DEV__) console.log("🔍 [DEV] Checking location permission...");
      
      // First check if location services are enabled
      const isEnabled = await Location.hasServicesEnabledAsync();
      if (__DEV__) console.log(`🔍 [DEV] Location services enabled: ${isEnabled}`);
      
      if (!isEnabled) {
        if (__DEV__) console.log("🔍 [DEV] Location services disabled");
        setHasLocationPermission(false);
        return;
      }
      
      const { status } = await Location.getForegroundPermissionsAsync();
      if (__DEV__) console.log(`🔍 [DEV] Current permission status: ${status}`);
      
      setHasLocationPermission(status === 'granted');
      
      if (status !== 'granted') {
        if (__DEV__) console.log("🔍 [DEV] Requesting location permission...");
        const { status: newStatus } = await Location.requestForegroundPermissionsAsync();
        if (__DEV__) console.log(`🔍 [DEV] New permission status: ${newStatus}`);
        setHasLocationPermission(newStatus === 'granted');
        
        // If permission granted, immediately get location
        if (newStatus === 'granted') {
          if (__DEV__) console.log("🔍 [DEV] Permission granted, getting location immediately...");
          setTimeout(() => getCurrentLocationForMap(), 1000);
        }
      } else {
        // If already granted, get location immediately
        if (__DEV__) console.log("🔍 [DEV] Permission already granted, getting location immediately...");
        setTimeout(() => getCurrentLocationForMap(), 1000);
      }
    } catch (error) {
      if (__DEV__) console.error("🔍 [DEV] Error checking location permission:", error);
      setHasLocationPermission(false);
    }
  };

  // Get current location for map display (without starting tracking)
  const getCurrentLocationForMap = async () => {
    try {
      if (__DEV__) console.log("🔍 [DEV] Getting REAL current location for map...");
      
      // Check if location services are enabled first
      const isEnabled = await Location.hasServicesEnabledAsync();
      if (__DEV__) console.log(`🔍 [DEV] Location services enabled: ${isEnabled}`);
      
      if (!isEnabled) {
        Alert.alert(
          "Location Services Disabled",
          "Please enable location services in your device settings to get your real GPS position."
        );
        return;
      }
      
      // Check permission synchronously
      const { status } = await Location.getForegroundPermissionsAsync();
      if (__DEV__) console.log(`🔍 [DEV] Current permission status: ${status}`);
      
      let permissionGranted = status === 'granted';
      
      if (!permissionGranted) {
        if (__DEV__) console.log("🔍 [DEV] Requesting location permission...");
        const { status: newStatus } = await Location.requestForegroundPermissionsAsync();
        if (__DEV__) console.log(`🔍 [DEV] New permission status: ${newStatus}`);
        permissionGranted = newStatus === 'granted';
      }
      
      setHasLocationPermission(permissionGranted);
      
      if (permissionGranted) {
        if (__DEV__) console.log("🔍 [DEV] Permission granted, getting REAL GPS location...");
        
        // Use maximum accuracy for real GPS tracking
        const location = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.BestForNavigation,
          timeInterval: 10000, // 10 seconds timeout
          distanceInterval: 1, // Update every 1 meter
        });

        if (__DEV__) console.log("🔍 [DEV] REAL GPS location received:", {
          lat: location.coords.latitude,
          lng: location.coords.longitude,
          accuracy: location.coords.accuracy,
          timestamp: new Date(location.timestamp).toLocaleString(),
          speed: location.coords.speed,
          heading: location.coords.heading,
          altitude: location.coords.altitude,
          altitudeAccuracy: location.coords.altitudeAccuracy,
        });

        const newLocation = {
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
          timestamp: location.timestamp,
          accuracy: location.coords.accuracy || undefined,
          speed: location.coords.speed || undefined,
          bearing: location.coords.heading || undefined,
        };

        setCurrentLocation(newLocation);
        setIsGpsSignalAvailable(true);
        
        if (__DEV__) console.log(`🔍 [DEV] REAL location set for map: ${location.coords.latitude.toFixed(6)}, ${location.coords.longitude.toFixed(6)}`);
        if (__DEV__) console.log(`🔍 [DEV] GPS Signal Available: true`);
        if (__DEV__) console.log(`🔍 [DEV] Accuracy: ±${Math.round(location.coords.accuracy || 0)}m`);
        
        // Show success message
        Alert.alert(
          "GPS Location Found!",
          `Your real GPS position: ${location.coords.latitude.toFixed(6)}, ${location.coords.longitude.toFixed(6)}\nAccuracy: ±${Math.round(location.coords.accuracy || 0)}m`
        );
        
      } else {
        if (__DEV__) console.log("🔍 [DEV] Location permission not granted - cannot get real GPS");
        setIsGpsSignalAvailable(false);
        setCurrentLocation(null); // Don't set fake location
        Alert.alert(
          "Location Permission Required",
          "Please grant location permission to get your real GPS position."
        );
      }
    } catch (error) {
      if (__DEV__) console.error("🔍 [DEV] Error getting REAL current location:", error);
      setIsGpsSignalAvailable(false);
      setCurrentLocation(null); // Don't set fake location on error
      Alert.alert(
        "GPS Error",
        "Failed to get your real GPS location. Please check your device GPS settings and try again."
      );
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

      // Start location updates for map display with maximum accuracy
      locationSubscriptionRef.current = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.BestForNavigation,
          timeInterval: 3000, // Update every 3 seconds for real-time tracking
          distanceInterval: 1, // Update every 1 meter for precise tracking
        },
        (location) => {
          if (__DEV__) console.log("🔍 [DEV] REAL GPS update received:", {
            lat: location.coords.latitude,
            lng: location.coords.longitude,
            accuracy: location.coords.accuracy,
            speed: location.coords.speed,
            heading: location.coords.heading,
          });
          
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

  // Core tracking functionality with proper start/stop toggle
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

    // Prevent duplicate intervals
    if (trackingIntervalRef.current) {
      if (__DEV__) console.log('🔍 [DEV] Tracking already active, ignoring duplicate start');
      return;
    }

    setIsTracking(true);
    if (__DEV__) console.log('🔍 [DEV] Starting MongoDB GPS tracking...');

    // Set workday ID for tracking service
    if (currentWorkday?.id) {
      console.log(`Starting tracking for workday: ${currentWorkday.id}`);
    }

    // Start location updates for map display
    await startLocationUpdates();

    // Start 5 second interval for REAL GPS point collection
    trackingIntervalRef.current = setInterval(async () => {
      try {
        const location = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.BestForNavigation,
          timeInterval: 5000,
          distanceInterval: 1,
        });

        if (__DEV__) console.log("🔍 [DEV] REAL GPS point collected:", {
          lat: location.coords.latitude,
          lng: location.coords.longitude,
          accuracy: location.coords.accuracy,
          speed: location.coords.speed,
          heading: location.coords.heading,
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

        if (__DEV__) console.log(`🔍 [DEV] REAL GPS point added to buffer: ${point.latitude.toFixed(6)}, ${point.longitude.toFixed(6)}`);

      } catch (error) {
        if (__DEV__) console.error("🔍 [DEV] Error getting REAL location during tracking:", error);
        setIsGpsSignalAvailable(false);
        
        // Handle GPS unavailable gracefully
        setSyncMessage("GPS signal unavailable, retrying...");
        setTimeout(() => setSyncMessage(""), 3000);
      }
    }, 5000); // 5 seconds for more frequent real GPS tracking

    setSyncMessage("MongoDB tracking started");
    setTimeout(() => setSyncMessage(""), 2000);
  };

  const stopTracking = () => {
    setIsTracking(false);
    
    // Clear interval and prevent duplication
    if (trackingIntervalRef.current) {
      clearInterval(trackingIntervalRef.current);
      trackingIntervalRef.current = null;
    }

    // Stop GPS tracking
    console.log('Stopping GPS tracking');

    // Keep buffer for sync - don't clear it
    if (__DEV__) console.log(`🔍 [DEV] MongoDB tracking stopped. Buffer contains ${locationHistory.length} points.`);
    
    setSyncMessage("MongoDB tracking stopped");
    setTimeout(() => setSyncMessage(""), 2000);
  };

  // Add point to buffer with size limiting
  const addPointToBuffer = (point: LocationData) => {
    setLocationHistory(prev => {
      const newBuffer = [...prev, point];
      
      // Limit buffer size and auto-sync when approaching limit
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
      Alert.alert("No Points", "No GPS points to sync to MongoDB.");
      return;
    }

    try {
      setIsSyncing(true);
      setSyncMessage("Syncing points to MongoDB...");

      // Convert location history to MongoDB API format
      const points = locationHistory.map((location) => ({
        lat: location.latitude,
        lon: location.longitude,
        ts: location.timestamp,
        accuracy: location.accuracy,
        speed: location.speed,
        bearing: location.bearing,
      }));

      // Upload points to MongoDB backend
      const response = await trackingService.uploadPointsBatch({
        workday_id: currentWorkday?.id, // Include workday_id if active workday exists
        date: currentDate,
        tz: 'Europe/Berlin',
        points,
      });

      if (response.success) {
        setLocationHistory([]);
        await fetchTodayPoints();
        setSyncMessage("✅ Sync completed");
        setTimeout(() => setSyncMessage(""), 3000);
      } else {
        if (response.status === 401) {
          setSyncMessage("⚠️ Login required for sync");
          setTimeout(() => setSyncMessage(""), 3000);
        } else {
          setSyncMessage("⚠️ Sync failed - will retry later");
          setTimeout(() => setSyncMessage(""), 3000);
        }
      }
    } catch (error) {
      if (__DEV__) console.log("🔍 [DEV] Sync error (expected for new users):", error);
      setSyncMessage("⚠️ Sync failed - will retry later");
      setTimeout(() => setSyncMessage(""), 3000);
    } finally {
      setIsSyncing(false);
    }
  };

  // Generate polyline from today's points for map display (temporarily disabled)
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
    
    // Default to Dortmund-Kley if no location data
    return {
      latitude: 51.5150, // Dortmund-Kley coordinates (Echeloh 66, 44149)
      longitude: 7.4700,
      latitudeDelta: 0.01,
      longitudeDelta: 0.01,
    };
  };

  return (
    <SafeAreaView style={styles.container}>
      <CustomHeader />
      
      <ScrollView style={styles.content} showsVerticalScrollIndicator={true}>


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
            <Text style={styles.statusLabel}>MongoDB Points:</Text>
            <Text style={styles.statusValue}>{todayPoints.length}</Text>
          </View>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Backend Status:</Text>
            <Text style={[styles.statusValue, { color: '#4CAF50' }]}>
              MongoDB Ready
            </Text>
          </View>
          
          {/* Real Location Info */}
          <View style={styles.debugSection}>
            <Text style={styles.debugTitle}>📍 Your Real Location:</Text>
            {currentLocation ? (
              <>
                <Text style={styles.debugText}>Latitude: {currentLocation.latitude.toFixed(6)}</Text>
                <Text style={styles.debugText}>Longitude: {currentLocation.longitude.toFixed(6)}</Text>
                <Text style={styles.debugText}>Accuracy: ±{Math.round(currentLocation.accuracy || 0)}m</Text>
                <Text style={styles.debugText}>GPS Signal: {isGpsSignalAvailable ? '✅ Available' : '❌ Unavailable'}</Text>
                <Text style={styles.debugText}>Timestamp: {new Date(currentLocation.timestamp).toLocaleString()}</Text>
              </>
            ) : (
              <Text style={styles.debugText}>❌ No GPS location available</Text>
            )}
            <Text style={styles.debugText}>Permission: {hasLocationPermission ? '✅ Granted' : '❌ Denied'}</Text>
            <Text style={styles.debugText}>Tracking: {isTracking ? '🟢 Active' : '🔴 Stopped'}</Text>
            <Text style={styles.debugText}>Local Points: {locationHistory.length}</Text>
            <Text style={styles.debugText}>Backend Points: {todayPoints.length}</Text>
            

            
            
          </View>
        </View>

                {/* Interactive Map */}
        <View style={styles.mapContainer}>
          {currentLocation ? (
            <WebMap
              ref={webViewRef}
              latitude={currentLocation.latitude}
              longitude={currentLocation.longitude}
              zoom={15}
              style={styles.map}
            />
                       ) : (
               <View style={styles.mapPlaceholder}>
                 <Text style={styles.mapPlaceholderText}>Loading Dortmund-Kley map...</Text>
                 <Text style={styles.mapPlaceholderSubtext}>Press "🏠 Show Dortmund-Kley (Echeloh 66)" to view your location</Text>
               </View>
             )}
          
          {/* Map Info Overlay */}
          <View style={styles.mapInfoOverlay}>
            <Text style={styles.mapInfoText}>
              📍 {currentLocation ? `${currentLocation.latitude.toFixed(6)}, ${currentLocation.longitude.toFixed(6)}` : 'Getting location...'}
            </Text>
            {currentLocation && (
              <Text style={styles.mapInfoSubtext}>
                Accuracy: ±{Math.round(currentLocation.accuracy || 0)}m
              </Text>
            )}
          </View>
        </View>

        {/* Action Buttons */}
        <View style={styles.actionButtons}>




          {/* Start/Stop Tracking Toggle */}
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
              {isTracking ? "🛑 Stop Tracking" : "▶️ Start Tracking"}
            </Text>
          </TouchableOpacity>

          {/* Tracking Status Indicator */}
          <View style={[styles.trackingStatusIndicator, { backgroundColor: isTracking ? '#4CAF50' : '#F44336' }]}>
            <Text style={styles.trackingStatusText}>
              {isTracking ? "🟢 TRACKING ACTIVE" : "🔴 TRACKING STOPPED"}
            </Text>
          </View>

          {/* Permission Denied Message */}
          {!hasLocationPermission && (
            <View style={styles.permissionMessage}>
              <Text style={styles.permissionMessageText}>
                📍 Location permission is required for GPS tracking
              </Text>
              <TouchableOpacity
                style={styles.permissionButton}
                onPress={checkLocationPermission}
              >
                <Text style={styles.permissionButtonText}>🔓 Grant Location Permission</Text>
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
                {isSyncing ? "⏳ Syncing..." : `📤 Sync ${locationHistory.length} Points to MongoDB`}
              </Text>
            </TouchableOpacity>
          )}
        </View>


      </ScrollView>
      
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
    height: verticalScale(400),
    borderRadius: moderateScale(10),
    overflow: "hidden",
    marginBottom: verticalScale(20),
    borderWidth: 2,
    borderColor: PRIMARY_ORANGE,
  },
  map: {
    flex: 1,
    backgroundColor: '#E8F5E8', // Light green background to see if map is rendering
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
  locationButton: {
    backgroundColor: "#4CAF50", // Green for location button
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
  mapAttribution: {
    position: 'absolute',
    bottom: 5,
    right: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
    paddingHorizontal: horizontalScale(8),
    paddingVertical: verticalScale(4),
    borderRadius: moderateScale(4),
  },
  mapAttributionText: {
    fontSize: moderateScale(10),
    color: DARK_GRAY,
  },
  debugSection: {
    backgroundColor: '#F5F5F5',
    borderRadius: moderateScale(8),
    padding: verticalScale(10),
    marginTop: verticalScale(10),
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  debugTitle: {
    fontSize: moderateScale(12),
    fontWeight: 'bold',
    color: DARK_GRAY,
    marginBottom: verticalScale(5),
  },
  debugText: {
    fontSize: moderateScale(10),
    color: MEDIUM_GRAY,
    marginBottom: verticalScale(2),
  },
  mapPlaceholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
  },
  mapPlaceholderText: {
    fontSize: moderateScale(16),
    color: DARK_GRAY,
    fontWeight: 'bold',
    marginBottom: verticalScale(5),
  },
  mapPlaceholderSubtext: {
    fontSize: moderateScale(14),
    color: MEDIUM_GRAY,
  },
  trackingStatusIndicator: {
    paddingVertical: verticalScale(10),
    paddingHorizontal: horizontalScale(15),
    borderRadius: moderateScale(8),
    alignItems: 'center',
    marginTop: verticalScale(10),
  },
  trackingStatusText: {
    color: WHITE,
    fontSize: moderateScale(14),
    fontWeight: 'bold',
  },
  locationDisplay: {
    flex: 1,
    padding: verticalScale(20),
    backgroundColor: WHITE,
    borderRadius: moderateScale(10),
  },
  locationDisplayTitle: {
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    color: DARK_GRAY,
    marginBottom: verticalScale(15),
    textAlign: 'center',
  },
  locationDisplayText: {
    fontSize: moderateScale(14),
    color: MEDIUM_GRAY,
    marginBottom: verticalScale(8),
  },
  pointsSummary: {
    marginTop: verticalScale(20),
    paddingTop: verticalScale(15),
    borderTopWidth: 1,
    borderTopColor: LIGHT_GRAY,
  },
  pointsSummaryTitle: {
    fontSize: moderateScale(16),
    fontWeight: 'bold',
    color: DARK_GRAY,
    marginBottom: verticalScale(10),
  },
  pointsSummaryText: {
    fontSize: moderateScale(14),
    color: MEDIUM_GRAY,
    marginBottom: verticalScale(5),
  },
  mapStatus: {
    padding: verticalScale(15),
    backgroundColor: '#FFF3CD',
    borderRadius: moderateScale(8),
    marginTop: verticalScale(10),
    borderWidth: 1,
    borderColor: '#FFEAA7',
  },
  mapStatusText: {
    fontSize: moderateScale(14),
    color: '#856404',
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: verticalScale(5),
  },
  mapStatusSubtext: {
    fontSize: moderateScale(12),
    color: '#856404',
    textAlign: 'center',
  },
  mapInfoOverlay: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: moderateScale(8),
    padding: verticalScale(8),
    paddingHorizontal: horizontalScale(12),
  },
  mapInfoText: {
    fontSize: moderateScale(12),
    fontWeight: 'bold',
    color: DARK_GRAY,
    textAlign: 'center',
  },
  mapInfoSubtext: {
    fontSize: moderateScale(10),
    color: MEDIUM_GRAY,
    textAlign: 'center',
    marginTop: verticalScale(2),
  },
});

export default TrackingScreen;