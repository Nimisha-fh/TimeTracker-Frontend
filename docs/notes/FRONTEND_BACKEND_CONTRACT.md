# Frontend-Backend Contract for Indoor Navigation
## Complete API Specification - DO NOT BREAK THIS CONTRACT

**Version:** 1.1  
**Last Updated:** 2025-11-25  
**Status:** ACTIVE - Both teams must follow this exactly

**Changes in v1.1:**
- ✅ WiFi disabled (Option C - beacons only)
- ✅ UUID format clarified (hexadecimal: 0-9, A-F)
- ✅ Major/Minor set to 0 (all beacons have same values)
- ✅ MAC address mapping added
- ✅ All zones documented (5 zones)
- ✅ Coordinate system and units specified
- ✅ Performance requirements added
- ✅ Troubleshooting guide added

---

## 🔴 CRITICAL RULES

1. **DO NOT CHANGE** request/response formats without updating this contract
2. **DO NOT ADD** new required fields without updating this contract
3. **DO NOT REMOVE** existing fields without updating this contract
4. **ALWAYS VALIDATE** requests match this contract exactly
5. **ALWAYS RETURN** responses matching this contract exactly

---

## 📋 Table of Contents

1. [All Zones in LogiLab Map](#1-all-zones-in-logilab-map)
2. [MAC Address to Beacon ID Mapping](#2-mac-address-to-beacon-id-mapping)
3. [Important: WiFi Disabled (Option C)](#3-important-wifi-disabled-option-c)
4. [Map Creation API](#4-map-creation-api)
5. [Position Tracking API](#5-position-tracking-api)
6. [Map Management APIs](#6-map-management-apis)
7. [Zone Tracking APIs](#7-zone-tracking-apis)
8. [Data Structures](#8-data-structures)
9. [Error Handling](#9-error-handling)
10. [Authentication](#11-authentication)
11. [Coordinate System and Units](#8-coordinate-system-and-units)
12. [Performance Requirements](#16-performance-requirements)

---

## 1. All Zones in LogiLab Map

### Complete Zone List

Based on the 5 beacons and their locations, the following zones will be automatically created by the backend:

| Zone ID | Zone Name | Beacon IDs | Description |
|---------|-----------|------------|-------------|
| `zone_1` | **Main Gate** | `015` | Entrance/exit area of LogiLab |
| `zone_2` | **Picking Area** | `010` | Area for picking operations |
| `zone_3` | **Conveyor Belt** | `017` | Conveyor belt and material handling area |
| `zone_4` | **Material Area** | `019` | Material storage and handling zone |
| `zone_5` | **Packaging Area** | `018` | Packaging and shipping area |

### Zone Details

**Zone 1: Main Gate (zone_1)**
- **Beacon:** 015 (MAC: E1:B0:A5:05:78:0B)
- **Location:** Entrance/exit of LogiLab
- **Purpose:** Track entry/exit points
- **Typical Activities:** Entry, exit, access control

**Zone 2: Picking Area (zone_2)**
- **Beacon:** 010 (MAC: F6:15:9E:55:4D:CB)
- **Location:** Picking and order fulfillment area
- **Purpose:** Track picking operations
- **Typical Activities:** Item picking, order preparation

**Zone 3: Conveyor Belt (zone_3)**
- **Beacon:** 017 (MAC: FA:0D:D8:08:A8:EE)
- **Location:** Conveyor belt system area
- **Purpose:** Track material movement
- **Typical Activities:** Material transport, conveyor operations

**Zone 4: Material Area (zone_4)**
- **Beacon:** 019 (MAC: D6:D4:B4:28:CC:EE)
- **Location:** Material storage zone
- **Purpose:** Track material handling
- **Typical Activities:** Material storage, inventory management

**Zone 5: Packaging Area (zone_5)**
- **Beacon:** 018 (MAC: D1:82:04:30:D9:E2)
- **Location:** Packaging and shipping zone
- **Purpose:** Track packaging operations
- **Typical Activities:** Packaging, labeling, shipping preparation

### Zone Assignment Rules

1. **Automatic Assignment:** Backend automatically assigns beacons to zones based on their calculated positions
2. **One Beacon Per Zone:** Each beacon is assigned to one primary zone
3. **Zone Boundaries:** Zones are defined as polygons (auto-generated from fingerprint points)
4. **Zone Detection:** User position is checked against zone polygons using point-in-polygon algorithm
5. **Zone Changes:** System tracks when user enters/exits zones and logs zone visits

### Zone Visit Tracking

- **Enter Time:** Recorded when user enters a zone
- **Exit Time:** Recorded when user leaves a zone
- **Duration:** Calculated automatically (exit_time - enter_time)
- **Statistics:** Available via `GET /indoor-navigation/zones/statistics`

---

## 2. MAC Address to Beacon ID Mapping

### Important: UUID Detection

**From your beacon images:**
- UUID format: `00000000-0000-0000-0000-00000000000X` (hexadecimal - can be numbers 0-9 or letters A-F)
- Examples: `00000000-0000-0000-0000-00000000000A`, `00000000-0000-0000-0000-00000000000F`, `00000000-0000-0000-0000-000000000011`, `00000000-0000-0000-0000-000000000013`
- Major: `0` (all beacons have same major)
- Minor: `0` (all beacons have same minor)
- **Identification:** Use MAC address to identify beacons (UUID/Major/Minor are same or similar)
- **UUID is hexadecimal:** Can contain digits 0-9 and letters A-F (case insensitive)

**Frontend MUST:**
1. Detect MAC address from beacon scanning
2. Map MAC → Beacon ID using mapping table
3. Send `beacon_id` to backend (not MAC address)
4. UUID, Major, Minor will be detected from actual beacon scanning

### Frontend Mapping Table

```typescript
const MAC_TO_BEACON_ID = {
  "D1:82:04:30:D9:E2": "018",  // Packaging Area
  "F6:15:9E:55:4D:CB": "010",  // Picking Area
  "E1:B0:A5:05:78:0B": "015",  // Main Gate
  "FA:0D:D8:08:A8:EE": "017",  // Conveyor Belt
  "D6:D4:B4:28:CC:EE": "019"   // Material Area
};

const BEACON_ID_TO_MAC = {
  "018": "D1:82:04:30:D9:E2",
  "010": "F6:15:9E:55:4D:CB",
  "015": "E1:B0:A5:05:78:0B",
  "017": "FA:0D:D8:08:A8:EE",
  "019": "D6:D4:B4:28:CC:EE"
};
```

### Contract Rules

- **Frontend MUST** detect MAC address from beacon scanning
- **Frontend MUST** map MAC → Beacon ID using the table above
- **Frontend MUST** send `beacon_id` (not MAC) to backend
- **Backend MUST** accept `beacon_id` as string ("015", "010", etc.)
- **Backend MUST** store and use `beacon_id` for all operations

---

## 3. Important: WiFi Disabled (Option C)

**Decision:** Use beacons only - WiFi scanning is disabled

**Impact:**
- `wifi_readings` will always be empty array `[]`
- `wifi_signals` in fingerprint points will always be empty object `{}`
- `positioning_method` will always be `"beacon"`
- Backend should use beacons only for positioning

**Why:**
- Beacons are primary and reliable
- WiFi scanning requires native module (not implemented)
- Simpler implementation
- Focus on beacon-based positioning

---

## 4. Map Creation API

### Important: Map Creation is Independent of Workday

**Key Rule:** ✅ **Map creation does NOT require an active workday**

**Why:**
- Maps are reusable resources (create once, use for many workdays)
- Maps can be created anytime (setup phase, testing, etc.)
- Maps are independent of workday lifecycle

**Flow:**
1. User goes to Settings → "Create Indoor Map" (or Indoor Navigation → "Create New Map")
2. **No workday check needed** ✅
3. User walks through room/lab
4. Map created and saved
5. Map ready to use (can be selected when starting workday or during workday)

**When to Create Maps:**
- **First Time:** Initial setup before using indoor navigation
- **Additional Maps:** Testing in different rooms, creating maps for different locations
- **Anytime:** Can create maps even during active workday (for different rooms)

**Result:**
- Map created with unique `map_id`
- Map stored in database
- Can be selected when starting workday (optional)
- Can be selected/changed during active workday
- Reusable for multiple workdays

---

### 4.1 Create Map (POST /maps/create)

**Purpose:** Create a new map from automated walk-through fingerprinting

**Note:** This API does NOT require `workday_id` - map creation is independent

**Endpoint:** `POST /maps/create`

**Headers:**
```
Authorization: Bearer {access_token}
Content-Type: application/json
ngrok-skip-browser-warning: true
```

**Request Body:**
```json
{
  "name": "LogiLab Floor Plan",
  "description": "Main logistics lab - automated map",
  "width": 15.0,  // REQUIRED: Room width in meters (user input OR calculated from fingerprint points)
  "height": 12.0,  // REQUIRED: Room height in meters (user input OR calculated from fingerprint points)
  "floor_plan_image_url": "https://...",  // Optional: Can be null
  "fingerprint_points": [
    {
      "position": { "x": 0, "y": 0 },  // Will be calculated by backend
      "beacon_signals": {
        "015": -65,  // beacon_id -> RSSI (dBm)
        "010": -70,
        "017": -75
      },
      "wifi_signals": {},  // OPTION C: WiFi disabled - Always empty object
      "timestamp": 1705320000000
    }
    // ... minimum 20-30 points, recommended 50+
  ],
  "beacon_configs": [
    {
      "beacon_id": "015",
      "uuid": "00000000-0000-0000-0000-00000000000A",
      "major": 0,  // From actual beacon (all beacons have same major/minor)
      "minor": 0,
      "name": "Main Gate",
      "mac_address": "E1:B0:A5:05:78:0B"  // Optional: For reference
    },
    {
      "beacon_id": "010",
      "uuid": "00000000-0000-0000-0000-00000000000A",
      "major": 0,  // From actual beacon (all beacons have same major/minor)
      "minor": 0,
      "name": "Picking Area",
      "mac_address": "F6:15:9E:55:4D:CB"
    },
    {
      "beacon_id": "017",
      "uuid": "00000000-0000-0000-0000-00000000000A",
      "major": 0,
      "minor": 0,
      "name": "Conveyor Belt",
      "mac_address": "FA:0D:D8:08:A8:EE"
    },
    {
      "beacon_id": "019",
      "uuid": "00000000-0000-0000-0000-00000000000A",
      "major": 0,
      "minor": 0,
      "name": "Material Area",
      "mac_address": "D6:D4:B4:28:CC:EE"
    },
    {
      "beacon_id": "018",
      "uuid": "00000000-0000-0000-0000-00000000000A",
      "major": 0,
      "minor": 0,
      "name": "Packaging Area",
      "mac_address": "D1:82:04:30:D9:E2"
    }
  ],
  "wifi_access_points": []  // OPTION C: WiFi disabled - Always empty array
}
```

**Response (Success - 201 Created):**
```json
{
  "success": true,
  "message": "Map created successfully",
  "data": {
    "map_id": "map_507f1f77bcf86cd799439011",
    "map": {
      "map_id": "map_507f1f77bcf86cd799439011",
      "name": "LogiLab Floor Plan",
      "description": "Main logistics lab - automated map",
      "created_by": "user_123",
      "created_at": "2025-11-25T10:00:00Z",
      "updated_at": "2025-11-25T10:00:00Z",
      "width": 15.0,
      "height": 12.0,
      "scale": 1.0,
      "floor_plan_image_url": "https://...",
      "beacons": [
        {
          "beacon_id": "015",
          "uuid": "00000000-0000-0000-0000-00000000000A",
          "major": 12345,
          "minor": 1,
          "name": "Main Gate",
          "position": { "x": 2.5, "y": 1.0 },  // Calculated by backend
          "zone_id": "zone_1",
          "zone_name": "Main Gate",
          "is_active": true
        }
        // ... all 5 beacons with calculated positions
      ],
      "zones": [
        {
          "id": "zone_1",
          "name": "Main Gate",
          "polygon": [
            { "x": 0, "y": 0 },
            { "x": 5, "y": 0 },
            { "x": 5, "y": 3 },
            { "x": 0, "y": 3 }
          ],
          "color": "#FF5733",
          "beacon_ids": ["015"],
          "center": { "x": 2.5, "y": 1.5 }
        },
        {
          "id": "zone_2",
          "name": "Picking Area",
          "polygon": [
            { "x": 5, "y": 0 },
            { "x": 10, "y": 0 },
            { "x": 10, "y": 5 },
            { "x": 5, "y": 5 }
          ],
          "color": "#33FF57",
          "beacon_ids": ["010"],
          "center": { "x": 7.5, "y": 2.5 }
        }
        // ... all zones (auto-generated by backend)
      ],
      "wifi_access_points": [
        {
          "ssid": "LogiLab-WiFi-1",
          "bssid": "00:11:22:33:44:55",
          "frequency": 2412,
          "positions": [
            { "x": 2.0, "y": 3.0 }
          ]
        }
      ]
    }
  }
}
```

**Backend Requirements:**
1. ✅ **NO workday_id required** - Map creation is independent of workday
2. ✅ Accept `fingerprint_points` array (minimum 10, recommended 30+)
3. ✅ Accept `beacon_configs` array (all 5 beacons)
4. ✅ Accept `width` and `height` from frontend (user input in meters)
4. ✅ **OPTIONAL:** Backend can recalculate width/height from fingerprint points after position calculation:
   - Calculate min/max X coordinates → width = max_x - min_x + buffer (e.g., +2 meters)
   - Calculate min/max Y coordinates → height = max_y - min_y + buffer (e.g., +2 meters)
   - Use calculated dimensions if they differ significantly from user input (>20% difference)
5. ✅ **AUTOMATICALLY** calculate beacon positions from fingerprint points using trilateration
6. ✅ **AUTOMATICALLY** generate zones using clustering algorithm (group nearby fingerprint points)
7. ✅ **AUTOMATICALLY** assign beacons to zones (based on beacon position and zone boundaries)
8. ✅ Store map in database
9. ✅ Return complete map data with calculated positions and zones

**Width/Height Detection Methods:**

**Method 1: Manual Input (Current - Recommended)**
- User measures room dimensions manually
- User enters width and height in meters in the app
- Most accurate for known room sizes
- Example: User knows room is 15m x 12m

**Method 2: Automatic Calculation from Fingerprint Points (Optional)**
- Backend calculates positions of all fingerprint points
- Finds min/max X and Y coordinates
- Calculates: width = max_x - min_x + buffer, height = max_y - min_y + buffer
- Less accurate (depends on walking coverage)
- Useful if user doesn't know exact dimensions

**Method 3: Step Counting (Future Enhancement)**
- Use phone's pedometer/accelerometer
- Count steps while walking
- Estimate: distance = steps × average stride length (0.7-0.8m)
- Less accurate, requires calibration

**Method 4: Floor Plan Image (If Available)**
- If user uploads floor plan image
- Extract dimensions from image metadata or user input
- Scale image to match actual room size

**Error Responses:**

**400 Bad Request - Insufficient Data:**
```json
{
  "success": false,
  "message": "Insufficient fingerprint points",
  "error": "Minimum 10 fingerprint points required, received: 5"
}
```

**422 Unprocessable Entity - Validation Error:**
```json
{
  "success": false,
  "message": "Validation error",
  "error": "beacon_id is required in beacon_configs"
}
```

---

## 5. Position Tracking API

### 3.1 Record Position (POST /indoor-navigation/position)

**Purpose:** Record current user position and calculate zone

**Endpoint:** `POST /indoor-navigation/position`

**Headers:**
```
Authorization: Bearer {access_token}
Content-Type: application/json
ngrok-skip-browser-warning: true
```

**Request Body:**
```json
{
  "map_id": "map_507f1f77bcf86cd799439011",
  "workday_id": "workday_507f1f77bcf86cd799439012",
  "beacon_readings": [
    {
      "beacon_id": "015",  // REQUIRED: From MAC mapping
      "uuid": "00000000-0000-0000-0000-00000000000A",
      "major": 0,  // From actual beacon (all beacons have same major/minor)
      "minor": 0,
      "rssi": -65,  // Signal strength in dBm
      "distance": 2.5,  // Optional: Calculated distance (meters)
      "timestamp": 1705320000000
    },
    {
      "beacon_id": "010",
      "uuid": "00000000-0000-0000-0000-00000000000A",  // Will be detected from actual beacon
      "major": 0,  // From actual beacon (all beacons have same major/minor)
      "minor": 0,
      "rssi": -70,
      "timestamp": 1705320000000
    }
    // ... can be empty array [] if no beacons detected
  ],
  "wifi_readings": [],  // OPTION C: WiFi disabled - Always empty array
  "positioning_method": "beacon",  // OPTION C: Always "beacon" (WiFi disabled, beacons only)
  "timestamp": 1705320000000
}
```

**Response (Success - 200 OK):**
```json
{
  "success": true,
  "data": {
    "position": {
      "x": 5.2,
      "y": 3.1,
      "accuracy": 1.5,  // meters
      "timestamp": 1705320000000
    },
    "zone": {
      "zone_id": "zone_2",
      "zone_name": "Picking Area"
    },
    "positioning_method": "beacon",
    "beacons_used": 3,
    "wifi_used": false
  }
}
```

**Backend Requirements:**
1. ✅ Validate `map_id` exists and user has access
2. ✅ Validate `workday_id` exists and belongs to user
3. ✅ **ACCEPT EMPTY ARRAYS** - `beacon_readings: []` and `wifi_readings: []` are valid
4. ✅ Calculate position using:
   - **ONLY:** Trilateration from beacons (if 3+ beacons)
   - **NO WiFi fallback** - WiFi is disabled (Option C)
   - **If beacons < 3:** Return 400 error (insufficient data)
5. ✅ Detect zone using point-in-polygon algorithm
6. ✅ Store position in `user_positions` collection
7. ✅ Check for zone changes and log zone visits
8. ✅ Return calculated position and zone

**Error Responses:**

**400 Bad Request - Insufficient Data:**
```json
{
  "success": false,
  "message": "Insufficient beacon readings",
  "error": "Need at least 3 beacons for trilateration. Detected: 2 beacons."
}
```

**Example - No Beacons:**
```json
{
  "success": false,
  "message": "No beacons detected",
  "error": "No beacons detected. Please ensure beacons are active and Bluetooth is enabled."
}
```

**404 Not Found:**
```json
{
  "success": false,
  "message": "Map not found"
}
```

**422 Unprocessable Entity - Validation Error:**
```json
{
  "success": false,
  "message": "Validation error",
  "error": "map_id is required"
}
```

---

## 6. Map Management APIs

### 4.1 Get All Maps (GET /maps)

**Purpose:** Get list of all maps for current user

**Endpoint:** `GET /maps`

**Headers:**
```
Authorization: Bearer {access_token}
ngrok-skip-browser-warning: true
```

**Response (Success - 200 OK):**
```json
{
  "success": true,
  "data": {
    "maps": [
      {
        "map_id": "map_507f1f77bcf86cd799439011",
        "name": "LogiLab Floor Plan",
        "description": "Main logistics lab",
        "created_at": "2025-11-25T10:00:00Z",
        "updated_at": "2025-11-25T10:00:00Z",
        "width": 15.0,
        "height": 12.0
      }
    ]
  }
}
```

### 4.2 Get Map Details (GET /maps/{map_id})

**Purpose:** Get complete map data including beacons and zones

**Endpoint:** `GET /maps/{map_id}`

**Headers:**
```
Authorization: Bearer {access_token}
ngrok-skip-browser-warning: true
```

**Response (Success - 200 OK):**
```json
{
  "success": true,
  "data": {
    "map": {
      "map_id": "map_507f1f77bcf86cd799439011",
      "name": "LogiLab Floor Plan",
      "description": "Main logistics lab",
      "width": 15.0,
      "height": 12.0,
      "floor_plan_image_url": "https://...",
      "beacons": [
        {
          "beacon_id": "015",
          "uuid": "00000000-0000-0000-0000-00000000000A",
          "major": 12345,
          "minor": 1,
          "name": "Main Gate",
          "position": { "x": 2.5, "y": 1.0 },
          "zone_id": "zone_1",
          "zone_name": "Main Gate",
          "is_active": true
        }
        // ... all beacons
      ],
      "zones": [
        {
          "id": "zone_1",
          "name": "Main Gate",
          "polygon": [
            { "x": 0, "y": 0 },
            { "x": 5, "y": 0 },
            { "x": 5, "y": 3 },
            { "x": 0, "y": 3 }
          ],
          "color": "#FF5733",
          "beacon_ids": ["015"],
          "center": { "x": 2.5, "y": 1.5 }
        }
        // ... all zones
      ]
    }
  }
}
```

---

## 7. Zone Tracking APIs

### 5.1 Get Zone Visits (GET /indoor-navigation/zones/visits)

**Purpose:** Get zone visit history for a workday

**Endpoint:** `GET /indoor-navigation/zones/visits?workday_id={workday_id}&map_id={map_id}`

**Headers:**
```
Authorization: Bearer {access_token}
ngrok-skip-browser-warning: true
```

**Response (Success - 200 OK):**
```json
{
  "success": true,
  "data": {
    "visits": [
      {
        "zone_id": "zone_1",
        "zone_name": "Main Gate",
        "enter_time": 1705320000000,
        "exit_time": 1705321800000,
        "duration_seconds": 1800,
        "enter_position": { "x": 2.5, "y": 1.0 },
        "exit_position": { "x": 2.8, "y": 1.2 }
      }
    ],
    "summary": {
      "total_time_seconds": 14400,
      "zones_visited": 5,
      "total_distance": 45.2
    }
  }
}
```

### 5.2 Get Workday Positions (GET /indoor-navigation/positions/workday/{workday_id})

**Purpose:** Get all position points for spaghetti diagram

**Endpoint:** `GET /indoor-navigation/positions/workday/{workday_id}?map_id={map_id}`

**Headers:**
```
Authorization: Bearer {access_token}
ngrok-skip-browser-warning: true
```

**Response (Success - 200 OK):**
```json
{
  "success": true,
  "data": {
    "positions": [
      {
        "position": { "x": 2.5, "y": 1.0 },
        "timestamp": 1705320000000,
        "zone_id": "zone_1",
        "zone_name": "Main Gate",
        "accuracy": 1.5,
        "positioning_method": "beacon"
      }
      // ... all positions sorted by timestamp
    ],
    "summary": {
      "total_points": 150,
      "path_length": 45.2,
      "zones_visited": 5,
      "start_position": { "x": 2.5, "y": 1.0 },
      "end_position": { "x": 8.5, "y": 7.2 },
      "start_time": 1705320000000,
      "end_time": 1705323600000,
      "duration_seconds": 3600
    }
  }
}
```

---

## 8. Coordinate System and Units

### Coordinate System

**Origin Point:**
- Origin (0, 0) is at the **bottom-left corner** of the map
- X-axis: Increases from left to right (width direction)
- Y-axis: Increases from bottom to top (height direction)

**Units:**
- All positions are in **meters**
- Width and height are in **meters**
- Accuracy is in **meters**
- Distance calculations are in **meters**

**Example:**
```
Map: 15m width × 12m height

Origin (0, 0) ────────────────→ (15, 0)
     │                              │
     │                              │
     │                              │
     │                              │
     ↓                              ↓
  (0, 12) ──────────────────────→ (15, 12)

Beacon at (2.5, 1.0):
- 2.5 meters from left edge
- 1.0 meter from bottom edge
```

**Position Format:**
```typescript
{
  x: number;  // Meters from left edge (0 to width)
  y: number;  // Meters from bottom edge (0 to height)
}
```

**Validation:**
- Frontend MUST ensure: `0 <= x <= map.width`
- Frontend MUST ensure: `0 <= y <= map.height`
- Backend MUST validate positions are within map boundaries
- Backend MUST return 400 error if position is outside map bounds

---

## 9. Data Structures

### 6.1 Beacon Reading

```typescript
interface BeaconReading {
  beacon_id: string;        // REQUIRED: "015", "010", "017", "019", "018"
  uuid: string;             // REQUIRED: UUID string in hexadecimal format
                            // Format: "00000000-0000-0000-0000-00000000000X"
                            // X can be: 0-9 (digits) or A-F (letters) - hexadecimal
                            // Examples: "00000000-0000-0000-0000-00000000000A" (ends with A)
                            //           "00000000-0000-0000-0000-000000000011" (ends with 11)
                            //           "00000000-0000-0000-0000-00000000000F" (ends with F)
                            //           "00000000-0000-0000-0000-000000000013" (ends with 13)
  major: number;            // REQUIRED: 0-65535 (typically 0 for your beacons)
  minor: number;            // REQUIRED: 0-65535 (typically 0 for your beacons)
  rssi: number;             // REQUIRED: Signal strength in dBm (-100 to 0)
  distance?: number;        // Optional: Calculated distance in meters
  timestamp: number;        // REQUIRED: Unix timestamp in milliseconds
}
```

### 6.2 WiFi Reading

```typescript
interface WiFiReading {
  ssid: string;             // REQUIRED: Network name
  bssid: string;            // REQUIRED: MAC address (format: "00:11:22:33:44:55")
  rssi: number;             // REQUIRED: Signal strength in dBm (-100 to 0)
  frequency: number;        // REQUIRED: Frequency in MHz (e.g., 2412, 2437, 5180)
  timestamp: number;        // REQUIRED: Unix timestamp in milliseconds
}
```

### 6.3 Fingerprint Point

```typescript
interface FingerprintPoint {
  position: { x: number; y: number };  // Will be calculated by backend
  beacon_signals: Record<string, number>;  // beacon_id -> RSSI
  wifi_signals?: Record<string, number>;    // SSID -> RSSI (optional)
  timestamp: number;
}
```

### 6.4 Position Response

```typescript
interface PositionResponse {
  position: {
    x: number;              // meters from origin
    y: number;              // meters from origin
    accuracy: number;       // meters (estimated accuracy)
    timestamp: number;
  };
  zone: {
    zone_id: string;
    zone_name: string;
  } | null;
  positioning_method: "beacon" | "wifi" | "hybrid";
  beacons_used: number;
  wifi_used: boolean;
}
```

---

## 10. Error Handling

### Standard Error Response Format

```json
{
  "success": false,
  "message": "Human-readable error message",
  "error": "Detailed error description or validation error"
}
```

### HTTP Status Codes

- **200 OK:** Request successful
- **201 Created:** Resource created successfully
- **400 Bad Request:** Invalid request data (insufficient data, wrong format)
- **401 Unauthorized:** Missing or invalid authentication token
- **404 Not Found:** Resource not found (map_id, workday_id, etc.)
- **422 Unprocessable Entity:** Validation error (missing required fields, wrong types)
- **500 Internal Server Error:** Server error

### Error Handling Rules

1. ✅ **ALWAYS** return `success: false` for errors
2. ✅ **ALWAYS** include `message` field (user-friendly)
3. ✅ **ALWAYS** include `error` field (detailed/technical)
4. ✅ **NEVER** return 422 for empty arrays (use 400 instead)
5. ✅ **NEVER** return 422 for insufficient data (use 400 instead)
6. ✅ **ALWAYS** validate required fields before processing

---

## 11. Authentication

### All Endpoints Require Authentication

**Header Format:**
```
Authorization: Bearer {access_token}
```

**Token Source:**
- Frontend gets token from login API
- Token stored in secure storage
- Token sent with every request

**Error Response (401 Unauthorized):**
```json
{
  "success": false,
  "message": "Unauthorized",
  "error": "Invalid or expired token"
}
```

---

## 12. Backend Automatic Processing Rules

### 9.1 Beacon Position Calculation

**When:** During map creation (POST /maps/create)

**Algorithm:**
1. Group fingerprint points by detected beacons
2. For each beacon (015, 010, 017, 019, 018):
   - Find fingerprint points where this beacon was detected
   - Use trilateration to calculate position
   - Store calculated (x, y) position

**Output:**
- Each beacon gets a calculated position
- Position stored in map.beacons array

### 9.2 Zone Generation

**When:** During map creation (POST /maps/create)

**Algorithm:**
1. Cluster fingerprint points using density-based clustering (DBSCAN)
2. Each cluster becomes a zone
3. Create polygon around cluster points
4. Assign zone name based on:
   - Nearest beacon name
   - Or default: "Zone 1", "Zone 2", etc.

**Output:**
- Array of zones with polygons
- Each zone has: id, name, polygon, color, center

### 9.3 Beacon-to-Zone Assignment

**When:** During map creation (POST /maps/create)

**Algorithm:**
1. For each beacon:
   - Check which zone polygon contains the beacon position
   - Assign beacon to that zone
   - Add beacon_id to zone.beacon_ids array

**Output:**
- Each zone knows which beacons belong to it
- Each beacon knows which zone it belongs to

### 9.4 Position Calculation (During Tracking)

**When:** POST /indoor-navigation/position

**Positioning Logic (OPTION C - Beacons Only):**
1. **If 3+ beacons detected:**
   - Use trilateration
   - Method: "beacon"
   - Accuracy: ±1-2 meters
   - Return position and zone

2. **If beacons < 3:**
   - Return 400 error (insufficient data)
   - Error message: "Insufficient beacon readings. Need at least 3 beacons for positioning."
   - Do NOT return 422
   - WiFi is disabled, so no fallback
   - Frontend should continue scanning and retry (don't stop tracking)

3. **If beacons = 0 (empty array):**
   - Return 400 error (insufficient data)
   - Error message: "No beacons detected. Please ensure beacons are active and Bluetooth is enabled."
   - Frontend should:
     - Show warning to user
     - Continue scanning (don't stop tracking)
     - Retry after 2 seconds

**Note:** WiFi fingerprinting is disabled. Only beacon-based positioning is used.

**Position Update Frequency:**
- Frontend sends position updates every **2 seconds** (2000ms)
- Backend should handle this rate (no rate limiting required)
- If backend is slow, frontend will queue requests

### 9.5 Zone Detection

**When:** POST /indoor-navigation/position

**Algorithm:**
1. Calculate user position (from beacons/WiFi)
2. For each zone in map:
   - Check if position is inside zone polygon (point-in-polygon)
   - If yes, return that zone
3. If no zone matches:
   - Return zone: null

**Output:**
- zone_id and zone_name if user is in a zone
- null if user is not in any zone

---

## 13. Frontend Responsibilities

### 11.1 Beacon Scanning

**MUST:**
- Scan for beacons every 2 seconds
- Map MAC address → Beacon ID before sending
- Send empty array `[]` if no beacons detected (don't skip request)
- Continue scanning even if backend returns 400 errors
- Stop tracking only after 5 consecutive errors (not 400 errors)

**Error Handling:**
- **400 errors (insufficient data):** Continue scanning, show warning to user
- **422 errors (validation):** Log error, increment error counter
- **401 errors (unauthorized):** Refresh token and retry
- **Network errors:** Retry with exponential backoff

### 11.2 Position Tracking

**MUST:**
- Send position updates every 2 seconds when tracking is active
- Include `map_id` and `workday_id` in every request
- Handle empty beacon arrays gracefully
- Update UI with position even if backend calculation fails
- Store movement path locally (Redux state)

**Consecutive Error Handling:**
- Track consecutive errors (not just 400 errors)
- Stop tracking after 5 consecutive errors
- Show alert: "Position tracking stopped due to repeated errors. Please check your connection and try again."
- Allow user to restart tracking manually

### 11.3 Bluetooth Permissions

**MUST:**
- Request Bluetooth permission before starting scanning
- Handle permission denial gracefully
- Show user-friendly message if permission denied
- Guide user to settings if permission needed

### 11.4 Map Selection

**MUST:**
- Load map before starting tracking
- Validate map exists before sending position
- Handle map change during workday (update `map_id` in workday)
- Show error if map not found

## 12. Backend Responsibilities

### 10.1 MAC Address Detection

**MUST:**
- Detect MAC address from beacon scanning
- Map MAC → Beacon ID using mapping table
- Send `beacon_id` (not MAC) to backend

### 10.2 Data Collection

**MUST:**
- Scan beacons every 2 seconds
- Collect WiFi signals every 2 seconds
- Format data according to contract
- Send to backend every 2 seconds

### 10.3 Error Handling

**MUST:**
- Handle 400, 401, 404, 422, 500 errors
- Display user-friendly error messages
- Retry on network errors
- Stop tracking after 5 consecutive errors

### 10.4 Data Validation

**MUST:**
- Validate map_id exists before sending
- Validate workday_id exists before sending
- Validate beacon_readings is array (can be empty)
- Validate wifi_readings is array (can be empty)
- Validate positioning_method is "beacon" (WiFi disabled - Option C)

---

## 12. Backend Responsibilities

### 12.1 Map Creation

**MUST:**
- Accept fingerprint_points array (minimum 10)
- Automatically calculate beacon positions
- Automatically generate zones
- Automatically assign beacons to zones
- Return complete map data

### 12.2 Position Tracking

**MUST:**
- Accept empty arrays (beacon_readings: [], wifi_readings: [])
- Handle requests every 2 seconds (no rate limiting)
- Calculate position using beacons (trilateration)
- Detect zone using point-in-polygon algorithm
- Store position in `user_positions` collection
- Track zone visits (detect zone changes)
- Return position and zone in response
- Return 400 (not 422) if insufficient data (< 3 beacons)

**Position Storage:**
- Store every position update (don't filter)
- Include: `map_id`, `workday_id`, `x`, `y`, `accuracy`, `zone_id`, `timestamp`
- Index on: `workday_id`, `timestamp` for fast queries

**Zone Visit Tracking:**
- Detect when user enters new zone
- Create `zone_visit` record with `enter_time`
- Update `exit_time` when user leaves zone
- Calculate `duration_seconds` when zone visit ends

### 12.3 Data Validation

**MUST:**
- Validate map_id exists
- Validate workday_id exists
- Validate required fields
- Return 400 (not 422) for insufficient data
- Return 404 for not found
- Return 422 only for validation errors

---

## 15. Edge Cases and Special Scenarios

### 13.1 No Beacons Detected

**Scenario:** User is in area with no beacon coverage

**Frontend Behavior:**
- Continue scanning every 2 seconds
- Send empty array `beacon_readings: []`
- Show warning: "No beacons detected. Position tracking may be inaccurate."
- Don't stop tracking (user might move to area with beacons)

**Backend Behavior:**
- Accept empty array
- Return 400 error: "Insufficient beacon readings. Need at least 3 beacons."
- Don't store position (no valid position to store)

### 13.2 Insufficient Beacons (< 3)

**Scenario:** Only 1-2 beacons detected

**Frontend Behavior:**
- Continue scanning
- Send readings (even if < 3)
- Show warning: "Weak signal. Only X beacons detected."

**Backend Behavior:**
- Accept readings
- Return 400 error: "Insufficient beacon readings. Need at least 3 beacons for trilateration."
- Don't calculate position (trilateration requires 3+ beacons)

### 13.3 Backend Down / Network Error

**Scenario:** Backend is unreachable or returns 500 error

**Frontend Behavior:**
- Continue scanning (don't stop)
- Queue position updates locally (SQLite)
- Retry with exponential backoff
- Show warning: "Connection lost. Position updates will sync when connection restored."
- Sync queued positions when backend is back online

**Backend Behavior:**
- Return 500 error with message
- Log error for debugging

### 13.4 Map Changed During Workday

**Scenario:** User switches to different map while tracking

**Frontend Behavior:**
- Update `workday.map_id` via `PUT /workday/{workday_id}`
- Reload new map data
- Continue tracking with new map
- Previous positions remain associated with old map

**Backend Behavior:**
- Accept map change
- Store new `map_id` in workday
- Continue accepting position updates with new `map_id`
- Don't delete old positions (they're associated with old map)

### 13.5 Bluetooth Disabled

**Scenario:** User disables Bluetooth during tracking

**Frontend Behavior:**
- Detect Bluetooth disabled
- Stop beacon scanning
- Show alert: "Bluetooth is required for indoor navigation. Please enable Bluetooth."
- Pause tracking (don't stop completely)
- Resume when Bluetooth re-enabled

**Backend Behavior:**
- Receive empty beacon arrays
- Return 400 error (as expected)

### 13.6 Consecutive Errors (5+)

**Scenario:** Backend returns 5+ consecutive errors (422, 500, network)

**Frontend Behavior:**
- Stop tracking automatically
- Show alert: "Position tracking stopped due to repeated errors. Please check your connection and try again."
- Allow user to restart tracking manually
- Clear error counter when user restarts

**Backend Behavior:**
- Continue accepting requests (frontend will stop sending)

---

## 16. Performance Requirements

### Response Times

**Expected Response Times:**
- `POST /indoor-navigation/position`: **< 500ms** (position calculation)
- `POST /maps/create`: **< 5 seconds** (map processing)
- `GET /maps/{map_id}`: **< 200ms** (map retrieval)
- `GET /indoor-navigation/zones/visits`: **< 300ms** (zone visit history)

**Timeout Settings:**
- Frontend timeout: **30 seconds** for all API calls
- Backend should respond within **10 seconds** (or return timeout error)
- Position updates: **2 seconds** interval (no timeout needed)

### Data Retention

**Position Data:**
- Positions are stored **permanently** (no automatic deletion)
- Associated with `workday_id` and `map_id`
- Can be retrieved via `GET /indoor-navigation/positions/workday/{workday_id}`

**Zone Visits:**
- Zone visits are stored **permanently**
- Associated with `workday_id` and `map_id`
- Can be retrieved via `GET /indoor-navigation/zones/visits`

**Maps:**
- Maps are stored **permanently** until deleted
- Can be updated via `PUT /maps/{map_id}`
- Can be deleted via `DELETE /maps/{map_id}`

### Rate Limiting

**No Rate Limiting Required:**
- Frontend sends position updates every 2 seconds
- Backend should handle this rate without throttling
- If backend is overloaded, return 503 Service Unavailable (not 429)

---

## 17. Testing Checklist

### Frontend Tests

- [ ] MAC address detection works
- [ ] MAC → Beacon ID mapping works
- [ ] Beacon scanning every 2 seconds
- [ ] WiFi scanning every 2 seconds
- [ ] Request format matches contract
- [ ] Error handling works
- [ ] Empty arrays handled correctly

### Backend Tests

- [ ] Map creation accepts fingerprint points
- [ ] Beacon positions calculated automatically
- [ ] Zones generated automatically
- [ ] Beacons assigned to zones automatically
- [ ] Position tracking accepts empty arrays
- [ ] Position calculated correctly
- [ ] Zone detection works
- [ ] Error responses match contract

---

## 18. Troubleshooting Guide

### Common Issues and Solutions

#### Issue 1: 422 Unprocessable Entity Error

**Symptoms:**
- Repeated 422 errors when sending position updates
- Error message: "Validation error"

**Causes:**
- Request format doesn't match contract
- Missing required fields
- Invalid data types

**Solutions:**
1. ✅ Check request format matches contract exactly
2. ✅ Verify all required fields are present: `map_id`, `workday_id`, `beacon_readings`, `wifi_readings`, `positioning_method`, `timestamp`
3. ✅ Ensure `beacon_readings` and `wifi_readings` are arrays (can be empty `[]`)
4. ✅ Verify `positioning_method` is `"beacon"` (WiFi disabled)
5. ✅ Check `timestamp` is Unix timestamp in milliseconds

#### Issue 2: 400 Bad Request - Insufficient Data

**Symptoms:**
- 400 errors with message "Insufficient beacon readings"
- Position not calculated

**Causes:**
- Less than 3 beacons detected
- No beacons detected (empty array)

**Solutions:**
1. ✅ This is **expected behavior** - continue scanning
2. ✅ Don't stop tracking (user might move to area with beacons)
3. ✅ Show warning to user: "Weak signal. Only X beacons detected."
4. ✅ Backend will return position when 3+ beacons are available

#### Issue 3: No Beacons Detected

**Symptoms:**
- Empty `beacon_readings: []` array
- Bluetooth enabled but no beacons found

**Causes:**
- Beacons are not active/powered
- User is outside beacon coverage area
- Bluetooth permission denied
- Bluetooth disabled

**Solutions:**
1. ✅ Check Bluetooth is enabled
2. ✅ Verify Bluetooth permission is granted
3. ✅ Check beacons are powered and active
4. ✅ User should move to area with beacon coverage
5. ✅ Continue scanning (don't stop tracking)

#### Issue 4: Position Accuracy Poor

**Symptoms:**
- Position jumps around
- Accuracy value is high (> 5 meters)

**Causes:**
- Weak beacon signals (low RSSI)
- Interference (people, walls)
- Only 3 beacons detected (minimum)

**Solutions:**
1. ✅ More beacons = better accuracy (aim for 4-5 beacons)
2. ✅ Check beacon battery levels
3. ✅ Ensure beacons are not blocked by obstacles
4. ✅ Backend should use signal filtering/averaging

#### Issue 5: Zone Detection Not Working

**Symptoms:**
- Position calculated but `zone` is `null`
- User position not matching any zone

**Causes:**
- Position outside all zone polygons
- Zone polygons not properly defined
- Position calculation error

**Solutions:**
1. ✅ Backend should validate position is within map bounds
2. ✅ Check zone polygons are properly defined
3. ✅ Verify point-in-polygon algorithm is working
4. ✅ Consider adding "Unknown Zone" for positions outside all zones

#### Issue 6: Map Not Found (404)

**Symptoms:**
- 404 error when fetching map
- Map not loading

**Causes:**
- `map_id` doesn't exist
- User doesn't have access to map
- Map was deleted

**Solutions:**
1. ✅ Verify `map_id` is correct
2. ✅ Check user has access to map
3. ✅ Create new map if needed
4. ✅ Frontend should handle 404 gracefully

---

## 19. Contract Version History

**Version 1.0 (2025-11-25):**
- Initial contract
- MAC address mapping
- Automated map creation
- Position tracking
- Zone detection

**Version 1.1 (2025-11-25):**
- WiFi disabled (Option C - beacons only)
- UUID format clarified (hexadecimal: 0-9, A-F)
- Major/Minor set to 0 (all beacons have same values)
- MAC address mapping added
- Width/Height detection methods documented
- Edge cases and special scenarios added
- Consecutive error handling documented
- Position update frequency clarified (2 seconds)

---

## 🔴 FINAL REMINDER

**THIS CONTRACT IS BINDING**

- Frontend MUST follow request formats exactly
- Backend MUST follow response formats exactly
- NO CHANGES without updating this contract
- BOTH TEAMS must agree before changing anything

**If you break this contract, the system will not work!**

---

**End of Contract**

