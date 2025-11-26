/**
 * MapCreationScreen - Screen for creating indoor maps by walking through room
 */

import React, { useState, useEffect, useRef } from 'react';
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
import { useNavigation } from '@react-navigation/native';
import { Icon } from '@rneui/themed';
import { useAppSelector, useAppDispatch } from '@/store/hooks';
import {
  startMapping,
  stopMapping,
  addMappingPoint,
  createMap,
  clearMappingPoints,
} from '@/store/slices/indoorNavigationSlice';
import type { FingerprintPoint } from '@/services/MapService';
import { getBeaconService } from '@/services/BeaconService';
// OPTION C: WiFi disabled - WiFiService not needed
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

const MapCreationScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const dispatch = useAppDispatch();
  const { isMapping, mappingProgress, mappingPoints } = useAppSelector(
    (state) => state.indoorNavigation
  );
  const { currentWorkday } = useAppSelector((state) => state.workday);

  const [mapName, setMapName] = useState('LogiLab Floor Plan');
  const [mapDescription, setMapDescription] = useState('');
  const [mapWidth, setMapWidth] = useState('15.0');
  const [mapHeight, setMapHeight] = useState('12.0');
  const [isCreating, setIsCreating] = useState(false);
  const [currentPosition, setCurrentPosition] = useState({ x: 0, y: 0 }); // Current position for fingerprint points
  const [showPositionInput, setShowPositionInput] = useState(false);
  const [positionInputX, setPositionInputX] = useState('');
  const [positionInputY, setPositionInputY] = useState('');
  const mappingIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Start/stop mapping based on isMapping state
  useEffect(() => {
    if (isMapping) {
      startMappingProcess();
    } else {
      stopMappingProcess();
    }

    return () => {
      stopMappingProcess();
    };
  }, [isMapping]);

  const startMappingProcess = async () => {
    console.log('🗺️ [MapCreation] Starting mapping process...');

    // Request permissions
    const beaconService = getBeaconService();
    // OPTION C: WiFi disabled - WiFiService not needed

    await beaconService.requestPermissions();
    // OPTION C: WiFi disabled - No WiFi permissions needed

    // Start scanning
    await beaconService.startScanning();

    // Start collecting fingerprint points
    mappingIntervalRef.current = setInterval(async () => {
      try {
        console.log('🗺️ [MapCreation] Collecting fingerprint point...');
        const beacons = await beaconService.getDetectedBeacons();
        console.log('🗺️ [MapCreation] Beacons detected:', beacons.length);
        
        if (beacons.length === 0) {
          console.warn('🗺️ [MapCreation] ⚠️ No beacons detected!');
          console.warn('🗺️ [MapCreation] ⚠️ Make sure:');
          console.warn('🗺️ [MapCreation] ⚠️ 1. Beacons are powered on and broadcasting');
          console.warn('🗺️ [MapCreation] ⚠️ 2. Bluetooth is enabled on your device');
          console.warn('🗺️ [MapCreation] ⚠️ 3. You are close to the beacons');
          console.warn('🗺️ [MapCreation] ⚠️ 4. Real beacon scanning is implemented (not mock mode)');
          // Still create a point with empty beacon_signals (backend will handle it)
        } else {
          console.log('🗺️ [MapCreation] ✅ Beacons detected:', beacons.map(b => `${b.beacon_id} (RSSI: ${b.rssi})`).join(', '));
        }
        
        // OPTION C: WiFi disabled - Always empty array
        const wifi: any[] = [];

        // Create fingerprint point
        // FIXED: Use actual position (user must set position before collecting points)
        // If position is still (0,0), warn user but still create point
        const fingerprintPoint: FingerprintPoint = {
          position: currentPosition, // ✅ Use actual position (user must set this)
          beacon_signals: beacons.reduce((acc, b) => {
            acc[b.beacon_id] = b.rssi;
            return acc;
          }, {} as Record<string, number>),
          wifi_signals: {}, // OPTION C: WiFi disabled - Always empty object
          timestamp: Date.now(),
        };

        // Warn if position is still (0,0)
        if (currentPosition.x === 0 && currentPosition.y === 0) {
          console.warn('🗺️ [MapCreation] ⚠️ WARNING: Position is (0,0)!');
          console.warn('🗺️ [MapCreation] ⚠️ Please set your position before collecting points');
          console.warn('🗺️ [MapCreation] ⚠️ Tap "Set Position" button to input your coordinates');
        }

        console.log('🗺️ [MapCreation] Fingerprint point created:', {
          beacon_count: Object.keys(fingerprintPoint.beacon_signals).length,
          timestamp: new Date(fingerprintPoint.timestamp).toISOString(),
        });

        dispatch(addMappingPoint(fingerprintPoint));
        console.log('🗺️ [MapCreation] Total points collected:', mappingPoints.length + 1);

        // Stop after 30 points (or user can stop manually)
        if (mappingPoints.length >= 29) {
          console.log('🗺️ [MapCreation] ✅ Collected 30 points - stopping automatically');
          dispatch(stopMapping());
        }
      } catch (error) {
        console.error('🗺️ [MapCreation] ❌ Mapping error:', error);
      }
    }, 2000); // Collect point every 2 seconds
  };

  const stopMappingProcess = () => {
    if (mappingIntervalRef.current) {
      clearInterval(mappingIntervalRef.current);
      mappingIntervalRef.current = null;
    }

    const beaconService = getBeaconService();
    beaconService.stopScanning();
  };

  const handleStartMapping = () => {
    if (!mapName.trim()) {
      Alert.alert('Error', 'Please enter a map name');
      return;
    }

    Alert.alert(
      'Start Mapping',
      'IMPORTANT: You must set your position before collecting points!\n\n1. Tap "Set Position" to input your coordinates\n2. Walk slowly through the room\n3. Update position as you move\n4. App collects points every 2 seconds\n\nYou need at least 30 points for a good map.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Start',
          onPress: () => {
            dispatch(clearMappingPoints());
            setCurrentPosition({ x: 0, y: 0 }); // Reset position
            dispatch(startMapping());
            // Show position input immediately
            setTimeout(() => {
              Alert.alert(
                'Set Your Position',
                'Please set your starting position before collecting points. Tap "Set Position" button.',
                [{ text: 'OK' }]
              );
            }, 500);
          },
        },
      ]
    );
  };

  const handleStopMapping = () => {
    Alert.alert(
      'Stop Mapping',
      `You have collected ${mappingPoints.length} points. Do you want to stop mapping?`,
      [
        { text: 'Continue', style: 'cancel' },
        {
          text: 'Stop',
          onPress: () => {
            dispatch(stopMapping());
          },
        },
      ]
    );
  };

  const handleFinishMapping = async () => {
    if (mappingPoints.length < 10) {
      Alert.alert(
        'Not Enough Points',
        `You have only collected ${mappingPoints.length} points. Please collect at least 10 points for a basic map.`,
        [{ text: 'OK' }]
      );
      return;
    }

    setIsCreating(true);
    try {
      const width = parseFloat(mapWidth) || 15.0;
      const height = parseFloat(mapHeight) || 12.0;

      const createMapPayload = {
        name: mapName.trim(),
        description: mapDescription.trim() || undefined,
        width,
        height,
        fingerprint_points: mappingPoints,
      };
      
      const createdMap = await dispatch(createMap(createMapPayload)).unwrap();
      console.log('🗺️ [MapCreationScreen] Map created, returned map:', createdMap?.map_id);

      Alert.alert('Success', 'Map created successfully!', [
        {
          text: 'OK',
          onPress: () => {
            console.log('🗺️ [MapCreationScreen] Navigating back to Indoor Navigation');
            // Navigate back or to Indoor Navigation
            navigation.goBack();
          },
        },
      ]);
    } catch (error: any) {
      console.error('Map creation error:', error);
      Alert.alert('Error', error.message || 'Failed to create map');
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <CustomHeader title="Create Indoor Map" />
      
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        {/* Map Information */}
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
            <View style={styles.inputGroup}>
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

            <View style={styles.inputGroup}>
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
        </View>

        {/* Current Position Display */}
        {isMapping && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Current Position</Text>
            <View style={styles.positionCard}>
              <Text style={styles.positionLabel}>
                X: {currentPosition.x.toFixed(2)}m, Y: {currentPosition.y.toFixed(2)}m
              </Text>
              {(currentPosition.x === 0 && currentPosition.y === 0) && (
                <Text style={styles.positionWarning}>
                  ⚠️ Position is (0,0) - Please set your position!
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

        {/* Mapping Progress */}
        {isMapping && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Mapping in Progress</Text>
            <View style={styles.progressCard}>
              <View style={styles.progressHeader}>
                <ActivityIndicator size="small" color={PRIMARY_ORANGE} />
                <Text style={styles.progressText}>
                  Points Collected: {mappingPoints.length}/30
                </Text>
              </View>
              
              <View style={styles.progressBarContainer}>
                <View
                  style={[
                    styles.progressBar,
                    { width: `${mappingProgress}%` },
                  ]}
                />
              </View>
              
              <Text style={styles.progressPercentage}>
                {Math.round(mappingProgress)}%
              </Text>

              <Text style={styles.progressHint}>
                Walk slowly through the room. The app is collecting fingerprint points.
              </Text>
            </View>
          </View>
        )}

        {/* Mapping Results */}
        {!isMapping && mappingPoints.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Mapping Complete</Text>
            <View style={styles.resultsCard}>
              <View style={styles.resultRow}>
                <Icon name="checkmark-circle" type="ionicon" color="#4CAF50" size={24} />
                <Text style={styles.resultText}>
                  Collected {mappingPoints.length} fingerprint points
                </Text>
              </View>
              
              {mappingPoints.length < 30 && (
                <Text style={styles.warningText}>
                  ⚠️ Recommended: Collect at least 30 points for better accuracy
                </Text>
              )}
            </View>
          </View>
        )}

        {/* Instructions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Instructions</Text>
          <View style={styles.instructionsCard}>
            <Text style={styles.instructionText}>
              1. Enter map name and dimensions{'\n'}
              2. Tap "Start Mapping"{'\n'}
              3. ⚠️ IMPORTANT: Tap "Set Position" to input your coordinates{'\n'}
              4. Walk slowly through the room{'\n'}
              5. Update position as you move (tap "Set Position" again){'\n'}
              6. App collects points every 2 seconds{'\n'}
              7. Collect at least 30 points (recommended){'\n'}
              8. Tap "Stop Mapping" when done{'\n'}
              9. Tap "Create Map" to finish
            </Text>
          </View>
        </View>

        {/* Action Buttons */}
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
            <TouchableOpacity
              style={[styles.button, styles.stopButton]}
              onPress={handleStopMapping}
            >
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
                    <Icon name="checkmark-circle" type="ionicon" color={WHITE} size={24} />
                    <Text style={styles.buttonText}>Create Map</Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.button, styles.resetButton]}
                onPress={() => {
                  Alert.alert(
                    'Reset Mapping',
                    'Are you sure you want to clear all collected points?',
                    [
                      { text: 'Cancel', style: 'cancel' },
                      {
                        text: 'Reset',
                        style: 'destructive',
                        onPress: () => {
                          dispatch(clearMappingPoints());
                        },
                      },
                    ]
                  );
                }}
                disabled={isCreating}
              >
                <Icon name="refresh" type="ionicon" color={PRIMARY_ORANGE} size={24} />
                <Text style={[styles.buttonText, styles.resetButtonText]}>Reset</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </ScrollView>

      {/* Position Input Modal */}
      <Modal
        visible={showPositionInput}
        animationType="slide"
        transparent={true}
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
              
              <TouchableOpacity
                style={[styles.button, styles.saveButton]}
                onPress={() => {
                  const x = parseFloat(positionInputX) || 0;
                  const y = parseFloat(positionInputY) || 0;
                  const width = parseFloat(mapWidth) || 15;
                  const height = parseFloat(mapHeight) || 12;
                  
                  // Validate position is within map bounds
                  if (x < 0 || x > width || y < 0 || y > height) {
                    Alert.alert(
                      'Invalid Position',
                      `Position must be within map bounds:\nX: 0 to ${width}m\nY: 0 to ${height}m`
                    );
                    return;
                  }
                  
                  setCurrentPosition({ x, y });
                  setShowPositionInput(false);
                  setPositionInputX('');
                  setPositionInputY('');
                  Alert.alert('Success', `Position set to (${x.toFixed(2)}, ${y.toFixed(2)})`);
                }}
              >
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
    padding: 16,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    color: DARK_GRAY,
    marginBottom: 12,
  },
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: moderateScale(14),
    fontWeight: '500',
    color: DARK_GRAY,
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: LIGHT_GRAY,
    borderRadius: 8,
    padding: 12,
    fontSize: moderateScale(14),
    color: DARK_GRAY,
    backgroundColor: WHITE,
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  dimensionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  inputGroup: {
    flex: 1,
    marginRight: 8,
  },
  progressCard: {
    backgroundColor: LIGHT_GRAY,
    borderRadius: 12,
    padding: 16,
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  progressText: {
    marginLeft: 8,
    fontSize: moderateScale(16),
    fontWeight: '600',
    color: DARK_GRAY,
  },
  progressBarContainer: {
    height: 8,
    backgroundColor: WHITE,
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressBar: {
    height: '100%',
    backgroundColor: PRIMARY_ORANGE,
    borderRadius: 4,
  },
  progressPercentage: {
    fontSize: moderateScale(14),
    color: MEDIUM_GRAY,
    textAlign: 'center',
    marginBottom: 8,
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
    padding: 16,
    borderWidth: 1,
    borderColor: '#4CAF50',
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  resultText: {
    marginLeft: 8,
    fontSize: moderateScale(14),
    color: DARK_GRAY,
    fontWeight: '500',
  },
  warningText: {
    fontSize: moderateScale(12),
    color: '#FF9800',
    marginTop: 8,
  },
  instructionsCard: {
    backgroundColor: LIGHT_GRAY,
    borderRadius: 12,
    padding: 16,
  },
  instructionText: {
    fontSize: moderateScale(14),
    color: DARK_GRAY,
    lineHeight: 24,
  },
  buttonContainer: {
    marginTop: 8,
    marginBottom: 24,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 8,
    marginBottom: 12,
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
    marginLeft: 8,
    fontSize: moderateScale(16),
    fontWeight: '600',
    color: WHITE,
  },
  resetButtonText: {
    color: PRIMARY_ORANGE,
  },
  positionCard: {
    backgroundColor: LIGHT_GRAY,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  positionLabel: {
    fontSize: moderateScale(16),
    fontWeight: '600',
    color: DARK_GRAY,
    marginBottom: 8,
  },
  positionWarning: {
    fontSize: moderateScale(12),
    color: '#FF9800',
    marginBottom: 12,
    textAlign: 'center',
  },
  positionButton: {
    backgroundColor: PRIMARY_ORANGE,
    paddingHorizontal: 20,
    paddingVertical: 10,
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
    padding: 24,
    width: '90%',
    maxWidth: 400,
  },
  modalTitle: {
    fontSize: moderateScale(20),
    fontWeight: 'bold',
    color: DARK_GRAY,
    marginBottom: 8,
  },
  modalSubtitle: {
    fontSize: moderateScale(14),
    color: MEDIUM_GRAY,
    marginBottom: 20,
  },
  modalButtonContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 20,
  },
  cancelButton: {
    backgroundColor: LIGHT_GRAY,
    flex: 1,
    marginRight: 8,
  },
  cancelButtonText: {
    color: DARK_GRAY,
  },
  saveButton: {
    backgroundColor: PRIMARY_ORANGE,
    flex: 1,
    marginLeft: 8,
  },
});

export default MapCreationScreen;

