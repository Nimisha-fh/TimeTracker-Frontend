/**
 * BeaconService - Handles Bluetooth beacon scanning
 * Implements contract requirements: MAC address detection and mapping
 */

import { Platform, NativeModules, NativeEventEmitter, PermissionsAndroid } from 'react-native';

// Try to import react-native-beacons-manager (will be null if not available in Expo Go)
let Beacons: any = null;
let BeaconsEventEmitter: NativeEventEmitter | null = null;

try {
  Beacons = require('react-native-beacons-manager').default;
  console.log('📡 [BeaconService] Library import result:', {
    Beacons: !!Beacons,
    BeaconsType: typeof Beacons,
    NativeModulesAvailable: !!NativeModules.BeaconsManager,
  });
  
  if (Beacons && NativeModules.BeaconsManager) {
    BeaconsEventEmitter = new NativeEventEmitter(NativeModules.BeaconsManager);
    console.log('📡 [BeaconService] ✅ Library loaded successfully - Real beacon mode available');
  } else {
    console.warn('📡 [BeaconService] ⚠️ Library imported but NativeModules.BeaconsManager not found');
    console.warn('📡 [BeaconService] ⚠️ This means you need a development build (not Expo Go)');
  }
} catch (error) {
  console.error('📡 [BeaconService] ❌ Library import failed:', error);
  console.warn('📡 [BeaconService] ⚠️ react-native-beacons-manager not available');
  console.warn('📡 [BeaconService] ⚠️ REASON: You are using Expo Go OR development build not created');
  console.warn('📡 [BeaconService] ⚠️ SOLUTION: Create Expo development build (see BEACON_SETUP_GUIDE.md)');
}

export interface BeaconReading {
  beacon_id: string;
  uuid: string;
  major: number;
  minor: number;
  rssi: number; // Signal strength in dBm
  distance?: number; // Calculated distance in meters
  timestamp: number;
  mac_address?: string; // MAC address (for mapping)
}

export interface BeaconConfig {
  beacon_id: string;
  uuid: string;
  major: number;
  minor: number;
  name: string;
}

// MAC Address to Beacon ID Mapping (CONTRACT REQUIREMENT)
const MAC_TO_BEACON_ID: Record<string, string> = {
  "D1:82:04:30:D9:E2": "018",  // Packaging Area
  "F6:15:9E:55:4D:CB": "010",  // Picking Area
  "E1:B0:A5:05:78:0B": "015",  // Main Gate
  "FA:0D:D8:08:A8:EE": "017",  // Conveyor Belt
  "D6:D4:B4:28:CC:EE": "019"   // Material Area
};

// Reverse mapping: Beacon ID → MAC Address
const BEACON_ID_TO_MAC: Record<string, string> = {
  "018": "D1:82:04:30:D9:E2",
  "010": "F6:15:9E:55:4D:CB",
  "015": "E1:B0:A5:05:78:0B",
  "017": "FA:0D:D8:08:A8:EE",
  "019": "D6:D4:B4:28:CC:EE"
};

// Beacon configurations (for reference - UUID/Major/Minor may vary)
// IMPORTANT: We identify beacons by MAC address, NOT by UUID/Major/Minor
// These values are just for reference - actual beacons may have different UUIDs
const BEACON_CONFIGS: BeaconConfig[] = [
  { beacon_id: "015", uuid: "VARIES", major: 0, minor: 0, name: "Main Gate" },
  { beacon_id: "010", uuid: "VARIES", major: 0, minor: 0, name: "Picking Area" },
  { beacon_id: "017", uuid: "VARIES", major: 0, minor: 0, name: "Conveyor Belt" },
  { beacon_id: "019", uuid: "VARIES", major: 0, minor: 0, name: "Material Area" },
  { beacon_id: "018", uuid: "VARIES", major: 0, minor: 0, name: "Packaging Area" },
];

// Development mode: Use mock beacons (only if library not available)
const USE_MOCK_BEACONS = !Beacons && __DEV__;

class BeaconService {
  private isScanning = false;
  private scanInterval: NodeJS.Timeout | null = null;
  private detectedBeacons: Map<string, BeaconReading> = new Map(); // Key: MAC address or UUID+Major+Minor
  private beaconRegion: any = null;
  private eventListeners: any[] = [];

  /**
   * Request Bluetooth permissions (CONTRACT REQUIREMENT)
   */
  async requestPermissions(): Promise<boolean> {
    if (USE_MOCK_BEACONS) {
      console.log('📡 [BeaconService] Using mock mode - permissions not required');
      return true;
    }

    if (!Beacons) {
      console.warn('📡 [BeaconService] ⚠️ Beacon library not available - requires development build');
      return false;
    }

    try {
      if (Platform.OS === 'android') {
        // Android: Request location and Bluetooth permissions
        const granted = await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
        ]);

        const allGranted = Object.values(granted).every(
          status => status === PermissionsAndroid.RESULTS.GRANTED
        );

        if (!allGranted) {
          console.error('📡 [BeaconService] ❌ Bluetooth permissions denied');
          return false;
        }

        console.log('📡 [BeaconService] ✅ Android permissions granted');
        return true;
      } else {
        // iOS: Request location authorization
        const authStatus = await Beacons.requestWhenInUseAuthorization();
        console.log('📡 [BeaconService] iOS authorization status:', authStatus);
        return authStatus === 'authorizedWhenInUse' || authStatus === 'authorizedAlways';
      }
    } catch (error) {
      console.error('📡 [BeaconService] Permission request failed:', error);
      return false;
    }
  }

  /**
   * Start scanning for beacons (CONTRACT REQUIREMENT: Scan every 2 seconds)
   */
  async startScanning(): Promise<void> {
    if (this.isScanning) {
      console.log('📡 [BeaconService] Already scanning');
      return;
    }

    this.isScanning = true;
    console.log('📡 [BeaconService] ===== STARTING BEACON SCAN =====');
    console.log('📡 [BeaconService] Mock Mode:', USE_MOCK_BEACONS);
    console.log('📡 [BeaconService] Library Available:', !!Beacons);
    console.log('📡 [BeaconService] NativeModules.BeaconsManager:', !!NativeModules.BeaconsManager);
    
    if (USE_MOCK_BEACONS) {
      console.error('📡 [BeaconService] ❌ USING MOCK MODE - Real beacons will NOT be detected!');
      console.error('📡 [BeaconService] ❌ REASON: react-native-beacons-manager library not available');
      console.error('📡 [BeaconService] ❌ SOLUTION: Create Expo development build (not Expo Go)');
    }

    if (USE_MOCK_BEACONS) {
      // Mock mode: Simulate beacon readings
      this.scanInterval = setInterval(() => {
        // Readings generated in getDetectedBeacons
      }, 2000);
      return;
    }

    if (!Beacons) {
      console.error('📡 [BeaconService] ❌ Cannot start scanning - library not available');
      console.error('📡 [BeaconService] ⚠️ Create Expo development build to enable real beacon scanning');
      this.isScanning = false;
      return;
    }

    try {
      // Request permissions first
      const hasPermission = await this.requestPermissions();
      if (!hasPermission) {
        console.error('📡 [BeaconService] ❌ Permissions not granted - cannot scan');
        this.isScanning = false;
        return;
      }

      // IMPORTANT: Scan for ALL beacons regardless of UUID
      // Your beacons have DIFFERENT UUIDs - that's perfectly fine!
      // We identify beacons by MAC address, NOT by UUID
      // UUID is just part of the beacon data - we don't use it for identification
      
      if (Platform.OS === 'android') {
        // Android: Try multiple approaches to scan all beacons
        // Method 1: Try null UUID (scans all BLE beacons)
        try {
          await Beacons.startRangingBeaconsInRegion('LogiLabBeacons', null);
          console.log('📡 [BeaconService] ✅ Android: Scanning ALL beacons (null UUID method)');
        } catch (error1) {
          // Method 2: Try empty string
          try {
            await Beacons.startRangingBeaconsInRegion('LogiLabBeacons', '');
            console.log('📡 [BeaconService] ✅ Android: Scanning ALL beacons (empty string method)');
          } catch (error2) {
            // Method 3: Try wildcard pattern (might not work but worth trying)
            try {
              await Beacons.startRangingBeaconsInRegion('LogiLabBeacons', '00000000-0000-0000-0000-000000000000');
              console.log('📡 [BeaconService] ✅ Android: Scanning with wildcard UUID (may miss some beacons)');
              console.warn('📡 [BeaconService] ⚠️ If beacons not detected, they may have different UUIDs');
            } catch (error3) {
              console.error('📡 [BeaconService] ❌ Failed to start Android scanning:', error3);
              throw error3;
            }
          }
        }
      } else {
        // iOS: iOS requires a UUID for region monitoring
        // Since your beacons have DIFFERENT UUIDs, we need a different approach
        // Option 1: Use a common UUID pattern (won't work if UUIDs are completely different)
        // Option 2: Scan for each UUID separately (if we know them)
        // Option 3: Use a library that supports scanning all BLE devices
        
        // For now, try using a wildcard pattern
        // NOTE: This may not detect all beacons if UUIDs are very different
        // If this doesn't work, we may need to:
        //   1. Get list of UUIDs from user and scan each separately
        //   2. Use a different BLE scanning library
        this.beaconRegion = {
          identifier: 'LogiLabBeacons',
          uuid: '00000000-0000-0000-0000-000000000000', // Wildcard - may not work for all UUIDs
        };
        
        try {
          await Beacons.startMonitoringForRegion(this.beaconRegion);
          await Beacons.startRangingBeaconsInRegion(this.beaconRegion);
          console.log('📡 [BeaconService] ✅ iOS: Started scanning (may miss beacons with different UUIDs)');
          console.warn('📡 [BeaconService] ⚠️ iOS limitation: May not detect all beacons if UUIDs are very different');
          console.warn('📡 [BeaconService] ⚠️ If beacons not detected, consider providing UUID list for multi-region scanning');
        } catch (error) {
          console.error('📡 [BeaconService] ❌ Failed to start iOS scanning:', error);
          throw error;
        }
      }

      // Listen for beacon detection events
      if (BeaconsEventEmitter) {
        const rangingListener = BeaconsEventEmitter.addListener('beaconsDidRange', (data: any) => {
          this.handleBeaconDetection(data);
        });

        const monitoringListener = BeaconsEventEmitter.addListener('regionDidEnter', (data: any) => {
          console.log('📡 [BeaconService] Entered beacon region:', data);
        });

        const monitoringExitListener = BeaconsEventEmitter.addListener('regionDidExit', (data: any) => {
          console.log('📡 [BeaconService] Exited beacon region:', data);
        });

        this.eventListeners = [rangingListener, monitoringListener, monitoringExitListener];
      }

      // Also poll every 2 seconds (CONTRACT REQUIREMENT)
      this.scanInterval = setInterval(() => {
        this.updateDetectedBeacons();
      }, 2000);

      console.log('📡 [BeaconService] ✅ Real beacon scanning started');
    } catch (error) {
      console.error('📡 [BeaconService] ❌ Failed to start scanning:', error);
      this.isScanning = false;
    }
  }

  /**
   * Handle beacon detection from native events
   */
  private handleBeaconDetection(data: any): void {
    try {
      const beacons = data.beacons || [];
      console.log('📡 [BeaconService] Native event - beacons detected:', beacons.length);
      
      // Log UUIDs detected (for debugging - shows different UUIDs are OK)
      if (beacons.length > 0) {
        const uniqueUUIDs = [...new Set(beacons.map((b: any) => b.uuid))];
        console.log('📡 [BeaconService] Detected UUIDs:', uniqueUUIDs);
        console.log('📡 [BeaconService] ✅ Different UUIDs are OK - we identify by MAC address!');
      }

      beacons.forEach((beacon: any) => {
        // Extract MAC address (Android) or use UUID+Major+Minor as key (iOS)
        const macAddress = beacon.macAddress || beacon.mac || null;
        const key = macAddress || `${beacon.uuid}-${beacon.major}-${beacon.minor}`;

        // Map MAC → Beacon ID (CONTRACT REQUIREMENT)
        // IMPORTANT: We identify beacons by MAC address, NOT by UUID
        // UUID can be different for each beacon - that's OK!
        let beacon_id: string | null = null;
        if (macAddress) {
          // Normalize MAC address (handle different formats)
          const normalizedMac = macAddress.toUpperCase().replace(/[-_]/g, ':');
          beacon_id = MAC_TO_BEACON_ID[normalizedMac];
          
          if (!beacon_id) {
            console.warn('📡 [BeaconService] ⚠️ Unknown MAC address (not in mapping table):', normalizedMac);
            console.warn('📡 [BeaconService] ⚠️ Beacon UUID:', beacon.uuid, 'Major:', beacon.major, 'Minor:', beacon.minor);
          }
        } else {
          // iOS fallback: MAC address not available
          // This is a limitation - we need MAC address for proper identification
          console.warn('📡 [BeaconService] ⚠️ MAC address not available (iOS limitation)');
          console.warn('📡 [BeaconService] ⚠️ Beacon UUID:', beacon.uuid, 'Major:', beacon.major, 'Minor:', beacon.minor);
          console.warn('📡 [BeaconService] ⚠️ Cannot map to beacon_id without MAC address');
        }

        if (beacon_id) {
          const reading: BeaconReading = {
            beacon_id,
            uuid: beacon.uuid || 'unknown', // Store actual UUID (even if different)
            major: beacon.major || 0,
            minor: beacon.minor || 0,
            rssi: beacon.rssi || -100,
            distance: beacon.distance || undefined,
            timestamp: Date.now(),
            mac_address: macAddress || undefined,
          };

          this.detectedBeacons.set(key, reading);
          console.log('📡 [BeaconService] ✅ Mapped beacon (UUID doesn\'t matter, MAC does!):', {
            mac: macAddress,
            beacon_id,
            uuid: beacon.uuid, // Show actual UUID (can be different)
            rssi: reading.rssi,
          });
        } else {
          console.warn('📡 [BeaconService] ⚠️ Unknown beacon (not in mapping table):', {
            mac: macAddress || 'NOT AVAILABLE',
            uuid: beacon.uuid,
            major: beacon.major,
            minor: beacon.minor,
          });
          console.warn('📡 [BeaconService] ⚠️ Add this MAC address to MAC_TO_BEACON_ID mapping if it\'s one of your beacons');
        }
      });
    } catch (error) {
      console.error('📡 [BeaconService] Error handling beacon detection:', error);
    }
  }

  /**
   * Update detected beacons (called every 2 seconds)
   */
  private async updateDetectedBeacons(): Promise<void> {
    if (!Beacons || !this.isScanning) {
      return;
    }

    try {
      // Get current beacons from native module
      if (Platform.OS === 'ios') {
        // iOS: Get ranged beacons
        const regions = await Beacons.getRangedRegions();
        // Beacons are delivered via events, so this is just a check
      } else {
        // Android: Get ranged beacons
        const regions = await Beacons.getRangedRegions();
        // Beacons are delivered via events
      }
    } catch (error) {
      console.error('📡 [BeaconService] Error updating beacons:', error);
    }
  }

  /**
   * Stop scanning for beacons
   */
  async stopScanning(): Promise<void> {
    if (!this.isScanning) {
      return;
    }

    console.log('📡 [BeaconService] ===== STOPPING BEACON SCAN =====');
    this.isScanning = false;

    // Clear interval
    if (this.scanInterval) {
      clearInterval(this.scanInterval);
      this.scanInterval = null;
    }

    // Remove event listeners
    this.eventListeners.forEach(listener => listener.remove());
    this.eventListeners = [];

    // Stop native scanning
    if (Beacons) {
      try {
        if (Platform.OS === 'ios' && this.beaconRegion) {
          await Beacons.stopMonitoringForRegion(this.beaconRegion);
          await Beacons.stopRangingBeaconsInRegion(this.beaconRegion);
        } else if (Platform.OS === 'android') {
          // Android: Stop ranging (try with null UUID first, then fallback)
          try {
            await Beacons.stopRangingBeaconsInRegion('LogiLabBeacons', null);
          } catch (error) {
            await Beacons.stopRangingBeaconsInRegion('LogiLabBeacons', '00000000-0000-0000-0000-000000000000');
          }
        }
        console.log('📡 [BeaconService] ✅ Native scanning stopped');
      } catch (error) {
        console.error('📡 [BeaconService] Error stopping native scanning:', error);
      }
    }

    // Clear detected beacons
    this.detectedBeacons.clear();
    console.log('📡 [BeaconService] ✅ Scanning stopped');
  }

  /**
   * Get detected beacons (CONTRACT REQUIREMENT: Returns beacon_id, not MAC)
   */
  async getDetectedBeacons(): Promise<BeaconReading[]> {
    if (USE_MOCK_BEACONS) {
      // Mock mode: Return simulated beacon readings
      const numBeacons = Math.floor(Math.random() * 3) + 3; // 3-5 beacons
      const selectedBeacons = BEACON_CONFIGS.slice(0, numBeacons);

      const readings = selectedBeacons.map(beacon => {
        const rssi = -50 - Math.random() * 40;
        const distance = Math.pow(10, (-60 - rssi) / (10 * 2));

        return {
          beacon_id: beacon.beacon_id,
          uuid: beacon.uuid,
          major: beacon.major,
          minor: beacon.minor,
          rssi: Math.round(rssi),
          distance: Math.round(distance * 100) / 100,
          timestamp: Date.now(),
        };
      });

      console.log('📡 [BeaconService] Mock Mode - Detected Beacons:', readings.length);
      return readings;
    }

    if (!Beacons) {
      console.warn('📡 [BeaconService] ⚠️ Library not available - returning empty array');
      console.warn('📡 [BeaconService] ⚠️ Create Expo development build to enable real scanning');
      return [];
    }

    // Real mode: Return detected beacons (CONTRACT: beacon_id, not MAC)
    const readings = Array.from(this.detectedBeacons.values());
    
    // Filter out beacons without beacon_id (not in mapping table)
    const validReadings = readings.filter(r => r.beacon_id);

    console.log('📡 [BeaconService] Real Mode - Detected Beacons:', validReadings.length);
    if (validReadings.length > 0) {
      console.log('📡 [BeaconService] Beacon Details:', JSON.stringify(validReadings.map(r => ({
        beacon_id: r.beacon_id,
        rssi: r.rssi,
        distance: r.distance,
      })), null, 2));
    } else {
      console.warn('📡 [BeaconService] ⚠️ No beacons detected');
      console.warn('📡 [BeaconService] ⚠️ Make sure:');
      console.warn('📡 [BeaconService] ⚠️ 1. Beacons are powered on');
      console.warn('📡 [BeaconService] ⚠️ 2. Bluetooth is enabled');
      console.warn('📡 [BeaconService] ⚠️ 3. You are close to beacons');
      console.warn('📡 [BeaconService] ⚠️ 4. MAC addresses match mapping table');
    }

    return validReadings;
  }

  /**
   * Get beacon configurations with ACTUAL UUIDs from detected beacons
   * FIXED: Now uses actual UUID from each detected beacon, not hardcoded values
   */
  getBeaconConfigs(): BeaconConfig[] {
    // Get all detected beacons with their actual UUIDs
    const detectedBeaconsList = Array.from(this.detectedBeacons.values());
    
    // Map detected beacons to configs with actual UUIDs
    const configsWithActualUUIDs = detectedBeaconsList.map(beacon => {
      // Find the name from BEACON_CONFIGS
      const baseConfig = BEACON_CONFIGS.find(c => c.beacon_id === beacon.beacon_id);
      
      return {
        beacon_id: beacon.beacon_id,
        uuid: beacon.uuid, // ✅ Use ACTUAL UUID from detected beacon
        major: beacon.major, // ✅ Use ACTUAL major from detected beacon
        minor: beacon.minor, // ✅ Use ACTUAL minor from detected beacon
        name: baseConfig?.name || `Beacon ${beacon.beacon_id}`,
      };
    });
    
    // If no beacons detected yet, return base configs (for initial setup)
    if (configsWithActualUUIDs.length === 0) {
      console.warn('📡 [BeaconService] ⚠️ No beacons detected yet - returning base configs');
      return BEACON_CONFIGS.map(config => ({
        ...config,
        uuid: '00000000-0000-0000-0000-000000000000', // Placeholder until beacons detected
      }));
    }
    
    console.log('📡 [BeaconService] ✅ Beacon configs with actual UUIDs:', configsWithActualUUIDs.map(c => ({
      beacon_id: c.beacon_id,
      uuid: c.uuid,
    })));
    
    return configsWithActualUUIDs;
  }

  /**
   * Get MAC address mapping (for reference)
   */
  getMacToBeaconIdMapping(): Record<string, string> {
    return { ...MAC_TO_BEACON_ID };
  }

  /**
   * Map MAC address to Beacon ID (CONTRACT REQUIREMENT)
   */
  mapMacToBeaconId(macAddress: string): string | null {
    // Normalize MAC address (handle different formats)
    const normalizedMac = macAddress.toUpperCase().replace(/[-_]/g, ':');
    return MAC_TO_BEACON_ID[normalizedMac] || null;
  }
}

// Singleton instance
let beaconServiceInstance: BeaconService | null = null;

export const getBeaconService = (): BeaconService => {
  if (!beaconServiceInstance) {
    beaconServiceInstance = new BeaconService();
  }
  return beaconServiceInstance;
};

export default getBeaconService;
