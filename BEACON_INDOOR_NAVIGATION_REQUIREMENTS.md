# 🗺️ Beacon-Based Indoor Navigation - Complete Requirements

**Feature:** Automatic Map Creation & Indoor Navigation for LogiLab  
**Method:** Beacon Fingerprinting (Method 1)  
**Date:** 2025-01-18

---

## 📋 TABLE OF CONTENTS

1. [Overview](#overview)
2. [Frontend Requirements](#frontend-requirements)
3. [Backend Requirements](#backend-requirements)
4. [Data Structures](#data-structures)
5. [API Endpoints](#api-endpoints)
6. [User Flows](#user-flows)
7. [Implementation Steps](#implementation-steps)

---

## 🎯 OVERVIEW

### Goal
Create an automatic indoor navigation system for LogiLab that:
- Automatically generates a floor plan map using beacon fingerprinting
- Provides real-time location tracking
- Enables turn-by-turn navigation
- Tracks time spent in each zone
- Integrates with existing TimeTracker app

### Key Features
1. **Automatic Mapping Mode**: Walk through lab → app creates map
2. **Navigation Mode**: Real-time position on generated map
3. **Zone Tracking**: Time spent in each area
4. **Route Calculation**: Path from current location to destination

---

## 📱 FRONTEND REQUIREMENTS

### 1. New Screens

#### 1.1 IndoorNavigationScreen
**Location:** `src/screens/IndoorNavigationScreen.tsx`

**Features:**
- Display generated floor plan map
- Show beacon positions (pins)
- Show user position (blue dot)
- Show current zone name
- Show nearby beacons with distances
- Display movement path (optional)
- Toggle: Show/Hide path
- Button: "Start Navigation" → Select destination

**UI Components:**
```
┌─────────────────────────────────────┐
│  [Header: Indoor Navigation]         │
├─────────────────────────────────────┤
│  ┌───────────────────────────────┐  │
│  │                               │  │
│  │   [Floor Plan Map]            │  │
│  │   📍 B1  📍 B2  📍 B3         │  │
│  │         👤 (You)              │  │
│  │   📍 B4  📍 B5  📍 B6         │  │
│  │                               │  │
│  └───────────────────────────────┘  │
│                                      │
│  Current Zone: Robot/AGV Area        │
│  Nearby: B2 (2.5m), B5 (4.0m)       │
│                                      │
│  [Show Path] [Clear] [Navigate]     │
└─────────────────────────────────────┘
```

#### 1.2 MapCreationScreen
**Location:** `src/screens/MapCreationScreen.tsx`

**Features:**
- Start/Stop mapping mode
- Show progress (points collected: 15/30)
- Display current beacon signals
- Visual feedback: "Walk through LogiLab"
- Button: "Finish Mapping" → Generate map
- Button: "Cancel" → Discard data

**UI Components:**
```
┌─────────────────────────────────────┐
│  [Header: Create Map]               │
├─────────────────────────────────────┤
│                                      │
│  📍 Mapping in Progress...          │
│                                      │
│  Progress: 15/30 points collected   │
│  ████████░░░░░░░░░░░░ 50%          │
│                                      │
│  Current Signals:                   │
│  • B2: -65 dBm (2.5m)              │
│  • B3: -70 dBm (5.0m)              │
│  • B5: -80 dBm (10.0m)             │
│                                      │
│  [Stop Mapping] [Finish]            │
└─────────────────────────────────────┘
```

### 2. New Services

#### 2.1 BeaconService
**Location:** `src/services/BeaconService/index.ts`

**Functions:**
```typescript
class BeaconService {
  // Start scanning for beacons
  startScanning(beaconIds: string[]): Promise<void>
  
  // Stop scanning
  stopScanning(): Promise<void>
  
  // Get detected beacons with signal strength
  getDetectedBeacons(): Promise<BeaconReading[]>
  
  // Listen for beacon updates
  onBeaconDetected(callback: (beacons: BeaconReading[]) => void): void
  
  // Remove listener
  removeListener(): void
}
```

**BeaconReading Interface:**
```typescript
interface BeaconReading {
  uuid: string;
  major: number;
  minor: number;
  rssi: number;        // Signal strength in dBm
  distance: number;    // Estimated distance in meters
  timestamp: number;   // When detected
}
```

#### 2.2 IndoorNavigationService
**Location:** `src/services/IndoorNavigationService/index.ts`

**Functions:**
```typescript
class IndoorNavigationService {
  // Start mapping mode
  startMapping(): Promise<void>
  
  // Record fingerprint point
  recordFingerprint(beaconReadings: BeaconReading[]): Promise<void>
  
  // Finish mapping and generate map
  finishMapping(): Promise<MapData>
  
  // Calculate current position from beacons
  calculatePosition(beaconReadings: BeaconReading[]): Position
  
  // Get route from A to B
  calculateRoute(from: Position, to: Position): Route
  
  // Get current zone
  getCurrentZone(position: Position): Zone
}
```

### 3. New Components

#### 3.1 FloorPlanMap
**Location:** `src/components/FloorPlanMap.tsx`

**Props:**
```typescript
interface FloorPlanMapProps {
  mapData: MapData;              // Generated map data
  currentPosition: Position;     // User's current position
  beacons: Beacon[];              // All beacons
  showPath?: boolean;             // Show movement path
  onBeaconPress?: (beacon: Beacon) => void;
}
```

**Features:**
- Render floor plan image
- Draw beacon pins
- Draw user position (blue dot)
- Draw movement path (if enabled)
- Handle zoom/pan
- Click beacon to see details

#### 3.2 BeaconScanner
**Location:** `src/components/BeaconScanner.tsx`

**Props:**
```typescript
interface BeaconScannerProps {
  onBeaconDetected: (readings: BeaconReading[]) => void;
  scanInterval?: number;  // Default: 2000ms
  enabled: boolean;
}
```

**Features:**
- Continuously scan for beacons
- Report signal strength (RSSI)
- Calculate estimated distance
- Filter weak signals

### 4. Redux State

#### 4.1 indoorNavigationSlice
**Location:** `src/store/slices/indoorNavigationSlice.ts`

**State:**
```typescript
interface IndoorNavigationState {
  // Map data
  mapData: MapData | null;
  isMapLoaded: boolean;
  
  // Current state
  currentPosition: Position | null;
  currentZone: Zone | null;
  nearbyBeacons: BeaconReading[];
  
  // Mapping mode
  isMapping: boolean;
  mappingPoints: FingerprintPoint[];
  mappingProgress: number;  // 0-100
  
  // Navigation
  destination: Position | null;
  route: Route | null;
  isNavigating: boolean;
  
  // History
  movementPath: Position[];
  zoneHistory: ZoneVisit[];
}
```

---

## 🔧 BACKEND REQUIREMENTS

### 1. Database Schema

#### 1.1 Maps Collection
```javascript
{
  _id: ObjectId,
  name: "LogiLab Floor Plan",
  description: "Main logistics lab",
  created_by: "user_id",
  created_at: ISODate,
  updated_at: ISODate,
  
  // Map dimensions
  width: 15.0,        // meters
  height: 12.0,      // meters
  scale: 1.0,        // 1 unit = 1 meter
  
  // Floor plan image
  floor_plan_image_url: "https://...",
  
  // Zones
  zones: [
    {
      id: "zone_1",
      name: "Robot/AGV Area",
      polygon: [
        { x: 2, y: 3 },
        { x: 6, y: 3 },
        { x: 6, y: 6 },
        { x: 2, y: 6 }
      ],
      color: "#FF5733"
    }
  ],
  
  // Beacons (auto-calculated positions)
  beacons: [
    {
      beacon_id: "010",
      uuid: "B9407F30-...",
      major: 12345,
      minor: 1,
      name: "Lab Entrance",
      position: { x: 0, y: 0 },
      zone_id: "zone_1",
      is_active: true
    }
  ],
  
  // Fingerprint points (for calibration)
  fingerprint_points: [
    {
      position: { x: 2, y: 3 },
      signals: {
        "010": -60,
        "011": -70,
        "012": -80
      },
      timestamp: ISODate
    }
  ]
}
```

#### 1.2 User Positions Collection
```javascript
{
  _id: ObjectId,
  user_id: "user_id",
  map_id: "map_id",
  workday_id: "workday_id",  // Link to workday
  
  // Position data
  position: { x: 5.2, y: 3.1 },
  zone_id: "zone_1",
  zone_name: "Robot/AGV Area",
  
  // Beacon readings
  beacon_readings: [
    {
      beacon_id: "010",
      rssi: -65,
      distance: 2.5
    }
  ],
  
  // Metadata
  timestamp: ISODate,
  accuracy: 1.5,  // meters
  heading: 45.0   // degrees (optional)
}
```

#### 1.3 Zone Visits Collection
```javascript
{
  _id: ObjectId,
  user_id: "user_id",
  map_id: "map_id",
  workday_id: "workday_id",
  zone_id: "zone_1",
  zone_name: "Robot/AGV Area",
  
  // Time tracking
  enter_time: ISODate,
  exit_time: ISODate,
  duration_seconds: 3600,
  
  // Position data
  enter_position: { x: 2.1, y: 3.0 },
  exit_position: { x: 5.8, y: 5.9 }
}
```

### 2. API Endpoints

#### 2.1 Map Management

**POST /maps/create**
- Create new map from fingerprinting data
- Request:
```json
{
  "name": "LogiLab Floor Plan",
  "description": "Main logistics lab",
  "fingerprint_points": [
    {
      "position": { "x": 2, "y": 3 },
      "signals": {
        "010": -60,
        "011": -70,
        "012": -80
      }
    }
  ],
  "beacon_configs": [
    {
      "beacon_id": "010",
      "uuid": "B9407F30-...",
      "major": 12345,
      "minor": 1,
      "name": "Lab Entrance"
    }
  ]
}
```
- Response:
```json
{
  "success": true,
  "data": {
    "map_id": "map_123",
    "map_data": { ... }
  }
}
```

**GET /maps**
- Get all maps for user
- Response:
```json
{
  "success": true,
  "data": {
    "maps": [
      {
        "map_id": "map_123",
        "name": "LogiLab Floor Plan",
        "created_at": "2025-01-18T10:00:00Z"
      }
    ]
  }
}
```

**GET /maps/{map_id}**
- Get specific map data
- Response:
```json
{
  "success": true,
  "data": {
    "map": { ...full map data... }
  }
}
```

#### 2.2 Position Tracking

**POST /indoor-navigation/position**
- Record current position
- Request:
```json
{
  "map_id": "map_123",
  "workday_id": "workday_456",
  "beacon_readings": [
    {
      "beacon_id": "010",
      "rssi": -65,
      "distance": 2.5
    }
  ],
  "timestamp": 1705320000000
}
```
- Response:
```json
{
  "success": true,
  "data": {
    "position": { "x": 5.2, "y": 3.1 },
    "zone_id": "zone_1",
    "zone_name": "Robot/AGV Area",
    "accuracy": 1.5
  }
}
```

**GET /indoor-navigation/position/current**
- Get current position
- Query params: `map_id`, `workday_id`
- Response: Same as POST /position

#### 2.3 Zone Tracking

**GET /indoor-navigation/zones/visits**
- Get zone visit history
- Query params: `map_id`, `workday_id`, `date_from`, `date_to`
- Response:
```json
{
  "success": true,
  "data": {
    "visits": [
      {
        "zone_id": "zone_1",
        "zone_name": "Robot/AGV Area",
        "enter_time": "2025-01-18T09:00:00Z",
        "exit_time": "2025-01-18T10:00:00Z",
        "duration_seconds": 3600
      }
    ],
    "summary": {
      "total_time_seconds": 14400,
      "zones_visited": 5
    }
  }
}
```

#### 2.4 Navigation

**POST /indoor-navigation/route**
- Calculate route from A to B
- Request:
```json
{
  "map_id": "map_123",
  "from": { "x": 2, "y": 3 },
  "to": { "x": 8, "y": 7 }
}
```
- Response:
```json
{
  "success": true,
  "data": {
    "route": {
      "waypoints": [
        { "x": 2, "y": 3 },
        { "x": 4, "y": 4 },
        { "x": 6, "y": 5 },
        { "x": 8, "y": 7 }
      ],
      "distance": 8.5,  // meters
      "estimated_time": 120  // seconds
    }
  }
}
```

---

## 📊 DATA STRUCTURES

### Frontend Types

```typescript
// Beacon reading
interface BeaconReading {
  uuid: string;
  major: number;
  minor: number;
  rssi: number;        // Signal strength in dBm
  distance: number;    // Estimated distance in meters
  timestamp: number;
}

// Position on map
interface Position {
  x: number;  // meters from origin
  y: number;  // meters from origin
  accuracy?: number;  // meters
  timestamp?: number;
}

// Beacon configuration
interface Beacon {
  beacon_id: string;  // "010", "011", etc.
  uuid: string;
  major: number;
  minor: number;
  name: string;
  position: Position;
  zone_id?: string;
  is_active: boolean;
}

// Zone
interface Zone {
  id: string;
  name: string;
  polygon: Position[];  // Boundary points
  color: string;
}

// Map data
interface MapData {
  map_id: string;
  name: string;
  width: number;   // meters
  height: number;  // meters
  scale: number;   // 1 unit = scale meters
  floor_plan_image_url?: string;
  beacons: Beacon[];
  zones: Zone[];
}

// Fingerprint point (for mapping)
interface FingerprintPoint {
  position: Position;
  signals: Record<string, number>;  // beacon_id -> rssi
  timestamp: number;
}

// Route
interface Route {
  waypoints: Position[];
  distance: number;  // meters
  estimated_time: number;  // seconds
}

// Zone visit
interface ZoneVisit {
  zone_id: string;
  zone_name: string;
  enter_time: number;
  exit_time?: number;
  duration_seconds?: number;
}
```

---

## 🔄 USER FLOWS

### Flow 1: Create Map (First Time)

```
1. User opens app → Settings → "Create Indoor Map"
2. App shows MapCreationScreen
3. User taps "Start Mapping"
4. App starts scanning beacons
5. User walks through LogiLab (phone in hand)
6. App records fingerprint points every 2 seconds
7. Progress bar shows: "15/30 points collected"
8. User taps "Finish Mapping" when done
9. App sends data to backend: POST /maps/create
10. Backend calculates:
    - Beacon positions (trilateration)
    - Floor plan dimensions
    - Zone boundaries
11. Backend returns map data
12. App saves map locally
13. Map is ready! ✅
```

### Flow 2: Navigate (Daily Use)

```
1. User opens "Indoor Navigation" tab
2. App loads map: GET /maps/{map_id}
3. App starts scanning beacons
4. App calculates position from beacon signals
5. App sends position: POST /indoor-navigation/position
6. Backend returns:
    - Calculated position
    - Current zone
    - Nearby beacons
7. App displays:
    - Floor plan map
    - User position (blue dot)
    - Current zone name
    - Nearby beacons
8. Updates every 2 seconds
```

### Flow 3: Navigation to Destination

```
1. User taps "Navigate" button
2. App shows list of zones/beacons
3. User selects destination: "Storage Area"
4. App calculates route: POST /indoor-navigation/route
5. Backend returns waypoints
6. App displays:
    - Route line on map
    - Turn-by-turn directions
    - Distance remaining
7. User follows route
8. App updates position and directions in real-time
```

### Flow 4: Zone Analytics

```
1. User opens Analytics screen
2. App fetches zone visits: GET /indoor-navigation/zones/visits
3. Backend returns:
    - Time spent in each zone
    - Zone visit history
    - Movement patterns
4. App displays:
    - Bar chart: Time per zone
    - Timeline: Zone visits
    - Heat map: Most visited areas
```

---

## 🚀 IMPLEMENTATION STEPS

### Phase 1: Backend Setup (Week 1)

**Step 1.1: Database Schema**
- [ ] Create `maps` collection
- [ ] Create `user_positions` collection
- [ ] Create `zone_visits` collection
- [ ] Add indexes

**Step 1.2: Map Creation API**
- [ ] POST /maps/create endpoint
- [ ] Implement trilateration algorithm
- [ ] Calculate beacon positions
- [ ] Generate zone boundaries
- [ ] Return map data

**Step 1.3: Position Tracking API**
- [ ] POST /indoor-navigation/position endpoint
- [ ] Calculate position from beacon readings
- [ ] Determine current zone
- [ ] Store position history

**Step 1.4: Zone Tracking API**
- [ ] GET /indoor-navigation/zones/visits endpoint
- [ ] Calculate time per zone
- [ ] Generate visit history

### Phase 2: Frontend Core (Week 2)

**Step 2.1: Beacon Service**
- [ ] Install beacon library
- [ ] Create BeaconService
- [ ] Implement scanning
- [ ] Calculate distances from RSSI

**Step 2.2: Indoor Navigation Service**
- [ ] Create IndoorNavigationService
- [ ] Implement position calculation
- [ ] Implement route calculation
- [ ] Integrate with backend APIs

**Step 2.3: Redux State**
- [ ] Create indoorNavigationSlice
- [ ] Add actions/reducers
- [ ] Connect to services

### Phase 3: UI Components (Week 3)

**Step 3.1: Map Creation Screen**
- [ ] Create MapCreationScreen
- [ ] Implement mapping mode
- [ ] Show progress
- [ ] Send data to backend

**Step 3.2: Indoor Navigation Screen**
- [ ] Create IndoorNavigationScreen
- [ ] Display floor plan
- [ ] Show user position
- [ ] Show beacons

**Step 3.3: Floor Plan Component**
- [ ] Create FloorPlanMap component
- [ ] Render map image
- [ ] Draw beacons
- [ ] Draw user position
- [ ] Handle interactions

### Phase 4: Integration (Week 4)

**Step 4.1: Navigation Integration**
- [ ] Add to BottomTabNavigator
- [ ] Add navigation icon
- [ ] Connect screens

**Step 4.2: Analytics Integration**
- [ ] Add zone data to AnalyticsScreen
- [ ] Show time per zone
- [ ] Show movement patterns

**Step 4.3: Testing**
- [ ] Test map creation
- [ ] Test position tracking
- [ ] Test navigation
- [ ] Test zone tracking

---

## 📦 DEPENDENCIES

### Frontend
```json
{
  "react-native-beacons-manager": "^1.0.7",
  "react-native-svg": "^15.0.0",
  "react-native-image-picker": "^7.0.0"
}
```

### Backend
- MongoDB (existing)
- Python/FastAPI (existing)
- NumPy (for trilateration calculations)
- SciPy (for optimization)

---

## ✅ SUCCESS CRITERIA

1. ✅ User can create map by walking through LogiLab
2. ✅ Map shows accurate beacon positions
3. ✅ User position updates in real-time (every 2 seconds)
4. ✅ Position accuracy: ±1-3 meters
5. ✅ Zone detection works correctly
6. ✅ Navigation calculates routes
7. ✅ Zone time tracking works
8. ✅ Analytics shows zone data

---

## 🔒 SECURITY & PRIVACY

- Maps are user-specific (created_by field)
- Position data linked to workday (only during work)
- Zone visits stored for analytics
- No location data shared with other users
- User can delete their map data

---

## 📝 NOTES

- Start with simple trilateration (3 beacons minimum)
- Can improve with fingerprinting later
- Map creation is one-time (can update if layout changes)
- Position updates every 2 seconds (configurable)
- Beacons must be placed before mapping

---

**Document Version:** 1.0  
**Last Updated:** 2025-01-18  
**Status:** 📋 Requirements Complete - Ready for Implementation



