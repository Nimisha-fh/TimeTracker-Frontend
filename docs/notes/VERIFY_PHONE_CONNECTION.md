# How to Verify Phone is Connected Properly

## Quick Check Command

Run this in your terminal:
```bash
adb devices
```

## What You Should See

### ✅ **GOOD - Properly Connected:**
```
List of devices attached
RZ8M90ABCDE    device
```
- You see a device ID (like `RZ8M90ABCDE`)
- Status shows `device` (not `unauthorized`)
- **This means: Connected and ready! ✅**

### ⚠️ **UNAUTHORIZED - Need to Allow:**
```
List of devices attached
RZ8M90ABCDE    unauthorized
```
- Device is detected but not authorized
- **Fix:** Check your phone screen
  - Look for "Allow USB debugging?" popup
  - Tap "Allow" or "OK"
  - Check "Always allow from this computer"
  - Then run `adb devices` again

### ❌ **NOT CONNECTED:**
```
List of devices attached

```
- Empty list (no devices)
- **Fix:** Follow troubleshooting steps below

---

## Step-by-Step Verification

### Step 1: Physical Connection
- [ ] USB cable is plugged into phone
- [ ] USB cable is plugged into computer
- [ ] Try a different USB port on computer
- [ ] Try a different USB cable (if possible)
- [ ] Make sure cable supports data transfer (not just charging)

### Step 2: Phone Settings
- [ ] **Developer Options enabled:**
  - Settings → About Phone → Tap "Build Number" 7 times
  - You should see "You are now a developer!"

- [ ] **USB Debugging enabled:**
  - Settings → Developer Options
  - Enable "USB Debugging"
  - Enable "USB Debugging (Security settings)" if available

- [ ] **Screen unlocked:**
  - Unlock your phone screen
  - Keep it unlocked while connecting

### Step 3: Check Phone Screen
- [ ] Look for popup: "Allow USB debugging?"
- [ ] Tap "Allow" or "OK"
- [ ] Check "Always allow from this computer" (optional but recommended)
- [ ] If no popup appears, disconnect and reconnect USB

### Step 4: USB Connection Mode
- [ ] When you connect USB, check notification on phone
- [ ] Tap the USB notification
- [ ] Select "File Transfer" or "MTP" mode (not "Charging only")
- [ ] Some phones: Settings → Developer Options → "Select USB Configuration" → "File Transfer"

### Step 5: Test Connection
Run in terminal:
```bash
adb devices
```

**Expected result:**
```
List of devices attached
XXXXXXXXX    device
```

---

## Troubleshooting

### If Still Not Detected:

1. **Restart ADB:**
   ```bash
   adb kill-server
   adb start-server
   adb devices
   ```

2. **Check USB Drivers:**
   - Windows might need phone-specific USB drivers
   - Check phone manufacturer's website for drivers
   - Or install Android Studio (includes drivers)

3. **Try Different USB Mode:**
   - Disconnect phone
   - Settings → Developer Options → "Select USB Configuration"
   - Try "PTP" or "MTP" mode
   - Reconnect

4. **Check Windows Device Manager:**
   - Open Device Manager (Win + X → Device Manager)
   - Look for your phone under "Portable Devices" or "Android Phone"
   - If you see yellow exclamation mark, drivers are missing

5. **Enable "USB Debugging (Security settings)":**
   - Settings → Developer Options
   - Enable this additional option

---

## Quick Test Commands

```bash
# Check if ADB is working
adb version

# List connected devices
adb devices

# Restart ADB server
adb kill-server
adb start-server

# Check device info (if connected)
adb shell getprop ro.product.model
```

---

## Success Indicators

✅ **You're connected properly when:**
- `adb devices` shows your device with status `device`
- No "unauthorized" status
- You can run `npx expo run:android` successfully

---

**Once connected, you'll see:**
```
List of devices attached
RZ8M90ABCDE    device
```

Then you're ready to build! 🚀

