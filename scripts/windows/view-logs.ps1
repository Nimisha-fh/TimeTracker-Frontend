# Quick script to view device logs
$adbPath = "C:\Users\IT\AppData\Local\Android\Sdk\platform-tools\adb.exe"

if (-not (Test-Path $adbPath)) {
    Write-Host "❌ ADB not found at: $adbPath" -ForegroundColor Red
    exit 1
}

Write-Host "📱 Streaming logs from device..." -ForegroundColor Cyan
Write-Host "Press Ctrl+C to stop`n" -ForegroundColor Yellow

# Clear old logs
& $adbPath logcat -c

# Stream filtered logs
& $adbPath logcat | Select-String -Pattern "ReactNativeJS|BeaconsManager|Beacon|BLE|TimeTracker"

