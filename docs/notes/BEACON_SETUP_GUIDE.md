# Beacon Setup Guide - Development Build Required

## ⚠️ Important: Expo Go Limitation

**`react-native-beacons-manager` requires a development build (not Expo Go).**

Expo Go cannot run native modules like beacon scanning. You must create a development build.

---

## 📋 Setup Steps

### Step 1: Install Dependencies

Already done:
```bash
yarn add react-native-beacons-manager
```

### Step 2: Create Expo Development Build

#### Option A: EAS Build (Recommended)

1. **Install EAS CLI:**
   ```bash
   npm install -g eas-cli
   ```

2. **Login to Expo:**
   ```bash
   eas login
   ```

3. **Configure EAS:**
   ```bash
   eas build:configure
   ```

4. **Build for Android:**
   ```bash
   eas build --platform android --profile development
   ```

5. **Build for iOS (if needed):**
   ```bash
   eas build --platform ios --profile development
   ```

#### Option B: Local Development Build

1. **Install Expo Dev Client:**
   ```bash
   npx expo install expo-dev-client
   ```

2. **Prebuild (generates native code):**
   ```bash
   npx expo prebuild
   ```

3. **Run on Android:**
   ```bash
   npx expo run:android
   ```

4. **Run on iOS:**
   ```bash
   npx expo run:ios
   ```

---

## ✅ Implementation Complete

The beacon service is fully implemented according to the contract:

### ✅ Contract Requirements Met:

1. **MAC Address Detection:**
   - Detects MAC addresses from beacon scanning
   - Handles both Android (direct MAC) and iOS (UUID+Major+Minor)

2. **MAC → Beacon ID Mapping:**
   - Uses `MAC_TO_BEACON_ID` mapping table
   - Maps detected MAC addresses to beacon_id
   - Sends `beacon_id` (not MAC) to backend

3. **Bluetooth Permissions:**
   - Requests Android permissions (Location, Bluetooth)
   - Requests iOS location authorization
   - Handles permission denial gracefully

4. **Scanning Frequency:**
   - Scans every 2 seconds (contract requirement)
   - Uses native event listeners for real-time detection
   - Polls every 2 seconds as backup

5. **Error Handling:**
   - Handles library unavailability (Expo Go)
   - Logs warnings when beacons not detected
   - Continues scanning even with errors

---

## 🧪 Testing

### Before Testing:

1. **Create development build** (see Step 2 above)
2. **Install build on physical device** (beacons don't work on emulators)
3. **Enable Bluetooth** on device
4. **Grant permissions** when app requests them
5. **Power on beacons** and ensure they're broadcasting

### Test Checklist:

- [ ] App requests Bluetooth permissions
- [ ] Permissions granted
- [ ] Beacon scanning starts
- [ ] Beacons detected (check console logs)
- [ ] MAC addresses mapped to beacon_id
- [ ] `beacon_id` sent to backend (not MAC)
- [ ] Position tracking works

---

## 📱 Device Requirements

- **Physical Device Required:** Beacons don't work on emulators/simulators
- **Android:** API 21+ (Lollipop)
- **iOS:** iOS 8.0+
- **Bluetooth:** Must be enabled
- **Location:** Must be enabled (required for beacon scanning)

---

## 🔍 Debugging

### Check Console Logs:

Look for these log messages:
- `📡 [BeaconService] ✅ Real beacon scanning started`
- `📡 [BeaconService] Mapped beacon: { mac, beacon_id, rssi }`
- `📡 [BeaconService] Real Mode - Detected Beacons: X`

### Common Issues:

1. **"Library not available":**
   - Solution: Create development build (not Expo Go)

2. **"No beacons detected":**
   - Check: Beacons are powered on
   - Check: Bluetooth is enabled
   - Check: You're close to beacons
   - Check: MAC addresses match mapping table

3. **"Permissions denied":**
   - Solution: Go to device settings and grant permissions manually

4. **"Unknown beacon (not in mapping table)":**
   - Solution: Add MAC address to `MAC_TO_BEACON_ID` mapping

---

## 📝 MAC Address Mapping

Current mapping (from contract):
```typescript
"D1:82:04:30:D9:E2": "018",  // Packaging Area
"F6:15:9E:55:4D:CB": "010",  // Picking Area
"E1:B0:A5:05:78:0B": "015",  // Main Gate
"FA:0D:D8:08:A8:EE": "017",  // Conveyor Belt
"D6:D4:B4:28:CC:EE": "019"   // Material Area
```

If you detect a new beacon, add it to `src/services/BeaconService/index.ts`.

---

## 🚀 Next Steps

1. Create development build
2. Install on physical device
3. Test beacon detection
4. Verify MAC → Beacon ID mapping
5. Test position tracking

---

## 📚 Contract Compliance

This implementation follows `FRONTEND_BACKEND_CONTRACT.md` exactly:

- ✅ Detects MAC addresses from beacon scanning
- ✅ Maps MAC → Beacon ID using mapping table
- ✅ Sends `beacon_id` (not MAC) to backend
- ✅ Scans every 2 seconds
- ✅ Handles permissions properly
- ✅ Continues scanning on errors (except 5 consecutive errors)



