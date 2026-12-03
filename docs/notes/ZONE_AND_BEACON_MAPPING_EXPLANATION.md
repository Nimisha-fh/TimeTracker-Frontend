# 🗺️ Zone and Beacon Mapping - Complete Explanation

**How zones are defined and how beacons relate to zones**

---

## 📋 Table of Contents

1. [Zone Definition Methods](#zone-definition-methods)
2. [Beacon-Zone Relationship](#beacon-zone-relationship)
3. [Automatic Zone Detection](#automatic-zone-detection)
4. [Manual Zone Creation](#manual-zone-creation)
5. [Zone Assignment Process](#zone-assignment-process)

---

## 🎯 Zone Definition Methods

### Method 1: Beacon-Based Zones (Recommended)

**Concept:** Each beacon defines a zone around it.

**How it works:**
- Each beacon has a **coverage radius** (e.g., 5 meters)
- When user is within beacon's radius → User is in that beacon's zone
- Multiple beacons can be in the same zone
- Zone boundaries are defined by beacon positions

**Example:**
```
Beacon B2 (Robot Area):
├─→ Position: (2, 3)
├─→ Coverage radius: 5 meters
└─→ Zone: "Robot/AGV Area"

If user position is (2.5, 3.2):
├─→ Distance from B2: 0.7 meters
├─→ Within 5m radius? → YES
└─→ User is in "Robot/AGV Area" zone ✅
```

---

### Method 2: Polygon-Based Zones (Manual)

**Concept:** Admin draws zones as polygons on floor plan.

**How it works:**
- Admin defines zone boundaries as polygon points
- Each zone is a closed polygon shape
- User position checked: Is point inside polygon?
- Beacons assigned to zones based on their position

**Example:**
```
Zone: "Robot/AGV Area"
Polygon: [
  { x: 2, y: 3 },   // Top-left
  { x: 6, y: 3 },   // Top-right
  { x: 6, y: 6 },   // Bottom-right
  { x: 2, y: 6 }    // Bottom-left
]

Beacon B2 at (2, 3):
├─→ Check: Is (2, 3) inside polygon?
└─→ YES → Beacon B2 belongs to "Robot/AGV Area" zone
```

---

### Method 3: Hybrid Approach (Best for LogiLab)

**Concept:** Combine both methods for flexibility.

**How it works:**
1. **Primary:** Use polygon zones (defined by admin)
2. **Fallback:** Use beacon proximity (if no polygon match)
3. **Assignment:** Beacons assigned to nearest zone

---

## 🔗 Beacon-Zone Relationship

### Relationship Types

#### Type 1: One Beacon = One Zone

```
Beacon B1 → Zone: "Lab Entrance"
Beacon B2 → Zone: "Robot/AGV Area"
Beacon B3 → Zone: "Shelving/Storage"
...
```

**When to use:**
- Simple setup
- Each beacon represents a distinct area
- Clear zone boundaries

#### Type 2: Multiple Beacons = One Zone

```
Beacon B2 (Robot Area) → Zone: "Robot/AGV Area"
Beacon B5 (Conveyor)   → Zone: "Robot/AGV Area"
Beacon B8 (Testing)    → Zone: "Robot/AGV Area"

All three beacons are in the same zone!
```

**When to use:**
- Large zones need multiple beacons
- Better coverage in large areas
- More accurate positioning

#### Type 3: Beacon at Zone Boundary

```
Beacon B1 → Zone: "Entrance" (but also near "Corridor")
Beacon B6 → Zone: "Presentation Area" (but also near "Office")
```

**When to use:**
- Beacons placed at zone transitions
- User can be in multiple zones (closest wins)

---

## 🗺️ Zone Marking Process

### Step 1: Automatic Zone Detection (During Map Creation)

**When user walks through LogiLab for mapping:**

```
1. User walks through lab
2. App records positions with beacon signals
3. App detects "clusters" of positions:
   ├─→ Cluster 1: Many positions near B2, B5, B8
   │   └─→ This is "Robot/AGV Area" zone
   ├─→ Cluster 2: Many positions near B3, B9
   │   └─→ This is "Storage Area" zone
   └─→ Cluster 3: Many positions near B4
       └─→ This is "Workstation" zone

4. Backend automatically creates zones:
   ├─→ Calculates zone boundaries (convex hull)
   ├─→ Assigns beacons to zones (based on position)
   └─→ Names zones (user can edit later)
```

**Automatic Zone Creation:**
```typescript
// Backend algorithm (pseudo-code)
function createZonesFromMapping(fingerprintPoints) {
  // 1. Cluster positions by beacon proximity
  const clusters = clusterByBeaconProximity(fingerprintPoints);
  
  // 2. For each cluster, create a zone
  const zones = clusters.map(cluster => {
    // Calculate zone boundary (convex hull)
    const boundary = calculateConvexHull(cluster.positions);
    
    // Find beacons in this cluster
    const beacons = findBeaconsInCluster(cluster);
    
    // Create zone
    return {
      id: generateZoneId(),
      name: suggestZoneName(beacons), // "Robot/AGV Area"
      polygon: boundary,
      beacons: beacons.map(b => b.beacon_id),
      center: calculateCenter(cluster.positions)
    };
  });
  
  return zones;
}
```

---

### Step 2: Manual Zone Definition (Admin)

**Admin can manually create/edit zones:**

```
1. Admin opens map editor
2. Admin draws polygon on floor plan:
   ├─→ Click points to create polygon
   ├─→ Close polygon (connect last to first)
   └─→ Name the zone: "Robot/AGV Area"
3. System assigns beacons:
   ├─→ Check which beacons are inside polygon
   ├─→ Assign those beacons to zone
   └─→ Save zone definition
```

**Zone Definition UI:**
```
┌─────────────────────────────────────┐
│  Zone Editor                        │
├─────────────────────────────────────┤
│  [Floor Plan Map]                   │
│                                     │
│  Click to add polygon points:       │
│  Point 1: (2, 3)                    │
│  Point 2: (6, 3)                    │
│  Point 3: (6, 6)                    │
│  Point 4: (2, 6)                    │
│  [Close Polygon]                    │
│                                     │
│  Zone Name: [Robot/AGV Area]        │
│                                     │
│  Beacons in Zone:                   │
│  ☑ B2 (Robot/AGV)                   │
│  ☑ B5 (Conveyor)                    │
│  ☐ B8 (Testing)                     │
│                                     │
│  [Save Zone]                        │
└─────────────────────────────────────┘
```

---

### Step 3: Beacon Assignment to Zones

**How beacons are assigned to zones:**

#### Automatic Assignment (During Map Creation)

```
1. Zones are created (automatic or manual)
2. For each beacon:
   ├─→ Check: Is beacon position inside any zone polygon?
   │   ├─→ YES → Assign to that zone
   │   └─→ NO → Find nearest zone
   │
   └─→ Or: Use beacon proximity
       ├─→ If user is near beacon B2 → Zone is "Robot/AGV Area"
       └─→ Beacon B2 "represents" that zone
```

#### Manual Assignment (Admin)

```
Admin can manually assign:
├─→ Beacon B2 → Zone: "Robot/AGV Area"
├─→ Beacon B5 → Zone: "Robot/AGV Area" (same zone)
└─→ Beacon B8 → Zone: "Testing Area" (different zone)
```

---

## 📊 Data Structure

### Zone Definition

```typescript
interface Zone {
  id: string;                    // "zone_1"
  name: string;                   // "Robot/AGV Area"
  
  // Method 1: Polygon-based
  polygon?: Position[];            // Zone boundary points
  // Example: [{x:2,y:3}, {x:6,y:3}, {x:6,y:6}, {x:2,y:6}]
  
  // Method 2: Beacon-based
  beacon_ids?: string[];          // Beacons in this zone
  // Example: ["010", "011", "012"]
  
  // Method 3: Center + Radius
  center?: Position;              // Zone center point
  radius?: number;                // Zone radius (meters)
  
  // Visual
  color: string;                  // "#FF5733" (for map display)
  
  // Metadata
  created_at: Date;
  updated_at: Date;
}
```

### Beacon Definition (with Zone)

```typescript
interface Beacon {
  beacon_id: string;              // "010"
  uuid: string;
  major: number;
  minor: number;
  name: string;                   // "Lab Entrance"
  
  // Position
  position: Position;              // { x: 0, y: 0 }
  
  // Zone Assignment
  zone_id: string;                // "zone_1" (assigned zone)
  zone_name: string;              // "Lab Entrance" (zone name)
  
  // Coverage
  coverage_radius?: number;       // 5 meters (optional)
  
  // Status
  is_active: boolean;
}
```

### Map Data (Complete)

```typescript
interface MapData {
  map_id: string;
  name: string;
  width: number;                  // 15 meters
  height: number;                 // 12 meters
  
  // Floor plan
  floor_plan_image_url: string;
  
  // Zones
  zones: Zone[];                  // All zones
  
  // Beacons
  beacons: Beacon[];               // All beacons (with zone_id)
  
  // Relationship
  // Each beacon.zone_id references zones[].id
}
```

---

## 🔍 Zone Detection Logic

### How System Knows User is in Which Zone

#### Method 1: Polygon Check (Point in Polygon)

```typescript
function detectZone(userPosition: Position, zones: Zone[]): Zone | null {
  for (const zone of zones) {
    if (zone.polygon) {
      // Check if user position is inside polygon
      if (isPointInPolygon(userPosition, zone.polygon)) {
        return zone; // User is in this zone!
      }
    }
  }
  return null; // User not in any defined zone
}

function isPointInPolygon(point: Position, polygon: Position[]): boolean {
  // Ray casting algorithm
  // Returns true if point is inside polygon
}
```

#### Method 2: Beacon Proximity

```typescript
function detectZoneByBeacon(
  userPosition: Position, 
  beacons: Beacon[]
): Zone | null {
  // Find closest beacon
  const closestBeacon = findClosestBeacon(userPosition, beacons);
  
  if (closestBeacon && closestBeacon.zone_id) {
    // User is in the zone of the closest beacon
    return getZoneById(closestBeacon.zone_id);
  }
  
  return null;
}

function findClosestBeacon(
  position: Position, 
  beacons: Beacon[]
): Beacon | null {
  let closest = null;
  let minDistance = Infinity;
  
  for (const beacon of beacons) {
    const distance = calculateDistance(position, beacon.position);
    if (distance < minDistance) {
      minDistance = distance;
      closest = beacon;
    }
  }
  
  return closest;
}
```

#### Method 3: Multiple Beacon Signals (Recommended)

```typescript
function detectZoneByBeaconSignals(
  beaconReadings: BeaconReading[],
  beacons: Beacon[],
  zones: Zone[]
): Zone | null {
  // Get strongest beacon signals (top 3)
  const topBeacons = beaconReadings
    .sort((a, b) => b.rssi - a.rssi)  // Sort by signal strength
    .slice(0, 3);                      // Top 3
  
  // Find which zone these beacons belong to
  const zoneCounts = new Map<string, number>();
  
  for (const reading of topBeacons) {
    const beacon = beacons.find(b => 
      b.beacon_id === reading.beacon_id
    );
    
    if (beacon && beacon.zone_id) {
      const count = zoneCounts.get(beacon.zone_id) || 0;
      zoneCounts.set(beacon.zone_id, count + 1);
    }
  }
  
  // Zone with most beacon signals wins
  let maxCount = 0;
  let winningZoneId = null;
  
  for (const [zoneId, count] of zoneCounts.entries()) {
    if (count > maxCount) {
      maxCount = count;
      winningZoneId = zoneId;
    }
  }
  
  return winningZoneId ? getZoneById(winningZoneId) : null;
}
```

---

## 🎯 Recommended Approach for LogiLab

### Step 1: During Map Creation

```
1. User walks through LogiLab
2. App records positions with beacon signals
3. Backend analyzes data:
   ├─→ Clusters positions by beacon proximity
   ├─→ Creates zones automatically:
   │   ├─→ Zone 1: Positions near B1 → "Lab Entrance"
   │   ├─→ Zone 2: Positions near B2, B5, B8 → "Robot/AGV Area"
   │   ├─→ Zone 3: Positions near B3, B9 → "Storage Area"
   │   └─→ ...
   │
   └─→ Assigns beacons to zones:
       ├─→ B1 → Zone 1
       ├─→ B2, B5, B8 → Zone 2
       ├─→ B3, B9 → Zone 3
       └─→ ...
```

### Step 2: Admin Can Edit Zones

```
1. Admin opens zone editor
2. Admin can:
   ├─→ Rename zones: "Robot/AGV Area" → "Production Area"
   ├─→ Adjust zone boundaries (move polygon points)
   ├─→ Add/remove beacons from zones
   ├─→ Create new zones manually
   └─→ Delete zones
```

### Step 3: Real-Time Zone Detection

```
Every 2 seconds:
1. App detects beacons (B2, B5, B8 with strong signals)
2. App checks: Which zone do these beacons belong to?
   ├─→ B2 → Zone: "Robot/AGV Area"
   ├─→ B5 → Zone: "Robot/AGV Area"
   └─→ B8 → Zone: "Robot/AGV Area"
3. All beacons point to same zone → User is in "Robot/AGV Area" ✅
4. Display: "You are in: Robot/AGV Area"
```

---

## 📝 Database Schema

### Zones Collection

```javascript
{
  _id: ObjectId,
  map_id: ObjectId,
  zone_id: "zone_1",
  name: "Robot/AGV Area",
  
  // Zone definition (choose one method)
  polygon: [
    { x: 2, y: 3 },
    { x: 6, y: 3 },
    { x: 6, y: 6 },
    { x: 2, y: 6 }
  ],
  
  // OR
  center: { x: 4, y: 4.5 },
  radius: 2.5,  // meters
  
  // Beacon assignment
  beacon_ids: ["010", "011", "012"],  // Beacons in this zone
  
  // Visual
  color: "#FF5733",
  
  created_at: ISODate,
  updated_at: ISODate
}
```

### Beacons Collection (with Zone Reference)

```javascript
{
  _id: ObjectId,
  map_id: ObjectId,
  beacon_id: "010",
  uuid: "B9407F30-...",
  major: 12345,
  minor: 1,
  name: "Lab Entrance",
  
  // Position
  position: { x: 0, y: 0 },
  
  // Zone assignment
  zone_id: "zone_1",              // References zones.zone_id
  zone_name: "Lab Entrance",      // For quick lookup
  
  // Coverage
  coverage_radius: 5,              // meters (optional)
  
  is_active: true,
  created_at: ISODate
}
```

---

## 🔄 Complete Flow: Zone Detection

### Flow 1: Map Creation (Automatic Zone Creation)

```
1. User walks through LogiLab
2. App records 30 fingerprint points
3. Backend receives data
4. Backend analyzes:
   ├─→ Clusters points by location
   ├─→ Identifies 10 distinct areas (one per beacon)
   ├─→ Creates 10 zones automatically
   └─→ Assigns each beacon to its zone
5. Map is created with zones and beacon assignments
```

### Flow 2: Real-Time Zone Detection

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

### Flow 3: Zone Transition Detection

```
1. User moves from Zone A to Zone B
2. App detects:
   ├─→ Previous: B2 strong → Zone A
   └─→ Current: B3 strong → Zone B

3. Zone change detected:
   ├─→ Record: exit_time for Zone A
   ├─→ Record: enter_time for Zone B
   └─→ Log zone transition

4. Update UI:
   └─→ "You entered: Storage Area"
```

---

## 🎨 Visual Representation

### On Floor Plan Map

```
┌─────────────────────────────────────┐
│  Floor Plan with Zones                │
├─────────────────────────────────────┤
│                                     │
│  [Zone 1: Lab Entrance]             │
│  ┌─────┐                            │
│  │     │                            │
│  │ 📍B1│                            │
│  └─────┘                            │
│                                     │
│  [Zone 2: Robot/AGV Area]           │
│  ┌──────────────────┐               │
│  │                  │               │
│  │ 📍B2  📍B5  📍B8│               │
│  │                  │               │
│  └──────────────────┘               │
│                                     │
│  [Zone 3: Storage Area]              │
│  ┌──────────────┐                   │
│  │              │                   │
│  │ 📍B3  📍B9  │                   │
│  │              │                   │
│  └──────────────┘                   │
│                                     │
└─────────────────────────────────────┘

Legend:
📍 = Beacon (with zone assignment)
[Zone Name] = Zone boundary
```

---

## 💡 Simple Answer to Your Question

### Q: How do we mark zones?

**Answer:** Two ways:

1. **Automatic (Recommended):**
   - During map creation, backend analyzes position clusters
   - Automatically creates zones based on where user walked
   - Each zone represents an area with many position points

2. **Manual (Admin):**
   - Admin draws polygons on floor plan
   - Or defines zones by center + radius
   - Saves zone definitions

### Q: How do we know which beacon relates to which zone?

**Answer:** Three ways:

1. **Position-based:**
   - Beacon position is inside zone polygon → Beacon belongs to zone
   - Example: B2 at (2, 3) is inside "Robot/AGV Area" polygon

2. **Assignment-based:**
   - Admin manually assigns: "B2 → Robot/AGV Area zone"
   - Stored in database: `beacon.zone_id = "zone_2"`

3. **Proximity-based (Real-time):**
   - User near B2 → Check B2.zone_id → User is in that zone
   - Example: User near B2 → B2.zone_id = "zone_2" → "Robot/AGV Area"

---

## 🎯 Recommended Setup for Your 10 Beacons

### Zone Assignment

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

## 📊 Summary

**Zone Marking:**
- ✅ Automatic during map creation (recommended)
- ✅ Manual by admin (draw polygons)
- ✅ Based on position clusters

**Beacon-Zone Relationship:**
- ✅ Each beacon has `zone_id` field
- ✅ Beacons assigned based on position
- ✅ Multiple beacons can be in same zone
- ✅ Real-time detection: User near beacon → Check beacon.zone_id → User in that zone

**Simple Rule:**
```
User Position → Detect Nearby Beacons → Check Beacon.zone_id → User is in that Zone
```

---

This is how zones and beacons work together! 🎯



