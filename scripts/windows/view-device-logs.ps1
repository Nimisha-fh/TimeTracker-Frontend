# View logs from connected Android device
# Filters for React Native, Expo, and Beacon-related logs

Write-Host "📱 Streaming logs from device..." -ForegroundColor Cyan
Write-Host "Press Ctrl+C to stop" -ForegroundColor Yellow
Write-Host ""

# Try to find adb in common locations
$adbPath = $null

# Check if adb is in PATH
try {
    $null = Get-Command adb -ErrorAction Stop
    $adbPath = "adb"
} catch {
    # Try common Android SDK locations
    $possiblePaths = @(
        "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe",
        "$env:USERPROFILE\AppData\Local\Android\Sdk\platform-tools\adb.exe",
        "$env:ANDROID_HOME\platform-tools\adb.exe",
        "C:\Users\$env:USERNAME\AppData\Local\Android\Sdk\platform-tools\adb.exe"
    )
    
    foreach ($path in $possiblePaths) {
        if (Test-Path $path) {
            $adbPath = $path
            break
        }
    }
}

if (-not $adbPath) {
    Write-Host "❌ ADB not found. Please ensure Android SDK platform-tools is in your PATH." -ForegroundColor Red
    Write-Host "Or run this from the directory where you successfully ran 'adb devices'" -ForegroundColor Yellow
    exit 1
}

# Check if device is connected
$devices = & $adbPath devices
if ($devices -notmatch "device$") {
    Write-Host "❌ No device connected. Please connect your phone via USB and enable USB debugging." -ForegroundColor Red
    exit 1
}

Write-Host "✅ Device connected. Starting log stream...`n" -ForegroundColor Green

# Filter for React Native, Expo, and Beacon logs
# ReactNativeJS: JavaScript console.log statements
# ReactNative: Native module logs
# BeaconsManager: Beacon scanning logs
# ExpoModules: Expo module logs
# TimeTracker: Our app-specific logs (if any)

& $adbPath logcat -c  # Clear old logs first
& $adbPath logcat | Select-String -Pattern "ReactNativeJS|ReactNative|BeaconsManager|ExpoModules|TimeTracker|Beacon|BLE|Bluetooth" -Context 0,0

