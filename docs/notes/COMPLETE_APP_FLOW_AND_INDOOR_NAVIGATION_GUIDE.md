# 📱 TimeTracker App - Complete Flow & Indoor Navigation Guide

**Comprehensive Documentation: App Flow, Beacons, Zones, Mapping & PDF Reports**

---

## 📋 Table of Contents

### Part 1: Current App Flow
1. [App Flow Overview](#part-1-app-flow-overview)
2. [Detailed User Journey](#detailed-user-journey)
3. [Feature Flows](#feature-flows)

### Part 2: Indoor Navigation Extension
4. [Indoor Navigation Overview](#part-2-indoor-navigation-extension)
5. [Beacon Requirements](#beacon-requirements)
6. [Zone and Beacon Mapping](#zone-and-beacon-mapping)
7. [Movement Path Tracking](#movement-path-tracking)

### Part 3: PDF Reports & Analytics
8. [Spaghetti Diagram in PDF](#spaghetti-diagram-in-pdf-reports)
9. [Integration Points](#integration-points)

---

# Part 1: App Flow Overview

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
   - GPS Location Tracking (Outdoor)
   - Indoor Navigation (Indoor) ✨ NEW
   - Map Display
   - Route Visualization

3. **Analytics Tab** → `AnalyticsScreen.tsx`
   - View Activity Logs
   - Buffer Time Analysis
   - Generate PDF Reports
   - Zone Analytics ✨ NEW

4. **Settings Tab** → `SettingsScreen.tsx`
   - User Profile
   - App Settings
   - Create Indoor Map ✨ NEW
   - Edit Indoor Map ✨ NEW (draw zones manually)
   - Edit Indoor Map ✨ NEW (draw zones manually)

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
   ├─→ Optional: Select Indoor Map (if using indoor navigation):
   │   ├─→ Check: Does user have maps?
   │   │   ├─→ YES → Show map selection dialog
   │   │   │   ├─→ List available maps
   │   │   │   ├─→ User selects map (or "None" for GPS only)
   │   │   │   └─→ Store selected map_id
   │   │   │
   │   │   └─→ NO → Skip (use GPS only)
   │   │
   │   └─→ Note: Map selection is optional, can change later
   │
   ├─→ Get current timestamp (milliseconds)
   │
   ├─→ Call API: POST /workday/start
   │   ├─→ Request: { 
   │   │     start_ts: timestamp,
   │   │     map_id: selected_map_id (optional)  // ✨ NEW
   │   │   }
   │   └─→ Response: { workday: { id, start_ts, status: "active", map_id } }
   │
   ├─→ Update Redux State:
   │   ├─→ Set currentWorkday
   │   ├─→ Set isWorkdayActive = true
   │   ├─→ Set selectedMapId (if selected)
   │   └─→ Store workdayId
   │
   ├─→ Start Real-time Timer:
   │   ├─→ Calculate: duration = current_time - start_ts
   │   ├─→ Update every second
   │   └─→ Display: "Workday: 08:15:32"
   │
   └─→ Enable Activity Buttons ✅
```

**Map Selection During Workday:**
```
If user wants to change map during workday:
   │
   ├─→ User goes to Settings → "Select Map"
   │
   ├─→ Show map selection dialog
   │
   ├─→ User selects new map
   │
   ├─→ Update workday: PUT /workday/{id}
   │   └─→ Request: { map_id: new_map_id }
   │
   └─→ Continue tracking with new map
      ├─→ Previous positions remain linked to old map
      └─→ New positions use new map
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

---

### Phase 7: Analytics & Reporting Flow

**Why We Generate PDF Reports:**

PDF reports serve multiple important purposes:

1. **Documentation & Record Keeping:**
   - Permanent record of workday activities
   - Can be saved, printed, or shared
   - Useful for compliance and auditing
   - Historical data that doesn't depend on app availability

2. **Analysis & Review:**
   - Visual representation of work patterns
   - Easy to review activity distribution (pie charts, bar charts)
   - Buffer time analysis for efficiency improvements
   - Movement patterns (spaghetti diagram) for process optimization

3. **Sharing & Communication:**
   - Share with supervisors/managers
   - Email reports to stakeholders
   - Upload to Google Drive for team access
   - Print for physical records

4. **Research & Academic Use:**
   - Data for logistics research
   - Time-motion studies
   - Process improvement analysis
   - Academic documentation (thesis, papers)

5. **Complete Picture:**
   - Combines all data in one document:
     * Activity timeline
     * Movement path (spaghetti diagram)
     * Zone visits
     * Photos and notices
     * Statistics and analytics
   - Everything in one place for comprehensive analysis

6. **Offline Access:**
   - PDF works without internet
   - Can be viewed on any device
   - No app required to view
   - Permanent format (won't change)

**PDF Reports Include:**
- Workday summary (start/end times, duration)
- Activity timeline with durations
- Movement path analysis (spaghetti diagram) ✨ NEW
- Zone visit statistics ✨ NEW
- Charts (pie chart, bar chart, timeline)
- Buffer time analysis
- Photos and notices
- Statistical analysis (mean, median, mode, etc.)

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

# Part 2: Indoor Navigation Extension

## 🗺️ Indoor Navigation Overview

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

**New Tab:** Indoor Navigation
- **Map Creation** (anytime): "Create New Map" button → Walk through room → Auto-generate map ✨ NEW
- **Real-Time Position Tracking** (daily): See your current position on floor plan
- **Movement Path Tracking**: See the path you've followed (breadcrumb trail - green line)
- **Zone Tracking**: Track time spent in each area
- **No Destination Navigation**: Just tracking where you are and where you've been

---

## 📡 Beacon + WiFi Hybrid System

### Overview

**Hybrid Approach:** We use **Beacons (Primary)** + **WiFi (Backup)** for reliable indoor positioning.

**Why Hybrid?**
- ✅ **Beacons:** Accurate positioning (±1-2 meters)
- ✅ **WiFi:** Backup when beacons fail or weak signal
- ✅ **Reliability:** Always have positioning method
- ✅ **Coverage:** No dead zones

### System Architecture

```
Positioning System:
├─→ Primary: Beacons (Bluetooth Low Energy)
│   ├─→ 10 beacons in LogiLab
│   ├─→ Accurate: ±1-2 meters
│   └─→ Real-time: Every 2 seconds
│
└─→ Backup: WiFi Fingerprinting
    ├─→ Uses existing WiFi access points
    ├─→ Less accurate: ±3-5 meters
    └─→ Used when beacons unavailable
```

### Positioning Logic

```
1. Try Beacons First:
   ├─→ Scan for beacons
   ├─→ Get 3+ strong signals? → Use beacons ✅
   └─→ Less than 3 signals? → Try WiFi

2. Fallback to WiFi:
   ├─→ Scan WiFi access points
   ├─→ Match to fingerprint database
   └─→ Calculate position from WiFi

3. Combine (if both available):
   ├─→ Weighted average
   ├─→ Beacons: 70% weight (more accurate)
   └─→ WiFi: 30% weight (backup)
```

---

## 📡 Beacon Requirements

### What are Beacons?

**Beacons** are small Bluetooth devices that broadcast signals. Your phone detects these signals to determine your position indoors.

**Your Setup:**
- 10 beacons placed in LogiLab
- Each beacon has unique ID: "010", "011", "012", etc.
- Beacons broadcast: UUID, Major, Minor
- Phone detects signal strength (RSSI) to calculate distance

### Beacon Data Structure

```typescript
interface Beacon {
  beacon_id: string;              // "010", "011", etc.
  uuid: string;                  // "B9407F30-..."
  major: number;                 // 12345
  minor: number;                 // 1, 2, 3, etc.
  name: string;                  // "Lab Entrance"
  position: Position;             // { x: 0, y: 0 } (calculated)
  zone_id: string;               // "zone_1" (assigned zone)
  zone_name: string;             // "Lab Entrance"
  is_active: boolean;
}
```

### How Beacons Work

```
1. Beacon broadcasts signal:
   ├─→ UUID: "B9407F30-..."
   ├─→ Major: 12345
   └─→ Minor: 1

2. Phone detects signal:
   ├─→ Signal strength (RSSI): -65 dBm
   ├─→ Calculate distance: 2.5 meters
   └─→ Identify beacon: "010"

3. Multiple beacons detected:
   ├─→ B2: -65 dBm (2.5m away)
   ├─→ B5: -70 dBm (5.0m away)
   └─→ B8: -80 dBm (10.0m away)

4. Calculate position:
   └─→ Trilateration: Use 3+ beacons → Calculate (x, y) position
```

---

## 🗺️ Zone and Beacon Mapping

### How Zones are Marked

**Two Methods:**

#### Method 1: Automatic (Recommended)

During map creation:
1. User walks through LogiLab
2. App records positions with beacon signals
3. Backend analyzes position clusters
4. Automatically creates zones:
   - Cluster 1: Positions near B2, B5, B8 → "Robot/AGV Area"
   - Cluster 2: Positions near B3, B9 → "Storage Area"
   - Cluster 3: Positions near B4 → "Workstation"
5. Zones created with boundaries (polygons)



### How Beacons Relate to Zones

**Three Ways:**

3. **Real-time Detection:**
   - User near B2 → Check B2.zone_id → User is in that zone
   - Example: User near B2 → B2.zone_id = "zone_2" → "Robot/AGV Area"

### Zone Detection Logic

```
Every 2 seconds:
1. App detects beacons:
   ├─→ B2: -65 dBm (strong, close)
   ├─→ B5: -70 dBm (medium)
   └─→ B8: -80 dBm (weak, far)

2. App checks beacon assignments:
   ├─→ B2.zone_id = "zone_2" → "Robot/AGV Area"
   ├─→ B5.zone_id = "zone_2" → "Robot/AGV Area"
   └─→ B8.zone_id = "zone_2" → "Robot/AGV Area"

3. All strong signals from same zone:
   └─→ User is in "Robot/AGV Area" ✅

4. Display on screen:
   └─→ "You are in: Robot/AGV Area"
```

### Recommended Setup for Your 10 Beacons

| Beacon | Zone Name | Zone ID | Assignment Method |
|--------|-----------|---------|-------------------|
| B1 (010) | Lab Entrance | zone_1 | Position-based |
| B2 (011) | Robot/AGV Area | zone_2 | Position-based |
| B3 (012) | Shelving/Storage | zone_3 | Position-based |
| B4 (013) | Workstation | zone_4 | Position-based |
| B5 (014) | Conveyor Belt | zone_2 | Same as B2 (large zone) |
| B6 (015) | Presentation Area | zone_5 | Position-based |
| B7 (016) | Tool Storage | zone_6 | Position-based |
| B8 (017) | Testing Track | zone_2 | Same as B2 (large zone) |
| B9 (018) | Storage Bins | zone_3 | Same as B3 (storage zone) |
| B10 (019) | Outer Inventory | zone_7 | Position-based |

**Result:**
- 7 distinct zones
- Some zones have multiple beacons (better coverage)
- Each beacon knows its zone

---

## 🚶 Movement Path Tracking

### Concept

In a warehouse/LogiLab, we don't need "navigation to destination". Instead, we track:
- ✅ **Where you are** (current position)
- ✅ **Where you've been** (movement path/history)
- ✅ **Which zones you've visited** (zone tracking)

**No destination needed** - just show your movement through the space!

### Flow: Movement Path Tracking

```
┌─────────────────────────────────────────────────────────────┐
│ INDOOR NAVIGATION: Movement Path Tracking                   │
└─────────────────────────────────────────────────────────────┘

User Action: Navigate to "Indoor Navigation" Tab
   │
   ├─→ Check: Does workday have map_id?
   │   ├─→ NO → Show map selection dialog
   │   └─→ YES → Load Map Data:
   │       ├─→ GET /maps/{map_id}
   │       └─→ Display floor plan with beacons
   │
   ├─→ "Create New Map" Button (Always Available):
   │   ├─→ User clicks "Create New Map"
   │   ├─→ Navigate to MapCreationScreen
   │   ├─→ User walks through room
   │   ├─→ Map created: POST /maps/create
   │   ├─→ Auto-select new map for workday
   │   └─→ Return to Indoor Navigation with new map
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
   
   └─→ Room Change Detection (NEW): ✨
      ├─→ App detects different beacons/WiFi
      ├─→ Shows dialog: "You seem to be in a different room"
      ├─→ Options:
      │   ├─→ "Select Different Map" (choose existing map)
      │   ├─→ "Create New Map" (create map for new room)
      │   ├─→ "Update Current Map" (edit current map)
      │   └─→ "Continue with Current Map" (ignore)
      └─→ User's choice determines next action
```

**Key Features:**
- ✅ **Movement Path:** Green line showing where you've walked
- ✅ **Current Position:** Blue dot showing where you are now
- ✅ **Zone Tracking:** Shows which zones you've visited
- ✅ **No Destination:** Just tracking, not navigation
- ✅ **Path History:** Can see your entire movement through the day

**Visual Display:**
```
Floor Plan Map:
├─→ Blue dot: Your current position (updates every 2 seconds)
├─→ Green line: Path you've followed (breadcrumb trail)
├─→ Beacon pins: 10 beacons on map
└─→ Zone highlights: Current zone highlighted
```

---

# Part 3: PDF Reports & Analytics

## 📊 Spaghetti Diagram in PDF Reports

### What is a Spaghetti Diagram?

A **spaghetti diagram** shows the complete path/journey a person followed through a space. In warehouse/logistics:
- **Visual representation** of movement patterns
- **Shows efficiency** (or inefficiency) of routes
- **Identifies backtracking** and unnecessary movement
- **Analyzes workflow** and process flow

### What it Shows in PDF

**Visual Elements:**
1. Floor plan image (background)
2. Green line (movement path - the "spaghetti")
3. Blue dot (start position)
4. Red dot (end position)
5. Yellow markers (zone entry points)
6. Beacon pins (10 beacons on map)
7. Zone boundaries (colored areas)

**Statistics Included:**
- Total path length (meters traveled)
- Zones visited (count)
- Position points (total points recorded)
- Average speed (m/s)
- Zone visit summary (time per zone)

### Visual Example

```
┌─────────────────────────────────────────┐
│  Movement Path Analysis                 │
│  (Spaghetti Diagram)                    │
├─────────────────────────────────────────┤
│                                         │
│  [Floor Plan Image]                     │
│                                         │
│  📍 B1  📍 B2  📍 B3                   │
│                                         │
│  🟢 START                               │
│    │                                    │
│    │  ────┐                             │
│    └──┐   │                             │
│       │   └───┐                         │
│       │       │                          │
│       └───────┴───┐                      │
│                   │                      │
│                   🔴 END                  │
│                                         │
│  📍 B4  📍 B5  📍 B6                   │
│                                         │
│  Path Statistics:                       │
│  • Total Distance: 45.2m                │
│  • Zones Visited: 5                     │
│  • Average Speed: 0.8 m/s                │
└─────────────────────────────────────────┘
```

### Where in PDF Report

**PDF Report Structure:**
```
├─→ Workday Summary
├─→ Activity Timeline
├─→ Movement Path Analysis (Spaghetti Diagram) ✨ NEW
│   ├─→ Spaghetti diagram visualization
│   ├─→ Path statistics
│   └─→ Zone visit summary
├─→ Charts (Pie, Bar, etc.)
├─→ Buffer Time Analysis
└─→ Photos & Notices
```

**Why this location?**
- After timeline (shows what happened)
- Before charts (visual context)
- Complements activity data
- Shows spatial context

### Benefits

1. **Visual Analytics:** See movement patterns at a glance
2. **Process Improvement:** Identify inefficiencies and optimize routes
3. **Complete Picture:** Combines activity data (what) with location data (where)
4. **Research Value:** Movement data for logistics research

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
- PDF reports include zone information + spaghetti diagram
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

**Integration:**
- Works alongside existing features
- Enhances analytics with zone data + movement patterns
- Complements GPS tracking (indoor vs outdoor)
- Movement path shown in Analytics and PDF reports
- No changes to existing workday/activity flows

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

**The indoor navigation feature extends the app without disrupting existing functionality, providing indoor location tracking and movement path visualization for the LogiLab environment.** 🎉

---

# Part 4: Complete Technical Specifications

## 🔧 Backend API Specifications

### Authentication

**All endpoints require JWT authentication:**
- Header: `Authorization: Bearer {access_token}`
- Token obtained from: `POST /auth/login` or `POST /auth/refresh`
- Unauthorized requests return: `401 Unauthorized`

---

### 1. Map Management APIs

#### 1.1 Create Map (POST /maps/create)

**Purpose:** Create a new map from fingerprinting data (beacons + WiFi)

**Important Notes:**
- ✅ **No workday required** - Map creation is independent
- ✅ **No authentication required** - Can create maps anytime (but recommended to link to user)
- ✅ **One-time setup** - Create once, use for all future workdays
- ✅ **Can create multiple maps** - User can have different floor plans

**Request:**
```json
{
  "name": "LogiLab Floor Plan",
  "description": "Main logistics lab",
  "width": 15.0,
  "height": 12.0,
  "floor_plan_image_url": "https://...",  // Optional: Upload floor plan image first
  "fingerprint_points": [
    {
      "position": { "x": 2.0, "y": 3.0 },
      "beacon_signals": {
        "010": -60,  // beacon_id -> RSSI (dBm)
        "011": -70,
        "012": -80
      },
      "wifi_signals": {  // Optional: WiFi fingerprinting data
        "SSID1": -45,  // WiFi SSID -> RSSI (dBm)
        "SSID2": -55,
        "SSID3": -65
      },
      "timestamp": 1705320000000
    }
    // ... more fingerprint points (minimum 20-30 recommended)
  ],
  "beacon_configs": [
    {
      "beacon_id": "010",
      "uuid": "B9407F30-F5F8-466E-AFF9-25557B621B60",
      "major": 12345,
      "minor": 1,
      "name": "Lab Entrance"
    }
    // ... all 10 beacons
  ],
  "wifi_access_points": [  // Optional: WiFi APs for fingerprinting
    {
      "ssid": "LogiLab-WiFi-1",
      "bssid": "00:11:22:33:44:55",
      "frequency": 2412
    }
  ]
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
      "description": "Main logistics lab",
      "created_by": "user_123",
      "created_at": "2025-01-18T10:00:00Z",
      "updated_at": "2025-01-18T10:00:00Z",
      "width": 15.0,
      "height": 12.0,
      "scale": 1.0,
      "floor_plan_image_url": "https://...",
      "beacons": [
        {
          "beacon_id": "010",
          "uuid": "B9407F30-F5F8-466E-AFF9-25557B621B60",
          "major": 12345,
          "minor": 1,
          "name": "Lab Entrance",
          "position": { "x": 0.0, "y": 0.0 },
          "zone_id": "zone_1",
          "zone_name": "Lab Entrance",
          "is_active": true
        }
        // ... all 10 beacons with calculated positions
      ],
      "zones": [
        {
          "id": "zone_1",
          "name": "Lab Entrance",
          "polygon": [
            { "x": 0, "y": 0 },
            { "x": 3, "y": 0 },
            { "x": 3, "y": 3 },
            { "x": 0, "y": 3 }
          ],
          "color": "#FF5733",
          "beacon_ids": ["010"]
        }
        // ... all auto-generated zones
      ],
      "wifi_access_points": [  // If WiFi fingerprinting used
        {
          "ssid": "LogiLab-WiFi-1",
          "bssid": "00:11:22:33:44:55",
          "frequency": 2412,
          "positions": [  // Positions where this AP was detected
            { "x": 2.0, "y": 3.0 },
            { "x": 2.5, "y": 3.2 }
          ]
        }
      ]
    }
  }
}
```

**Response (Error - 400 Bad Request):**
```json
{
  "success": false,
  "message": "Validation error",
  "errors": {
    "fingerprint_points": "Minimum 20 fingerprint points required",
    "beacon_configs": "At least 3 beacon configurations required"
  }
}
```

**Response (Error - 401 Unauthorized):**
```json
{
  "success": false,
  "message": "Unauthorized",
  "error": "Invalid or expired token"
}
```

**Backend Requirements:**
1. Validate fingerprint points (minimum 20)
2. Calculate beacon positions using trilateration
3. Auto-generate zones from position clusters
4. Assign beacons to zones based on position
5. Store WiFi fingerprints if provided
6. Return complete map data with calculated positions

---

#### 1.2 Get All Maps (GET /maps)

**Purpose:** Get all maps created by the current user

**Request:**
- Headers: `Authorization: Bearer {token}`
- Query params: None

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
        "created_at": "2025-01-18T10:00:00Z",
        "updated_at": "2025-01-18T10:00:00Z",
        "beacon_count": 10,
        "zone_count": 7,
        "is_active": true
      }
    ],
    "total": 1
  }
}
```

**Backend Requirements:**
1. Filter maps by `created_by = current_user_id`
2. Return summary data only (not full map)
3. Sort by `created_at` descending

---

#### 1.3 Get Map Details (GET /maps/{map_id})

**Purpose:** Get complete map data including beacons, zones, and WiFi APs

**Request:**
- Headers: `Authorization: Bearer {token}`
- Path params: `map_id` (string)

**Response (Success - 200 OK):**
```json
{
  "success": true,
  "data": {
    "map": {
      "map_id": "map_507f1f77bcf86cd799439011",
      "name": "LogiLab Floor Plan",
      "description": "Main logistics lab",
      "created_by": "user_123",
      "created_at": "2025-01-18T10:00:00Z",
      "updated_at": "2025-01-18T10:00:00Z",
      "width": 15.0,
      "height": 12.0,
      "scale": 1.0,
      "floor_plan_image_url": "https://...",
      "beacons": [
        {
          "beacon_id": "010",
          "uuid": "B9407F30-F5F8-466E-AFF9-25557B621B60",
          "major": 12345,
          "minor": 1,
          "name": "Lab Entrance",
          "position": { "x": 0.0, "y": 0.0 },
          "zone_id": "zone_1",
          "zone_name": "Lab Entrance",
          "is_active": true
        }
        // ... all beacons
      ],
      "zones": [
        {
          "id": "zone_1",
          "name": "Lab Entrance",
          "polygon": [
            { "x": 0, "y": 0 },
            { "x": 3, "y": 0 },
            { "x": 3, "y": 3 },
            { "x": 0, "y": 3 }
          ],
          "color": "#FF5733",
          "beacon_ids": ["010"],
          "center": { "x": 1.5, "y": 1.5 }
        }
        // ... all zones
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

**Response (Error - 404 Not Found):**
```json
{
  "success": false,
  "message": "Map not found",
  "error": "Map with ID map_507f1f77bcf86cd799439011 does not exist"
}
```

**Response (Error - 403 Forbidden):**
```json
{
  "success": false,
  "message": "Access denied",
  "error": "You don't have permission to access this map"
}
```

**Backend Requirements:**
1. Verify map exists
2. Check user has access (created_by or shared)
3. Return complete map data
4. Include all beacons, zones, and WiFi APs

---

#### 1.4 Update Map (PUT /maps/{map_id})

**Purpose:** Update map details (name, description, zones, etc.) with manual zone drawing

**Important Notes:**
- ✅ **Can update anytime** - No workday required
- ✅ **Manual zone editing** - User can draw/edit zones on floor plan
- ✅ **Version tracking** - Increment version when map structure changes
- ✅ **Existing positions preserved** - Old positions remain linked to old map version

**Request:**
```json
{
  "name": "Updated LogiLab Floor Plan",  // Optional
  "description": "Updated description",  // Optional
  "zones": [  // Optional: Update/create zones manually
    {
      "id": "zone_1",  // Existing zone ID (for update) or omit for new zone
      "name": "Updated Zone Name",
      "polygon": [
        { "x": 0, "y": 0 },
        { "x": 4, "y": 0 },
        { "x": 4, "y": 4 },
        { "x": 0, "y": 4 }
      ],
      "color": "#FF5733",
      "beacon_ids": ["010", "011"]  // Optional: Assign beacons to zone
    },
    {
      // New zone (no id field)
      "name": "New Zone",
      "polygon": [
        { "x": 5, "y": 5 },
        { "x": 8, "y": 5 },
        { "x": 8, "y": 8 },
        { "x": 5, "y": 8 }
      ],
      "color": "#33FF57"
    }
  ],
  "delete_zone_ids": ["zone_5"]  // Optional: Zones to delete
}
```

**Response (Success - 200 OK):**
```json
{
  "success": true,
  "message": "Map updated successfully",
  "data": {
    "map": { 
      /* updated map data */
      "version": 2,  // Incremented version
      "zones": [
        {
          "id": "zone_1",
          "name": "Updated Zone Name",
          "polygon": [
            { "x": 0, "y": 0 },
            { "x": 4, "y": 0 },
            { "x": 4, "y": 4 },
            { "x": 0, "y": 4 }
          ],
          "color": "#FF5733",
          "beacon_ids": ["010", "011"]
        },
        {
          "id": "zone_8",  // Auto-generated ID for new zone
          "name": "New Zone",
          "polygon": [
            { "x": 5, "y": 5 },
            { "x": 8, "y": 5 },
            { "x": 8, "y": 8 },
            { "x": 5, "y": 8 }
          ],
          "color": "#33FF57",
          "beacon_ids": []  // Auto-assigned based on position
        }
      ]
    }
  }
}
```

**Backend Requirements:**
1. Validate user owns the map
2. **Zone Updates:**
   - If zone has `id`: Update existing zone
   - If zone has no `id`: Create new zone (auto-generate ID)
   - If zone in `delete_zone_ids`: Delete zone
3. **Beacon Assignment:**
   - If `beacon_ids` provided: Assign beacons to zone
   - If not provided: Auto-assign beacons based on position (beacon inside polygon)
4. Increment `version` field when structure changes (zones, beacons)
5. Update `updated_at` timestamp
6. Return updated map data
7. **Note:** Existing positions remain linked to old map version

---

#### 1.5 Delete Map (DELETE /maps/{map_id})

**Purpose:** Delete a map and all associated data

**Request:**
- Headers: `Authorization: Bearer {token}`
- Path params: `map_id`

**Response (Success - 200 OK):**
```json
{
  "success": true,
  "message": "Map deleted successfully"
}
```

**Backend Requirements:**
1. Verify user owns the map
2. Delete map and all related data:
   - Map document
   - User positions (optional: keep for history)
   - Zone visits (optional: keep for history)
3. Return success message

---

### 1.6 Update Workday Map (PUT /workday/{workday_id})

**Purpose:** Update workday's map_id (select or change map during workday)

**Request:**
```json
{
  "map_id": "map_507f1f77bcf86cd799439011"  // Optional: null to remove map
}
```

**Response (Success - 200 OK):**
```json
{
  "success": true,
  "message": "Workday updated successfully",
  "data": {
    "workday": {
      "id": "workday_507f1f77bcf86cd799439012",
      "map_id": "map_507f1f77bcf86cd799439011",
      "start_ts": 1705320000000,
      "status": "active"
    }
  }
}
```

**Response (Error - 404 Not Found):**
```json
{
  "success": false,
  "message": "Workday not found",
  "error": "Workday with ID workday_507f1f77bcf86cd799439012 does not exist"
}
```

**Response (Error - 400 Bad Request):**
```json
{
  "success": false,
  "message": "Invalid map",
  "error": "Map with ID map_507f1f77bcf86cd799439011 does not exist or you don't have access"
}
```

**Backend Requirements:**
1. Verify workday exists and belongs to user
2. If `map_id` provided:
   - Verify map exists and user has access
   - Update `workday.map_id = map_id`
3. If `map_id` is null:
   - Remove map from workday: `workday.map_id = null`
4. Update `workday.updated_at` timestamp
5. Return updated workday data

**Note:** This endpoint can be called anytime during active workday to change the map.

---

### 2. Position Tracking APIs

#### 2.1 Record Position (POST /indoor-navigation/position)

**Purpose:** Record current user position from beacon/WiFi readings

**Request:**
```json
{
  "map_id": "map_507f1f77bcf86cd799439011",
  "workday_id": "workday_507f1f77bcf86cd799439012",
  "beacon_readings": [
    {
      "beacon_id": "010",
      "uuid": "B9407F30-F5F8-466E-AFF9-25557B621B60",
      "major": 12345,
      "minor": 1,
      "rssi": -65,  // Signal strength in dBm
      "distance": 2.5,  // Estimated distance in meters (calculated by frontend)
      "timestamp": 1705320000000
    },
    {
      "beacon_id": "011",
      "uuid": "B9407F30-F5F8-466E-AFF9-25557B621B60",
      "major": 12345,
      "minor": 2,
      "rssi": -70,
      "distance": 5.0,
      "timestamp": 1705320000000
    }
    // ... more beacon readings (minimum 3 for trilateration)
  ],
  "wifi_readings": [  // Optional: WiFi signals for backup/improvement
    {
      "ssid": "LogiLab-WiFi-1",
      "bssid": "00:11:22:33:44:55",
      "rssi": -45,
      "frequency": 2412,
      "timestamp": 1705320000000
    }
  ],
  "positioning_method": "beacon",  // "beacon", "wifi", or "hybrid"
  "timestamp": 1705320000000,
  "device_info": {  // Optional: For analytics
    "platform": "android",
    "model": "Samsung Galaxy S21",
    "os_version": "13"
  }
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
      "accuracy": 1.5,  // Estimated accuracy in meters
      "timestamp": 1705320000000
    },
    "zone": {
      "zone_id": "zone_2",
      "zone_name": "Robot/AGV Area"
    },
    "positioning_method": "beacon",  // Which method was used
    "beacons_used": 3,  // Number of beacons used for calculation
    "wifi_used": false  // Whether WiFi was used
  }
}
```

**Response (Error - 400 Bad Request):**
```json
{
  "success": false,
  "message": "Insufficient data for positioning",
  "error": "Minimum 3 beacon readings or WiFi signals required"
}
```

**Backend Requirements:**
1. Validate `map_id` exists and user has access
2. Validate `workday_id` exists and belongs to user
3. Calculate position using:
   - **Primary:** Trilateration from beacons (if 3+ beacons)
   - **Fallback:** WiFi fingerprinting (if beacons insufficient)
   - **Hybrid:** Weighted average (if both available)
4. Detect current zone (point-in-polygon or beacon-based)
5. Store position in `user_positions` collection
6. Check for zone changes and log zone visits
7. Return calculated position and zone

**Position Calculation Algorithm:**
```python
def calculate_position(beacon_readings, wifi_readings, map_data):
    # Try beacons first
    if len(beacon_readings) >= 3:
        position = trilateration(beacon_readings, map_data.beacons)
        accuracy = calculate_accuracy(beacon_readings)
        method = "beacon"
    # Fallback to WiFi
    elif len(wifi_readings) >= 3:
        position = wifi_fingerprinting(wifi_readings, map_data.wifi_aps)
        accuracy = 3.0  # WiFi less accurate
        method = "wifi"
    # Hybrid (both available)
    elif len(beacon_readings) >= 2 and len(wifi_readings) >= 2:
        beacon_pos = trilateration(beacon_readings, map_data.beacons)
        wifi_pos = wifi_fingerprinting(wifi_readings, map_data.wifi_aps)
        # Weighted average: 70% beacon, 30% WiFi
        position = {
            "x": beacon_pos.x * 0.7 + wifi_pos.x * 0.3,
            "y": beacon_pos.y * 0.7 + wifi_pos.y * 0.3
        }
        accuracy = 2.0
        method = "hybrid"
    else:
        raise ValueError("Insufficient data")
    
    return position, accuracy, method
```

---

#### 2.2 Get Workday Positions (GET /indoor-navigation/positions/workday/{workday_id})

**Purpose:** Get all position points for a workday (for spaghetti diagram)

**Request:**
- Headers: `Authorization: Bearer {token}`
- Path params: `workday_id`
- Query params:
  - `map_id` (optional): Filter by map
  - `from_timestamp` (optional): Start time (milliseconds)
  - `to_timestamp` (optional): End time (milliseconds)

**Response (Success - 200 OK):**
```json
{
  "success": true,
  "data": {
    "positions": [
      {
        "position": { "x": 0.0, "y": 0.0 },
        "timestamp": 1705320000000,
        "zone_id": "zone_1",
        "zone_name": "Lab Entrance",
        "accuracy": 1.5,
        "positioning_method": "beacon"
      },
      {
        "position": { "x": 2.0, "y": 1.0 },
        "timestamp": 1705320002000,
        "zone_id": "zone_1",
        "zone_name": "Lab Entrance",
        "accuracy": 1.2,
        "positioning_method": "beacon"
      }
      // ... all positions for the workday
    ],
    "summary": {
      "total_points": 150,
      "path_length": 45.2,  // Total distance traveled (meters)
      "zones_visited": 5,
      "start_position": { "x": 0.0, "y": 0.0 },
      "end_position": { "x": 8.5, "y": 7.2 },
      "start_time": 1705320000000,
      "end_time": 1705323600000,
      "duration_seconds": 3600
    }
  }
}
```

**Backend Requirements:**
1. Verify `workday_id` belongs to user
2. Query `user_positions` collection filtered by `workday_id`
3. Sort by `timestamp` ascending
4. Calculate path statistics:
   - Total distance (sum of distances between consecutive points)
   - Zones visited (unique zone_ids)
   - Start/end positions and times
5. Return positions array and summary

---

#### 2.3 Get Current Position (GET /indoor-navigation/position/current)

**Purpose:** Get the most recent position for a workday

**Request:**
- Headers: `Authorization: Bearer {token}`
- Query params:
  - `map_id` (required)
  - `workday_id` (required)

**Response (Success - 200 OK):**
```json
{
  "success": true,
  "data": {
    "position": {
      "x": 5.2,
      "y": 3.1,
      "accuracy": 1.5,
      "timestamp": 1705320000000
    },
    "zone": {
      "zone_id": "zone_2",
      "zone_name": "Robot/AGV Area"
    },
    "positioning_method": "beacon"
  }
}
```

**Response (Error - 404 Not Found):**
```json
{
  "success": false,
  "message": "No position found",
  "error": "No position recorded for this workday yet"
}
```

**Backend Requirements:**
1. Get latest position from `user_positions` collection
2. Filter by `map_id` and `workday_id`
3. Sort by `timestamp` descending, limit 1
4. Return position and zone data

---

### 3. Zone Tracking APIs

#### 3.1 Get Zone Visits (GET /indoor-navigation/zones/visits)

**Purpose:** Get zone visit history for analytics

**Request:**
- Headers: `Authorization: Bearer {token}`
- Query params:
  - `workday_id` (optional): Filter by workday
  - `map_id` (optional): Filter by map
  - `date_from` (optional): Start date (ISO 8601)
  - `date_to` (optional): End date (ISO 8601)
  - `zone_id` (optional): Filter by specific zone

**Response (Success - 200 OK):**
```json
{
  "success": true,
  "data": {
    "visits": [
      {
        "zone_id": "zone_1",
        "zone_name": "Lab Entrance",
        "enter_time": "2025-01-18T09:00:00Z",
        "exit_time": "2025-01-18T09:15:00Z",
        "duration_seconds": 900,
        "enter_position": { "x": 0.0, "y": 0.0 },
        "exit_position": { "x": 1.5, "y": 1.2 },
        "workday_id": "workday_507f1f77bcf86cd799439012"
      },
      {
        "zone_id": "zone_2",
        "zone_name": "Robot/AGV Area",
        "enter_time": "2025-01-18T09:15:00Z",
        "exit_time": "2025-01-18T10:00:00Z",
        "duration_seconds": 2700,
        "enter_position": { "x": 2.1, "y": 3.0 },
        "exit_position": { "x": 5.8, "y": 5.9 },
        "workday_id": "workday_507f1f77bcf86cd799439012"
      }
    ],
    "summary": {
      "total_time_seconds": 14400,
      "zones_visited": 5,
      "most_visited_zone": {
        "zone_id": "zone_2",
        "zone_name": "Robot/AGV Area",
        "total_time_seconds": 7200,
        "visit_count": 3
      }
    }
  }
}
```

**Backend Requirements:**
1. Query `zone_visits` collection
2. Apply filters (workday_id, map_id, date range, zone_id)
3. Calculate summary statistics:
   - Total time in all zones
   - Number of unique zones visited
   - Most visited zone (time and count)
4. Return visits array and summary

---

#### 3.2 Get Zone Statistics (GET /indoor-navigation/zones/statistics)

**Purpose:** Get aggregated zone statistics for analytics

**Request:**
- Headers: `Authorization: Bearer {token}`
- Query params:
  - `workday_id` (optional)
  - `map_id` (optional)
  - `date_from` (optional)
  - `date_to` (optional)

**Response (Success - 200 OK):**
```json
{
  "success": true,
  "data": {
    "zone_statistics": [
      {
        "zone_id": "zone_1",
        "zone_name": "Lab Entrance",
        "total_time_seconds": 1800,
        "visit_count": 2,
        "average_duration_seconds": 900,
        "first_visit": "2025-01-18T09:00:00Z",
        "last_visit": "2025-01-18T17:00:00Z"
      }
      // ... statistics for each zone
    ],
    "total_time_seconds": 14400,
    "zones_visited": 5
  }
}
```

**Backend Requirements:**
1. Aggregate zone visits by zone_id
2. Calculate per-zone statistics:
   - Total time spent
   - Visit count
   - Average duration
   - First and last visit times
3. Return statistics array

---

### 4. Database Schema (Backend)

#### 4.1 Maps Collection

**Note:** Maps are created independently, no workday required.

```javascript
{
  _id: ObjectId("..."),
  map_id: "map_507f1f77bcf86cd799439011",
  name: "LogiLab Floor Plan",
  description: "Main logistics lab",
  created_by: ObjectId("user_123"),
  created_at: ISODate("2025-01-18T10:00:00Z"),
  updated_at: ISODate("2025-01-18T10:00:00Z"),
  version: 1,  // Increment when map is updated
  
  // Map dimensions
  width: 15.0,  // meters
  height: 12.0,  // meters
  scale: 1.0,  // 1 unit = 1 meter
  
  // Floor plan image
  floor_plan_image_url: "https://...",
  
  // Beacons
  beacons: [
    {
      beacon_id: "010",
      uuid: "B9407F30-F5F8-466E-AFF9-25557B621B60",
      major: 12345,
      minor: 1,
      name: "Lab Entrance",
      position: { x: 0.0, y: 0.0 },
      zone_id: "zone_1",
      zone_name: "Lab Entrance",
      is_active: true
    }
    // ... all beacons
  ],
  
  // Zones
  zones: [
    {
      id: "zone_1",
      name: "Lab Entrance",
      polygon: [
        { x: 0, y: 0 },
        { x: 3, y: 0 },
        { x: 3, y: 3 },
        { x: 0, y: 3 }
      ],
      color: "#FF5733",
      beacon_ids: ["010"],
      center: { x: 1.5, y: 1.5 }
    }
    // ... all zones
  ],
  
  // WiFi Access Points (for fingerprinting)
  wifi_access_points: [
    {
      ssid: "LogiLab-WiFi-1",
      bssid: "00:11:22:33:44:55",
      frequency: 2412,
      positions: [
        { x: 2.0, y: 3.0 }
      ]
    }
  ],
  
  // Fingerprint points (for calibration/reference)
  fingerprint_points: [
    {
      position: { x: 2.0, y: 3.0 },
      beacon_signals: {
        "010": -60,
        "011": -70
      },
      wifi_signals: {
        "SSID1": -45
      },
      timestamp: ISODate("2025-01-18T10:00:00Z")
    }
  ]
}
```

**Indexes:**
- `created_by`: Index for user's maps
- `map_id`: Unique index

---

#### 4.2 Workdays Collection (Update)

**Note:** Workday schema needs to include `map_id` field.

```javascript
{
  _id: ObjectId("..."),
  workday_id: "workday_507f1f77bcf86cd799439012",
  user_id: ObjectId("user_123"),
  start_ts: 1705320000000,
  end_ts: 1705323600000,
  status: "active",  // "active" or "completed"
  map_id: ObjectId("map_507f1f77bcf86cd799439011"),  // ✨ NEW: Optional, can be null
  // ... other workday fields
}
```

**Backend Requirements:**
- Add `map_id` field to workday schema (optional, can be null)
- Allow updating `map_id` during workday: `PUT /workday/{id} { map_id }`
- When map changes, new positions use new map_id
- Previous positions remain linked to old map_id

---

#### 4.3 User Positions Collection

```javascript
{
  _id: ObjectId("..."),
  user_id: ObjectId("user_123"),
  map_id: ObjectId("map_507f1f77bcf86cd799439011"),  // Map used for this position
  workday_id: ObjectId("workday_507f1f77bcf86cd799439012"),
  
  // Position data
  position: { x: 5.2, y: 3.1 },
  accuracy: 1.5,  // meters
  timestamp: ISODate("2025-01-18T10:00:00Z"),
  
  // Zone information
  zone_id: "zone_2",
  zone_name: "Robot/AGV Area",
  
  // Beacon readings (for reference)
  beacon_readings: [
    {
      beacon_id: "010",
      rssi: -65,
      distance: 2.5
    }
  ],
  
  // WiFi readings (if used)
  wifi_readings: [
    {
      ssid: "LogiLab-WiFi-1",
      bssid: "00:11:22:33:44:55",
      rssi: -45
    }
  ],
  
  // Positioning method used
  positioning_method: "beacon",  // "beacon", "wifi", or "hybrid"
  
  // Device info (optional)
  device_info: {
    platform: "android",
    model: "Samsung Galaxy S21"
  }
}
```

**Indexes:**
- `workday_id`: Index for workday positions
- `map_id`: Index for map positions
- `user_id`: Index for user positions
- `timestamp`: Index for time-based queries
- Compound: `{workday_id: 1, timestamp: 1}` for efficient queries

---

#### 4.3 Zone Visits Collection

```javascript
{
  _id: ObjectId("..."),
  user_id: ObjectId("user_123"),
  map_id: ObjectId("map_507f1f77bcf86cd799439011"),
  workday_id: ObjectId("workday_507f1f77bcf86cd799439012"),
  
  // Zone information
  zone_id: "zone_1",
  zone_name: "Lab Entrance",
  
  // Time tracking
  enter_time: ISODate("2025-01-18T09:00:00Z"),
  exit_time: ISODate("2025-01-18T09:15:00Z"),
  duration_seconds: 900,
  
  // Position data
  enter_position: { x: 0.0, y: 0.0 },
  exit_position: { x: 1.5, y: 1.2 }
}
```

**Indexes:**
- `workday_id`: Index for workday visits
- `zone_id`: Index for zone visits
- `user_id`: Index for user visits
- Compound: `{workday_id: 1, enter_time: 1}` for efficient queries

---

## 📱 Frontend Implementation Requirements

### 1. Services

#### 1.1 BeaconService

**Location:** `src/services/BeaconService/index.ts`

**Responsibilities:**
- Scan for beacons
- Calculate distance from RSSI
- Filter weak signals
- Handle Bluetooth permissions

**Interface:**
```typescript
interface BeaconService {
  // Start scanning for beacons
  startScanning(beaconIds?: string[]): Promise<void>
  
  // Stop scanning
  stopScanning(): Promise<void>
  
  // Get detected beacons with signal strength
  getDetectedBeacons(): Promise<BeaconReading[]>
  
  // Listen for beacon updates
  onBeaconDetected(callback: (beacons: BeaconReading[]) => void): void
  
  // Remove listener
  removeListener(): void
  
  // Check Bluetooth permissions
  checkPermissions(): Promise<boolean>
  
  // Request Bluetooth permissions
  requestPermissions(): Promise<boolean>
}

interface BeaconReading {
  beacon_id: string;  // "010", "011", etc.
  uuid: string;
  major: number;
  minor: number;
  rssi: number;  // Signal strength in dBm
  distance: number;  // Estimated distance in meters
  timestamp: number;
}
```

**Distance Calculation:**
```typescript
function calculateDistance(rssi: number, txPower: number = -59): number {
  // txPower: Signal strength at 1 meter (typically -59 dBm for beacons)
  if (rssi === 0) return -1.0;  // Cannot determine distance
  
  const ratio = (txPower - rssi) / (10 * 2.0);  // n = 2.0 (path loss exponent)
  const distance = Math.pow(10, ratio);
  
  return Math.max(0.1, Math.min(distance, 50.0));  // Clamp between 0.1m and 50m
}
```

---

#### 1.2 WiFiService

**Location:** `src/services/WiFiService/index.ts`

**Responsibilities:**
- Scan for WiFi access points
- Get WiFi signal strength
- Handle WiFi permissions

**Interface:**
```typescript
interface WiFiService {
  // Start scanning for WiFi
  startScanning(): Promise<void>
  
  // Stop scanning
  stopScanning(): Promise<void>
  
  // Get detected WiFi access points
  getDetectedWiFi(): Promise<WiFiReading[]>
  
  // Listen for WiFi updates
  onWiFiDetected(callback: (wifi: WiFiReading[]) => void): void
  
  // Remove listener
  removeListener(): void
  
  // Check location permissions (required for WiFi scanning on Android)
  checkPermissions(): Promise<boolean>
  
  // Request location permissions
  requestPermissions(): Promise<boolean>
}

interface WiFiReading {
  ssid: string;  // Network name
  bssid: string;  // MAC address
  rssi: number;  // Signal strength in dBm
  frequency: number;  // Frequency in MHz
  timestamp: number;
}
```

**Note:** WiFi scanning requires location permissions on Android.

---

#### 1.3 IndoorNavigationService

**Location:** `src/services/IndoorNavigationService/index.ts`

**Responsibilities:**
- Calculate position from beacons/WiFi
- Send position to backend
- Handle positioning logic (beacon → WiFi → hybrid)

**Interface:**
```typescript
interface IndoorNavigationService {
  // Start position tracking
  startTracking(mapId: string, workdayId: string): Promise<void>
  
  // Stop position tracking
  stopTracking(): Promise<void>
  
  // Get current position
  getCurrentPosition(): Promise<Position | null>
  
  // Calculate position from readings
  calculatePosition(
    beaconReadings: BeaconReading[],
    wifiReadings: WiFiReading[],
    mapData: MapData
  ): Promise<Position>
  
  // Send position to backend
  recordPosition(
    mapId: string,
    workdayId: string,
    position: Position,
    beaconReadings: BeaconReading[],
    wifiReadings: WiFiReading[]
  ): Promise<void>
  
  // Get workday positions (for spaghetti diagram)
  getWorkdayPositions(workdayId: string): Promise<MovementPathPoint[]>
  
  // Get zone visits
  getZoneVisits(workdayId?: string, mapId?: string): Promise<ZoneVisit[]>
}

interface Position {
  x: number;  // meters
  y: number;  // meters
  accuracy: number;  // meters
  timestamp: number;
  zone_id?: string;
  zone_name?: string;
  positioning_method: "beacon" | "wifi" | "hybrid";
}

interface MovementPathPoint {
  x: number;
  y: number;
  timestamp: number;
  zone_id?: string;
  zone_name?: string;
  accuracy?: number;
}

interface ZoneVisit {
  zone_id: string;
  zone_name: string;
  enter_time: number;
  exit_time?: number;
  duration_seconds?: number;
}
```

**Positioning Logic:**
```typescript
async function calculatePosition(
  beaconReadings: BeaconReading[],
  wifiReadings: WiFiReading[],
  mapData: MapData
): Promise<Position> {
  // Filter strong signals only
  const strongBeacons = beaconReadings.filter(b => b.rssi > -80);
  const strongWiFi = wifiReadings.filter(w => w.rssi > -80);
  
  // Try beacons first (primary method)
  if (strongBeacons.length >= 3) {
    // Send to backend for trilateration
    const response = await api.post('/indoor-navigation/position', {
      map_id: mapData.map_id,
      beacon_readings: strongBeacons,
      positioning_method: "beacon"
    });
    return response.data.position;
  }
  
  // Fallback to WiFi
  if (strongWiFi.length >= 3) {
    const response = await api.post('/indoor-navigation/position', {
      map_id: mapData.map_id,
      wifi_readings: strongWiFi,
      positioning_method: "wifi"
    });
    return response.data.position;
  }
  
  // Hybrid (both available but insufficient individually)
  if (strongBeacons.length >= 2 && strongWiFi.length >= 2) {
    const response = await api.post('/indoor-navigation/position', {
      map_id: mapData.map_id,
      beacon_readings: strongBeacons,
      wifi_readings: strongWiFi,
      positioning_method: "hybrid"
    });
    return response.data.position;
  }
  
  // Insufficient data
  throw new Error("Insufficient beacon or WiFi signals for positioning");
}
```

---

#### 1.4 MapService

**Location:** `src/services/MapService/index.ts`

**Responsibilities:**
- Create maps
- Get map data
- Update maps
- Edit zones manually

**Interface:**
```typescript
interface MapService {
  // Create new map
  createMap(data: CreateMapRequest): Promise<MapData>
  
  // Get all maps for user
  getMaps(): Promise<MapSummary[]>
  
  // Get map details
  getMap(mapId: string): Promise<MapData>
  
  // Update map (with manual zone editing)
  updateMap(mapId: string, data: UpdateMapRequest): Promise<MapData>
  
  // Delete map
  deleteMap(mapId: string): Promise<void>
}

interface UpdateMapRequest {
  name?: string;
  description?: string;
  zones?: ZoneUpdate[];  // Zones to update/create
  delete_zone_ids?: string[];  // Zone IDs to delete
}

interface ZoneUpdate {
  id?: string;  // If provided: update existing, if not: create new
  name: string;
  polygon: Position[];
  color: string;
  beacon_ids?: string[];  // Optional: manually assign beacons
}

interface CreateMapRequest {
  name: string;
  description?: string;
  width: number;
  height: number;
  floor_plan_image_url?: string;
  fingerprint_points: FingerprintPoint[];
  beacon_configs: BeaconConfig[];
  wifi_access_points?: WiFiAccessPoint[];
}

interface FingerprintPoint {
  position: { x: number; y: number };
  beacon_signals: Record<string, number>;  // beacon_id -> RSSI
  wifi_signals?: Record<string, number>;  // SSID -> RSSI
  timestamp: number;
}

interface BeaconConfig {
  beacon_id: string;
  uuid: string;
  major: number;
  minor: number;
  name: string;
}

interface WiFiAccessPoint {
  ssid: string;
  bssid: string;
  frequency: number;
}

interface MapData {
  map_id: string;
  name: string;
  description?: string;
  created_by: string;
  created_at: string;
  updated_at: string;
  width: number;
  height: number;
  scale: number;
  floor_plan_image_url?: string;
  beacons: Beacon[];
  zones: Zone[];
  wifi_access_points?: WiFiAccessPoint[];
}

interface MapSummary {
  map_id: string;
  name: string;
  description?: string;
  created_at: string;
  updated_at: string;
  beacon_count: number;
  zone_count: number;
  is_active: boolean;
}
```

---

### 2. Redux State

#### 2.1 indoorNavigationSlice

**Location:** `src/store/slices/indoorNavigationSlice.ts`

**State:**
```typescript
interface IndoorNavigationState {
  // Map data
  mapData: MapData | null;
  isMapLoaded: boolean;
  maps: MapSummary[];  // All user's maps
  
  // Current state
  currentPosition: Position | null;
  currentZone: Zone | null;
  nearbyBeacons: BeaconReading[];
  nearbyWiFi: WiFiReading[];  // NEW
  
  // Tracking state
  isTracking: boolean;
  trackingMapId: string | null;
  trackingWorkdayId: string | null;
  
  // Movement path
  movementPath: Position[];
  pathLength: number;  // Total distance in meters
  
  // Zone tracking
  zoneHistory: ZoneVisit[];
  currentZoneStartTime: number | null;
  
  // Mapping mode
  isMapping: boolean;
  mappingPoints: FingerprintPoint[];
  mappingProgress: number;  // 0-100
  
  // Positioning method
  positioningMethod: "beacon" | "wifi" | "hybrid" | null;
  
  // Errors
  error: string | null;
}
```

**Actions:**
```typescript
// Map actions
setMapData(mapData: MapData)
setMaps(maps: MapSummary[])
clearMapData()

// Position actions
setCurrentPosition(position: Position)
addToMovementPath(position: Position)
clearMovementPath()
setPositioningMethod(method: "beacon" | "wifi" | "hybrid")

// Zone actions
setCurrentZone(zone: Zone)
addZoneVisit(visit: ZoneVisit)
clearZoneHistory()

// Tracking actions
startTracking(mapId: string, workdayId: string)
stopTracking()
setIsTracking(isTracking: boolean)

// Mapping actions
startMapping()
stopMapping()
addMappingPoint(point: FingerprintPoint)
setMappingProgress(progress: number)

// Map editing actions
startEditingMap(mapId: string)
setEditingZone(zone: Zone | null)
setDrawingMode(enabled: boolean)
addZonePoint(point: Position)
finishDrawingZone()
updateZone(zoneId: string, zone: Zone)
deleteZone(zoneId: string)
saveMapEdits()

// Error actions
setError(error: string | null)
clearError()
```

---

### 3. Components

#### 3.1 IndoorNavigationScreen

**Location:** `src/screens/IndoorNavigationScreen.tsx`

**Features:**
- Display floor plan map
- Show current position (blue dot)
- Show movement path (green line)
- Show current zone
- Show nearby beacons and WiFi
- Toggle show/hide path
- Clear path button
- **Map selection** (if workday has no map)
- **Create Map button** (create new map for different room) ✨ NEW
- **Room change detection** (detects when user moves to different room) ✨ NEW

**State Management:**
- Uses `indoorNavigationSlice` for state
- Calls `IndoorNavigationService` for API calls
- Uses `BeaconService` and `WiFiService` for scanning

**Map Selection Flow:**
```typescript
useEffect(() => {
  if (!workdayId || !isWorkdayActive) return;
  
  // Check if workday has map_id
  const checkMap = async () => {
    const workday = await getWorkday(workdayId);
    
    if (!workday.map_id) {
      // No map selected - show selection dialog
      showMapSelectionDialog();
    } else {
      // Load map data
      const mapData = await mapService.getMap(workday.map_id);
      dispatch(setMapData(mapData));
    }
  };
  
  checkMap();
}, [workdayId, isWorkdayActive]);
```

**Create Map Button (Always Available):**
```typescript
const IndoorNavigationScreen = () => {
  const [mapData, setMapData] = useState<MapData | null>(null);
  const [showCreateMapButton, setShowCreateMapButton] = useState(true);
  
  // Handle Create Map button press
  const handleCreateMap = () => {
    // Navigate to map creation screen
    navigation.navigate('MapCreation', {
      workdayId: workdayId,
      onMapCreated: async (newMapId: string) => {
        // Auto-select new map for workday
        await updateWorkday(workdayId, { map_id: newMapId });
        
        // Load new map
        const newMapData = await mapService.getMap(newMapId);
        dispatch(setMapData(newMapData));
        setMapData(newMapData);
        
        // Return to indoor navigation
        navigation.navigate('IndoorNavigation');
        
        Alert.alert('Success', 'New map created and selected!');
      }
    });
  };
  
  return (
    <View style={styles.container}>
      {/* Map display */}
      {mapData ? (
        <FloorPlanMap mapData={mapData} />
      ) : (
        <View style={styles.noMapContainer}>
          <Text>No map selected</Text>
          <Button title="Select Map" onPress={showMapSelectionDialog} />
        </View>
      )}
      
      {/* Create Map Button - Always visible */}
      <TouchableOpacity
        style={styles.createMapButton}
        onPress={handleCreateMap}
      >
        <Icon name="map-plus" size={24} color="#FFF" />
        <Text style={styles.createMapButtonText}>Create New Map</Text>
      </TouchableOpacity>
      
      {/* Other controls */}
      <View style={styles.controls}>
        {/* ... other buttons ... */}
      </View>
    </View>
  );
};
```

**UI Layout with Create Map Button:**
```
┌─────────────────────────────────────┐
│  Indoor Navigation Screen            │
├─────────────────────────────────────┤
│  ┌───────────────────────────────┐  │
│  │                               │  │
│  │   [Floor Plan Map]             │  │
│  │                               │  │
│  │   📍 B1  📍 B2  📍 B3         │  │
│  │                               │  │
│  │   ┌─────┐                      │  │
│  │   │Zone1│                      │  │
│  │   └─────┘                      │  │
│  │                               │  │
│  └───────────────────────────────┘  │
│                                      │
│  Controls:                           │
│  [Create New Map] ← Always visible   │
│  [Select Map]                        │
│  [Edit Map]                          │
│  [Toggle Path]                       │
│  [Clear Path]                        │
└─────────────────────────────────────┘
```

**Create Map Flow from Indoor Navigation:**
```
User in Indoor Navigation Screen:
├─→ User clicks "Create New Map" button
│
├─→ Navigate to MapCreationScreen:
│   ├─→ User walks through new room
│   ├─→ Collect fingerprint points
│   ├─→ Finish mapping
│   └─→ POST /maps/create
│
├─→ New map created:
│   ├─→ Auto-select new map for workday
│   ├─→ PUT /workday/{id} { map_id: new_map_id }
│   ├─→ Load new map data
│   └─→ Return to Indoor Navigation
│
└─→ User can now track in new room ✅
```

**Position Update Flow:**
```typescript
useEffect(() => {
  if (!isTracking || !mapData || !workdayId) return;
  
  const interval = setInterval(async () => {
    try {
      // 1. Check if map changed (user might have changed it)
      const workday = await getWorkday(workdayId);
      if (workday.map_id !== mapData.map_id) {
        // Map changed - reload map data
        const newMapData = await mapService.getMap(workday.map_id);
        dispatch(setMapData(newMapData));
        return; // Skip this update, use new map next time
      }
      
      // 2. Scan for beacons
      const beacons = await beaconService.getDetectedBeacons();
      
      // 3. Scan for WiFi (backup)
      const wifi = await wifiService.getDetectedWiFi();
      
      // 4. Calculate position
      const position = await indoorNavService.calculatePosition(
        beacons,
        wifi,
        mapData
      );
      
      // 5. Update Redux state
      dispatch(setCurrentPosition(position));
      dispatch(addToMovementPath(position));
      dispatch(setPositioningMethod(position.positioning_method));
      
      // 6. Send to backend (with current map_id)
      await indoorNavService.recordPosition(
        mapData.map_id,  // Use current map_id
        workdayId,
        position,
        beacons,
        wifi
      );
      
      // 7. Check zone change
      if (position.zone_id !== currentZone?.id) {
        // Zone changed - log visit
        handleZoneChange(position.zone_id, position.zone_name);
      }
    } catch (error) {
      console.error('Position tracking error:', error);
    }
  }, 2000);  // Every 2 seconds
  
  return () => clearInterval(interval);
}, [isTracking, mapData, workdayId]);
```

**Map Change Handler:**
```typescript
const handleMapChange = async (newMapId: string) => {
  try {
    // 1. Update workday with new map_id
    await updateWorkday(workdayId, { map_id: newMapId });
    
    // 2. Load new map data
    const newMapData = await mapService.getMap(newMapId);
    dispatch(setMapData(newMapData));
    
    // 3. Clear current position (new map, new reference)
    dispatch(clearCurrentPosition());
    
    // 4. Optionally: Keep movement path or clear it
    // dispatch(clearMovementPath());  // Or keep it
    
    Alert.alert('Map Changed', 'Now tracking with new map. Previous positions remain linked to old map.');
  } catch (error) {
    console.error('Map change error:', error);
    Alert.alert('Error', 'Failed to change map');
  }
};
```

---

#### 3.2 MapCreationScreen

**Location:** `src/screens/MapCreationScreen.tsx`

**Features:**
- Start/stop mapping mode
- Show progress (points collected)
- Display current beacon/WiFi signals
- Finish mapping → Send to backend

**Mapping Flow:**
```typescript
const handleMapping = async () => {
  setIsMapping(true);
  const points: FingerprintPoint[] = [];
  
  const interval = setInterval(async () => {
    // Collect fingerprint point
    const beacons = await beaconService.getDetectedBeacons();
    const wifi = await wifiService.getDetectedWiFi();
    
    // User should be walking, so we estimate position
    // For mapping, we'll let backend calculate positions
    const point: FingerprintPoint = {
      position: { x: 0, y: 0 },  // Will be calculated by backend
      beacon_signals: beacons.reduce((acc, b) => {
        acc[b.beacon_id] = b.rssi;
        return acc;
      }, {} as Record<string, number>),
      wifi_signals: wifi.reduce((acc, w) => {
        acc[w.ssid] = w.rssi;
        return acc;
      }, {} as Record<string, number>),
      timestamp: Date.now()
    };
    
    points.push(point);
    dispatch(addMappingPoint(point));
    dispatch(setMappingProgress((points.length / 30) * 100));
    
    if (points.length >= 30) {
      clearInterval(interval);
      await finishMapping(points);
    }
  }, 2000);
};

const finishMapping = async (points: FingerprintPoint[]) => {
  try {
    const mapData = await mapService.createMap({
      name: "LogiLab Floor Plan",
      description: "Main logistics lab",
      width: 15.0,
      height: 12.0,
      fingerprint_points: points,
      beacon_configs: BEACON_CONFIGS,  // Your 10 beacons
      wifi_access_points: []  // Optional
    });
    
    dispatch(setMapData(mapData));
    navigation.navigate('IndoorNavigation');
  } catch (error) {
    console.error('Map creation error:', error);
  }
};
```

---

#### 3.3 MapEditScreen (NEW)

**Location:** `src/screens/MapEditScreen.tsx`

**Purpose:** Allow users to manually draw/edit zones on existing maps

**Features:**
- Load existing map
- Display floor plan image
- **Draw/Edit zones manually:**
  - Click to add polygon points
  - Drag points to adjust
  - Delete zones
  - Create new zones
- Assign beacons to zones
- Save changes → Update map

**UI Layout:**
```
┌─────────────────────────────────────┐
│  [Header: Edit Map]                  │
│  [Back] [Save] [Cancel]              │
├─────────────────────────────────────┤
│  ┌───────────────────────────────┐  │
│  │                               │  │
│  │   [Floor Plan Image]           │  │
│  │                               │  │
│  │   📍 B1  📍 B2  📍 B3         │  │
│  │                               │  │
│  │   ┌─────┐                      │  │
│  │   │Zone1│  ← Click to edit    │  │
│  │   └─────┘                      │  │
│  │                               │  │
│  │   [Draw New Zone] button       │  │
│  │                               │  │
│  └───────────────────────────────┘  │
│                                      │
│  Zone List:                          │
│  ☑ Zone 1: Robot/AGV Area           │
│  ☐ Zone 2: Storage Area             │
│  [Edit] [Delete]                    │
│                                      │
│  [Save Changes] [Cancel]            │
└─────────────────────────────────────┘
```

**Zone Drawing Flow:**
```typescript
const MapEditScreen = ({ mapId }: { mapId: string }) => {
  const [mapData, setMapData] = useState<MapData | null>(null);
  const [editingZone, setEditingZone] = useState<Zone | null>(null);
  const [drawingMode, setDrawingMode] = useState(false);
  const [newZonePoints, setNewZonePoints] = useState<Position[]>([]);
  
  // Load map data
  useEffect(() => {
    loadMap();
  }, [mapId]);
  
  const loadMap = async () => {
    const map = await mapService.getMap(mapId);
    setMapData(map);
  };
  
  // Start drawing new zone
  const startDrawingZone = () => {
    setDrawingMode(true);
    setNewZonePoints([]);
  };
  
  // Handle tap on floor plan (add point)
  const handleMapTap = (x: number, y: number) => {
    if (drawingMode) {
      setNewZonePoints([...newZonePoints, { x, y }]);
    }
  };
  
  // Finish drawing zone
  const finishDrawingZone = () => {
    if (newZonePoints.length >= 3) {
      // Close polygon (connect last to first)
      const closedPolygon = [...newZonePoints, newZonePoints[0]];
      
      // Create new zone
      const newZone: Zone = {
        id: `zone_${Date.now()}`,  // Temporary ID
        name: `Zone ${mapData.zones.length + 1}`,
        polygon: closedPolygon,
        color: generateColor(),
        beacon_ids: []  // Will be auto-assigned
      };
      
      // Add to map
      setMapData({
        ...mapData,
        zones: [...mapData.zones, newZone]
      });
      
      // Reset drawing
      setDrawingMode(false);
      setNewZonePoints([]);
    }
  };
  
  // Edit existing zone
  const editZone = (zoneId: string) => {
    const zone = mapData.zones.find(z => z.id === zoneId);
    setEditingZone(zone);
    setDrawingMode(true);
  };
  
  // Delete zone
  const deleteZone = (zoneId: string) => {
    Alert.alert(
      'Delete Zone',
      'Are you sure you want to delete this zone?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            setMapData({
              ...mapData,
              zones: mapData.zones.filter(z => z.id !== zoneId)
            });
          }
        }
      ]
    );
  };
  
  // Save changes
  const saveChanges = async () => {
    try {
      // Separate updated zones and new zones
      const updatedZones = mapData.zones
        .filter(z => z.id && z.id.startsWith('zone_'))  // Existing zones
        .map(z => ({
          id: z.id,
          name: z.name,
          polygon: z.polygon,
          color: z.color,
          beacon_ids: z.beacon_ids
        }));
      
      const newZones = mapData.zones
        .filter(z => !z.id || z.id.startsWith('temp_'))  // New zones
        .map(z => ({
          name: z.name,
          polygon: z.polygon,
          color: z.color
          // No id - backend will create
        }));
      
      const deletedZoneIds = [];  // Track deleted zones
      
      const updatedMap = await mapService.updateMap(mapId, {
        zones: [...updatedZones, ...newZones],
        delete_zone_ids: deletedZoneIds
      });
      
      Alert.alert('Success', 'Map updated successfully');
      navigation.goBack();
    } catch (error) {
      Alert.alert('Error', 'Failed to update map');
    }
  };
  
  return (
    <View>
      {/* Floor plan with zones */}
      <FloorPlanMap
        mapData={mapData}
        editable={true}
        drawingMode={drawingMode}
        onMapTap={handleMapTap}
        onZoneEdit={editZone}
        newZonePoints={newZonePoints}
      />
      
      {/* Controls */}
      <View>
        <Button title="Draw New Zone" onPress={startDrawingZone} />
        <Button title="Finish Drawing" onPress={finishDrawingZone} />
        <Button title="Save Changes" onPress={saveChanges} />
      </View>
      
      {/* Zone list */}
      <ZoneList
        zones={mapData.zones}
        onEdit={editZone}
        onDelete={deleteZone}
      />
    </View>
  );
};
```

**Zone Drawing Component:**
```typescript
const FloorPlanMap = ({
  mapData,
  editable,
  drawingMode,
  onMapTap,
  onZoneEdit,
  newZonePoints
}: FloorPlanMapProps) => {
  return (
    <View>
      {/* Floor plan image */}
      <Image source={{ uri: mapData.floor_plan_image_url }} />
      
      {/* SVG overlay for zones */}
      <Svg>
        {/* Existing zones */}
        {mapData.zones.map(zone => (
          <Polygon
            key={zone.id}
            points={zone.polygon.map(p => `${p.x},${p.y}`).join(' ')}
            fill={zone.color + '40'}
            stroke={zone.color}
            strokeWidth="2"
            onPress={() => editable && onZoneEdit(zone.id)}
          />
        ))}
        
        {/* New zone being drawn */}
        {drawingMode && newZonePoints.length > 0 && (
          <Polyline
            points={newZonePoints.map(p => `${p.x},${p.y}`).join(' ')}
            stroke="#FF6B35"
            strokeWidth="2"
            fill="none"
          />
        )}
      </Svg>
      
      {/* Beacons */}
      {mapData.beacons.map(beacon => (
        <BeaconPin
          key={beacon.beacon_id}
          position={beacon.position}
          name={beacon.name}
        />
      ))}
    </View>
  );
};
```

---

### 4. Permissions

#### 4.1 Required Permissions

**Android (app.json):**
```json
{
  "expo": {
    "android": {
      "permissions": [
        "ACCESS_FINE_LOCATION",
        "ACCESS_COARSE_LOCATION",
        "BLUETOOTH",
        "BLUETOOTH_ADMIN",
        "BLUETOOTH_SCAN",
        "BLUETOOTH_CONNECT"
      ]
    }
  }
}
```

**iOS (app.json):**
```json
{
  "expo": {
    "ios": {
      "infoPlist": {
        "NSLocationWhenInUseUsageDescription": "We need your location to track your position indoors using beacons and WiFi.",
        "NSLocationAlwaysUsageDescription": "We need your location to track your position indoors using beacons and WiFi.",
        "NSBluetoothAlwaysUsageDescription": "We need Bluetooth to detect beacons for indoor positioning."
      }
    }
  }
}
```

**Permission Request Flow:**
```typescript
async function requestAllPermissions(): Promise<boolean> {
  // 1. Location permission (required for WiFi scanning on Android)
  const locationStatus = await Location.requestForegroundPermissionsAsync();
  if (!locationStatus.granted) {
    Alert.alert('Permission Required', 'Location permission is required for indoor navigation.');
    return false;
  }
  
  // 2. Bluetooth permission
  const bluetoothStatus = await beaconService.requestPermissions();
  if (!bluetoothStatus) {
    Alert.alert('Permission Required', 'Bluetooth permission is required for beacon scanning.');
    return false;
  }
  
  return true;
}
```

---

### 5. Error Handling

#### 5.1 Common Errors

**Insufficient Signals:**
```typescript
try {
  const position = await calculatePosition(beacons, wifi, mapData);
} catch (error) {
  if (error.message.includes('Insufficient')) {
    // Show message: "Moving to area with better signal..."
    // Continue trying
  }
}
```

**Backend Errors:**
```typescript
try {
  await indoorNavService.recordPosition(...);
} catch (error) {
  if (error.response?.status === 401) {
    // Token expired - refresh token
    await refreshToken();
    // Retry
  } else if (error.response?.status === 404) {
    // Map not found - reload map
    await loadMap();
  }
}
```

**Network Errors:**
```typescript
try {
  await api.post('/indoor-navigation/position', ...);
} catch (error) {
  if (!error.response) {
    // Network error - store locally, sync later
    await storePositionLocally(position);
  }
}
```

---

### 6. Data Synchronization

#### 6.1 Offline Support

**Store positions locally when offline:**
```typescript
// SQLite table: indoor_positions
CREATE TABLE indoor_positions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  map_id TEXT NOT NULL,
  workday_id TEXT NOT NULL,
  position_x REAL NOT NULL,
  position_y REAL NOT NULL,
  accuracy REAL,
  zone_id TEXT,
  zone_name TEXT,
  timestamp INTEGER NOT NULL,
  synced INTEGER DEFAULT 0,
  data TEXT  -- JSON string of full position data
);

// Sync when online
async function syncPositions() {
  const unsynced = await db.query('SELECT * FROM indoor_positions WHERE synced = 0');
  
  for (const pos of unsynced) {
    try {
      await api.post('/indoor-navigation/position', JSON.parse(pos.data));
      await db.update('UPDATE indoor_positions SET synced = 1 WHERE id = ?', [pos.id]);
    } catch (error) {
      console.error('Sync error:', error);
    }
  }
}
```

---

## 🔄 Complete Flow: Frontend + Backend Synchronization

## 📍 First Time vs. Other Times: Map Creation Process

**Important:** The map creation process is **IDENTICAL** whether it's the first time or subsequent times. The only difference is **where you start** and **why you're creating it**.

### First Time Map Creation (Initial Setup)

**When:** Setting up the app for the first time, creating your first map

**Where to Start:**
- Settings → "Create Indoor Map"

**Purpose:**
- Initial setup
- Create map for your main work area (e.g., LogiLab)
- One-time setup before using indoor navigation

**Process:**
```
1. Go to Settings → "Create Indoor Map"
2. Walk through the room/lab
3. Collect fingerprint points (beacons + WiFi)
4. Map created and saved
5. Map ready to use for future workdays
```

**Result:**
- Map created with unique `map_id`
- Map stored in database
- Can be selected when starting workday
- Reusable for multiple workdays

---

### Other Times Map Creation (Additional Maps)

**When:** Testing in different rooms, creating maps for different locations

**Where to Start:**
- Indoor Navigation Screen → "Create New Map" button (always visible)

**Purpose:**
- Create maps for different rooms/locations
- Test app in different environments
- Create maps on-the-fly during workday

**Process:**
```
1. Go to Indoor Navigation Screen
2. Click "Create New Map" button
3. Walk through the new room
4. Collect fingerprint points (beacons + WiFi)
5. Map created and saved
6. Auto-selected for current workday (if active)
```

**Result:**
- New map created with unique `map_id`
- Map stored in database
- Auto-selected for current workday (if active)
- Can switch between maps anytime

---

### Key Differences Summary

| Aspect | First Time | Other Times |
|--------|-----------|-------------|
| **Where to Start** | Settings → "Create Indoor Map" | Indoor Navigation → "Create New Map" |
| **Purpose** | Initial setup | Additional rooms/testing |
| **Workday Required?** | ❌ NO | ❌ NO (but can auto-select if active) |
| **Process** | ✅ Same (walk + collect points) | ✅ Same (walk + collect points) |
| **Backend API** | ✅ Same (POST /maps/create) | ✅ Same (POST /maps/create) |
| **Result** | Map created | Map created |
| **Auto-Select?** | ❌ NO (manual selection) | ✅ YES (if workday active) |

**Important:** The actual map creation process (walking, collecting points, backend processing) is **exactly the same** every time!

---

### Flow 1: Map Creation (Independent of Workday)

```
Frontend:
1. User goes to Settings → "Create Indoor Map"
2. Check: Workday active? → NOT REQUIRED ✅
3. User starts mapping
4. Collect fingerprint points (beacons + WiFi)
5. POST /maps/create
   ├─→ Request: { fingerprint_points, beacon_configs, wifi_access_points }
   └─→ Wait for response

Backend:
1. Receive fingerprint points
2. Calculate beacon positions (trilateration)
3. Auto-generate zones (clustering)
4. Assign beacons to zones
5. Store WiFi fingerprints
6. Return complete map data

Frontend:
1. Receive map data
2. Store map_id locally
3. Map is ready to use (no workday needed)
4. User can select this map when starting workday
```

**Key Points:**
- ✅ Map creation is **independent** - No workday needed
- ✅ Can create maps anytime
- ✅ Maps are reusable - Use same map for multiple workdays
- ✅ Can have multiple maps - Switch between different floor plans
- ✅ Can edit maps later - Draw/edit zones manually

---

### Flow 1.5: Map Editing (Manual Zone Drawing)

```
Frontend:
1. User goes to Settings → "Edit Map" (or from map list)
2. Check: Workday active? → NOT REQUIRED ✅
3. Load map: GET /maps/{map_id}
4. Display map editor with floor plan
5. User draws/edits zones:
   ├─→ Draw new zone: Tap points on floor plan
   ├─→ Edit existing zone: Tap zone → Drag points
   ├─→ Delete zone: Long press → Delete
   └─→ Assign beacons: Select beacons for zone
6. User taps "Save Changes"
7. PUT /maps/{map_id}
   ├─→ Request: {
   │     zones: [
   │       { id: "zone_1", ... },  // Updated zone
   │       { name: "New Zone", ... }  // New zone (no id)
   │     ],
   │     delete_zone_ids: ["zone_5"]
   │   }
   └─→ Wait for response

Backend:
1. Validate user owns the map
2. Process zone updates:
   ├─→ Zones with id: Update existing zones
   ├─→ Zones without id: Create new zones (auto-generate id)
   └─→ Zones in delete_zone_ids: Delete zones
3. Auto-assign beacons:
   ├─→ If beacon_ids provided: Use provided assignment
   └─→ If not: Auto-assign based on position (beacon inside polygon)
4. Increment map version
5. Update updated_at timestamp
6. Return updated map data

Frontend:
1. Receive updated map data
2. Show success message
3. Map updated with new zones ✅
```

**Key Points:**
- ✅ Map editing is **independent** - No workday needed
- ✅ Manual zone drawing - User draws polygons on floor plan
- ✅ Zone editing - Drag points to resize, change name/color
- ✅ Zone deletion - Remove unwanted zones
- ✅ Beacon assignment - Auto or manual
- ✅ Version tracking - Map version incremented on changes

---

### Flow 2: Position Tracking (Requires Workday)

```
Frontend (Every 2 seconds):
1. Check: Is workday active?
   ├─→ NO → Stop tracking
   └─→ YES → Continue
2. Check: Does workday have map_id?
   ├─→ NO → Prompt user to select map
   │   ├─→ Show map selection dialog
   │   ├─→ User selects map
   │   ├─→ Update workday: PUT /workday/{id} { map_id }
   │   └─→ Continue with selected map
   │
   └─→ YES → Load map data
3. Scan beacons → Get 3+ signals
4. Scan WiFi → Get signals (backup)
5. POST /indoor-navigation/position
   ├─→ Request: { map_id, workday_id, beacon_readings, wifi_readings }
   └─→ Wait for response

Backend:
1. Validate map_id and workday_id
2. Check: Does workday.map_id match request map_id?
   ├─→ NO → Update workday.map_id (map changed during workday)
   └─→ YES → Continue
3. Calculate position:
   ├─→ 3+ beacons? → Trilateration (beacon method)
   ├─→ 3+ WiFi? → WiFi fingerprinting (wifi method)
   └─→ Both? → Weighted average (hybrid method)
4. Detect zone (point-in-polygon or beacon-based)
5. Check zone change → Log zone visit
6. Store position in user_positions (with map_id)
7. Return: { position, zone, positioning_method }

Frontend:
1. Receive position and zone
2. Update Redux state
3. Add to movement path
4. Update UI (blue dot, green line)
5. Show current zone name
```

**Map Change During Workday:**
```
If user changes map during workday:
   │
   ├─→ User goes to Settings → "Select Map"
   │
   ├─→ Show map selection dialog
   │
   ├─→ User selects new map
   │
   ├─→ Update workday: PUT /workday/{id}
   │   └─→ Request: { map_id: new_map_id }
   │
   ├─→ Backend updates workday.map_id
   │
   └─→ Continue tracking:
       ├─→ Previous positions: Linked to old map_id
       ├─→ New positions: Linked to new map_id
       └─→ Both maps can be used for analysis
```

### Flow 3: Get Workday Positions (Spaghetti Diagram)

```
Frontend:
1. User generates PDF
2. GET /indoor-navigation/positions/workday/{workday_id}
   └─→ Wait for response

Backend:
1. Query user_positions filtered by workday_id
2. Sort by timestamp
3. Calculate path statistics:
   ├─→ Total distance
   ├─→ Zones visited
   ├─→ Start/end positions
   └─→ Duration
4. Return: { positions[], summary }

Frontend:
1. Receive positions array
2. Generate spaghetti diagram SVG
3. Add to PDF report
```

---

## ✅ Implementation Checklist

### Backend Checklist

- [ ] Add `map_id` field to `workdays` collection (optional, can be null)
- [ ] Update `PUT /workday/{id}` endpoint to accept `map_id` updates
- [ ] Create `maps` collection schema
- [ ] Create `user_positions` collection schema
- [ ] Create `zone_visits` collection schema
- [ ] Implement POST /maps/create endpoint
- [ ] Implement GET /maps endpoint
- [ ] Implement GET /maps/{map_id} endpoint
- [ ] Implement PUT /maps/{map_id} endpoint
  - [ ] Handle zone updates (existing zones with id)
  - [ ] Handle zone creation (new zones without id)
  - [ ] Handle zone deletion (delete_zone_ids)
  - [ ] Auto-assign beacons to zones (if not provided)
  - [ ] Increment map version
- [ ] Implement DELETE /maps/{map_id} endpoint
- [ ] Implement POST /indoor-navigation/position endpoint
- [ ] Implement GET /indoor-navigation/positions/workday/{workday_id} endpoint
- [ ] Implement GET /indoor-navigation/position/current endpoint
- [ ] Implement GET /indoor-navigation/zones/visits endpoint
- [ ] Implement GET /indoor-navigation/zones/statistics endpoint
- [ ] Implement trilateration algorithm
- [ ] Implement WiFi fingerprinting algorithm
- [ ] Implement hybrid positioning (weighted average)
- [ ] Implement zone detection (point-in-polygon)
- [ ] Implement zone change detection
- [ ] Add database indexes
- [ ] Add error handling
- [ ] Add authentication checks
- [ ] Add validation

### Frontend Checklist

- [ ] Install beacon library (react-native-beacons-manager or similar)
- [ ] Install WiFi library (react-native-wifi or expo-location for WiFi)
- [ ] Create BeaconService
- [ ] Create WiFiService
- [ ] Create IndoorNavigationService
- [ ] Create MapService
- [ ] Create indoorNavigationSlice (Redux)
- [ ] Create IndoorNavigationScreen
- [ ] Create MapCreationScreen
- [ ] Create MapEditScreen (manual zone drawing) ✨ NEW
- [ ] Create FloorPlanMap component (editable mode)
- [ ] Implement zone drawing (polygon creation)
- [ ] Implement zone editing (drag points, resize)
- [ ] Implement zone deletion
- [ ] Add map selection dialog (when workday has no map)
- [ ] Implement room change detection ✨ NEW
- [ ] Create RoomChangeDialog component ✨ NEW
- [ ] Add room change detection logic (beacon/WiFi matching) ✨ NEW
- [ ] Add map change functionality (during workday)
- [ ] Update workday start flow to include optional map selection
- [ ] Handle map changes during workday (reload map data)
- [ ] Create FloorPlanMap component
- [ ] Add permissions to app.json
- [ ] Implement permission requests
- [ ] Implement beacon scanning
- [ ] Implement WiFi scanning
- [ ] Implement position calculation
- [ ] Implement position tracking (every 2 seconds)
- [ ] Implement movement path visualization
- [ ] Implement zone detection
- [ ] Implement zone visit logging
- [ ] Add error handling
- [ ] Add offline support (local storage)
- [ ] Add sync when online
- [ ] Integrate with PDF generation (spaghetti diagram)

---

---

## 📋 Important Notes: Map and Workday Relationship

### Key Points

1. **Map Creation:**
   - ✅ **Independent of workday** - Can create maps anytime
   - ✅ **No workday required** - Map creation is a one-time setup
   - ✅ **Reusable** - Same map can be used for multiple workdays
   - ✅ **Multiple maps** - User can have different floor plans

2. **Map Selection:**
   - ✅ **Optional during workday start** - User can select map when starting workday
   - ✅ **Can change during workday** - User can switch maps anytime
   - ✅ **Stored in workday** - `workday.map_id` field links workday to map

3. **Position Tracking:**
   - ✅ **Requires workday** - Position tracking only works during active workday
   - ✅ **Requires map** - Must have map selected for indoor navigation
   - ✅ **Map changes handled** - If map changes, new positions use new map
   - ✅ **Previous positions preserved** - Old positions remain linked to old map_id

4. **Data Integrity:**
   - ✅ **Each position linked to map_id** - Positions know which map was used
   - ✅ **Workday tracks current map_id** - Can change during workday
   - ✅ **Spaghetti diagram** - Uses positions from same map_id
   - ✅ **Zone visits** - Linked to specific map_id

### Flow Summary

```
Map Creation:
├─→ No workday needed ✅
├─→ Create map anytime
└─→ Map ready to use

Workday Start:
├─→ Optional: Select map
├─→ Store map_id in workday
└─→ Start tracking

Position Tracking:
├─→ Requires workday ✅
├─→ Requires map_id ✅
├─→ Track position every 2 seconds
└─→ Store with map_id

Map Change During Workday:
├─→ User selects new map
├─→ Update workday.map_id
├─→ New positions use new map
└─→ Old positions remain with old map
```

---

## ❓ FAQ: Map and Workday Relationship

### Q1: Do we need to start workday to create a map?

**Answer: NO** ✅

**Map Creation:**
- ✅ **Independent** - Map creation does NOT require workday
- ✅ **One-time setup** - Create map once, use for all future workdays
- ✅ **Can create anytime** - Settings → "Create Indoor Map" (no workday needed)
- ✅ **Reusable** - Same map can be used for multiple workdays

**Flow:**
```
1. User goes to Settings → "Create Indoor Map"
2. No workday check needed ✅
3. User walks through lab
4. Map created and saved
5. Map ready to use (can select when starting workday)
```

---

### Q2: What if we change the floor map while starting workday?

**Answer: Map selection is OPTIONAL during workday start, can change anytime** ✅

**Scenario 1: Map Selection During Workday Start**
```
User starts workday:
├─→ Optional: Show map selection dialog
├─→ User can:
│   ├─→ Select a map (for indoor navigation)
│   ├─→ Select "None" (use GPS only)
│   └─→ Skip (can select later)
│
└─→ Workday starts with or without map_id
```

**Scenario 2: Map Selection After Workday Started**
```
Workday is active, user goes to Indoor Navigation:
├─→ Check: Does workday have map_id?
│   ├─→ NO → Show map selection dialog
│   │   ├─→ User selects map
│   │   ├─→ Update workday: PUT /workday/{id} { map_id }
│   │   └─→ Start tracking with selected map
│   │
│   └─→ YES → Load map and start tracking
```

**Scenario 3: Map Change During Workday**
```
User wants to change map during active workday:
├─→ User goes to Settings → "Select Map"
├─→ Show map selection dialog
├─→ User selects new map
├─→ Update workday: PUT /workday/{id} { map_id: new_map_id }
│
└─→ Continue tracking:
    ├─→ Previous positions: Linked to old map_id ✅
    ├─→ New positions: Linked to new map_id ✅
    └─→ Both maps preserved for analysis
```

**Scenario 4: Room Change Detection (NEW)** ✨
```
User moves to a different room during workday:
├─→ App detects room change:
│   ├─→ Different beacons detected (not in current map)
│   ├─→ Different WiFi signals detected
│   └─→ Position calculation fails (beacons don't match map)
│
├─→ Show Room Change Dialog:
│   └─→ "You seem to be in a different room. What would you like to do?"
│       │
│       ├─→ OPTION 1: "Select Different Map"
│       │   ├─→ Show list of available maps
│       │   ├─→ User selects map for new room
│       │   ├─→ Update workday: PUT /workday/{id} { map_id: new_map_id }
│       │   └─→ Continue tracking with new map
│       │
│       ├─→ OPTION 2: "Create New Map"
│       │   ├─→ Navigate to MapCreationScreen
│       │   ├─→ User walks through new room
│       │   ├─→ New map created
│       │   ├─→ Auto-select new map for workday
│       │   └─→ Continue tracking with new map
│       │
│       ├─→ OPTION 3: "Update Current Map"
│       │   ├─→ Navigate to MapEditScreen
│       │   ├─→ User can:
│       │   │   ├─→ Draw new zones for new room area
│       │   │   ├─→ Edit existing zones
│       │   │   └─→ Add beacons for new room
│       │   ├─→ Save changes: PUT /maps/{map_id}
│       │   └─→ Continue tracking with updated map
│       │
│       └─→ OPTION 4: "Continue with Current Map" (Ignore)
│           ├─→ Dismiss dialog
│           └─→ Continue tracking (may have positioning errors)
│
└─→ User's choice determines next action
```

**Room Change Detection Logic:**
```typescript
// In IndoorNavigationScreen
useEffect(() => {
  if (!isTracking || !mapData) return;
  
  const checkRoomChange = async () => {
    try {
      // 1. Get current beacon readings
      const beacons = await beaconService.getDetectedBeacons();
      
      // 2. Check if detected beacons match current map
      const mapBeaconIds = mapData.beacons.map(b => b.beacon_id);
      const detectedBeaconIds = beacons.map(b => b.beacon_id);
      
      // 3. Calculate match percentage
      const matchingBeacons = detectedBeaconIds.filter(id => 
        mapBeaconIds.includes(id)
      );
      const matchPercentage = (matchingBeacons.length / detectedBeaconIds.length) * 100;
      
      // 4. Check WiFi signals (backup check)
      const wifi = await wifiService.getDetectedWiFi();
      const mapWiFiSSIDs = mapData.wifi_access_points?.map(ap => ap.ssid) || [];
      const detectedWiFiSSIDs = wifi.map(w => w.ssid);
      const matchingWiFi = detectedWiFiSSIDs.filter(ssid => 
        mapWiFiSSIDs.includes(ssid)
      );
      const wifiMatchPercentage = (matchingWiFi.length / detectedWiFiSSIDs.length) * 100;
      
      // 5. Detect room change if:
      //    - Less than 30% of beacons match current map
      //    - AND less than 30% of WiFi matches
      //    - AND we have 3+ beacons detected (not just weak signal)
      if (
        matchPercentage < 30 &&
        wifiMatchPercentage < 30 &&
        detectedBeaconIds.length >= 3
      ) {
        // Room change detected!
        showRoomChangeDialog();
      }
    } catch (error) {
      console.error('Room change detection error:', error);
    }
  };
  
  // Check every 10 seconds (not too frequent)
  const interval = setInterval(checkRoomChange, 10000);
  return () => clearInterval(interval);
}, [isTracking, mapData]);
```

**Room Change Dialog Component:**
```typescript
const RoomChangeDialog = ({
  visible,
  onSelectMap,
  onCreateMap,
  onUpdateMap,
  onContinue,
  onDismiss
}: RoomChangeDialogProps) => {
  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.overlay}>
        <View style={styles.dialog}>
          <Text style={styles.title}>
            Room Change Detected
          </Text>
          <Text style={styles.message}>
            You seem to be in a different room. The beacons and WiFi signals don't match your current map.
          </Text>
          
          <View style={styles.options}>
            {/* Option 1: Select Different Map */}
            <TouchableOpacity
              style={styles.option}
              onPress={() => {
                onDismiss();
                onSelectMap();
              }}
            >
              <Icon name="map" size={24} />
              <Text style={styles.optionText}>Select Different Map</Text>
              <Text style={styles.optionSubtext}>
                Choose an existing map for this room
              </Text>
            </TouchableOpacity>
            
            {/* Option 2: Create New Map */}
            <TouchableOpacity
              style={styles.option}
              onPress={() => {
                onDismiss();
                onCreateMap();
              }}
            >
              <Icon name="map-plus" size={24} />
              <Text style={styles.optionText}>Create New Map</Text>
              <Text style={styles.optionSubtext}>
                Create a new map for this room
              </Text>
            </TouchableOpacity>
            
            {/* Option 3: Update Current Map */}
            <TouchableOpacity
              style={styles.option}
              onPress={() => {
                onDismiss();
                onUpdateMap();
              }}
            >
              <Icon name="map-edit" size={24} />
              <Text style={styles.optionText}>Update Current Map</Text>
              <Text style={styles.optionSubtext}>
                Edit current map to include this room
              </Text>
            </TouchableOpacity>
            
            {/* Option 4: Continue (Ignore) */}
            <TouchableOpacity
              style={styles.option}
              onPress={() => {
                onDismiss();
                onContinue();
              }}
            >
              <Icon name="arrow-right" size={24} />
              <Text style={styles.optionText}>Continue with Current Map</Text>
              <Text style={styles.optionSubtext}>
                Ignore room change (may have positioning errors)
              </Text>
            </TouchableOpacity>
          </View>
          
          <TouchableOpacity
            style={styles.cancelButton}
            onPress={onDismiss}
          >
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};
```

**Handler Functions:**
```typescript
const handleSelectMap = async () => {
  // Show map selection dialog
  const maps = await mapService.getMaps();
  const selectedMap = await showMapSelectionDialog(maps);
  
  if (selectedMap) {
    // Update workday with new map
    await updateWorkday(workdayId, { map_id: selectedMap.map_id });
    
    // Load new map data
    const newMapData = await mapService.getMap(selectedMap.map_id);
    dispatch(setMapData(newMapData));
    
    Alert.alert('Map Changed', `Now using: ${selectedMap.name}`);
  }
};

const handleCreateMap = () => {
  // Navigate to map creation screen
  navigation.navigate('MapCreation', {
    workdayId: workdayId,
    onMapCreated: async (newMapId: string) => {
      // Auto-select new map for workday
      await updateWorkday(workdayId, { map_id: newMapId });
      
      // Load new map
      const newMapData = await mapService.getMap(newMapId);
      dispatch(setMapData(newMapData));
      
      // Return to indoor navigation
      navigation.navigate('IndoorNavigation');
    }
  });
};

const handleUpdateMap = () => {
  // Navigate to map edit screen
  navigation.navigate('MapEdit', {
    mapId: mapData.map_id,
    workdayId: workdayId,
    onMapUpdated: async (updatedMapId: string) => {
      // Reload updated map
      const updatedMapData = await mapService.getMap(updatedMapId);
      dispatch(setMapData(updatedMapData));
      
      // Return to indoor navigation
      navigation.navigate('IndoorNavigation');
    }
  });
};

const handleContinue = () => {
  // Just dismiss dialog and continue
  // User chose to ignore room change
  // Positioning may be inaccurate
  Alert.alert(
    'Warning',
    'Continuing with current map. Positioning may be inaccurate in this room.'
  );
};
```

**Backend Handling:**
```python
# In POST /indoor-navigation/position endpoint
def record_position(request):
    workday = get_workday(request.workday_id)
    
    # Check if map changed
    if workday.map_id != request.map_id:
        # Map changed during workday
        workday.map_id = request.map_id
        workday.save()
        log.info(f"Map changed during workday: {request.map_id}")
    
    # Continue with position calculation
    # Store position with current map_id
    position = calculate_position(...)
    store_position(workday_id, map_id=request.map_id, position=position)
```

**Frontend Handling:**
```typescript
// Check map consistency before each position update
useEffect(() => {
  const interval = setInterval(async () => {
    // 1. Check if map changed
    const workday = await getWorkday(workdayId);
    if (workday.map_id !== currentMapId) {
      // Map changed - reload map data
      const newMap = await getMap(workday.map_id);
      setCurrentMap(newMap);
      // Continue with new map
    }
    
    // 2. Record position with current map_id
    await recordPosition(workday.map_id, ...);
  }, 2000);
}, [workdayId]);
```

---

### Q3: What happens to positions if map changes during workday?

**Answer: Positions are preserved and linked to their respective map_id** ✅

**Data Integrity:**
```
Workday Timeline:
├─→ 09:00 - Workday starts (no map selected)
├─→ 09:15 - User selects Map A
├─→ 09:15-10:00 - Positions recorded with map_id = "Map A"
├─→ 10:00 - User changes to Map B
├─→ 10:00-11:00 - Positions recorded with map_id = "Map B"
└─→ 11:00 - Workday ends

Result:
├─→ Positions 09:15-10:00: Linked to Map A ✅
├─→ Positions 10:00-11:00: Linked to Map B ✅
└─→ Both sets preserved for analysis
```

**Spaghetti Diagram:**
- If user wants to see full path:
  - Option 1: Show positions from all maps (if same floor plan)
  - Option 2: Show positions from current map only
  - Option 3: Show separate diagrams for each map

**Backend Query:**
```python
# Get all positions for workday (from all maps)
positions = db.user_positions.find({
    "workday_id": workday_id
}).sort("timestamp")

# Or filter by specific map
positions = db.user_positions.find({
    "workday_id": workday_id,
    "map_id": specific_map_id
}).sort("timestamp")
```

---

### Q4: Can we have multiple maps for the same workday?

**Answer: YES** ✅

**Use Cases:**
- Different floors (Map 1: Ground floor, Map 2: First floor)
- Different buildings (Map 1: Building A, Map 2: Building B)
- Updated floor plan (Map 1: Old layout, Map 2: New layout)

**How it works:**
```
Workday:
├─→ 09:00-10:00: Tracking with Map A (Ground Floor)
├─→ 10:00: User moves to First Floor
├─→ 10:00: User changes to Map B (First Floor)
└─→ 10:00-11:00: Tracking with Map B (First Floor)

Positions:
├─→ 09:00-10:00: map_id = "Map A"
└─→ 10:00-11:00: map_id = "Map B"
```

---

### Q5: What if workday has no map selected?

**Answer: Indoor navigation won't work, but workday continues normally** ✅

**Flow:**
```
Workday active, no map_id:
├─→ User goes to Indoor Navigation tab
├─→ Check: workday.map_id?
│   └─→ NULL → Show map selection dialog
│       ├─→ User selects map
│       ├─→ Update workday: PUT /workday/{id} { map_id }
│       └─→ Start tracking
│
└─→ If user doesn't select map:
    ├─→ Indoor navigation disabled
    ├─→ GPS tracking still works
    └─→ Workday continues normally
```

---

### Summary: Map and Workday Rules

| Scenario | Workday Required? | Map Required? | Notes |
|----------|-------------------|---------------|-------|
| **Create Map** | ❌ NO | ❌ NO | Independent operation |
| **Start Workday** | ✅ YES | ❌ NO (optional) | Can select map during start |
| **Indoor Navigation** | ✅ YES | ✅ YES | Requires both |
| **Change Map** | ✅ YES (active) | ✅ YES | Can change during workday |
| **Position Tracking** | ✅ YES | ✅ YES | Requires both |

**Key Rules:**
1. ✅ **Map creation** = Independent (no workday)
2. ✅ **Workday start** = Map selection optional
3. ✅ **Indoor navigation** = Requires workday + map
4. ✅ **Map change** = Allowed during workday
5. ✅ **Positions** = Linked to map_id (preserved)

---

---

## 🚀 Additional Requirements for Successful Implementation

### 1. Hardware Setup & Configuration

#### 1.1 Beacon Placement Guidelines

**Optimal Placement:**
```
Beacon Placement Rules:
├─→ Height: 2-3 meters above floor
├─→ Spacing: 5-10 meters apart (for 15m x 12m room)
├─→ Coverage: Ensure 3+ beacons visible from any point
├─→ Avoid: Metal walls, large obstacles, interference sources
└─→ Test: Walk through room, verify 3+ beacons detected everywhere
```

**Placement Checklist:**
- [ ] All 10 beacons installed at correct height
- [ ] Beacons evenly distributed across room
- [ ] No dead zones (every point has 3+ beacons)
- [ ] Beacons secured (won't move)
- [ ] Battery levels checked (if battery-powered)
- [ ] Beacon IDs documented (010, 011, 012, etc.)

#### 1.2 Beacon Configuration

**Required Settings:**
```
Beacon Configuration:
├─→ UUID: Same for all beacons (e.g., "B9407F30-...")
├─→ Major: Same for all (e.g., 12345)
├─→ Minor: Unique per beacon (1, 2, 3, ..., 10)
├─→ Transmission Power: Maximum (for best range)
├─→ Advertising Interval: 100ms (standard)
└─→ Battery: Check monthly (if battery-powered)
```

**Configuration Checklist:**
- [ ] All beacons use same UUID
- [ ] All beacons use same Major
- [ ] Each beacon has unique Minor (1-10)
- [ ] Transmission power set to maximum
- [ ] Beacons broadcasting correctly (verify with beacon scanner app)

#### 1.3 WiFi Access Points

**Requirements:**
- [ ] At least 3-5 WiFi access points visible from any point
- [ ] WiFi APs have stable positions (don't move)
- [ ] WiFi APs have unique SSIDs/BSSIDs
- [ ] WiFi signals stable (not intermittent)

---

### 2. Testing Procedures

#### 2.1 Pre-Deployment Testing

**Map Creation Testing:**
```
Test Map Creation:
├─→ Walk through room slowly (grid pattern)
├─→ Verify: 30+ fingerprint points collected
├─→ Verify: All 10 beacons detected
├─→ Verify: WiFi APs detected
├─→ Verify: Map created successfully
└─→ Verify: Zones auto-generated correctly
```

**Position Tracking Testing:**
```
Test Position Tracking:
├─→ Start workday
├─→ Select map
├─→ Walk to known locations
├─→ Verify: Position accuracy ±1-2 meters
├─→ Verify: Zone detection works
├─→ Verify: Movement path recorded
└─→ Verify: Positions sent to backend
```

**Edge Cases Testing:**
- [ ] Test with only 2 beacons (should fallback to WiFi)
- [ ] Test with no beacons (should use WiFi only)
- [ ] Test with weak WiFi (should show error)
- [ ] Test room change detection
- [ ] Test map switching during workday
- [ ] Test offline mode (positions stored locally)
- [ ] Test with multiple users simultaneously

#### 2.2 Accuracy Testing

**Test Scenarios:**
```
Accuracy Test:
├─→ Mark 5 known positions on floor
├─→ Walk to each position
├─→ Record app's calculated position
├─→ Compare with actual position
├─→ Calculate error: |actual - calculated|
└─→ Target: Average error < 2 meters
```

**Acceptable Accuracy:**
- ✅ **Excellent:** ±1 meter
- ✅ **Good:** ±1-2 meters
- ⚠️ **Acceptable:** ±2-3 meters
- ❌ **Poor:** >3 meters (needs recalibration)

---

### 3. Troubleshooting Guide

#### 3.1 Common Issues & Solutions

**Issue: No beacons detected**
```
Possible Causes:
├─→ Bluetooth disabled on phone
├─→ Beacons not broadcasting
├─→ Beacons out of range
└─→ App permissions not granted

Solutions:
├─→ Enable Bluetooth on phone
├─→ Check beacon battery/power
├─→ Move closer to beacons
└─→ Grant Bluetooth permissions
```

**Issue: Inaccurate positioning**
```
Possible Causes:
├─→ Less than 3 beacons detected
├─→ Beacons moved from original positions
├─→ Signal interference
└─→ Map not calibrated correctly

Solutions:
├─→ Ensure 3+ beacons visible
├─→ Re-verify beacon positions
├─→ Re-create map if beacons moved
└─→ Check for interference sources
```

**Issue: Zone detection not working**
```
Possible Causes:
├─→ Zones not defined in map
├─→ Position calculation failing
└─→ Zone polygons incorrect

Solutions:
├─→ Verify zones exist in map
├─→ Check position calculation
└─→ Edit map to fix zone polygons
```

**Issue: Battery drain**
```
Possible Causes:
├─→ Continuous beacon scanning
├─→ WiFi scanning enabled
└─→ High update frequency

Solutions:
├─→ Reduce update frequency (2 seconds is good)
├─→ Use beacons only (disable WiFi if not needed)
└─→ Optimize scanning intervals
```

#### 3.2 Error Recovery

**Network Errors:**
```typescript
// Store positions locally when offline
if (networkError) {
  await storePositionLocally(position);
  // Sync when online
  await syncPositionsWhenOnline();
}
```

**Backend Errors:**
```typescript
// Retry with exponential backoff
if (backendError) {
  await retryWithBackoff(() => {
    return recordPosition(position);
  }, maxRetries: 3);
}
```

---

### 4. Performance Considerations

#### 4.1 Battery Usage

**Optimization Strategies:**
- ✅ Update frequency: 2 seconds (good balance)
- ✅ Use beacons only when possible (WiFi uses more battery)
- ✅ Stop scanning when workday not active
- ✅ Use BLE scanning (low power)

**Expected Battery Impact:**
- **With beacons only:** ~5-10% per hour
- **With WiFi enabled:** ~10-15% per hour
- **Idle (no tracking):** ~1-2% per hour

#### 4.2 Accuracy vs. Performance

**Trade-offs:**
```
Higher Accuracy:
├─→ More beacons (better)
├─→ More frequent updates (better)
└─→ More battery usage (worse)

Lower Accuracy:
├─→ Fewer beacons (worse)
├─→ Less frequent updates (worse)
└─→ Less battery usage (better)

Recommended: 3+ beacons, 2-second updates
```

#### 4.3 Scalability

**Multiple Users:**
- ✅ Each user has their own maps
- ✅ Positions stored per user
- ✅ No interference between users
- ✅ Backend handles concurrent requests

**Limitations:**
- ⚠️ Too many users in same area may cause WiFi interference
- ⚠️ Backend needs to handle concurrent position updates

---

### 5. Calibration & Maintenance

#### 5.1 Initial Calibration

**Calibration Steps:**
```
1. Place beacons at known positions
2. Create map (walk through room)
3. Verify beacon positions on map
4. Adjust if needed (edit map)
5. Test accuracy at known points
6. Fine-tune if needed
```

#### 5.2 Regular Maintenance

**Monthly Checks:**
- [ ] Verify all beacons still broadcasting
- [ ] Check beacon battery levels
- [ ] Test position accuracy
- [ ] Verify zones still correct
- [ ] Check WiFi APs still available

**When to Re-calibrate:**
- ✅ Beacons moved to new positions
- ✅ Room layout changed significantly
- ✅ Accuracy degraded (>3 meters error)
- ✅ New beacons added or removed

#### 5.3 Map Updates

**When to Update Map:**
- ✅ Room layout changed
- ✅ Beacons repositioned
- ✅ New zones added
- ✅ Zones boundaries changed

**How to Update:**
- Option 1: Edit existing map (draw new zones)
- Option 2: Create new map (if major changes)

---

### 6. Deployment Checklist

#### 6.1 Pre-Deployment

**Hardware:**
- [ ] All beacons installed and configured
- [ ] Beacon positions documented
- [ ] WiFi APs verified
- [ ] Test coverage (no dead zones)

**Software:**
- [ ] App permissions configured
- [ ] Backend APIs implemented
- [ ] Database schemas created
- [ ] Error handling implemented
- [ ] Offline support implemented

**Testing:**
- [ ] Map creation tested
- [ ] Position tracking tested
- [ ] Zone detection tested
- [ ] Accuracy verified (<2 meters)
- [ ] Edge cases tested
- [ ] Error recovery tested

#### 6.2 Deployment Steps

```
1. Install beacons in room
2. Configure beacons (UUID, Major, Minor)
3. Create initial map (walk through room)
4. Verify map accuracy
5. Deploy app update
6. Test with real users
7. Monitor accuracy and errors
8. Fine-tune if needed
```

#### 6.3 Post-Deployment

**Monitoring:**
- [ ] Track position accuracy
- [ ] Monitor error rates
- [ ] Check battery usage
- [ ] Verify zone detection
- [ ] Collect user feedback

**Maintenance:**
- [ ] Weekly: Check beacon status
- [ ] Monthly: Verify accuracy
- [ ] Quarterly: Re-calibrate if needed

---

### 7. Known Limitations

#### 7.1 Technical Limitations

**Accuracy:**
- ⚠️ Best accuracy: ±1-2 meters (with 3+ beacons)
- ⚠️ WiFi accuracy: ±3-5 meters (backup only)
- ⚠️ Accuracy degrades with fewer beacons

**Coverage:**
- ⚠️ Requires 3+ beacons for accurate positioning
- ⚠️ Dead zones if beacons not properly placed
- ⚠️ WiFi backup less accurate

**Battery:**
- ⚠️ Continuous scanning uses battery
- ⚠️ WiFi scanning uses more battery than beacons
- ⚠️ Update frequency affects battery

#### 7.2 Environmental Limitations

**Interference:**
- ⚠️ Metal walls can block signals
- ⚠️ Large obstacles can affect accuracy
- ⚠️ Crowds can block signals (body blocking)
- ⚠️ Other Bluetooth devices may interfere

**Room Size:**
- ⚠️ Works best in rooms < 500m²
- ⚠️ Larger rooms need more beacons
- ⚠️ Very large spaces may need different approach

---

### 8. User Training & Onboarding

#### 8.1 Initial Setup Guide

**For First-Time Users:**
```
1. Open app
2. Go to Settings → "Create Indoor Map"
3. Walk through room slowly
4. Wait for map creation to complete
5. Map ready to use!
```

#### 8.2 Daily Usage Guide

**For Daily Use:**
```
1. Start workday
2. Go to Indoor Navigation tab
3. Select map (if not auto-selected)
4. Position tracking starts automatically
5. View your movement path on map
6. Check zone visits in Analytics
```

#### 8.3 Troubleshooting for Users

**Common User Issues:**
- **"No beacons detected"** → Enable Bluetooth, move closer to beacons
- **"Inaccurate position"** → Ensure 3+ beacons visible
- **"Map not loading"** → Check internet connection, select map again
- **"Battery draining fast"** → Normal during tracking, charge phone

---

### 9. Security & Privacy

#### 9.1 Data Privacy

**What's Stored:**
- ✅ Maps: User-specific (created_by field)
- ✅ Positions: Linked to workday (only during work)
- ✅ Zone visits: For analytics only
- ❌ No location data shared with other users

**User Rights:**
- ✅ Users can delete their maps
- ✅ Users can delete their position history
- ✅ Users can opt-out of tracking

#### 9.2 Security Measures

**Authentication:**
- ✅ All API calls require JWT token
- ✅ Maps linked to user account
- ✅ Users can only access their own maps

**Data Protection:**
- ✅ Positions encrypted in transit (HTTPS)
- ✅ Sensitive data not logged
- ✅ Regular security audits

---

### 10. Success Metrics

#### 10.1 Key Performance Indicators (KPIs)

**Accuracy:**
- ✅ Target: Average error < 2 meters
- ✅ Excellent: Average error < 1 meter
- ✅ Good: Average error 1-2 meters

**Reliability:**
- ✅ Target: 95%+ successful position calculations
- ✅ Target: <5% error rate
- ✅ Target: <1% crash rate

**User Experience:**
- ✅ Target: Map creation < 5 minutes
- ✅ Target: Position updates every 2 seconds
- ✅ Target: Battery usage < 15% per hour

#### 10.2 Monitoring

**Metrics to Track:**
- [ ] Average position accuracy
- [ ] Position calculation success rate
- [ ] Zone detection accuracy
- [ ] Battery usage per hour
- [ ] Error rates by type
- [ ] User satisfaction

---

**Document Version:** 2.2  
**Last Updated:** 2025-01-18  
**Status:** 📋 Complete Technical Specifications + Implementation Guide  
**Updates:** Added hardware setup, testing procedures, troubleshooting, performance considerations, deployment checklist, known limitations, user training, security, and success metrics

