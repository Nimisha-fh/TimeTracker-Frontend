/**
 * BeaconService - Handles Bluetooth beacon scanning
 * Implements contract requirements: MAC address detection and mapping
 */

import { Platform, NativeModules, NativeEventEmitter, PermissionsAndroid, DeviceEventEmitter } from 'react-native';

// Try to import react-native-beacons-manager (will be null if not available in Expo Go)
let Beacons: any = null;
let BeaconsEventEmitter: NativeEventEmitter | typeof DeviceEventEmitter | null = null;

try {
  Beacons = require('react-native-beacons-manager').default;
  // Check for the actual native module name (BeaconsAndroidModule on Android)
  const nativeModuleName = Platform.OS === 'android' ? 'BeaconsAndroidModule' : 'RNiBeacon';
  const nativeModule = NativeModules[nativeModuleName];
  
  console.log('📡 [BeaconService] Library import result:', {
    Beacons: !!Beacons,
    BeaconsType: typeof Beacons,
    NativeModulesAvailable: !!nativeModule,
    NativeModuleName: nativeModuleName,
  });
  
  if (Beacons && nativeModule) {
    // Try NativeEventEmitter first (preferred for native modules)
    try {
      const testEmitter = new NativeEventEmitter(nativeModule);
      // Check if it has the required methods
      if (typeof testEmitter.addListener === 'function' && typeof testEmitter.removeAllListeners === 'function') {
        BeaconsEventEmitter = testEmitter;
        console.log('📡 [BeaconService] ✅ Using NativeEventEmitter');
      } else {
        throw new Error('NativeEventEmitter missing methods');
      }
    } catch (e) {
      // Fallback: Use DeviceEventEmitter (works for modules using RCTDeviceEventEmitter)
      console.log('📡 [BeaconService] ⚠️ NativeEventEmitter failed, using DeviceEventEmitter');
      BeaconsEventEmitter = DeviceEventEmitter as any;
    }
    console.log('📡 [BeaconService] ✅ Library loaded successfully - Real beacon mode available');
  } else {
    console.warn('📡 [BeaconService] ⚠️ Library imported but native module not found');
    console.warn('📡 [BeaconService] ⚠️ Expected module:', nativeModuleName);
    console.warn('📡 [BeaconService] ⚠️ Available modules:', Object.keys(NativeModules).filter(k => k.toLowerCase().includes('beacon')));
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
// UUID → Beacon ID mapping (primary identification method)
// IMPORTANT: Keys must be UPPERCASE to match normalized UUIDs
const UUID_TO_BEACON_ID: Record<string, string> = {
  "00000000-0000-0000-0000-00000000000F": "015",  // Main Gate
  "00000000-0000-0000-0000-00000000000D": "013",  // Conveyor Belt
  "00000000-0000-0000-0000-000000000012": "010",  // Picking Area
  "00000000-0000-0000-0000-00000000000A": "018",  // Packaging Area
};

// Legacy MAC address mapping (kept for backward compatibility, but not used)
const MAC_TO_BEACON_ID: Record<string, string> = {
  "D1:82:04:30:D9:E2": "018",  // Packaging Area
  "F6:15:9E:55:4D:CB": "010",  // Picking Area
  "E1:B0:A5:05:78:0B": "015",  // Main Gate
  "FA:0D:D8:08:A8:EE": "017",  // Conveyor Belt
  "D6:D4:B4:28:CC:EE": "019"   // Material Area
};

// Reverse mapping: Beacon ID → UUID
const BEACON_ID_TO_UUID: Record<string, string> = {
  // Will be populated from UUID_TO_BEACON_ID
};

// Reverse mapping: Beacon ID → MAC Address (legacy)
const BEACON_ID_TO_MAC: Record<string, string> = {
  "018": "D1:82:04:30:D9:E2",
  "010": "F6:15:9E:55:4D:CB",
  "015": "E1:B0:A5:05:78:0B",
  "017": "FA:0D:D8:08:A8:EE",
  "019": "D6:D4:B4:28:CC:EE"
};

// Beacon configurations
// IMPORTANT: We identify beacons by UUID (primary method)
// UUIDs will be mapped in UUID_TO_BEACON_ID above
const BEACON_CONFIGS: BeaconConfig[] = [
  { beacon_id: "015", uuid: "TBD", major: 0, minor: 0, name: "Main Gate" },
  { beacon_id: "010", uuid: "TBD", major: 0, minor: 0, name: "Picking Area" },
  { beacon_id: "017", uuid: "TBD", major: 0, minor: 0, name: "Conveyor Belt" },
  { beacon_id: "019", uuid: "TBD", major: 0, minor: 0, name: "Material Area" },
  { beacon_id: "018", uuid: "TBD", major: 0, minor: 0, name: "Packaging Area" },
];

// Development mode: Use mock beacons (only if library not available)
const USE_MOCK_BEACONS = !Beacons && __DEV__;

class BeaconService {
  private isScanning = false;
  private scanInterval: NodeJS.Timeout | null = null;
  private detectedBeacons: Map<string, BeaconReading> = new Map(); // Key: MAC address or UUID+Major+Minor
  private allDetectedBeacons: Set<string> | null = null; // Track all detected UUIDs for logging throttling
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
    console.log('📡 [BeaconService] Starting beacon scan...');
    
    if (USE_MOCK_BEACONS) {
      console.error('📡 [BeaconService] ❌ MOCK MODE - Real beacons will NOT be detected!');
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
        // Wait a bit for the native BeaconManager service to bind
        await new Promise(resolve => setTimeout(resolve, 1000));

        // Android: Add parsers for different beacon formats
        try {
          Beacons.detectIBeacons();
          Beacons.detectAltBeacons();
          Beacons.detectEddystoneUID();
          Beacons.detectEddystoneURL();
          Beacons.detectEddystoneTLM();
        } catch (parserError: any) {
          // Silently ignore - parsers may already be added
        }

        // ✅ FIX: Scan for ALL beacons by scanning each UUID separately
        // Android can scan for multiple regions, so we'll scan for each known UUID
        const knownUUIDs = Object.keys(UUID_TO_BEACON_ID);
        console.log(`📡 [BeaconService] Scanning for ${knownUUIDs.length} known beacon UUIDs:`, knownUUIDs);
        
        let scanningStarted = false;
        const maxRetries = 3;

        // Method 1: Try scanning with null UUID (should detect all beacons)
        for (let attempt = 1; attempt <= maxRetries; attempt++) {
          try {
            await Beacons.startRangingBeaconsInRegion('LogiLabBeacons', null);
            scanningStarted = true;
            console.log('📡 [BeaconService] ✅ Started scanning with null UUID (all beacons)');
            break;
          } catch (error1: any) {
            const errorMsg = error1?.message || String(error1);
            if (attempt < maxRetries && (errorMsg.includes('null') || errorMsg.includes('NullPointer'))) {
              await new Promise(resolve => setTimeout(resolve, attempt * 500));
              continue;
            }
            break;
          }
        }

        // Method 2: Also scan for each known UUID separately (backup method)
        // This ensures we detect all beacons even if null UUID scanning doesn't work
        if (knownUUIDs.length > 0) {
          for (const uuid of knownUUIDs) {
            try {
              await Beacons.startRangingBeaconsInRegion(`LogiLabBeacon_${uuid}`, uuid);
              console.log(`📡 [BeaconService] ✅ Started scanning for UUID: ${uuid}`);
            } catch (error: any) {
              // Silently continue - some UUIDs might not be in range
              if (__DEV__) {
                console.log(`📡 [BeaconService] Could not start scanning for UUID ${uuid}:`, error?.message);
              }
            }
          }
        }

        if (!scanningStarted && knownUUIDs.length === 0) {
          console.error('📡 [BeaconService] ❌ Failed to start scanning - no known UUIDs');
        } else if (!scanningStarted) {
          console.warn('📡 [BeaconService] ⚠️ Null UUID scanning failed, but individual UUID scanning may work');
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
        try {
          const rangingListener = BeaconsEventEmitter.addListener('beaconsDidRange', (data: any) => {
            try {
              // Wrap in setTimeout to prevent blocking native thread
              setTimeout(() => {
                try {
                  // Reduced logging - only log summary, not full event data
                  this.handleBeaconDetection(data);
                } catch (error: any) {
                  console.error('📡 [BeaconService] ❌ Error in event handler:', error?.message || error);
                }
              }, 0);
            } catch (error: any) {
              console.error('📡 [BeaconService] ❌ Error setting up event listener:', error?.message || error);
            }
          });

          const monitoringListener = BeaconsEventEmitter.addListener('regionDidEnter', (data: any) => {
            try {
              console.log('📡 [BeaconService] ✅ Entered beacon region:', data);
            } catch (error: any) {
              console.error('📡 [BeaconService] ❌ Error handling region enter:', error?.message || error);
            }
          });

          const monitoringExitListener = BeaconsEventEmitter.addListener('regionDidExit', (data: any) => {
            try {
              console.log('📡 [BeaconService] ❌ Exited beacon region:', data);
            } catch (error: any) {
              console.error('📡 [BeaconService] ❌ Error handling region exit:', error?.message || error);
            }
          });

          this.eventListeners = [rangingListener, monitoringListener, monitoringExitListener];
        } catch (error: any) {
          console.error('📡 [BeaconService] ❌ Failed to set up event listeners');
        }
      }

      // Also poll every 2 seconds (CONTRACT REQUIREMENT)
      this.scanInterval = setInterval(() => {
        this.updateDetectedBeacons();
      }, 2000);

      console.log('📡 [BeaconService] ✅ Scanning started');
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
      // Safety check: ensure data exists
      if (!data) {
        return;
      }

      const beacons = data.beacons || [];
      
      if (beacons.length === 0) {
        // Only log if this is unusual (not every empty event)
        return;
      }
      
      // ✅ FIX: Better logging to see all detected beacons
      const uniqueUUIDs: string[] = [...new Set(beacons.map((b: any) => b.uuid).filter(Boolean))] as string[];
      const detectedUUIDs = uniqueUUIDs.map((uuid: string) => {
        const normalized = uuid?.toUpperCase().trim().replace(/\s+/g, '').replace(/-+/g, '-');
        const beaconId = UUID_TO_BEACON_ID[normalized] || 'UNKNOWN';
        return `${uuid} → ${beaconId}`;
      });
      
      // Log every detection (not throttled) to help debug
      console.log(`📡 [BeaconService] Detected ${beacons.length} beacons (${uniqueUUIDs.length} unique UUIDs):`, detectedUUIDs);

      let mappedCount = 0;
      let unmappedCount = 0;

      beacons.forEach((beacon: any) => {
        // Safety check: ensure beacon object exists
        if (!beacon || typeof beacon !== 'object') {
          return;
        }

        // Extract UUID (primary identification method)
        const uuid = beacon.uuid || null;
        const major = beacon.major ?? 0;
        const minor = beacon.minor ?? 0;
        
        // Also try to get MAC address (for logging/backward compatibility)
        const macAddress = beacon.macAddress 
          || beacon.mac 
          || beacon.bluetoothAddress 
          || beacon.address 
          || beacon.id 
          || null;
        
        // Use UUID as primary key for identification
        const key = uuid || `${macAddress || 'unknown'}-${major}-${minor}`;

        // Map UUID → Beacon ID (PRIMARY METHOD)
        let beacon_id: string | null = null;
        
        if (uuid) {
          // Normalize UUID (uppercase, remove spaces, ensure proper format)
          const normalizedUuid = uuid.toUpperCase().trim().replace(/\s+/g, '').replace(/-+/g, '-');
          beacon_id = UUID_TO_BEACON_ID[normalizedUuid];
          
          if (!beacon_id && macAddress) {
            // Fallback: Try MAC address if UUID not found (legacy support)
            const normalizedMac = macAddress.toUpperCase().replace(/[-_]/g, ':');
            beacon_id = MAC_TO_BEACON_ID[normalizedMac];
          }
        }

        if (beacon_id) {
          const reading: BeaconReading = {
            beacon_id,
            uuid: beacon.uuid || 'unknown',
            major: beacon.major || 0,
            minor: beacon.minor || 0,
            rssi: beacon.rssi || -100,
            distance: beacon.distance || undefined,
            timestamp: Date.now(),
            mac_address: macAddress || undefined,
          };

          this.detectedBeacons.set(key, reading);
          mappedCount++;
        } else {
          unmappedCount++;
          // Only log unknown beacons once per UUID (not every event)
          if (!this.allDetectedBeacons || !this.allDetectedBeacons.has(uuid || key)) {
            if (!this.allDetectedBeacons) {
              this.allDetectedBeacons = new Set();
            }
            this.allDetectedBeacons.add(uuid || key);
            console.warn(`📡 [BeaconService] ⚠️ Unknown beacon: UUID=${uuid || 'N/A'}, Major=${major}, Minor=${minor}`);
          }
        }
      });

      // Only log summary occasionally (throttle to avoid spam)
      const shouldLogSummary = Math.random() < 0.1; // 10% chance
      if (shouldLogSummary && mappedCount > 0) {
        console.log(`📡 [BeaconService] ✅ Mapped ${mappedCount} beacons`);
      }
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

    // DISABLED: getRangedRegions() can cause NullPointerException in native code
    // Beacons are delivered via events (beaconsDidRange) - no polling needed
    // This function is kept for contract compliance but does nothing to avoid crashes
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
   * Get ALL detected BLE devices (for debugging - includes unmapped beacons)
   */
  getAllDetectedDevices(): Array<{ mac?: string; uuid: string; major: number; minor: number; rssi: number }> {
    const allDevices: Array<{ mac?: string; uuid: string; major: number; minor: number; rssi: number }> = [];
    
    // This would need to be populated from native events
    // For now, return what we have in detectedBeacons
    this.detectedBeacons.forEach((reading, key) => {
      allDevices.push({
        mac: reading.mac_address,
        uuid: reading.uuid,
        major: reading.major,
        minor: reading.minor,
        rssi: reading.rssi,
      });
    });
    
    return allDevices;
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

    // Reduced logging - only log if no beacons detected (error case)
    if (validReadings.length === 0) {
      // Only log warning occasionally to avoid spam
      const shouldLog = Math.random() < 0.05; // 5% chance
      if (shouldLog) {
        console.warn('📡 [BeaconService] ⚠️ No beacons detected');
      }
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
   * Get UUID mapping (primary method)
   */
  getUuidMapping(): Record<string, string> {
    return { ...UUID_TO_BEACON_ID };
  }

  /**
   * Map UUID to Beacon ID (PRIMARY METHOD)
   */
  mapUuidToBeaconId(uuid: string): string | null {
    const normalizedUuid = uuid.toUpperCase().trim();
    return UUID_TO_BEACON_ID[normalizedUuid] || null;
  }

  /**
   * Get MAC address mapping (legacy - kept for backward compatibility)
   */
  getMacToBeaconIdMapping(): Record<string, string> {
    return { ...MAC_TO_BEACON_ID };
  }

  /**
   * Map MAC address to Beacon ID (legacy - kept for backward compatibility)
   */
  mapMacToBeaconId(macAddress: string): string | null {
    // Normalize MAC address (handle different formats)
    const normalizedMac = macAddress.toUpperCase().replace(/[-_]/g, ':');
    return MAC_TO_BEACON_ID[normalizedMac] || null;
  }

  /**
   * Get beacon detection status (for UI display)
   */
  getStatus(): {
    isMockMode: boolean;
    nativeModuleAvailable: boolean;
    isScanning: boolean;
    detectedCount: number;
    eventEmitterAvailable: boolean;
    hasActiveRegions: boolean;
  } {
    const nativeModuleName = Platform.OS === 'android' ? 'BeaconsAndroidModule' : 'RNiBeacon';
    const nativeModuleAvailable = !!NativeModules[nativeModuleName];
    const isMockMode = USE_MOCK_BEACONS;
    
    return {
      isMockMode,
      nativeModuleAvailable,
      isScanning: this.isScanning,
      detectedCount: this.detectedBeacons.size,
      eventEmitterAvailable: !!BeaconsEventEmitter,
      hasActiveRegions: this.eventListeners.length > 0,
    };
  }

  /**
   * Backward-compatible status shape for UI components
   */
  getBeaconStatus(): {
    isMockMode: boolean;
    nativeModuleAvailable: boolean;
    isScanning: boolean;
    detectedCount: number;
    allDetectedCount: number;
  } {
    const status = this.getStatus();
    return {
      isMockMode: status.isMockMode,
      nativeModuleAvailable: status.nativeModuleAvailable,
      isScanning: status.isScanning,
      detectedCount: status.detectedCount,
      allDetectedCount: this.detectedBeacons.size,
    };
  }

  /**
   * Diagnostic function to check scanning status and log detailed info
   */
  async diagnoseScanning(): Promise<void> {
    console.log('📡 [BeaconService] ===== SCANNING DIAGNOSTICS =====');
    console.log('📡 [BeaconService] Status:', this.getStatus());
    console.log('📡 [BeaconService] Library Available:', !!Beacons);
    
    const nativeModuleName = Platform.OS === 'android' ? 'BeaconsAndroidModule' : 'RNiBeacon';
    const nativeModule = NativeModules[nativeModuleName];
    console.log('📡 [BeaconService] Native Module:', {
      name: nativeModuleName,
      available: !!nativeModule,
      module: nativeModule ? Object.keys(nativeModule).slice(0, 5) : 'N/A',
    });
    
    console.log('📡 [BeaconService] Event Emitter:', {
      available: !!BeaconsEventEmitter,
      listenersCount: this.eventListeners.length,
    });
    
    // DISABLED: getRangedRegions() causes NullPointerException in native code
    // Scanning status is tracked via this.isScanning instead
    if (Beacons && this.isScanning) {
      console.log('📡 [BeaconService] Scanning is active (status: this.isScanning = true)');
      console.log('📡 [BeaconService] ℹ️ Region check skipped to avoid native crash');
    }
    
    console.log('📡 [BeaconService] Detected Beacons:', this.detectedBeacons.size);
    if (this.detectedBeacons.size > 0) {
      this.detectedBeacons.forEach((beacon, key) => {
        console.log(`📡 [BeaconService]   - ${key}:`, {
          beacon_id: beacon.beacon_id,
          rssi: beacon.rssi,
          mac: beacon.mac_address,
        });
      });
    }
    
    console.log('📡 [BeaconService] ===== END DIAGNOSTICS =====');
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
