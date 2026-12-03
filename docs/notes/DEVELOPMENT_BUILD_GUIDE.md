# Development Build Setup Guide

## ✅ Step 1: Install Dependencies (DONE)
- ✅ `expo-dev-client` installed
- ✅ `app.json` updated with plugin
- ✅ EAS CLI installed

---

## 📝 Step 2: Login to Expo

Open your terminal and run:

```bash
eas login
```

**You'll be prompted to:**
- Enter your Expo account email/username
- Enter your password
- Or create a new account if you don't have one

**Note:** If you don't have an Expo account, create one at: https://expo.dev/signup

---

## ⚙️ Step 3: Configure EAS Build

After logging in, run:

```bash
eas build:configure
```

This will create an `eas.json` file with build configurations.

---

## 🏗️ Step 4: Create Development Build

### For Android:

```bash
eas build --platform android --profile development
```

**What happens:**
1. EAS will upload your project to Expo servers
2. Build the Android APK in the cloud (takes 10-20 minutes)
3. Provide a download link when complete

**After build completes:**
1. Download the `.apk` file
2. Transfer to your Android phone
3. Install it (you may need to enable "Install from unknown sources")
4. Open the app - it will connect to your dev server

---

## 🔄 Step 5: Connect to Dev Server

After installing the development build:

1. **Start your dev server** (if not already running):
   ```bash
   yarn start
   ```

2. **Open the development build app** on your phone

3. **Scan the QR code** or enter the URL manually

4. **Your app will load** - now with real beacon support!

---

## ✅ Step 6: Verify Real Beacons Work

After the app loads, check the console logs. You should see:

```
📡 [BeaconService] ✅ Library loaded successfully - Real beacon mode available
📡 [BeaconService] Real Mode - Detected Beacons: X
```

**NOT:**
```
📡 [BeaconService] Mock Mode - Detected Beacons
```

---

## 🎯 Alternative: Local Build (If EAS Build Doesn't Work)

If you prefer to build locally (requires Android Studio):

```bash
# Install Android Studio first, then:
npx expo prebuild
npx expo run:android
```

This will build and install directly on a connected Android device.

---

## 📱 Important Notes

1. **Development build is different from Expo Go:**
   - Development build = Custom app with native modules
   - Expo Go = Generic app without native modules

2. **After installing development build:**
   - You can still use the same dev server
   - You can still hot reload
   - But now native modules work!

3. **You only need to build once:**
   - After installing, just use the dev server
   - Rebuild only if you add new native modules

---

## 🐛 Troubleshooting

### Build fails:
- Check your Expo account is active
- Ensure `app.json` is valid
- Check internet connection

### App doesn't connect to dev server:
- Make sure phone and computer are on same network
- Or use tunnel: `yarn start:tunnel`

### Still seeing "Mock Mode":
- Make sure you opened the development build app (not Expo Go)
- Check console logs for library loading errors

---

## 🎉 Success!

Once you see "Real Mode" in logs, your beacons will be detected!

