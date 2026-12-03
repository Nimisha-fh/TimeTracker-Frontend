# 📱 TimeTracker App Flow - Complete Explanation

**Current App Flow + Indoor Navigation Extension**

---

## 📋 Table of Contents

1. [Current App Flow Overview](#current-app-flow-overview)
2. [Detailed User Journey](#detailed-user-journey)
3. [Feature Flows](#feature-flows)
4. [Indoor Navigation Extension](#indoor-navigation-extension)
5. [Integration Points](#integration-points)

---

## 🎯 Current App Flow Overview

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    TIMETRACKER APP FLOW                      │
└─────────────────────────────────────────────────────────────┘

1. APP LAUNCH
   ↓
2. AUTHENTICATION CHECK
   ├─→ Has Valid Token? → YES → Main App
   └─→ NO → Login Screen
   ↓
3. MAIN APP (4 Tabs)
   ├─→ Activity Tab (MainAppScreen)
   ├─→ Tracking Tab (TrackingScreen)
   ├─→ Analytics Tab (AnalyticsScreen)
   └─→ Settings Tab (SettingsScreen)
   ↓
4. USER ACTIONS
   ├─→ Start/End Workday
   ├─→ Track Activities
   ├─→ Capture Photos/Notices
   ├─→ GPS Tracking
   └─→ View Analytics & Reports
```

---

## 🔄 Detailed User Journey

### Phase 1: App Launch & Authentication

```
┌─────────────────────────────────────────────────────────────┐
│ STEP 1: App Opens                                            │
└─────────────────────────────────────────────────────────────┘
   │
   ├─→ Check SecureStore for tokens
   │
   ├─→ Token Found?
   │   ├─→ YES → Validate token with backend (GET /auth/profile)
   │   │   ├─→ Valid? → Go to Main App ✅
   │   │   └─→ Invalid? → Go to Login Screen
   │   │
   │   └─→ NO → Go to Login Screen
   │
   └─→ Show Loading Screen during check
```

**Screens:**
- **LoadingScreen:** Shows app logo while checking authentication
- **LoginScreen:** If not authenticated
- **MainAppScreen:** If authenticated

---

### Phase 2: Main App Navigation

```
┌─────────────────────────────────────────────────────────────┐
│ STEP 2: Main App (Bottom Tab Navigation)                     │
└─────────────────────────────────────────────────────────────┘

┌──────────────┬──────────────┬──────────────┬──────────────┐
│   Activity   │   Tracking   │  Analytics   │   Settings   │
│     Tab      │     Tab      │     Tab      │     Tab      │
└──────────────┴──────────────┴──────────────┴──────────────┘
```

**Tab Structure:**
1. **Activity Tab** → `MainAppScreen.tsx`
   - Start/End Workday
   - Track Activities
   - Capture Photos/Notices

2. **Tracking Tab** → `TrackingScreen.tsx`
   - GPS Location Tracking
   - Map Display
   - Route Visualization

3. **Analytics Tab** → `AnalyticsScreen.tsx`
   - View Activity Logs
   - Buffer Time Analysis
   - Generate PDF Reports

4. **Settings Tab** → `SettingsScreen.tsx`
   - User Profile
   - App Settings

---

### Phase 3: Workday Management Flow

```
┌─────────────────────────────────────────────────────────────┐
│ STEP 3: Start Workday (Activity Tab)                        │
└─────────────────────────────────────────────────────────────┘

User Action: Tap "Start Workday" Button
   │
   ├─→ Check: Is there an active workday?
   │   ├─→ YES → Show alert: "Workday already active"
   │   └─→ NO → Continue
   │
   ├─→ Get current timestamp (milliseconds)
   │
   ├─→ Call API: POST /workday/start
   │   ├─→ Request: { start_ts: timestamp }
   │   └─→ Response: { workday: { id, start_ts, status: "active" } }
   │
   ├─→ Update Redux State:
   │   ├─→ Set currentWorkday
   │   ├─→ Set isWorkdayActive = true
   │   └─→ Store workdayId
   │
   ├─→ Start Real-time Timer:
   │   ├─→ Calculate: duration = current_time - start_ts
   │   ├─→ Update every second
   │   └─→ Display: "Workday: 08:15:32"
   │
   └─→ Enable Activity Buttons ✅
```

**End Workday Flow:**

```
User Action: Tap "End Workday" Button
   │
   ├─→ Check: Is workday active?
   │   └─→ NO → Show alert: "No active workday"
   │
   ├─→ Check: Is there an active activity?
   │   └─→ YES → Automatically end activity first
   │
   ├─→ Get current timestamp
   │
   ├─→ Call API: POST /workday/end
   │   ├─→ Request: { workday_id, end_ts: timestamp }
   │   └─→ Response: { workday: { ..., end_ts, status: "completed" } }
   │
   ├─→ Fetch Workday Summary: GET /workday/{id}/logs
   │   └─→ Get all activities, calculate totals
   │
   ├─→ Update Redux State:
   │   ├─→ Set isWorkdayActive = false
   │   └─→ Clear currentWorkday
   │
   └─→ Show Summary Modal with workday details
```

---

### Phase 4: Activity Tracking Flow

```
┌─────────────────────────────────────────────────────────────┐
│ STEP 4: Start Activity (Activity Tab)                      │
└─────────────────────────────────────────────────────────────┘

User Action: Tap Activity Button (e.g., "Assembly")
   │
   ├─→ Check: Is workday active?
   │   └─→ NO → Auto-start workday first, then retry
   │
   ├─→ Check: Activity Requirements?
   │   ├─→ Requires Reason? (e.g., "Waiting")
   │   │   └─→ Show Modal: Enter reason
   │   │
   │   └─→ Requires Photo? (e.g., "Notify")
   │       └─→ Show Modal: Capture/Select photo
   │
   ├─→ Check: Is there an active activity?
   │   ├─→ YES → End previous activity first:
   │   │   ├─→ Call API: POST /activities/end
   │   │   │   └─→ { activity_id, end_ts }
   │   │   └─→ Calculate duration
   │   │
   │   └─→ NO → Continue
   │
   ├─→ Get current timestamp
   │
   ├─→ Call API: POST /activities/start
   │   ├─→ Request: {
   │   │     workday_id,
   │   │     activity_type: "assembly",
   │   │     start_ts: timestamp,
   │   │     reason?: "...",  // if required
   │   │     photo_url?: "..." // if provided
   │   │   }
   │   └─→ Response: { activity: { id, start_ts, status: "active" } }
   │
   ├─→ Update Redux State:
   │   ├─→ Set currentActivity = "Assembly"
   │   ├─→ Set activities["Assembly"].isActive = true
   │   └─→ Store activityId
   │
   ├─→ Start Activity Timer:
   │   ├─→ Calculate: elapsed = current_time - start_ts
   │   ├─→ Update every second
   │   └─→ Display: "Assembly: 00:15:32"
   │
   └─→ Update UI: Highlight active activity button
```

**Activity Switching (Automatic):**

```
User starts Activity B while Activity A is active:

1. System detects Activity A is active
2. Automatically ends Activity A:
   ├─→ POST /activities/end { activity_id: A, end_ts }
   └─→ Calculate duration: end_ts - start_ts
3. Starts Activity B:
   ├─→ POST /activities/start { activity_type: B, start_ts }
   └─→ Activity B timer starts
4. UI updates:
   ├─→ Activity A button: Inactive
   └─→ Activity B button: Active (highlighted)
```

---

### Phase 5: Photo & Notice Capture Flow

```
┌─────────────────────────────────────────────────────────────┐
│ STEP 5: Capture Photo/Notice                                │
└─────────────────────────────────────────────────────────────┘

User Action: Tap "Notify" Button or Camera Icon
   │
   ├─→ Check: Is workday active?
   │   └─→ NO → Show alert: "Start workday first"
   │
   ├─→ Open Camera/Photo Picker:
   │   ├─→ Request camera permission
   │   ├─→ Open camera interface
   │   └─→ User captures/selects photo
   │
   ├─→ Show Photo Preview:
   │   ├─→ Display captured photo
   │   ├─→ Optional: Add text comment
   │   └─→ User confirms
   │
   ├─→ Upload Photo: POST /uploads/photo
   │   ├─→ Multipart form data
   │   ├─→ Backend processes:
   │   │   ├─→ Validates image format
   │   │   ├─→ Generates thumbnail
   │   │   ├─→ Stores file
   │   │   └─→ Returns photo_url
   │   └─→ Response: { photo_url, thumbnail_url, image_id }
   │
   ├─→ Create Notice: POST /notices
   │   ├─→ Request: {
   │   │     workday_id,
   │   │     activity_id (if activity active),
   │   │     type: "camera",
   │   │     photo_url,
   │   │     text: "..." (optional)
   │   │   }
   │   └─→ Response: { notice: { id, createdAt, photo_url } }
   │
   ├─→ Update Redux State:
   │   └─→ Add notice to noticesSlice
   │
   └─→ Show Success: "Photo uploaded successfully"
```

---

### Phase 6: Location Tracking Flow (GPS or Indoor)

```
┌─────────────────────────────────────────────────────────────┐
│ STEP 6: Location Tracking (Tracking Tab)                     │
└─────────────────────────────────────────────────────────────┘

User Action: Navigate to Tracking Tab
   │
   ├─→ Show Mode Selection (Toggle Buttons):
   │   │
   │   ┌─────────────────────────────────────┐
   │   │  [Outdoor GPS] [Indoor Navigation]   │
   │   │     (Selected)    (Unselected)        │
   │   └─────────────────────────────────────┘
   │   │
   │   ├─→ "Outdoor GPS" button (default, highlighted)
   │   └─→ "Indoor Navigation" button (unselected)
   │
   ├─→ Based on Selection, Show Appropriate Map:
   │   ├─→ "Outdoor GPS" → OpenStreetMap (GPS map)
   │   └─→ "Indoor Navigation" → Floor Plan (LogiLab map)
   │
   ├─→ User Selects Mode:
   │   │
   │   ├─→ OPTION 1: "Outdoor GPS" Selected
   │   │   │
   │   │   ├─→ Check Location Permission:
   │   │   │   ├─→ Not Granted? → Request permission
   │   │   │   └─→ Denied? → Show alert: "Enable location in settings"
   │   │   │
   │   │   ├─→ Display GPS Map (OpenStreetMap):
   │   │   │   ├─→ Load OpenStreetMap tiles
   │   │   │   ├─→ Show current location (if available)
   │   │   │   └─→ Display GPS route (if tracking)
   │   │   │
   │   │   ├─→ User Taps "Start Tracking" Button
   │   │   │
   │   │   ├─→ Check: Is workday active?
   │   │   │   └─→ NO → Show alert: "Start workday first"
   │   │   │
   │   │   ├─→ Start GPS Tracking:
   │   │   │   ├─→ Location.watchPositionAsync()
   │   │   │   ├─→ Interval: Every 10 seconds
   │   │   │   ├─→ Accuracy: BestForNavigation
   │   │   │   └─→ Distance Filter: 10 meters
   │   │   │
   │   │   ├─→ On Each GPS Point:
   │   │   │   ├─→ Receive: { lat, lon, accuracy, timestamp }
   │   │   │   ├─→ Store Locally: SQLite Database
   │   │   │   ├─→ Update Map: Add point to route polyline
   │   │   │   └─→ Queue for Sync (if online)
   │   │   │
   │   │   └─→ Automatic Sync (Every 30 seconds):
   │   │       ├─→ Get unsynced points (max 100)
   │   │       ├─→ POST /tracking/points (batch)
   │   │       └─→ Mark points as synced: true
   │   │
   │   └─→ OPTION 2: "Indoor Navigation" Selected ✨ NEW
   │       │
   │       ├─→ Check Bluetooth Permission:
   │       │   └─→ Request if needed
   │       │
   │       ├─→ Display Floor Plan Map (LogiLab):
   │       │   ├─→ Load floor plan image
   │       │   ├─→ Show beacon pins (10 beacons)
   │       │   ├─→ Show zone boundaries
   │       │   └─→ Display movement path (if any)
   │       │
   │       ├─→ Check: Is workday active?
   │       │   └─→ NO → Show alert: "Start workday first"
   │       │
   │       ├─→ Start Indoor Tracking:
   │       │   ├─→ Start beacon scanning
   │       │   ├─→ Scan interval: Every 2 seconds
   │       │   └─→ Detect nearby beacons
   │       │
       │       ├─→ Calculate Position (Every 2 seconds):
       │       │   ├─→ Get beacon readings (RSSI)
       │       │   ├─→ Calculate position (trilateration)
       │       │   └─→ Result: { x: 5.2, y: 3.1 }
       │       │
       │       ├─→ Update Map:
       │       │   ├─→ Draw blue dot at current position
       │       │   ├─→ Add point to movement path (green line)
       │       │   ├─→ Update path visualization
       │       │   └─→ Show current zone
       │       │
       │       └─→ Send to Backend:
       │           ├─→ POST /indoor-navigation/position
       │           └─→ Store position and zone visit
   │
   └─→ User Can Switch Modes Anytime:
      ├─→ Tap "Outdoor GPS" → Switch to GPS map
      └─→ Tap "Indoor Navigation" → Switch to floor plan map
```

**GPS Sync Flow:**

```
Offline → Online Transition:

1. Points stored in SQLite (synced: false)
2. App detects internet connection
3. Automatic sync starts:
   ├─→ Fetch 100 unsynced points
   ├─→ POST /tracking/points
   ├─→ Backend stores in MongoDB
   └─→ Mark points as synced: true
4. Repeat until all points synced
```

---

### Phase 7: Analytics & Reporting Flow

```
┌─────────────────────────────────────────────────────────────┐
│ STEP 7: View Analytics & Generate PDF (Analytics Tab)       │
└─────────────────────────────────────────────────────────────┘

User Action: Navigate to Analytics Tab
   │
   ├─→ Load Today's Data:
   │   ├─→ GET /activity-logs/date/{today}
   │   └─→ Response: { workday, activities, summary }
   │
   ├─→ Display Analytics:
   │   ├─→ Workday Summary:
   │   │   ├─→ Start/End times
   │   │   ├─→ Total duration
   │   │   └─→ Status
   │   │
   │   ├─→ Activity Timeline:
   │   │   ├─→ List all activities
   │   │   ├─→ Show durations
   │   │   └─→ Display photos/notices
   │   │
   │   ├─→ Buffer Time Analysis:
   │   │   ├─→ Pre-work buffer
   │   │   ├─→ Inter-activity gaps
   │   │   ├─→ Post-work buffer
   │   │   └─→ Total buffer time
   │   │
   │   ├─→ Statistics:
   │   │   ├─→ Mean, Median, Mode
   │   │   ├─→ Standard Deviation
   │   │   └─→ Activity Rankings
   │   │
   │   └─→ Charts:
   │       ├─→ Pie Chart (activity distribution)
   │       └─→ Bar Chart (activity durations)
   │
   └─→ User Taps "Export PDF" Button
      │
      ├─→ Fetch All Data:
      │   ├─→ Workday data
      │   ├─→ All activities
      │   ├─→ All notices with photos
      │   └─→ Calculate statistics
      │
      ├─→ Pre-process Photos:
      │   ├─→ Download all photo URLs
      │   ├─→ Convert to base64
      │   └─→ Handle failures gracefully
      │
      ├─→ Fetch Movement Path Data (if available):
      │   ├─→ GET /indoor-navigation/positions/workday/{id}
      │   └─→ Get all position points from indoor tracking
      │
      ├─→ Fetch Map Data (if movement path exists):
      │   ├─→ GET /maps/{map_id}
      │   └─→ Get floor plan image and zone data
      │
      ├─→ Generate PDF HTML:
      │   ├─→ Workday summary section
      │   ├─→ Activity timeline
      │   ├─→ Movement Path Analysis (Spaghetti Diagram) ✨ NEW
      │   │   ├─→ Floor plan with movement path (green line)
      │   │   ├─→ Start/end markers
      │   │   ├─→ Zone entry points
      │   │   └─→ Path statistics
      │   ├─→ Embedded charts (SVG)
      │   ├─→ Embedded photos (base64)
      │   └─→ Buffer time analysis
      │
      ├─→ Convert to PDF:
      │   ├─→ expo-print.printToFileAsync()
      │   └─→ Generate PDF file
      │
      ├─→ Share PDF:
      │   ├─→ expo-sharing.shareAsync()
      │   ├─→ Open device share menu
      │   └─→ User selects: Drive, Email, etc.
      │
      └─→ Success: "PDF exported successfully"
```

---

## 🗺️ Indoor Navigation Extension

### How Indoor Navigation Extends the App

```
┌─────────────────────────────────────────────────────────────┐
│ CURRENT APP (4 Tabs)                                         │
├─────────────────────────────────────────────────────────────┤
│ Activity | Tracking | Analytics | Settings                  │
└─────────────────────────────────────────────────────────────┘
                    │
                    │ EXTENDED WITH
                    ▼
┌─────────────────────────────────────────────────────────────┐
│ NEW APP (5 Tabs)                                             │
├─────────────────────────────────────────────────────────────┤
│ Activity | Tracking | Analytics | Indoor Nav | Settings     │
└─────────────────────────────────────────────────────────────┘
```

---

### Indoor Navigation Flow

#### Flow 1: Map Creation (One-Time Setup)

```
┌─────────────────────────────────────────────────────────────┐
│ INDOOR NAVIGATION: Create Map (First Time)                  │
└─────────────────────────────────────────────────────────────┘

User Action: Settings → "Create Indoor Map"
   │
   ├─→ Navigate to MapCreationScreen
   │
   ├─→ Instructions:
   │   └─→ "Walk through LogiLab with phone"
   │
   ├─→ User Taps "Start Mapping"
   │
   ├─→ Start Beacon Scanning:
   │   ├─→ Enable Bluetooth
   │   ├─→ Request location permission
   │   ├─→ Start scanning for beacons
   │   └─→ Scan interval: Every 2 seconds
   │
   ├─→ User Walks Through Lab:
   │   │
   │   ├─→ Every 2 seconds:
   │   │   ├─→ Detect nearby beacons
   │   │   ├─→ Record signal strength (RSSI)
   │   │   ├─→ Calculate estimated distance
   │   │   └─→ Store as "fingerprint point"
   │   │
   │   └─→ Display Progress:
   │       ├─→ "Points collected: 15/30"
   │       └─→ Progress bar: 50%
   │
   ├─→ After 20-30 Points Collected:
   │   ├─→ User Taps "Finish Mapping"
   │   │
   │   ├─→ Send Data to Backend:
   │   │   ├─→ POST /maps/create
   │   │   ├─→ Request: {
   │   │   │     fingerprint_points: [
   │   │   │       {
   │   │   │         position: { x: 2, y: 3 },
   │   │   │         signals: {
   │   │   │           "010": -60,  // beacon_id -> RSSI
   │   │   │           "011": -70,
   │   │   │           "012": -80
   │   │   │         }
   │   │   │       },
   │   │   │       ...
   │   │   │     ],
   │   │   │     beacon_configs: [
   │   │   │       { beacon_id: "010", uuid: "...", major: 12345, minor: 1 },
   │   │   │       ...
   │   │   │     ]
   │   │   │   }
   │   │   │
   │   │   └─→ Backend Calculates:
   │   │       ├─→ Beacon positions (trilateration)
   │   │       ├─→ Floor plan dimensions
   │   │       ├─→ Zone boundaries
   │   │       └─→ Returns map data
   │   │
   │   └─→ Map Created! ✅
   │       └─→ Store map_id locally
```

#### Flow 2: Real-Time Navigation (Daily Use)

```
┌─────────────────────────────────────────────────────────────┐
│ INDOOR NAVIGATION: Navigate (Daily Use)                     │
└─────────────────────────────────────────────────────────────┘

User Action: Navigate to "Indoor Navigation" Tab
   │
   ├─→ Load Map Data:
   │   ├─→ GET /maps/{map_id}
   │   └─→ Response: {
   │         map: {
   │           width: 15, height: 12,
   │           beacons: [...],
   │           zones: [...],
   │           floor_plan_image_url: "..."
   │         }
   │       }
   │
   ├─→ Display Floor Plan:
   │   ├─→ Load floor plan image
   │   ├─→ Draw beacon pins (10 beacons)
   │   └─→ Show zone boundaries
   │
   ├─→ Start Beacon Scanning:
   │   ├─→ Scan every 2 seconds
   │   ├─→ Detect nearby beacons
   │   └─→ Get signal strength (RSSI)
   │
   ├─→ Calculate Position (Every 2 seconds):
   │   ├─→ Input: Beacon readings
   │   │   └─→ [
   │   │         { beacon_id: "010", rssi: -65, distance: 2.5 },
   │   │         { beacon_id: "011", rssi: -70, distance: 5.0 },
   │   │         { beacon_id: "012", rssi: -80, distance: 10.0 }
   │   │       ]
   │   │
   │   ├─→ Trilateration Algorithm:
   │   │   ├─→ Use 3+ beacons
   │   │   ├─→ Calculate position from distances
   │   │   └─→ Result: { x: 5.2, y: 3.1 }
   │   │
   │   └─→ Send to Backend:
   │       ├─→ POST /indoor-navigation/position
   │       ├─→ Request: {
   │       │     map_id,
   │       │     workday_id,
   │       │     beacon_readings: [...],
   │       │     timestamp
   │       │   }
   │       │
   │       └─→ Response: {
   │             position: { x: 5.2, y: 3.1 },
   │             zone_id: "zone_1",
   │             zone_name: "Robot/AGV Area",
   │             accuracy: 1.5
   │           }
   │
   ├─→ Update UI (Movement Path Tracking):
   │   ├─→ Current Position:
   │   │   ├─→ Draw blue dot at position (x, y)
   │   │   └─→ Update every 2 seconds
   │   │
   │   ├─→ Movement Path (Breadcrumb Trail):
   │   │   ├─→ Add new position to path array
   │   │   ├─→ Draw green line connecting all positions
   │   │   ├─→ Show entire path you've followed
   │   │   ├─→ Path gets longer as you move
   │   │   └─→ Like a breadcrumb trail on the map
   │   │
   │   ├─→ Zone Information:
   │   │   ├─→ Display: "You are in: Robot/AGV Area"
   │   │   ├─→ Show nearby beacons: "B2 (2.5m), B5 (4.0m)"
   │   │   └─→ Highlight current zone on map
   │   │
   │   ├─→ Path Statistics:
   │   │   ├─→ "Path length: 45.2m"
   │   │   ├─→ "Zones visited: 3"
   │   │   └─→ "Time in current zone: 5m 32s"
   │   │
   │   └─→ Controls:
   │       ├─→ Toggle: Show/Hide path
   │       └─→ Button: Clear path
   │
   └─→ Track Zone Visits:
      ├─→ Detect zone changes
      ├─→ Mark zone entry on movement path
      ├─→ Record: enter_time, exit_time
      └─→ Store in zone_visits collection
```

#### Flow 3: Movement Path Tracking (No Destination - Just Tracking)

**Concept:** In a warehouse/LogiLab, we don't need "navigation to destination". Instead, we track:
- ✅ **Where you are** (current position)
- ✅ **Where you've been** (movement path/history)
- ✅ **Which zones you've visited** (zone tracking)

**No destination needed** - just show your movement through the space!

```
┌─────────────────────────────────────────────────────────────┐
│ INDOOR NAVIGATION: Movement Path Tracking                   │
└─────────────────────────────────────────────────────────────┘

User Action: Navigate to "Indoor Navigation" Tab
   │
   ├─→ Load Map Data:
   │   ├─→ GET /maps/{map_id}
   │   └─→ Display floor plan with beacons
   │
   ├─→ Start Position Tracking:
   │   ├─→ Detect beacons every 2 seconds
   │   ├─→ Calculate position
   │   └─→ Store position in movement path
   │
   ├─→ Display Movement Path (Breadcrumb Trail):
   │   ├─→ Blue dot: Your current position
   │   ├─→ Green line: Path you've followed (history)
   │   │   ├─→ Shows all positions you've been to
   │   │   ├─→ Connected line showing your route
   │   │   └─→ Like a breadcrumb trail
   │   │
   │   ├─→ Path Features:
   │   │   ├─→ Line gets longer as you move
   │   │   ├─→ Shows your entire movement history
   │   │   ├─→ Color-coded by time (recent = brighter)
   │   │   └─→ Can toggle: Show/Hide path
   │   │
   │   └─→ Zone Markers:
   │       ├─→ Show which zones you've entered
   │       ├─→ Mark zone entry points on path
   │       └─→ Display zone names along the path
   │
   ├─→ Real-Time Updates (Every 2 seconds):
   │   ├─→ Update current position (blue dot)
   │   ├─→ Add new point to movement path (green line)
   │   ├─→ Update current zone display
   │   ├─→ Check zone changes:
   │   │   ├─→ Entered new zone? → Mark on path
   │   │   └─→ Log zone entry time
   │   │
   │   └─→ Display Info:
   │       ├─→ "You are in: Robot/AGV Area"
   │       ├─→ "Path length: 45.2m"
   │       ├─→ "Zones visited: 3"
   │       └─→ "Time in current zone: 5m 32s"
   │
   ├─→ Path Controls:
   │   ├─→ Toggle: Show/Hide movement path
   │   ├─→ Button: "Clear Path" (start fresh)
   │   ├─→ Button: "Show Full Path" (zoom to show entire path)
   │   └─→ Button: "Reset" (clear and start new path)
   │
   └─→ Path History (Optional):
      ├─→ View path from today's workday
      ├─→ View path from specific time period
      └─→ Show path with timestamps at key points
```

**Key Features:**
- ✅ **Movement Path:** Green line showing where you've walked
- ✅ **Current Position:** Blue dot showing where you are now
- ✅ **Zone Tracking:** Shows which zones you've visited
- ✅ **No Destination:** Just tracking, not navigation
- ✅ **Path History:** Can see your entire movement through the day

---

## 🔗 Integration Points

### How Indoor Navigation Integrates with Current Features

#### 1. Integration with Workday

```
Current Flow:
User starts workday → Activities tracked → Workday ends

Extended Flow:
User starts workday → Activities tracked → Indoor position tracked → Workday ends
                                    │
                                    └─→ Zone visits logged
                                        └─→ Time per zone calculated
```

**Integration:**
- Indoor navigation requires active workday
- Position tracking linked to workday_id
- Zone visits stored with workday association
- Zone time included in workday summary

#### 2. Integration with Analytics

```
Current Analytics:
- Activity timeline
- Buffer time analysis
- Activity statistics

Extended Analytics:
- Activity timeline
- Buffer time analysis
- Activity statistics
- Zone visit history ✨ NEW
- Time per zone ✨ NEW
- Movement patterns ✨ NEW
```

**Integration:**
- Analytics screen shows zone data
- PDF reports include zone information
- Zone visits displayed in timeline
- Zone statistics in summary

#### 3. Integration with GPS Tracking

```
Current: GPS Tracking (Outdoor)
- Tracks location using GPS
- Shows route on map
- Works outdoors

Extended: GPS + Indoor Navigation (User Choice)
- GPS Tracking (Outdoor) ✅
- Indoor Navigation (Indoor) ✨ NEW
- User Selection (Toggle):
  - User chooses: "Outdoor GPS" or "Indoor Navigation"
  - Based on selection:
    - "Outdoor GPS" → Show GPS map (OpenStreetMap)
    - "Indoor Navigation" → Show floor plan map (LogiLab)
  - User can switch anytime
  - No automatic switching - user decides!
```

**Integration:**
- Same Tracking tab with mode selection
- User chooses: "Outdoor GPS" or "Indoor Navigation"
- Based on selection:
  - **Outdoor GPS** → Shows GPS map (OpenStreetMap) with GPS tracking
  - **Indoor Navigation** → Shows floor plan map (LogiLab) with beacon tracking
- User can switch modes anytime
- Each mode tracks independently
- Unified location history (both stored in database)

---

## 📊 Complete Flow Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                    COMPLETE APP FLOW                         │
└─────────────────────────────────────────────────────────────┘

APP LAUNCH
   │
   ├─→ Authentication Check
   │   └─→ Login/Register if needed
   │
   └─→ Main App
       │
       ├─→ ACTIVITY TAB
       │   ├─→ Start Workday
       │   ├─→ Track Activities
       │   │   ├─→ Walking, Waiting, Assembly, etc.
       │   │   ├─→ Auto-switch activities
       │   │   └─→ Capture photos/notices
       │   └─→ End Workday
       │
       ├─→ TRACKING TAB
       │   ├─→ Mode Selection (Toggle):
       │   │   ├─→ "Outdoor GPS" button
       │   │   └─→ "Indoor Navigation" button
       │   │
       │   ├─→ If "Outdoor GPS" Selected:
       │   │   ├─→ Show GPS map (OpenStreetMap)
       │   │   ├─→ Start GPS tracking
       │   │   ├─→ Collect GPS points
       │   │   ├─→ Display route on map
       │   │   └─→ Sync to backend
       │   │
       │   └─→ If "Indoor Navigation" Selected: ✨ NEW
       │       ├─→ Show floor plan map (LogiLab)
       │       ├─→ Detect beacons
       │       ├─→ Calculate position
       │       ├─→ Display current position (blue dot)
       │       ├─→ Show movement path (green line)
       │       └─→ Track zone visits
       │
       ├─→ ANALYTICS TAB
       │   ├─→ View Activity Logs
       │   ├─→ Buffer Time Analysis
       │   ├─→ Statistics
       │   ├─→ Zone Analytics ✨ NEW
       │   └─→ Generate PDF Report
       │
       └─→ SETTINGS TAB
           ├─→ User Profile
           ├─→ App Settings
           └─→ Create Indoor Map ✨ NEW
```

---

## 🎯 Key Differences: Current vs Extended

### Current App

**Features:**
- ✅ Workday management
- ✅ Activity tracking
- ✅ Photo/notice capture
- ✅ GPS tracking (outdoor)
- ✅ Analytics & PDF reports
- ✅ Admin dashboard

**Limitations:**
- ❌ No indoor location tracking
- ❌ No zone-based analytics
- ❌ No indoor navigation

### Extended App (With Indoor Navigation)

**New Features:**
- ✅ Indoor location tracking (beacon-based)
- ✅ Automatic map creation
- ✅ Real-time indoor position
- ✅ Movement path tracking (breadcrumb trail - shows where you've been)
- ✅ Zone visit tracking
- ✅ Time per zone analytics
- ✅ Combined GPS + Indoor tracking
- ❌ No destination navigation (just tracking, not navigating to places)

**Enhanced Features:**
- ✅ Extended analytics (zone data + movement patterns)
- ✅ Enhanced PDF reports (zone info + movement path visualization)
- ✅ Unified location tracking (GPS outdoor + Beacons indoor)
- ✅ Movement history visualization (see your path through the day)

---

## 🔄 Data Flow Summary

### Current Data Flow

```
User Actions
   │
   ├─→ Frontend (React Native)
   │   ├─→ Redux State
   │   └─→ API Services
   │
   └─→ Backend (FastAPI)
       ├─→ MongoDB
       │   ├─→ Users
       │   ├─→ Workdays
       │   ├─→ Activities
       │   ├─→ GPS Points
       │   └─→ Notices
       │
       └─→ Response → Frontend
```

### Extended Data Flow (With Indoor Navigation)

```
User Actions
   │
   ├─→ Frontend (React Native)
   │   ├─→ Redux State
   │   ├─→ API Services
   │   └─→ Beacon Service ✨ NEW
   │
   └─→ Backend (FastAPI)
       ├─→ MongoDB
       │   ├─→ Users
       │   ├─→ Workdays
       │   ├─→ Activities
       │   ├─→ GPS Points
       │   ├─→ Notices
       │   ├─→ Maps ✨ NEW
       │   ├─→ User Positions ✨ NEW
       │   └─→ Zone Visits ✨ NEW
       │
       └─→ Response → Frontend
```

---

## 📝 Summary

### Current App Flow

1. **Login** → Authenticate user
2. **Start Workday** → Begin tracking
3. **Track Activities** → Log work activities
4. **Capture Photos** → Document work
5. **GPS Tracking** → Track outdoor movement
6. **View Analytics** → See reports
7. **Generate PDF** → Export reports (with movement path/spaghetti diagram)
8. **End Workday** → Finish tracking

### Indoor Navigation Extension

**New Tab:** Indoor Navigation
- **Map Creation** (one-time): Walk through lab → Auto-generate map
- **Real-Time Position Tracking** (daily): See your current position on floor plan
- **Movement Path Tracking**: See the path you've followed (breadcrumb trail - green line)
- **Zone Tracking**: Track time spent in each area
- **No Destination Navigation**: Just tracking where you are and where you've been

**Key Concept:**
- ✅ **Show where you are** → Blue dot on map
- ✅ **Show where you've been** → Green line (breadcrumb trail)
- ✅ **Track zones visited** → Zone analytics
- ❌ **No "go to destination"** → Just movement tracking

**Visual Display:**
```
Floor Plan Map:
├─→ Blue dot: Your current position (updates every 2 seconds)
├─→ Green line: Path you've followed (breadcrumb trail)
├─→ Beacon pins: 10 beacons on map
└─→ Zone highlights: Current zone highlighted
```

**Integration:**
- Works alongside existing features
- Enhances analytics with zone data + movement patterns
- Complements GPS tracking (indoor vs outdoor)
- Movement path shown in Analytics and PDF reports
- No changes to existing workday/activity flows

---

**The indoor navigation feature extends the app without disrupting existing functionality, providing indoor location tracking and movement path visualization for the LogiLab environment.**

