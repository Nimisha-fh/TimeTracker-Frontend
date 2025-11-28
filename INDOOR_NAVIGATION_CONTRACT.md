# Indoor Navigation Contract

This document is the single source of truth for how the frontend (TimeTracker mobile app) and backend services collaborate to deliver indoor navigation, beacon-based positioning, map creation, and reporting.

---

## 1. Scope & Global Rules

- **Authentication** – All endpoints require the standard Bearer token; a `401` response means the frontend must stop tracking and route the user to login.
- **Coordinate System** – (0,0) is the bottom-left of the floor plan; units are meters; X grows left→right; Y grows bottom→top.
- **Positioning Method** – Beacon-only (WiFi disabled). Frontend always reports `positioning_method: "beacon"`.
- **Beacon Identity** – Frontend maps MAC addresses to logical `beacon_id`s (010, 015, 017, 018, 019, etc.) before sending data. Backend stores canonical info keyed by `beacon_id`.
- **Timestamps** – Unix epoch milliseconds everywhere.
- **Logging** – Both sides log payloads and trace IDs for every request/response pair to speed up debugging.

---

## 2. Map Lifecycle

### 2.1 Create Map – `POST /maps/create`

**Frontend responsibilities**
- Provide the walk-through UI that collects fingerprint points with real X/Y coordinates in meters.
- Populate payload with `floor_plan`, `beacon_configs`, `fingerprint_points`, and force `wifi_access_points: []`.
- Ensure `wifi_signals` on each point is `{}` (WiFi fully disabled).
- Log payload (without sensitive data) before sending.

**Backend responsibilities**
- Validate payload and reject (422) if coordinates are missing/zero or beacon readings are insufficient.
- Run trilateration to derive beacon positions and generate zones automatically.
- Persist the map and return the newly created map object in:
```json
{
  "data": {
    "map": {
      "id": "map_123",
      "name": "...",
      "floor_plan": {...},
      "beacons": [...],
      "zones": [...]
    }
  }
}
```

### 2.2 Query Maps
- `GET /maps` – Returns summaries (id, name, beacon_count, zone_count). Frontend refreshes this list on every focus of Indoor Navigation screen.
- `GET /maps/:id` – Returns the full map object (floor plan, beacons, zones). Used to render current selection.
- `PATCH /maps/:id` – Allows renaming or manual adjustments; schema mirrors the create payload sections being updated.
- `DELETE /maps/:id` – Soft delete; backend returns `409` if the map is currently in use.

### 2.3 Frontend Map Handling
- After successful creation, dispatch Redux actions to set `currentMap` and refresh available maps.
- Indoor Navigation screen displays the selected map (floor image if available, beacons, zones) and exposes controls for start/stop tracking.

---

## 3. Position Handling (Critical Path)

### 3.1 Beacon Scanning (Frontend)
- Use `react-native-beacons-manager` in development builds to request BLE + Location permissions, start ranging, and gather real RSSI data.
- Convert every detected beacon to the contract shape:
  - `beacon_id` (via MAC mapping)
  - `mac_address`
  - `uuid`, `major`, `minor`
  - `rssi`
  - `proximity` (optional, meters)
- Mock mode is only allowed when the native module is missing (Expo Go). Real builds must log `NativeModules.BeaconsManager: true`.

### 3.2 Position Reporting – `POST /indoor-navigation/position`

**Request (frontend)**:
```json
{
  "map_id": "map_123",
  "timestamp": 1764078123456,
  "positioning_method": "beacon",
  "beacon_readings": [
    {
      "beacon_id": "015",
      "mac_address": "E1:B0:A5:05:78:0B",
      "uuid": "B9407F30-F5F8-466E-AFF9-25557B621B60",
      "major": 0,
      "minor": 0,
      "rssi": -77,
      "proximity": 1.8
    },
    "... more readings ..."
  ],
  "wifi_readings": [],
  "device": {
    "id": "android-uuid",
    "platform": "android",
    "model": "Pixel 6",
    "app_version": "1.0.0-dev"
  }
}
```

**Frontend rules**
- Never send pre-computed coordinates; the backend owns trilateration.
- Send once every ~2 seconds while tracking is active.
- Stop sending immediately if:
  - `401` is returned (auth issue).
  - More than 5 consecutive non-2xx responses arrive.
  - User logs out or disables tracking.
- Log every payload + response status for traceability.

**Backend response**
```json
{
  "data": {
    "position": { "x": 4.3, "y": 6.1 },
    "zone": { "zone_id": "zone_a", "name": "Packaging" },
    "confidence": 0.86
  },
  "meta": { "tracking_session_id": "sess_789" }
}
```

**Backend rules**
- Validate readings; return `422` with `errors[]` if payload malformed.
- Return `409` with `reason` if trilateration fails (e.g., insufficient beacons).
- Return `401` if token invalid (frontend must stop tracking).
- Store raw readings + computed position for history.

### 3.3 Path Rendering (Frontend)
- Plot successive positions on the map canvas, smoothing jitter when confidence < threshold.
- Display the current zone label; if backend returns `null`, show “Zone unknown”.
- Maintain an in-memory session path to support the “Indoor Path” report trigger.

---

## 4. Reporting – Indoor Path

- **Endpoint:** `GET /reports/indoor-path`
- **Query params:** `map_id`, `start_time`, `end_time` (defaults to current workday if omitted).
- **Backend output:** PDF/CSV that contains:
  - Map snapshot reference.
  - Ordered list of `(timestamp, x, y, zone)` entries.
  - Zone transition summary with dwell times.
  - Totals (distance, zones visited, duration).
- **Frontend UI:**
  - New button in Analytics screen (“Download Indoor Path Report”).
  - Optional shortcut on Indoor Navigation screen (“Export Today’s Path”) that hits the same endpoint.
  - Download the file and pass to the platform sharing intent / file viewer.

---

## 5. Health & Beacon Utilities

- `GET /indoor-navigation/beacons` – Backend returns the authoritative list of beacon IDs, MACs, names, last calibration timestamp.
- `GET /indoor-navigation/health` – Backend exposes subsystem status (trilateration engine, zone service, DB). Frontend can ping this for diagnostics.

---

## 6. Error Contract

| HTTP | Backend payload example | Frontend action |
|------|------------------------|-----------------|
| 400 | `{ "errors": [{ "field": "fingerprint_points[0].position", "message": "required" }] }` | Highlight field in UI, stop submission |
| 401 | `{ "error": "unauthorized" }` | Logout user, stop tracking |
| 409 | `{ "error": "insufficient_readings", "details": "Need >=3 beacons" }` | Show toast, pause tracking |
| 422 | `{ "errors": [{ "code": "INVALID_BEACON_READINGS", "message": "..." }] }` | Log payload, stop after threshold |
| 5xx | `{ "error": "server_error", "trace_id": "abc123" }` | Retry with exponential backoff; surface error |

Every error must include either `errors[]` or `error` + `trace_id`. Frontend logs `trace_id` to help backend investigate.

---

## 7. Logging Expectations

**Frontend**
- Log initialization mode (`Mock Mode` vs `Real Mode`) and whether `NativeModules.BeaconsManager` is available.
- For every API call: endpoint, payload snippet, response status, error details.
- Track map selection changes, tracking start/stop events, zone transitions, and consecutive error counter state.

**Backend**
- Log incoming map creation requests (user, number of fingerprint points, map size).
- Log each position post (session ID, user ID, number of beacons, computed coordinates, zone, confidence).
- Include `trace_id` on all error responses and in backend logs.

---

## 8. Ownership Summary

| Functionality | Frontend | Backend |
|---------------|----------|---------|
| Map collection UI | ✅ | |
| Map persistence, auto zone/beacon calc | | ✅ |
| Beacon scanning (real device) | ✅ | |
| Position calculation | | ✅ |
| Live position visualization | ✅ | |
| Path history storage | | ✅ |
| Indoor Path report download trigger | ✅ | |
| Indoor Path report generation | | ✅ |

Both teams must adhere strictly to this contract to avoid regressions and ensure real beacon deployments behave consistently across development and production builds.

