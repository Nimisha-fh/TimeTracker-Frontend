import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  FlatList,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import Svg, {
  Circle,
  Image as SvgImage,
  Polygon,
  Polyline,
  Rect,
  Text as SvgText,
} from "react-native-svg";
import CustomHeader from "@/components/CustomHeader";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  MovementPathPoint,
  clearCurrentPosition,
  clearMovementPath,
  clearZoneVisits,
  fetchMap,
  fetchMaps,
  setShowPath,
  startTracking,
  stopTracking,
} from "@/store/slices/indoorNavigationSlice";
import type { MapData, Position } from "@/services/MapService";
import type { CalculatedPosition } from "@/services/IndoorNavigationService";
import type { BeaconReading } from "@/services/BeaconService";
import { getBeaconService } from "@/services/BeaconService";
import { navigateToMapCreation } from "@/navigation/navigationRef";
import {
  PRIMARY_ORANGE,
  WHITE,
  DARK_GRAY,
  LIGHT_GRAY,
  MEDIUM_GRAY,
} from "@/constants/colors";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const CANVAS_MAX_WIDTH = SCREEN_WIDTH - 32;
const CANVAS_PADDING = 18;

const IndoorNavigationScreen: React.FC = () => {
  const dispatch = useAppDispatch();

  const {
    currentMap,
    availableMaps,
    isTracking,
    currentPosition,
    movementPath,
    showPath,
    currentZone,
    loading,
    error,
  } = useAppSelector((state) => state.indoorNavigation);
  const { currentWorkday, isActive: workdayActive } = useAppSelector((state) => state.workday);
  const { isAuthenticated, authReady } = useAppSelector((state) => state.auth);

  const [mapModalVisible, setMapModalVisible] = useState(false);
  const [beaconDiagnostics, setBeaconDiagnostics] = useState<BeaconReading[]>([]);
  const [beaconStatus, setBeaconStatus] = useState<{
    isMockMode: boolean;
    nativeModuleAvailable: boolean;
    isScanning: boolean;
    detectedCount: number;
    eventEmitterAvailable?: boolean;
    hasActiveRegions?: boolean;
  } | null>(null);
  const [lastMapsFetchTs, setLastMapsFetchTs] = useState<number>(0);

  useFocusEffect(
    useCallback(() => {
      const now = Date.now();
      if (now - lastMapsFetchTs > 15_000) {
        dispatch(fetchMaps());
        setLastMapsFetchTs(now);
      }
    }, [dispatch, lastMapsFetchTs])
  );

  useEffect(() => {
    let mounted = true;
    const beaconService = getBeaconService();

    // Start beacon scanning immediately when screen opens
    const initializeScanning = async () => {
      try {
        console.log('📡 [IndoorNavigationScreen] 🔍 Initializing beacon scanning...');
        const hasPermission = await beaconService.requestPermissions();
        if (hasPermission) {
          await beaconService.startScanning();
          console.log('📡 [IndoorNavigationScreen] ✅ Beacon scanning started');
        } else {
          console.warn('📡 [IndoorNavigationScreen] ⚠️ Permissions not granted');
        }
      } catch (error) {
        console.error('📡 [IndoorNavigationScreen] ❌ Failed to start scanning:', error);
      }
    };

    initializeScanning();

    const poll = async () => {
      try {
        const readings = await beaconService.getDetectedBeacons();
        const status = beaconService.getStatus();
        if (mounted) {
          setBeaconDiagnostics(readings);
          setBeaconStatus(status);
        }
      } catch (pollError) {
        if (__DEV__) {
          console.error("📡 [IndoorNavigationScreen] Beacon diagnostics error:", pollError);
        }
      }
    };

    poll();
    const interval = setInterval(poll, 3000);

    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  const selectedMapName = currentMap?.name || "No map selected";
  const workdayStatusLabel = workdayActive
    ? `Workday Active (ID: ${currentWorkday?.id ?? "unknown"})`
    : "No active workday";

  const handleOpenMapSelector = () => {
    if (availableMaps.length === 0 && !loading) {
      Alert.alert(
        "No Maps Available",
        "Create your first map to get started with indoor navigation.",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Create Map", onPress: () => navigateToMapCreation() },
        ]
      );
      return;
    }
    setMapModalVisible(true);
  };

  const handleCreateMap = () => {
    navigateToMapCreation();
  };

  const handleSelectMap = async (mapId: string) => {
    if (!mapId || !mapId.trim()) {
      console.error('🗺️ [IndoorNavigationScreen] ❌ handleSelectMap called with invalid mapId:', mapId);
      Alert.alert("Map Error", "Invalid map ID. Please select a valid map.");
      return;
    }
    
    try {
      console.log('🗺️ [IndoorNavigationScreen] Selecting map:', mapId);
      await dispatch(fetchMap(mapId)).unwrap();
      setMapModalVisible(false);
    } catch (fetchError: any) {
      console.error('🗺️ [IndoorNavigationScreen] ❌ Failed to load map:', fetchError);
      Alert.alert("Map Error", fetchError?.message || "Failed to load map");
    }
  };

  const handleStartTracking = async () => {
    if (!currentMap?.map_id) {
      Alert.alert("Select a Map", "Please select a map before starting tracking.");
      return;
    }

    if (!isAuthenticated || !authReady) {
      Alert.alert("Authentication Required", "Please log in again before starting tracking.");
      return;
    }

    if (!currentWorkday?.id) {
      Alert.alert(
        "Workday Required",
        "Start your workday to attach beacon samples to a tracking session."
      );
      return;
    }

    try {
      await dispatch(
        startTracking({ mapId: currentMap.map_id, workdayId: currentWorkday.id })
      ).unwrap();
      Alert.alert("Tracking Started", "Beacon readings are now being sent every 2 seconds.");
    } catch (trackingError: any) {
      Alert.alert(
        "Unable to Start Tracking",
        trackingError?.message || "Backend rejected the request."
      );
    }
  };

  const handleStopTracking = async () => {
    try {
      await dispatch(stopTracking()).unwrap();
    } catch (stopError) {
      if (__DEV__) {
        console.error("📍 Failed to stop tracking gracefully:", stopError);
      }
    } finally {
      dispatch(clearCurrentPosition());
      dispatch(clearMovementPath());
      dispatch(clearZoneVisits());
    }
  };

  const handleDownloadPathReport = () => {
    Alert.alert(
      "Indoor Path Report",
      "Report generation endpoint (`GET /reports/indoor-path`) will be wired up once backend delivers the export. The button is ready for integration."
    );
  };

  const renderStatusChips = () => (
    <View style={styles.statusRow}>
      <StatusChip
        label={selectedMapName}
        accentColor={currentMap ? "#4CAF50" : "#E53935"}
        onPress={handleOpenMapSelector}
      />
      <StatusChip
        label={workdayStatusLabel}
        accentColor={workdayActive ? "#4CAF50" : "#E53935"}
      />
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <CustomHeader title="Indoor Navigation" />
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        {renderStatusChips()}

        <View style={styles.banner}>
          <Text style={styles.bannerTitle}>Beacon-Based Positioning</Text>
          <Text style={styles.bannerSubtitle}>
            Scans real BLE beacons every ~2 seconds, sends readings to the backend, and renders the
            calculated position on the map.
          </Text>
          <Text style={styles.bannerHint}>
            Map creation does not require an active workday. Tracking does.
          </Text>
        </View>

        <MapCanvasCard
          map={currentMap}
          movementPath={movementPath}
          showPath={showPath}
          currentPosition={currentPosition}
        />

        <TrackingControls
          isTracking={isTracking}
          onStart={handleStartTracking}
          onStop={handleStopTracking}
          disabled={!currentMap}
          currentZone={currentZone?.name}
          showPath={showPath}
          onTogglePath={(value) => dispatch(setShowPath(value))}
          onClearPath={() => dispatch(clearMovementPath())}
          currentPosition={currentPosition}
        />

        <View style={styles.sectionCard}>
          <SectionHeader title="Actions" />
          <TouchableOpacity style={styles.actionButton} onPress={handleOpenMapSelector}>
            <Text style={styles.actionButtonText}>
              {currentMap ? "Change Map" : "Select Map"}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.actionButton, styles.createMapButton]} onPress={handleCreateMap}>
            <Text style={styles.actionButtonText}>➕ Create New Map</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.secondaryButton} onPress={() => dispatch(fetchMaps())}>
            <Text style={styles.secondaryButtonText}>Refresh Map List</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.reportButton} onPress={handleDownloadPathReport}>
            <Text style={styles.reportButtonText}>Download Indoor Path Report</Text>
          </TouchableOpacity>
        </View>

        <BeaconDiagnosticsCard beacons={beaconDiagnostics} status={beaconStatus} />

        {loading && (
          <View style={styles.loadingRow}>
            <ActivityIndicator color={PRIMARY_ORANGE} />
            <Text style={styles.loadingText}>Syncing with backend…</Text>
          </View>
        )}

        {error && (
          <View style={styles.errorCard}>
            <Text style={styles.errorTitle}>Backend rejected the last request</Text>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}
      </ScrollView>

      <MapSelectionModal
        visible={mapModalVisible}
        onClose={() => setMapModalVisible(false)}
        maps={availableMaps}
        onSelect={handleSelectMap}
        isLoading={loading}
      />
    </SafeAreaView>
  );
};

interface MapCanvasCardProps {
  map: MapData | null;
  movementPath: MovementPathPoint[];
  showPath: boolean;
  currentPosition: CalculatedPosition | null;
}

const MapCanvasCard: React.FC<MapCanvasCardProps> = ({
  map,
  movementPath,
  showPath,
  currentPosition,
}) => {
  if (!map) {
    return (
      <View style={styles.sectionCard}>
        <SectionHeader title="Map Preview" />
        <Text style={styles.placeholderText}>
          Select or create a map to visualize beacons, zones, and live positions.
        </Text>
      </View>
    );
  }

  // Safety check: ensure map has required properties
  if (!map || typeof map.width !== 'number' || typeof map.height !== 'number') {
    return (
      <View style={styles.sectionCard}>
        <SectionHeader title="Map Preview" />
        <Text style={styles.placeholderText}>
          Map data is incomplete. Please select a different map.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.sectionCard}>
      <SectionHeader title="Map Preview" />
      <IndoorMapCanvas
        map={map}
        currentPosition={currentPosition}
        movementPath={movementPath}
        showPath={showPath}
      />
      <View style={styles.mapMetaRow}>
        <Text style={styles.mapMetaText}>
          Size: {map.width}m × {map.height}m · Zones: {map.zones?.length || 0} · Beacons:{" "}
          {map.beacons?.length || 0}
        </Text>
      </View>
    </View>
  );
};

interface IndoorMapCanvasProps {
  map: MapData;
  currentPosition: CalculatedPosition | null;
  movementPath: MovementPathPoint[];
  showPath: boolean;
}

const IndoorMapCanvas: React.FC<IndoorMapCanvasProps> = ({
  map,
  currentPosition,
  movementPath,
  showPath,
}) => {
  // ✅ DEBUG: Log map data for rendering
  useEffect(() => {
    console.log('🗺️ [DEBUG] Map Data for Rendering:');
    console.log(`  Map ID: ${map.map_id || map.id || 'MISSING'}`);
    console.log(`  Beacons Count: ${map.beacons?.length || 0}`);
    console.log(`  Zones Count: ${map.zones?.length || 0}`);
    console.log(`  Map Size: ${map.width}m × ${map.height}m`);
    
    // Check what we're actually rendering
    if (map.beacons && map.beacons.length > 0) {
      console.log('  📍 Beacon Positions (for rendering):');
      map.beacons.forEach((beacon, idx) => {
        const pos = beacon.position;
        console.log(`    Beacon ${idx} (${beacon.beacon_id}): position=(${pos?.x || 'MISSING'}, ${pos?.y || 'MISSING'})`);
      });
    } else {
      console.warn('  ⚠️ NO BEACONS TO RENDER!');
    }
    
    if (map.zones && map.zones.length > 0) {
      console.log('  🗺️ Zone Polygons (for rendering):');
      map.zones.forEach((zone, idx) => {
        console.log(`    Zone ${idx} (${zone.name || 'unnamed'}): ${zone.polygon?.length || 0} polygon points`);
      });
    } else {
      console.warn('  ⚠️ NO ZONES TO RENDER!');
    }
  }, [map.map_id, map.beacons?.length, map.zones?.length]);
  
  const canvasWidth = useMemo(() => Math.min(CANVAS_MAX_WIDTH, 420), []);
  const mapWidth = map.width || 1;
  const mapHeight = map.height || 1;
  const aspectRatio = mapHeight === 0 ? 1 : mapWidth / mapHeight;
  const canvasHeight = canvasWidth / (aspectRatio || 1);
  const scaleX = (canvasWidth - CANVAS_PADDING * 2) / mapWidth;
  const scaleY = (canvasHeight - CANVAS_PADDING * 2) / mapHeight;
  
  // ✅ DEBUG: Log coordinate conversion
  useEffect(() => {
    console.log('🗺️ [DEBUG] Coordinate Conversion:');
    console.log(`  Map Size: ${mapWidth}m × ${mapHeight}m`);
    console.log(`  Screen Size: ${canvasWidth}px × ${canvasHeight}px`);
    console.log(`  Pixels Per Meter X: ${scaleX}`);
    console.log(`  Pixels Per Meter Y: ${scaleY}`);
    console.log(`  Canvas Padding: ${CANVAS_PADDING}px`);
    
    // Test conversion for first beacon
    if (map.beacons && map.beacons.length > 0) {
      const beacon = map.beacons[0];
      const pos = beacon.position;
      if (pos && typeof pos.x === 'number' && typeof pos.y === 'number') {
        const screenX = CANVAS_PADDING + pos.x * scaleX;
        const screenY = canvasHeight - CANVAS_PADDING - pos.y * scaleY;
        console.log(`  Beacon ${beacon.beacon_id} at (${pos.x}, ${pos.y})m → (${screenX.toFixed(1)}, ${screenY.toFixed(1)})px`);
      }
    }
  }, [mapWidth, mapHeight, canvasWidth, canvasHeight, scaleX, scaleY, map.beacons]);

  const transformPoint = useCallback(
    (point: Position) => ({
      x: CANVAS_PADDING + point.x * scaleX,
      y: canvasHeight - CANVAS_PADDING - point.y * scaleY,
    }),
    [canvasHeight, scaleX, scaleY]
  );

  const zoneElements = (map.zones || []).map((zone, index) => {
    if (!zone.polygon || !Array.isArray(zone.polygon) || zone.polygon.length === 0) {
      return null;
    }
    const points = zone.polygon.map(transformPoint).map(({ x, y }) => `${x},${y}`).join(" ");
    const fill = zone.color || DEFAULT_ZONE_COLORS[index % DEFAULT_ZONE_COLORS.length];
    return (
      <Polygon
        key={zone.id}
        points={points}
        fill={fill}
        opacity={0.18}
        stroke={fill}
        strokeWidth={1}
      />
    );
  }).filter(Boolean);

  const beaconElements = (map.beacons || []).map((beacon) => {
    if (!beacon.position || typeof beacon.position.x !== 'number' || typeof beacon.position.y !== 'number') {
      return null;
    }
    const coord = transformPoint(beacon.position);
    return (
      <React.Fragment key={beacon.beacon_id}>
        <Circle cx={coord.x} cy={coord.y} r={6} fill="#1976D2" />
        <SvgText
          x={coord.x + 8}
          y={coord.y - 2}
          fill="#1976D2"
          fontSize="12"
          fontWeight="bold"
        >
          {beacon.beacon_id}
        </SvgText>
      </React.Fragment>
    );
  }).filter(Boolean);

  const pathPoints = movementPath.map((point) => transformPoint({ x: point.x, y: point.y }));
  const pathElement =
    showPath && pathPoints.length > 1 ? (
      <Polyline
        points={pathPoints.map(({ x, y }) => `${x},${y}`).join(" ")}
        stroke="#673AB7"
        strokeWidth={2}
        fill="none"
        strokeDasharray="4,6"
      />
    ) : null;

  const currentPositionElement = currentPosition
    ? (() => {
        const coord = transformPoint({ x: currentPosition.x, y: currentPosition.y });
        return (
          <>
            <Circle cx={coord.x} cy={coord.y} r={9} fill="#FF7043" opacity={0.85} />
            <SvgText x={coord.x + 12} y={coord.y + 4} fill="#FF7043" fontSize="12">
              You
            </SvgText>
          </>
        );
      })()
    : null;

  return (
    <View style={[styles.canvasContainer, { height: canvasHeight }]}>
      <Svg width="100%" height="100%">
        <Rect x={0} y={0} width="100%" height="100%" fill="#F5F5F5" rx={16} />
        {map.floor_plan_image_url ? (
          <SvgImage
            href={{ uri: map.floor_plan_image_url }}
            x={CANVAS_PADDING}
            y={CANVAS_PADDING}
            width={canvasWidth - CANVAS_PADDING * 2}
            height={canvasHeight - CANVAS_PADDING * 2}
            preserveAspectRatio="xMidYMid slice"
            opacity={0.35}
          />
        ) : null}
        <Rect
          x={CANVAS_PADDING}
          y={CANVAS_PADDING}
          width={canvasWidth - CANVAS_PADDING * 2}
          height={canvasHeight - CANVAS_PADDING * 2}
          stroke="#E0E0E0"
          strokeWidth={1}
          fill="#FAFAFA"
        />
        {zoneElements}
        {pathElement}
        {beaconElements}
        {currentPositionElement}
      </Svg>
    </View>
  );
};

interface TrackingControlsProps {
  isTracking: boolean;
  onStart: () => void;
  onStop: () => void;
  disabled: boolean;
  currentZone?: string;
  showPath: boolean;
  onTogglePath: (value: boolean) => void;
  onClearPath: () => void;
  currentPosition: CalculatedPosition | null;
}

const TrackingControls: React.FC<TrackingControlsProps> = ({
  isTracking,
  onStart,
  onStop,
  disabled,
  currentZone,
  showPath,
  onTogglePath,
  onClearPath,
  currentPosition,
}) => (
  <View style={styles.sectionCard}>
    <SectionHeader title="Tracking" />
    <View style={styles.trackingRow}>
      <View style={styles.trackingStatus}>
        <Text style={styles.trackingLabel}>Status</Text>
        <Text style={[styles.trackingValue, { color: isTracking ? "#4CAF50" : "#E53935" }]}>
          {isTracking ? "Tracking active" : "Idle"}
        </Text>
        {currentZone && (
          <Text style={styles.trackingSubtitle}>Zone: {currentZone}</Text>
        )}
        {currentPosition && (
          <Text style={styles.trackingSubtitle}>
            Position: {currentPosition.x.toFixed(2)}m / {currentPosition.y.toFixed(2)}m
          </Text>
        )}
      </View>
      <View style={styles.trackingActions}>
        <TouchableOpacity
          style={[styles.primaryButton, disabled && styles.disabledButton]}
          onPress={onStart}
          disabled={disabled || isTracking}
        >
          <Text style={styles.primaryButtonText}>Start</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.stopButton, !isTracking && styles.disabledButton]}
          onPress={onStop}
          disabled={!isTracking}
        >
          <Text style={styles.stopButtonText}>Stop</Text>
        </TouchableOpacity>
      </View>
    </View>
    <View style={styles.toggleRow}>
      <View>
        <Text style={styles.toggleLabel}>Show movement path</Text>
        <Text style={styles.toggleHint}>Polyline drawn using backend-calculated positions.</Text>
      </View>
      <Switch value={showPath} onValueChange={onTogglePath} thumbColor={PRIMARY_ORANGE} />
    </View>
    <TouchableOpacity style={styles.clearButton} onPress={onClearPath}>
      <Text style={styles.clearButtonText}>Clear Path</Text>
    </TouchableOpacity>
  </View>
);

interface BeaconDiagnosticsCardProps {
  beacons: BeaconReading[];
  status: {
    isMockMode: boolean;
    nativeModuleAvailable: boolean;
    isScanning: boolean;
    detectedCount: number;
    eventEmitterAvailable?: boolean;
    hasActiveRegions?: boolean;
  } | null;
}

const BeaconDiagnosticsCard: React.FC<BeaconDiagnosticsCardProps> = ({ beacons, status }) => {
  const isRealMode = status && !status.isMockMode && status.nativeModuleAvailable;
  const isDetecting = status && status.isScanning && beacons.length > 0;

  return (
    <View style={styles.sectionCard}>
      <SectionHeader title="Live Beacon Diagnostics" />
      
      {/* Status Banner */}
      <View style={[
        styles.statusBanner,
        isRealMode && isDetecting ? styles.statusBannerSuccess : 
        isRealMode ? styles.statusBannerWarning : 
        styles.statusBannerError
      ]}>
        <Text style={styles.statusBannerTitle}>
          {isRealMode && isDetecting ? "✅ REAL BEACONS DETECTED" :
           isRealMode ? "⚠️ REAL MODE - NO BEACONS" :
           "❌ MOCK MODE - NOT DETECTING REAL BEACONS"}
        </Text>
        <Text style={styles.statusBannerSubtitle}>
          {status ? (
            <>
              Native Module: {status.nativeModuleAvailable ? "✅ Available" : "❌ Not Available"}{"\n"}
              Mode: {status.isMockMode ? "Mock" : "Real"}{"\n"}
              Scanning: {status.isScanning ? "Active" : "Inactive"}{"\n"}
              Detected: {beacons.length} beacons
            </>
          ) : "Loading status..."}
        </Text>
      </View>

      {beacons.length === 0 ? (
        <Text style={styles.placeholderText}>
          {isRealMode 
            ? "No beacons detected yet. Keep the device close to the hardware beacons and make sure Bluetooth + Location are enabled."
            : "Mock mode is active. Create a development build to detect real beacons."}
        </Text>
      ) : (
        <View style={styles.table}>
          <View style={styles.tableHeader}>
            <Text style={[styles.tableCell, styles.tableHeaderText, { flex: 1 }]}>ID</Text>
            <Text style={[styles.tableCell, styles.tableHeaderText, { flex: 1 }]}>RSSI</Text>
            <Text style={[styles.tableCell, styles.tableHeaderText, { flex: 1 }]}>Distance (m)</Text>
            <Text style={[styles.tableCell, styles.tableHeaderText, { flex: 1.2 }]}>UUID</Text>
          </View>
          {beacons.slice(0, 5).map((beacon) => (
            <View style={styles.tableRow} key={`${beacon.beacon_id}-${beacon.timestamp}`}>
              <Text style={[styles.tableCell, { flex: 1 }]}>{beacon.beacon_id}</Text>
              <Text style={[styles.tableCell, { flex: 1 }]}>{beacon.rssi} dBm</Text>
              <Text style={[styles.tableCell, { flex: 1 }]}>{beacon.distance?.toFixed(2) ?? "—"}</Text>
              <Text
                style={[styles.tableCell, { flex: 1.2 }]}
                numberOfLines={1}
                ellipsizeMode="tail"
              >
                {beacon.uuid}
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
};

interface MapSelectionModalProps {
  visible: boolean;
  onClose: () => void;
  maps: Array<{ map_id: string; name: string; description?: string }>;
  onSelect: (mapId: string) => void;
  isLoading: boolean;
}

const MapSelectionModal: React.FC<MapSelectionModalProps> = ({
  visible,
  onClose,
  maps,
  onSelect,
  isLoading,
}) => (
  <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
    <View style={styles.modalOverlay}>
      <View style={styles.modalContent}>
        <Text style={styles.modalTitle}>Select Map</Text>
        {isLoading ? (
          <ActivityIndicator color={PRIMARY_ORANGE} style={{ marginVertical: 16 }} />
        ) : (
          <FlatList
            data={maps}
            keyExtractor={(item) => item.map_id}
            renderItem={({ item }) => {
              // ✅ Safety check: ensure map_id exists before allowing selection
              if (!item.map_id) {
                console.error('🗺️ [IndoorNavigationScreen] ❌ Map item missing map_id:', item);
                return (
                  <View style={styles.modalMapItem}>
                    <Text style={[styles.modalMapName, { color: MEDIUM_GRAY }]}>
                      {item.name || 'Unknown Map'} (Invalid)
                    </Text>
                  </View>
                );
              }
              
              return (
                <TouchableOpacity
                  style={styles.modalMapItem}
                  onPress={() => {
                    console.log('🗺️ [IndoorNavigationScreen] Map selected:', item.map_id, item.name);
                    onSelect(item.map_id);
                  }}
                >
                  <Text style={styles.modalMapName}>{item.name}</Text>
                  {!!item.description && (
                    <Text style={styles.modalMapDescription}>{item.description}</Text>
                  )}
                </TouchableOpacity>
              );
            }}
            ListEmptyComponent={
              <Text style={styles.placeholderText}>
                No maps available yet. Create one from the settings screen.
              </Text>
            }
          />
        )}
        <TouchableOpacity style={styles.modalCloseButton} onPress={onClose}>
          <Text style={styles.modalCloseText}>Close</Text>
        </TouchableOpacity>
      </View>
    </View>
  </Modal>
);

interface StatusChipProps {
  label: string;
  accentColor: string;
  onPress?: () => void;
}

const StatusChip: React.FC<StatusChipProps> = ({ label, accentColor, onPress }) => (
  <TouchableOpacity
    style={[styles.statusChip, { borderColor: accentColor }]}
    onPress={onPress}
    disabled={!onPress}
  >
    <View style={[styles.statusDot, { backgroundColor: accentColor }]} />
    <Text style={styles.statusChipText} numberOfLines={1}>
      {label}
    </Text>
  </TouchableOpacity>
);

interface SectionHeaderProps {
  title: string;
}

const SectionHeader: React.FC<SectionHeaderProps> = ({ title }) => (
  <Text style={styles.sectionTitle}>{title}</Text>
);

const DEFAULT_ZONE_COLORS = ["#FF6B6B", "#4ECDC4", "#FFD166", "#1A535C", "#9C27B0", "#EC407A"];

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: WHITE,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    backgroundColor: WHITE,
    paddingBottom: 32,
  },
  banner: {
    backgroundColor: LIGHT_GRAY,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  bannerTitle: {
    fontSize: 18,
    color: DARK_GRAY,
    fontWeight: "600",
  },
  bannerSubtitle: {
    color: MEDIUM_GRAY,
    marginTop: 6,
    lineHeight: 20,
  },
  bannerHint: {
    color: PRIMARY_ORANGE,
    marginTop: 10,
    fontSize: 13,
    fontWeight: "500",
  },
  sectionCard: {
    backgroundColor: LIGHT_GRAY,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  sectionTitle: {
    fontSize: 16,
    color: DARK_GRAY,
    fontWeight: "600",
    marginBottom: 12,
  },
  placeholderText: {
    color: MEDIUM_GRAY,
    lineHeight: 20,
  },
  statusBanner: {
    padding: 12,
    borderRadius: 12,
    marginBottom: 16,
    borderWidth: 2,
  },
  statusBannerSuccess: {
    backgroundColor: "#E8F5E9",
    borderColor: "#4CAF50",
  },
  statusBannerWarning: {
    backgroundColor: "#FFF3E0",
    borderColor: "#FF9800",
  },
  statusBannerError: {
    backgroundColor: "#FFEBEE",
    borderColor: "#F44336",
  },
  statusBannerTitle: {
    color: DARK_GRAY,
    fontWeight: "700",
    fontSize: 14,
    marginBottom: 6,
  },
  statusBannerSubtitle: {
    color: DARK_GRAY,
    fontSize: 11,
    lineHeight: 16,
    opacity: 0.8,
  },
  statusRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  statusChip: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 24,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginHorizontal: 4,
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 8,
  },
  statusChipText: {
    color: DARK_GRAY,
    flex: 1,
  },
  canvasContainer: {
    width: "100%",
    borderRadius: 18,
    overflow: "hidden",
    backgroundColor: "#F5F5F5",
  },
  mapMetaRow: {
    marginTop: 12,
  },
  mapMetaText: {
    color: MEDIUM_GRAY,
    fontSize: 13,
  },
  trackingRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  trackingStatus: {
    flex: 1,
    marginRight: 12,
  },
  trackingLabel: {
    color: MEDIUM_GRAY,
    fontSize: 13,
  },
  trackingValue: {
    color: DARK_GRAY,
    fontWeight: "600",
    fontSize: 18,
    marginTop: 4,
  },
  trackingSubtitle: {
    color: MEDIUM_GRAY,
    marginTop: 2,
    fontSize: 13,
  },
  trackingActions: {
    justifyContent: "space-between",
  },
  primaryButton: {
    backgroundColor: PRIMARY_ORANGE,
    paddingVertical: 12,
    paddingHorizontal: 22,
    borderRadius: 12,
    alignItems: "center",
    marginBottom: 12,
  },
  primaryButtonText: {
    color: WHITE,
    fontWeight: "600",
  },
  stopButton: {
    backgroundColor: "#F44336",
    paddingVertical: 12,
    paddingHorizontal: 22,
    borderRadius: 12,
    alignItems: "center",
  },
  stopButtonText: {
    color: WHITE,
    fontWeight: "600",
  },
  disabledButton: {
    opacity: 0.4,
  },
  toggleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 16,
  },
  toggleLabel: {
    color: DARK_GRAY,
    fontWeight: "500",
  },
  toggleHint: {
    color: MEDIUM_GRAY,
    fontSize: 12,
  },
  clearButton: {
    marginTop: 12,
    alignSelf: "flex-start",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: MEDIUM_GRAY,
  },
  clearButtonText: {
    color: DARK_GRAY,
  },
  actionButton: {
    backgroundColor: PRIMARY_ORANGE,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
    marginBottom: 12,
  },
  createMapButton: {
    backgroundColor: "#4CAF50",
  },
  actionButtonText: {
    color: WHITE,
    fontWeight: "600",
  },
  secondaryButton: {
    backgroundColor: MEDIUM_GRAY,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
    marginBottom: 12,
  },
  secondaryButtonText: {
    color: WHITE,
    fontWeight: "500",
  },
  reportButton: {
    backgroundColor: "#4CAF50",
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 8,
  },
  reportButtonText: {
    color: WHITE,
    fontWeight: "600",
  },
  table: {
    borderWidth: 1,
    borderColor: "#E0E0E0",
    borderRadius: 12,
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: DARK_GRAY,
  },
  tableHeaderText: {
    color: WHITE,
    fontWeight: "600",
  },
  tableRow: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderColor: "#E0E0E0",
  },
  tableCell: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
    color: MEDIUM_GRAY,
    fontSize: 12,
  },
  loadingRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  loadingText: {
    color: MEDIUM_GRAY,
    marginLeft: 8,
  },
  errorCard: {
    backgroundColor: "#FFEBEE",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#F44336",
  },
  errorTitle: {
    color: DARK_GRAY,
    fontWeight: "600",
    marginBottom: 6,
  },
  errorText: {
    color: "#C62828",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    padding: 16,
  },
  modalContent: {
    backgroundColor: WHITE,
    borderRadius: 18,
    padding: 20,
    maxHeight: "80%",
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  modalTitle: {
    color: DARK_GRAY,
    fontSize: 18,
    fontWeight: "600",
    marginBottom: 16,
    textAlign: "center",
  },
  modalMapItem: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderColor: "#E0E0E0",
  },
  modalMapName: {
    color: DARK_GRAY,
    fontWeight: "600",
  },
  modalMapDescription: {
    color: MEDIUM_GRAY,
    marginTop: 4,
  },
  modalCloseButton: {
    marginTop: 16,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: PRIMARY_ORANGE,
    alignItems: "center",
  },
  modalCloseText: {
    color: WHITE,
    fontWeight: "600",
  },
});

export default IndoorNavigationScreen;

