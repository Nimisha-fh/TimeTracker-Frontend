# Install ADB (Android Debug Bridge)

## Why You Need ADB

ADB is needed to detect your Android phone and install the app.

## Option 1: Download Platform Tools (Recommended)

1. **Download:**
   - Go to: https://dl.google.com/android/repository/platform-tools-latest-windows.zip
   - Or search: "Android Platform Tools download"

2. **Extract:**
   - Extract to: `C:\platform-tools`
   - You should have: `C:\platform-tools\adb.exe`

3. **Add to PATH:**
   - Open System Properties → Environment Variables
   - Edit "Path" under User variables
   - Add: `C:\platform-tools`
   - Click OK

4. **Verify:**
   - Close and reopen terminal
   - Run: `adb version`
   - Should show ADB version

## Option 2: Use Chocolatey (If Installed)

```powershell
choco install adb
```

## Option 3: Install Android Studio (Full SDK)

- Download Android Studio
- Install it
- ADB will be included
- Location: `C:\Users\YourName\AppData\Local\Android\Sdk\platform-tools`

## After Installing ADB

1. **Connect your phone via USB**
2. **Enable USB debugging** (already done)
3. **Run:** `adb devices`
4. **You should see your device listed**
5. **If you see "unauthorized":**
   - Check your phone screen
   - Allow USB debugging when prompted
   - Check "Always allow from this computer"

## Then Build

Once ADB detects your device:
```bash
npx expo run:android
```

---

**Quick Test:**
After installing, run:
```bash
adb devices
```

You should see:
```
List of devices attached
XXXXXXXX    device
```

If you see "device" (not "unauthorized"), you're good to go! ✅

