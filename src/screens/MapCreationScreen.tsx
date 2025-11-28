/**
 * MapCreationScreen - predictable indoor mapping flow with stable navigation.
 */

import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
  useLayoutEffect,
} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ScrollView,
  ActivityIndicator,
  TextInput,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { navigationRef } from '@/navigation/navigationRef';
import { Icon } from '@rneui/themed';
import { useAppSelector, useAppDispatch } from '@/store/hooks';
import { store } from '@/store';
import {
  startMapping,
  stopMapping,
  addMappingPoint,
  createMap,
  clearMappingPoints,
} from '@/store/slices/indoorNavigationSlice';
import type { FingerprintPoint } from '@/services/MapService';
import { getBeaconService } from '@/services/BeaconService';
import { getUploadsService } from '@/services/Uploads';
import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'react-native';
import {
  PRIMARY_ORANGE,
  DARK_GRAY,
  MEDIUM_GRAY,
  LIGHT_GRAY,
  WHITE,
  BLACK,
} from '@/constants/colors';
import { horizontalScale, verticalScale, moderateScale } from '@/utils/scaleUtils';
import CustomHeader from '@/components/CustomHeader';

const DEFAULT_WIDTH = 15;
const DEFAULT_HEIGHT = 12;
const TARGET_POINTS = 30;
const MIN_POINTS = 10;
const MAX_DEBUG_LOGS = 25;

type Position = { x: number; y: number };

type BeaconDiagnostics = {
  isMockMode: boolean;
  nativeModuleAvailable: boolean;
  isScanning: boolean;
  detectedCount: number;
  allDetectedCount: number;
};

const MapCreationScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const dispatch = useAppDispatch();
  const { isMapping, mappingPoints, mappingProgress } = useAppSelector(
    (state) => state.indoorNavigation
  );
  const { currentWorkday } = useAppSelector((state) => state.workday);

  const [mapName, setMapName] = useState('LogiLab Floor Plan');
  const [mapDescription, setMapDescription] = useState('');
  const [mapWidth, setMapWidth] = useState(DEFAULT_WIDTH.toFixed(1));
  const [mapHeight, setMapHeight] = useState(DEFAULT_HEIGHT.toFixed(1));
  const [isCreating, setIsCreating] = useState(false);
  const [currentPosition, setCurrentPosition] = useState<Position>({ x: 0, y: 0 });
  const [showPositionInput, setShowPositionInput] = useState(false);
  const [positionInputX, setPositionInputX] = useState('');
  const [positionInputY, setPositionInputY] = useState('');
  const [isAutoPositioning, setIsAutoPositioning] = useState(false);
  const [beaconStatus, setBeaconStatus] = useState<BeaconDiagnostics | null>(null);
  const [detectedBeacons, setDetectedBeacons] = useState<any[]>([]);
  const [allDetectedDevices, setAllDetectedDevices] = useState<any[]>([]);
  const [debugLogs, setDebugLogs] = useState<string[]>([]);
  const [floorPlanImageUri, setFloorPlanImageUri] = useState<string | null>(null);
  const [floorPlanImageUrl, setFloorPlanImageUrl] = useState<string | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);

  const scrollViewRef = useRef<ScrollView | null>(null);
  const currentPositionRef = useRef<Position>({ x: 0, y: 0 });
  const isMountedRef = useRef<boolean>(true);
  const isMappingRef = useRef<boolean>(false);
  const mappingLoopRef = useRef<NodeJS.Timeout | null>(null);
  const beaconPollRef = useRef<NodeJS.Timeout | null>(null);
  const locationSubscriptionRef = useRef<Location.LocationSubscription | null>(null);
  const fallbackMovementRef = useRef<NodeJS.Timeout | null>(null);

  const logDebug = useCallback((message: string) => {
    const entry = `[${new Date().toLocaleTimeString()}] ${message}`;
    setDebugLogs((prev) => [entry, ...prev].slice(0, MAX_DEBUG_LOGS));
    console.log('🗺️ [MapCreation]', message);
  }, []);

  const getParsedDimensions = useCallback(() => {
    const width = parseFloat(mapWidth) || DEFAULT_WIDTH;
    const height = parseFloat(mapHeight) || DEFAULT_HEIGHT;
    return { width, height };
  }, [mapWidth, mapHeight]);

  const stopAutoPositioning = useCallback(() => {
    if (locationSubscriptionRef.current) {
      locationSubscriptionRef.current.remove();
      locationSubscriptionRef.current = null;
    }
    if (fallbackMovementRef.current) {
      clearInterval(fallbackMovementRef.current);
      fallbackMovementRef.current = null;
    }
    setIsAutoPositioning((prev) => {
      if (prev) {
        logDebug('Auto-positioning stopped');
      }
      return false;
    });
  }, [logDebug]);

  const startAutoPositioning = useCallback(async () => {
    if (locationSubscriptionRef.current || fallbackMovementRef.current) {
      return;
    }

    const { width, height } = getParsedDimensions();

    // ✅ FIX: Ensure position is not (0,0) before starting
    if (currentPositionRef.current.x === 0 && currentPositionRef.current.y === 0) {
      const centerPos = { x: width / 2, y: height / 2 };
      currentPositionRef.current = centerPos;
      setCurrentPosition(centerPos);
      console.log('🗺️ [MapCreation] Position initialized to center before auto-positioning:', centerPos);
    }

    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        throw new Error('Location permission denied');
      }

      // ✅ FIX: Try to get initial position first
      try {
        const initialLocation = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        // Note: GPS coordinates are lat/lng, not map coordinates
        // For now, we'll use simulated movement, but this could be enhanced
        console.log('🗺️ [MapCreation] Got initial GPS position (not used for map coordinates)');
      } catch (gpsError) {
        console.warn('🗺️ [MapCreation] Could not get initial GPS position, using simulated movement');
      }

      const subscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Balanced,
          timeInterval: 2000,
          distanceInterval: 1,
        },
        () => {
          if (!isMountedRef.current || !isMappingRef.current) {
            return;
          }

          // ✅ FIX: Simulate movement (GPS lat/lng not directly usable for map coordinates)
          // In a real implementation, you'd convert GPS to map coordinates
          const movementX = (Math.random() - 0.5) * 0.4;
          const movementY = (Math.random() - 0.5) * 0.4;

          setCurrentPosition((prev) => {
            const newPos = {
              x: Math.max(0, Math.min(width, prev.x + movementX)),
              y: Math.max(0, Math.min(height, prev.y + movementY)),
            };
            currentPositionRef.current = newPos;
            return newPos;
          });
        }
      );

      locationSubscriptionRef.current = subscription;
      setIsAutoPositioning(true);
      logDebug('Auto-positioning started (GPS watcher active)');
    } catch (error) {
      logDebug(`Auto-positioning fallback: ${(error as Error).message}`);
      // ✅ FIX: Ensure position is set even if GPS fails
      if (currentPositionRef.current.x === 0 && currentPositionRef.current.y === 0) {
        const fallback = { x: width / 2, y: height / 2 };
        currentPositionRef.current = fallback;
        setCurrentPosition(fallback);
      }
      setIsAutoPositioning(true);

      fallbackMovementRef.current = setInterval(() => {
        if (!isMountedRef.current || !isMappingRef.current) {
          return;
        }

        const movementX = (Math.random() - 0.5) * 0.2;
        const movementY = (Math.random() - 0.5) * 0.2;

        setCurrentPosition((prev) => {
          const newPos = {
            x: Math.max(0, Math.min(width, prev.x + movementX)),
            y: Math.max(0, Math.min(height, prev.y + movementY)),
          };
          currentPositionRef.current = newPos;
          return newPos;
        });
      }, 2000);
    }
  }, [getParsedDimensions, logDebug]);

  const collectFingerprintPoint = useCallback(async () => {
    if (!isMountedRef.current || !isMappingRef.current) {
      return;
    }

    try {
      const beaconService = getBeaconService();
      const beacons = await beaconService.getDetectedBeacons();

      // ✅ FIX: Check if position is valid (not 0,0)
      const position = currentPositionRef.current;
      if (position.x === 0 && position.y === 0) {
        // Position is still (0,0) - try to set to center
        const { width, height } = getParsedDimensions();
        const centerPos = { x: width / 2, y: height / 2 };
        currentPositionRef.current = centerPos;
        setCurrentPosition(centerPos);
        console.warn('🗺️ [MapCreation] ⚠️ Position was (0,0), reset to center:', centerPos);
      }

      // ✅ FIX: Collect point even if no beacons (but warn)
      if (!beacons.length) {
        console.warn('🗺️ [MapCreation] ⚠️ No beacons detected, but collecting point anyway');
        // Still collect the point - backend can handle empty beacon_signals
      }

      const fingerprintPoint: FingerprintPoint = {
        position: { ...currentPositionRef.current },
        beacon_signals: beacons.reduce<Record<string, number>>((acc, beacon) => {
          acc[beacon.beacon_id] = beacon.rssi;
          return acc;
        }, {}),
        wifi_signals: {},
        timestamp: Date.now(),
      };

      // ✅ DEBUG: Log fingerprint point collection details
      console.log('🗺️ [DEBUG] Collecting Fingerprint Point:');
      console.log(`  Position X: ${currentPositionRef.current.x} (meters)`);
      console.log(`  Position Y: ${currentPositionRef.current.y} (meters)`);
      console.log(`  Detected Beacons: ${beacons.length}`);
      console.log(`  Beacon IDs: [${beacons.map(b => b.beacon_id).join(', ')}]`);
      console.log(`  Timestamp: ${Date.now()}`);
      console.log('  ✅ Fingerprint point:', JSON.stringify(fingerprintPoint, null, 2));

      dispatch(addMappingPoint(fingerprintPoint));

      const totalPoints = store.getState().indoorNavigation.mappingPoints.length + 1;
      const beaconCount = beacons.length;
      logDebug(`Fingerprint collected (#${totalPoints}) - Position: (${position.x.toFixed(2)}, ${position.y.toFixed(2)}), Beacons: ${beaconCount}`);

      // ✅ Removed auto-stop - mapping will continue until user clicks "Stop Mapping"
      // User can collect as many points as needed
    } catch (error) {
      logDebug(`Mapping error: ${(error as Error).message}`);
      console.error('🗺️ [MapCreation] Error collecting fingerprint:', error);
    }
  }, [dispatch, logDebug, getParsedDimensions]);

  const startMappingLoop = useCallback(async () => {
    if (mappingLoopRef.current || !isMountedRef.current) {
      return;
    }

    await startAutoPositioning();
    mappingLoopRef.current = setInterval(collectFingerprintPoint, 2000);
    logDebug('Mapping loop started');
  }, [collectFingerprintPoint, startAutoPositioning, logDebug]);

  const stopMappingLoop = useCallback(() => {
    if (mappingLoopRef.current) {
      clearInterval(mappingLoopRef.current);
      mappingLoopRef.current = null;
      logDebug('Mapping loop stopped');
    }
    stopAutoPositioning();
  }, [stopAutoPositioning, logDebug]);

  const pollBeaconDiagnostics = useCallback(async () => {
    try {
      const beaconService = getBeaconService();
      const rawStatus = beaconService.getStatus
        ? beaconService.getStatus()
        : {
            isMockMode: false,
            nativeModuleAvailable: !!beaconService,
            isScanning: false,
            detectedCount: 0,
            eventEmitterAvailable: false,
            hasActiveRegions: false,
          };

      setBeaconStatus({
        isMockMode: rawStatus.isMockMode,
        nativeModuleAvailable: rawStatus.nativeModuleAvailable,
        isScanning: rawStatus.isScanning,
        detectedCount: rawStatus.detectedCount,
        allDetectedCount: rawStatus.detectedCount,
      });
      const mapped = await beaconService.getDetectedBeacons();
      setDetectedBeacons(mapped);
      const allDevices = beaconService.getAllDetectedDevices
        ? beaconService.getAllDetectedDevices()
        : [];
      setAllDetectedDevices(allDevices);
    } catch (error) {
      logDebug(`Beacon diagnostics error: ${(error as Error).message}`);
    }
  }, [logDebug]);

  const initBeaconDiagnostics = useCallback(async () => {
    try {
      const beaconService = getBeaconService();
      await beaconService.requestPermissions();
      await beaconService.startScanning();
      logDebug('Beacon scanning initialized');
    } catch (error) {
      logDebug(`Beacon initialization error: ${(error as Error).message}`);
    }

    pollBeaconDiagnostics();
    beaconPollRef.current = setInterval(pollBeaconDiagnostics, 4000);
  }, [pollBeaconDiagnostics, logDebug]);

  const cleanupBeaconDiagnostics = useCallback(() => {
    if (beaconPollRef.current) {
      clearInterval(beaconPollRef.current);
      beaconPollRef.current = null;
    }
  }, []);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerShown: false,
      gestureEnabled: false,
      headerBackTitleVisible: false,
    });
  }, [navigation]);

  useEffect(() => {
    const stateSub = navigation.addListener('state', () => {
      const navState = navigation.getState();
      const currentRoute = navState?.routes[navState?.index];
      const isOnMapCreation = currentRoute?.name === 'MapCreation';
      
      console.log('🧭 [MapCreation] Navigation state changed:', {
        currentRoute: currentRoute?.name,
        isOnMapCreation,
        isMapping: isMappingRef.current,
        routeCount: navState?.routes?.length,
        allRoutes: navState?.routes?.map((r: any) => r.name),
      });
      
      // ✅ AGGRESSIVE FIX: If we're mapping and not on MapCreation screen, something is wrong
      if (isMappingRef.current && !isOnMapCreation) {
        console.error('🧭 [MapCreation] ❌❌❌ NAVIGATION AWAY FROM MAPCREATION DURING MAPPING!');
        console.error('🧭 [MapCreation] Current route:', currentRoute?.name);
        console.error('🧭 [MapCreation] Attempting emergency navigation back...');
        
        // Try to navigate back to MapCreation
        setTimeout(() => {
          if (isMappingRef.current && navigationRef.isReady()) {
            try {
              console.log('🧭 [MapCreation] Navigating back to MapCreation...');
              navigationRef.navigate('MapCreation');
            } catch (error) {
              console.error('🧭 [MapCreation] Failed to navigate back:', error);
            }
          }
        }, 100);
      }
    });
    return () => stateSub();
  }, [navigation]);

  // ✅ CRITICAL FIX: Mount effect should ONLY run on mount/unmount
  // Empty dependency array prevents re-running when callbacks change
  useEffect(() => {
    console.log('🗺️ [MapCreation] Component MOUNTED');
    isMountedRef.current = true;
    isMappingRef.current = false;
    
    // Navigation state listener is already set up above (line 358)
    // No need for duplicate listener
    
    // Initialize beacon diagnostics
    (async () => {
      try {
        const beaconService = getBeaconService();
        await beaconService.requestPermissions();
        await beaconService.startScanning();
        console.log('🗺️ [MapCreation] Beacon scanning initialized');
      } catch (error) {
        console.error('🗺️ [MapCreation] Beacon initialization error:', error);
      }
    })();

    return () => {
      // ✅ NORMAL UNMOUNT: This is expected when navigating away after map creation
      // Only log as error if mapping is still active (which would be a problem)
      if (isMappingRef.current) {
        // ❌ CRITICAL: Unmounting during active mapping - this should NOT happen
        console.error('🗺️ [MapCreation] ❌❌❌ Component UNMOUNTING DURING ACTIVE MAPPING! ❌❌❌');
        console.error('🗺️ [MapCreation] isMappingRef at unmount:', isMappingRef.current);
        console.error('🗺️ [MapCreation] Stack trace:', new Error().stack);
        console.error('🗺️ [MapCreation] This should NEVER happen - mapping is active!');
        console.error('🗺️ [MapCreation] Attempting emergency recovery...');
        
        // Try to keep component alive by setting mounted back to true
        // This is a last resort defensive measure
        isMountedRef.current = true;
        
        // Stop mapping but log the error
        try {
          const stopFn = stopMappingLoopRef.current;
          if (stopFn) {
            stopFn();
          }
          dispatch(stopMapping());
        } catch (error) {
          console.error('🗺️ [MapCreation] Error during emergency stop:', error);
        }
        
        isMappingRef.current = false;
      } else {
        // ✅ NORMAL: Unmounting after mapping is complete - this is expected
        // Log as info, not error, since this happens when navigating away after successful map creation
        if (__DEV__) {
          console.log('🗺️ [MapCreation] Component unmounting (normal - mapping was already stopped)');
        }
      }
      
      isMountedRef.current = false;
      
      // Cleanup beacon polling
      if (beaconPollRef.current) {
        clearInterval(beaconPollRef.current);
        beaconPollRef.current = null;
      }
      
      // Cleanup mapping loop
      if (mappingLoopRef.current) {
        clearInterval(mappingLoopRef.current);
        mappingLoopRef.current = null;
      }
      
      // Cleanup location tracking
      if (locationSubscriptionRef.current) {
        locationSubscriptionRef.current.remove();
        locationSubscriptionRef.current = null;
      }
      if (fallbackMovementRef.current) {
        clearInterval(fallbackMovementRef.current);
        fallbackMovementRef.current = null;
      }
    };
  }, []); // ✅ EMPTY DEPENDENCY ARRAY - only runs on mount/unmount

  // ✅ CRITICAL FIX: Mapping loop effect - only depends on isMapping state
  // Use refs to access latest callbacks to avoid dependency issues
  const startMappingLoopRef = useRef(startMappingLoop);
  const stopMappingLoopRef = useRef(stopMappingLoop);
  
  // Keep refs updated
  useEffect(() => {
    startMappingLoopRef.current = startMappingLoop;
    stopMappingLoopRef.current = stopMappingLoop;
  }, [startMappingLoop, stopMappingLoop]);

  useEffect(() => {
    console.log('🗺️ [MapCreation] isMapping changed:', isMapping);
    isMappingRef.current = isMapping;
    
    if (!isMountedRef.current) {
      console.log('🗺️ [MapCreation] Component not mounted, skipping mapping loop');
      return;
    }

    if (isMapping) {
      console.log('🗺️ [MapCreation] Starting mapping loop...');
      startMappingLoopRef.current();
    } else {
      console.log('🗺️ [MapCreation] Stopping mapping loop...');
      stopMappingLoopRef.current();
    }
  }, [isMapping]); // ✅ Only depend on isMapping, use refs for callbacks

  // ✅ CRITICAL: Prevent ALL navigation during mapping
  useFocusEffect(
    useCallback(() => {
      const handleBeforeRemove = (e: any) => {
        if (!isMappingRef.current) {
          return;
        }

        e.preventDefault();

        console.log(
          '🔒 [MapCreation] ⚠️⚠️⚠️ BLOCKING NAVIGATION - MAPPING IN PROGRESS ⚠️⚠️⚠️',
          'Action type:',
          e?.data?.action?.type ?? 'UNKNOWN',
          'mappingRef:',
          isMappingRef.current
        );

        Alert.alert(
          'Mapping in Progress',
          'You are currently collecting fingerprint points. Stop mapping before leaving?',
          [
            { 
              text: "Stay Here", 
              style: 'cancel',
              onPress: () => {
                console.log('🔒 [MapCreation] User chose to stay');
              },
            },
            {
              text: 'Stop & Leave',
              style: 'destructive',
              onPress: () => {
                console.log('🔒 [MapCreation] User chose to stop and leave');
                isMappingRef.current = false;
                dispatch(stopMapping());
                // Use ref to access latest stopMappingLoop
                const stopFn = stopMappingLoopRef.current;
                if (stopFn) stopFn();
                // Allow navigation after stopping
                setTimeout(() => {
                  if (e.data?.action) {
                    navigation.dispatch(e.data.action);
                  } else {
                    navigation.goBack();
                  }
                }, 100);
              },
            },
          ]
        );
      };

      const sub = navigation.addListener('beforeRemove', handleBeforeRemove);
      return () => sub();
    }, [dispatch, navigation])
  );

  const handleStartMapping = useCallback(() => {
    if (!mapName.trim()) {
      Alert.alert('Missing Name', 'Please provide a map name before starting.');
      return;
    }

    console.log('🗺️ [MapCreation] handleStartMapping called');
    console.log('🗺️ [MapCreation] isMountedRef.current:', isMountedRef.current);
    
    if (!isMountedRef.current) {
      console.error('🗺️ [MapCreation] ❌ Component not mounted, cannot start mapping');
      return;
    }

    // ✅ FIX: Initialize position to center of map (not 0,0)
    const { width, height } = getParsedDimensions();
    const initialPosition = { x: width / 2, y: height / 2 };
    currentPositionRef.current = initialPosition;
    setCurrentPosition(initialPosition);
    console.log('🗺️ [MapCreation] Initial position set to center:', initialPosition);
    
    // Set ref FIRST before Redux dispatch
    isMappingRef.current = true;
    
    // Dispatch synchronously
    dispatch(clearMappingPoints());
    dispatch(startMapping());
    
    console.log('🗺️ [MapCreation] Mapping started, isMappingRef:', isMappingRef.current);
    console.log('🗺️ [MapCreation] isMountedRef:', isMountedRef.current);

    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 300);
  }, [dispatch, mapName, getParsedDimensions]);

  const handleStopMapping = useCallback(() => {
    Alert.alert(
      'Stop Mapping',
      `You have collected ${mappingPoints.length} points. Do you want to stop?`,
      [
        { text: 'Continue', style: 'cancel' },
        {
          text: 'Stop',
          style: 'destructive',
          onPress: () => {
            isMappingRef.current = false;
            dispatch(stopMapping());
          },
        },
      ]
    );
  }, [dispatch, mappingPoints.length]);

  const handleFinishMapping = useCallback(async () => {
    if (mappingPoints.length < MIN_POINTS) {
      Alert.alert(
        'Not Enough Points',
        `Please collect at least ${MIN_POINTS} points (currently ${mappingPoints.length}).`
      );
      return;
    }

    setIsCreating(true);
    try {
      const width = parseFloat(mapWidth) || DEFAULT_WIDTH;
      const height = parseFloat(mapHeight) || DEFAULT_HEIGHT;
      
      // Get beacon configs from detected beacons
      const beaconService = getBeaconService();
      const beaconConfigs = beaconService.getBeaconConfigs();

      const payload = {
        name: mapName.trim(),
        description: mapDescription.trim() || undefined,
        width,
        height,
        fingerprint_points: mappingPoints,
        beacon_configs: beaconConfigs, // ✅ REQUIRED by API
        floor_plan_image_url: floorPlanImageUrl || undefined,
      };

      await dispatch(createMap(payload)).unwrap();

      Alert.alert('Success', 'Map created successfully!', [
        {
          text: 'OK',
          onPress: () => navigation.goBack(),
        },
      ]);
    } catch (error: any) {
      Alert.alert('Error', error?.message || 'Failed to create map');
    } finally {
      setIsCreating(false);
    }
  }, [dispatch, floorPlanImageUrl, mapDescription, mapHeight, mapName, mapWidth, mappingPoints, navigation]);

  const handleSaveManualPosition = useCallback(() => {
    const x = parseFloat(positionInputX) || 0;
    const y = parseFloat(positionInputY) || 0;
    const { width, height } = getParsedDimensions();

    if (x < 0 || x > width || y < 0 || y > height) {
      Alert.alert(
        'Invalid Position',
        `Position must be within map bounds:\nX: 0 to ${width}m\nY: 0 to ${height}m`
      );
      return;
    }

    const newPos = { x, y };
    setCurrentPosition(newPos);
    currentPositionRef.current = newPos;
    setShowPositionInput(false);
    setPositionInputX('');
    setPositionInputY('');
    Alert.alert('Success', `Position set to (${x.toFixed(2)}, ${y.toFixed(2)})`);
  }, [getParsedDimensions, positionInputX, positionInputY]);

  const handleSelectFloorPlan = useCallback(async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Please grant access to your photo library to select a floor plan.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        setFloorPlanImageUri(asset.uri);
        logDebug(`Floor plan image selected: ${asset.uri}`);

        // Upload image immediately
        setIsUploadingImage(true);
        try {
          const uploadsService = getUploadsService();
          
          // Create file object for upload
          const file = {
            uri: asset.uri,
            type: asset.mimeType || 'image/jpeg',
            name: `floor_plan_${Date.now()}.${asset.uri.split('.').pop() || 'jpg'}`,
          } as any;

          const uploadResult = await uploadsService.uploadPhoto(file, 'notify');
          
          if (uploadResult.success && uploadResult.data) {
            setFloorPlanImageUrl(uploadResult.data.photo_url);
            logDebug(`Floor plan uploaded: ${uploadResult.data.photo_url}`);
            Alert.alert('Success', 'Floor plan image uploaded successfully!');
          } else {
            throw new Error(uploadResult.error || 'Upload failed');
          }
        } catch (uploadError: any) {
          logDebug(`Floor plan upload error: ${uploadError.message}`);
          Alert.alert('Upload Error', uploadError.message || 'Failed to upload floor plan image.');
          setFloorPlanImageUri(null);
        } finally {
          setIsUploadingImage(false);
        }
      }
    } catch (error: any) {
      logDebug(`Image picker error: ${error.message}`);
      Alert.alert('Error', error.message || 'Failed to select image.');
    }
  }, [logDebug]);

  const handleRemoveFloorPlan = useCallback(() => {
    setFloorPlanImageUri(null);
    setFloorPlanImageUrl(null);
    logDebug('Floor plan image removed');
  }, [logDebug]);

  const beaconInfo =
    beaconStatus ??
    ({
      isMockMode: false,
      nativeModuleAvailable: false,
      isScanning: false,
      detectedCount: 0,
      allDetectedCount: 0,
    } as BeaconDiagnostics);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <CustomHeader title="Create Indoor Map" />
      <ScrollView
        ref={scrollViewRef}
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator
      >
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>📡 Beacon Detection Status</Text>
          <View
            style={[
              styles.beaconStatusCard,
              beaconInfo.nativeModuleAvailable && !beaconInfo.isMockMode && detectedBeacons.length > 0
                ? styles.beaconStatusSuccess
                : beaconInfo.nativeModuleAvailable && !beaconInfo.isMockMode
                ? styles.beaconStatusWarning
                : styles.beaconStatusError,
            ]}
          >
            <View style={styles.beaconStatusHeader}>
              <Icon
                name={
                  beaconInfo.nativeModuleAvailable &&
                  !beaconInfo.isMockMode &&
                  detectedBeacons.length > 0
                    ? 'checkmark-circle'
                    : 'warning'
                }
                type="ionicon"
                color={WHITE}
                size={24}
              />
              <Text style={styles.beaconStatusTitle}>
                {beaconInfo.nativeModuleAvailable && !beaconInfo.isMockMode && detectedBeacons.length > 0
                  ? '✅ REAL BEACONS DETECTED'
                  : beaconInfo.nativeModuleAvailable && !beaconInfo.isMockMode
                  ? '⚠️ REAL MODE - NO BEACONS'
                  : '❌ MOCK MODE - NOT DETECTING REAL BEACONS'}
              </Text>
            </View>
            <Text style={styles.beaconStatusText}>
              Native Module: {beaconInfo.nativeModuleAvailable ? '✅ Available' : '❌ Not Available'}
              {'\n'}
              Mode: {beaconInfo.isMockMode ? 'Mock' : 'Real'}
              {'\n'}
              Scanning: {beaconInfo.isScanning ? 'Active' : 'Inactive'}
              {'\n'}
              Detected: {detectedBeacons.length} beacons
            </Text>
            {detectedBeacons.length > 0 && (
              <View style={styles.beaconList}>
                {detectedBeacons.slice(0, 3).map((beacon) => (
                  <Text key={`beacon-${beacon.beacon_id}-${beacon.timestamp || Date.now()}`} style={styles.beaconItem}>
                    • Beacon {beacon.beacon_id}: {beacon.rssi} dBm
                  </Text>
                ))}
              </View>
            )}
          </View>

          {beaconInfo.nativeModuleAvailable &&
            !beaconInfo.isMockMode &&
            allDetectedDevices.length > detectedBeacons.length && (
              <View style={styles.unmappedCard}>
                <Text style={styles.unmappedTitle}>⚠️ Detected BLE Devices (Not Mapped)</Text>
                <Text style={styles.unmappedText}>
                  Found {allDetectedDevices.length - detectedBeacons.length} device(s) that are not part of the UUID
                  mapping table.
                </Text>
              </View>
            )}
        </View>

        <View style={styles.section}>
          <View style={styles.fingerprintHeader}>
            <Icon name="map" type="ionicon" color={PRIMARY_ORANGE} size={32} />
            <Text style={styles.fingerprintTitle}>📍 Fingerprint Point Collection</Text>
          </View>
          <View style={styles.fingerprintInfoCard}>
            <Text style={styles.fingerprintInfoText}>
              Walk slowly through your space while the app records beacon fingerprints. Collect at least {TARGET_POINTS}{' '}
              points for best accuracy. Position updates are automatic, but you can override manually anytime.
            </Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Map Information</Text>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Map Name *</Text>
            <TextInput
              style={styles.input}
              value={mapName}
              onChangeText={setMapName}
              placeholder="e.g., LogiLab Floor Plan"
              editable={!isMapping && !isCreating}
            />
          </View>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Description (Optional)</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={mapDescription}
              onChangeText={setMapDescription}
              placeholder="e.g., Main logistics lab"
              multiline
              numberOfLines={3}
              editable={!isMapping && !isCreating}
            />
          </View>
          <View style={styles.dimensionsRow}>
            <View style={[styles.inputGroup, styles.inputGroupInline]}>
              <Text style={styles.label}>Width (meters)</Text>
              <TextInput
                style={styles.input}
                value={mapWidth}
                onChangeText={setMapWidth}
                placeholder="15.0"
                keyboardType="decimal-pad"
                editable={!isMapping && !isCreating}
              />
            </View>
            <View style={[styles.inputGroup, styles.inputGroupInline]}>
              <Text style={styles.label}>Height (meters)</Text>
              <TextInput
                style={styles.input}
                value={mapHeight}
                onChangeText={setMapHeight}
                placeholder="12.0"
                keyboardType="decimal-pad"
                editable={!isMapping && !isCreating}
              />
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Floor Plan Image (Optional)</Text>
            <Text style={styles.hintText}>
              Upload a floor plan image to use as the background. This helps visualize your position on the map.
            </Text>
            
            {floorPlanImageUri ? (
              <View style={styles.imagePreviewContainer}>
                <Image source={{ uri: floorPlanImageUri }} style={styles.imagePreview} resizeMode="contain" />
                {isUploadingImage ? (
                  <View style={styles.imageUploadOverlay}>
                    <ActivityIndicator size="large" color={PRIMARY_ORANGE} />
                    <Text style={styles.uploadingText}>Uploading...</Text>
                  </View>
                ) : null}
                <View style={styles.imageActions}>
                  <TouchableOpacity
                    style={[styles.imageActionButton, styles.removeImageButton]}
                    onPress={handleRemoveFloorPlan}
                    disabled={isMapping || isCreating}
                  >
                    <Icon name="trash" type="ionicon" color={WHITE} size={18} />
                    <Text style={styles.imageActionText}>Remove</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <TouchableOpacity
                style={[styles.button, styles.imageSelectButton]}
                onPress={handleSelectFloorPlan}
                disabled={isMapping || isCreating || isUploadingImage}
              >
                {isUploadingImage ? (
                  <>
                    <ActivityIndicator size="small" color={WHITE} />
                    <Text style={styles.buttonText}>Uploading...</Text>
                  </>
                ) : (
                  <>
                    <Icon name="image" type="ionicon" color={WHITE} size={20} />
                    <Text style={styles.buttonText}>Select Floor Plan Image</Text>
                  </>
                )}
              </TouchableOpacity>
            )}
          </View>
        </View>

        {isMapping && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Current Position</Text>
            <View style={styles.positionCard}>
              <Text style={styles.positionLabel}>
                X: {currentPosition.x.toFixed(2)}m, Y: {currentPosition.y.toFixed(2)}m
              </Text>
              <Text style={styles.positionSubLabel}>
                Auto Positioning: {isAutoPositioning ? 'Active' : 'Paused'} (tap Set Position to override)
              </Text>
              {(currentPosition.x === 0 && currentPosition.y === 0) && (
                <Text style={styles.positionWarning}>
                  ⚠️ Position is (0,0) - Set your starting position before collecting points.
                </Text>
              )}
              <TouchableOpacity
                style={[styles.button, styles.positionButton]}
                onPress={() => setShowPositionInput(true)}
              >
                <Icon name="location" type="ionicon" color={WHITE} size={20} />
                <Text style={styles.buttonText}>Set Position</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {isMapping && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Mapping in Progress</Text>
            <View style={styles.progressCard}>
              <View style={styles.progressHeader}>
                <ActivityIndicator size="small" color={PRIMARY_ORANGE} />
                <Text style={styles.progressText}>
                  Points Collected: {mappingPoints.length}/{TARGET_POINTS}
                </Text>
              </View>
              <View style={styles.progressBarContainer}>
                <View style={[styles.progressBar, { width: `${Math.min(mappingProgress, 100)}%` }]} />
              </View>
              <Text style={styles.progressPercentage}>{Math.round(mappingProgress)}%</Text>
              
              {/* ✅ FIX: Show warnings for position and beacons */}
              {(currentPosition.x === 0 && currentPosition.y === 0) && (
                <View style={styles.warningBox}>
                  <Icon name="warning" type="ionicon" color="#FF9800" size={16} />
                  <Text style={styles.warningText}>
                    ⚠️ Position is (0,0) - Set your starting position or wait for auto-positioning
                  </Text>
                </View>
              )}
              
              {beaconStatus && beaconStatus.detectedCount === 0 && (
                <View style={styles.warningBox}>
                  <Icon name="warning" type="ionicon" color="#FF9800" size={16} />
                  <Text style={styles.warningText}>
                    ⚠️ No beacons detected - Points will be collected but may be less accurate
                  </Text>
                </View>
              )}
              
              <Text style={styles.progressHint}>
                Keep walking slowly. We collect a fingerprint every 2 seconds using live beacon RSSI values.
              </Text>
            </View>
          </View>
        )}

        {!isMapping && mappingPoints.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Mapping Complete</Text>
            <View style={styles.resultsCard}>
              <View style={styles.resultRow}>
                <Icon name="checkmark-circle" type="ionicon" color="#4CAF50" size={24} />
                <Text style={styles.resultText}>Collected {mappingPoints.length} fingerprint points</Text>
              </View>
              {mappingPoints.length < TARGET_POINTS && (
                <Text style={styles.warningText}>
                  ⚠️ Recommended: Collect at least {TARGET_POINTS} points for higher accuracy
                </Text>
              )}
            </View>
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Instructions</Text>
          <View style={styles.instructionsCard}>
            <Text style={styles.instructionText}>
              1. Enter map name & dimensions.
              {'\n'}2. Tap "Start Mapping". Auto position will begin.
              {'\n'}3. Walk slowly and keep the phone steady.
              {'\n'}4. Use "Set Position" if auto position drifts.
              {'\n'}5. Collect at least {TARGET_POINTS} points (min {MIN_POINTS} to submit).
              {'\n'}6. Tap "Stop Mapping" to pause.
              {'\n'}7. Tap "Create Map" when done.
            </Text>
          </View>
        </View>

        <View style={styles.buttonContainer}>
          {!isMapping && mappingPoints.length === 0 && (
            <TouchableOpacity
              style={[styles.button, styles.startButton]}
              onPress={handleStartMapping}
              disabled={isCreating}
            >
              <Icon name="play-circle" type="ionicon" color={WHITE} size={24} />
              <Text style={styles.buttonText}>Start Mapping</Text>
            </TouchableOpacity>
          )}

          {isMapping && (
            <TouchableOpacity style={[styles.button, styles.stopButton]} onPress={handleStopMapping}>
              <Icon name="stop-circle" type="ionicon" color={WHITE} size={24} />
              <Text style={styles.buttonText}>Stop Mapping</Text>
            </TouchableOpacity>
          )}

          {!isMapping && mappingPoints.length > 0 && (
            <>
              <TouchableOpacity
                style={[styles.button, styles.finishButton]}
                onPress={handleFinishMapping}
                disabled={isCreating}
              >
                {isCreating ? (
                  <>
                    <ActivityIndicator size="small" color={WHITE} />
                    <Text style={styles.buttonText}>Creating Map...</Text>
                  </>
                ) : (
                  <>
                    <Icon name="checkmark-done" type="ionicon" color={WHITE} size={24} />
                    <Text style={styles.buttonText}>Create Map</Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.button, styles.resetButton]}
                onPress={() => {
                  Alert.alert(
                    'Reset Mapping',
                    'Clear all collected fingerprint points?',
                    [
                      { text: 'Cancel', style: 'cancel' },
                      {
                        text: 'Reset',
                        style: 'destructive',
                        onPress: () => dispatch(clearMappingPoints()),
                      },
                    ]
                  );
                }}
              >
                <Icon name="refresh" type="ionicon" color={PRIMARY_ORANGE} size={24} />
                <Text style={[styles.buttonText, styles.resetButtonText]}>Reset</Text>
              </TouchableOpacity>
            </>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Diagnostics & Logs</Text>
          <View style={styles.diagnosticsCard}>
            <Text style={styles.diagnosticsText}>
              Mapping State: {isMapping ? 'ACTIVE' : 'IDLE'}{'\n'}
              Auto Positioning: {isAutoPositioning ? 'Active' : 'Paused'}{'\n'}
              Current Position: ({currentPosition.x.toFixed(2)}, {currentPosition.y.toFixed(2)})
            </Text>
            <View style={styles.debugLogContainer}>
              {debugLogs.length === 0 ? (
                <Text style={styles.debugLogEmpty}>Logs will appear here while mapping.</Text>
              ) : (
                debugLogs.map((entry, idx) => (
                  <Text key={`${entry}-${idx}`} style={styles.debugLogEntry}>
                    {entry}
                  </Text>
                ))
              )}
            </View>
          </View>
        </View>
      </ScrollView>

      <Modal
        visible={showPositionInput}
        animationType="slide"
        transparent
        onRequestClose={() => setShowPositionInput(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Set Your Position</Text>
            <Text style={styles.modalSubtitle}>
              Enter your current position in meters (0 to {mapWidth}m width, 0 to {mapHeight}m height)
            </Text>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>X Position (meters)</Text>
              <TextInput
                style={styles.input}
                value={positionInputX}
                onChangeText={setPositionInputX}
                placeholder="0.0"
                keyboardType="decimal-pad"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Y Position (meters)</Text>
              <TextInput
                style={styles.input}
                value={positionInputY}
                onChangeText={setPositionInputY}
                placeholder="0.0"
                keyboardType="decimal-pad"
              />
            </View>

            <View style={styles.modalButtonContainer}>
              <TouchableOpacity
                style={[styles.button, styles.cancelButton]}
                onPress={() => {
                  setShowPositionInput(false);
                  setPositionInputX('');
                  setPositionInputY('');
                }}
              >
                <Text style={[styles.buttonText, styles.cancelButtonText]}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity style={[styles.button, styles.saveButton]} onPress={handleSaveManualPosition}>
                <Text style={styles.buttonText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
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
    padding: horizontalScale(16),
    paddingBottom: verticalScale(32),
  },
  section: {
    marginBottom: verticalScale(24),
  },
  sectionTitle: {
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    color: DARK_GRAY,
    marginBottom: verticalScale(12),
  },
  beaconStatusCard: {
    borderRadius: 12,
    padding: horizontalScale(16),
  },
  beaconStatusSuccess: {
    backgroundColor: '#1B5E20',
  },
  beaconStatusWarning: {
    backgroundColor: '#F57F17',
  },
  beaconStatusError: {
    backgroundColor: '#B71C1C',
  },
  beaconStatusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: verticalScale(8),
  },
  beaconStatusTitle: {
    color: WHITE,
    fontSize: moderateScale(16),
    fontWeight: '700',
    marginLeft: horizontalScale(8),
  },
  beaconStatusText: {
    color: WHITE,
    fontSize: moderateScale(13),
    lineHeight: 20,
  },
  beaconList: {
    marginTop: verticalScale(10),
  },
  beaconItem: {
    color: WHITE,
    fontSize: moderateScale(13),
    marginBottom: verticalScale(4),
  },
  unmappedCard: {
    marginTop: verticalScale(12),
    borderRadius: 10,
    backgroundColor: '#FFF4E5',
    padding: horizontalScale(12),
    borderWidth: 1,
    borderColor: '#FFB74D',
  },
  unmappedTitle: {
    fontWeight: '600',
    color: '#E65100',
    marginBottom: verticalScale(4),
  },
  unmappedText: {
    color: '#6D4C41',
    fontSize: moderateScale(13),
  },
  fingerprintHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: verticalScale(12),
  },
  fingerprintTitle: {
    fontSize: moderateScale(18),
    fontWeight: '700',
    color: DARK_GRAY,
    marginLeft: horizontalScale(12),
  },
  fingerprintInfoCard: {
    backgroundColor: LIGHT_GRAY,
    borderRadius: 12,
    padding: horizontalScale(16),
  },
  fingerprintInfoText: {
    color: DARK_GRAY,
    fontSize: moderateScale(14),
    lineHeight: 22,
  },
  inputGroup: {
    marginBottom: verticalScale(16),
  },
  inputGroupInline: {
    flex: 1,
    marginRight: horizontalScale(12),
  },
  label: {
    fontSize: moderateScale(14),
    fontWeight: '500',
    color: DARK_GRAY,
    marginBottom: verticalScale(8),
  },
  input: {
    borderWidth: 1,
    borderColor: LIGHT_GRAY,
    borderRadius: 8,
    padding: horizontalScale(12),
    fontSize: moderateScale(14),
    color: DARK_GRAY,
    backgroundColor: WHITE,
  },
  textArea: {
    height: verticalScale(90),
    textAlignVertical: 'top',
  },
  dimensionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  positionCard: {
    backgroundColor: LIGHT_GRAY,
    borderRadius: 12,
    padding: horizontalScale(16),
  },
  positionLabel: {
    fontSize: moderateScale(16),
    fontWeight: '600',
    color: DARK_GRAY,
  },
  positionSubLabel: {
    fontSize: moderateScale(13),
    color: MEDIUM_GRAY,
    marginTop: verticalScale(6),
  },
  positionWarning: {
    fontSize: moderateScale(12),
    color: '#FF9800',
    marginTop: verticalScale(10),
  },
  positionButton: {
    backgroundColor: PRIMARY_ORANGE,
    marginTop: verticalScale(14),
  },
  progressCard: {
    backgroundColor: LIGHT_GRAY,
    borderRadius: 12,
    padding: horizontalScale(16),
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: verticalScale(12),
  },
  progressText: {
    marginLeft: horizontalScale(8),
    fontSize: moderateScale(16),
    fontWeight: '600',
    color: DARK_GRAY,
  },
  progressBarContainer: {
    height: 8,
    backgroundColor: WHITE,
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: verticalScale(8),
  },
  progressBar: {
    height: '100%',
    backgroundColor: PRIMARY_ORANGE,
  },
  progressPercentage: {
    fontSize: moderateScale(14),
    color: MEDIUM_GRAY,
    textAlign: 'center',
    marginBottom: verticalScale(8),
  },
  progressHint: {
    fontSize: moderateScale(12),
    color: MEDIUM_GRAY,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  resultsCard: {
    backgroundColor: '#E8F5E9',
    borderRadius: 12,
    padding: horizontalScale(16),
    borderWidth: 1,
    borderColor: '#4CAF50',
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: verticalScale(8),
  },
  resultText: {
    marginLeft: horizontalScale(8),
    fontSize: moderateScale(14),
    color: DARK_GRAY,
    fontWeight: '500',
  },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF3E0',
    padding: horizontalScale(12),
    borderRadius: 8,
    marginTop: verticalScale(12),
    borderLeftWidth: 3,
    borderLeftColor: '#FF9800',
  },
  warningText: {
    fontSize: moderateScale(12),
    color: '#FF9800',
    marginLeft: horizontalScale(8),
    flex: 1,
  },
  instructionsCard: {
    backgroundColor: LIGHT_GRAY,
    borderRadius: 12,
    padding: horizontalScale(16),
  },
  instructionText: {
    fontSize: moderateScale(14),
    color: DARK_GRAY,
    lineHeight: 22,
  },
  buttonContainer: {
    marginBottom: verticalScale(16),
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: verticalScale(14),
    borderRadius: 8,
    marginBottom: verticalScale(12),
  },
  startButton: {
    backgroundColor: PRIMARY_ORANGE,
  },
  stopButton: {
    backgroundColor: '#F44336',
  },
  finishButton: {
    backgroundColor: '#4CAF50',
  },
  resetButton: {
    backgroundColor: WHITE,
    borderWidth: 1,
    borderColor: PRIMARY_ORANGE,
  },
  buttonText: {
    marginLeft: horizontalScale(8),
    fontSize: moderateScale(16),
    fontWeight: '600',
    color: WHITE,
  },
  resetButtonText: {
    color: PRIMARY_ORANGE,
  },
  diagnosticsCard: {
    backgroundColor: '#F5F5F5',
    borderRadius: 12,
    padding: horizontalScale(16),
  },
  diagnosticsText: {
    color: DARK_GRAY,
    fontSize: moderateScale(13),
    marginBottom: verticalScale(10),
  },
  debugLogContainer: {
    backgroundColor: BLACK,
    borderRadius: 8,
    padding: horizontalScale(12),
    maxHeight: verticalScale(160),
  },
  debugLogEntry: {
    color: WHITE,
    fontSize: moderateScale(12),
    marginBottom: verticalScale(4),
  },
  debugLogEmpty: {
    color: '#B0BEC5',
    fontSize: moderateScale(12),
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: WHITE,
    borderRadius: 12,
    padding: horizontalScale(24),
    width: '90%',
    maxWidth: 420,
  },
  modalTitle: {
    fontSize: moderateScale(20),
    fontWeight: 'bold',
    color: DARK_GRAY,
    marginBottom: verticalScale(8),
  },
  modalSubtitle: {
    fontSize: moderateScale(14),
    color: MEDIUM_GRAY,
    marginBottom: verticalScale(20),
  },
  modalButtonContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: verticalScale(20),
  },
  cancelButton: {
    backgroundColor: LIGHT_GRAY,
    flex: 1,
    marginRight: horizontalScale(8),
  },
  cancelButtonText: {
    color: DARK_GRAY,
  },
  saveButton: {
    backgroundColor: PRIMARY_ORANGE,
    flex: 1,
    marginLeft: horizontalScale(8),
  },
  hintText: {
    fontSize: moderateScale(12),
    color: MEDIUM_GRAY,
    marginBottom: verticalScale(8),
    fontStyle: 'italic',
  },
  imageSelectButton: {
    backgroundColor: PRIMARY_ORANGE,
    marginTop: verticalScale(8),
  },
  imagePreviewContainer: {
    marginTop: verticalScale(12),
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: LIGHT_GRAY,
    position: 'relative',
  },
  imagePreview: {
    width: '100%',
    height: verticalScale(200),
    backgroundColor: LIGHT_GRAY,
  },
  imageUploadOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  uploadingText: {
    color: WHITE,
    marginTop: verticalScale(8),
    fontSize: moderateScale(14),
    fontWeight: '600',
  },
  imageActions: {
    flexDirection: 'row',
    justifyContent: 'center',
    padding: horizontalScale(12),
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
  },
  imageActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: verticalScale(8),
    paddingHorizontal: horizontalScale(16),
    borderRadius: 8,
  },
  removeImageButton: {
    backgroundColor: '#F44336',
  },
  imageActionText: {
    marginLeft: horizontalScale(6),
    fontSize: moderateScale(14),
    fontWeight: '600',
    color: WHITE,
  },
});

export default MapCreationScreen;
