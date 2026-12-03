# Local Build Setup Guide

## Step 1: Install Java JDK 17

1. **Download Java JDK 17:**
   - Go to: https://adoptium.net/temurin/releases/?version=17
   - Select:
     - **Operating System:** Windows
     - **Architecture:** x64
     - **Package Type:** JDK
   - Click "Latest Release" to download

2. **Install:**
   - Run the downloaded installer (.msi file)
   - Follow the installation wizard
   - **Important:** Check "Add to PATH" during installation
   - Install to default location (usually `C:\Program Files\Eclipse Adoptium\`)

3. **Verify Installation:**
   After installation, we'll verify it works.

---

## Step 2: Set JAVA_HOME (if needed)

If Java is installed but not detected, we'll set JAVA_HOME environment variable.

---

## Step 3: Build and Install

Once Java is installed:

```bash
npx expo run:android
```

This will:
- ✅ Build the APK on your computer
- ✅ Automatically install on your connected phone
- ✅ Automatically start the app

---

## Troubleshooting

### Java not detected after installation:
1. Close and reopen terminal
2. Or set JAVA_HOME manually:
   ```powershell
   $env:JAVA_HOME = "C:\Program Files\Eclipse Adoptium\jdk-17.x.x-hotspot"
   ```

### Build fails:
- Make sure phone is connected
- Make sure USB debugging is enabled
- Check that device appears: `adb devices` (if adb is in PATH)

---

## Time Estimate

- **Java Installation:** ~5 minutes
- **Build Time:** ~10-15 minutes (first time, faster after)
- **Total:** ~15-20 minutes

Much faster than waiting 2+ hours in EAS queue! 🚀

