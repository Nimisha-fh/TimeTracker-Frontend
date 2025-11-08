# Start Metro with WiFi IP (PowerShell version)
# This bypasses VPN IP and allows physical device connections

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  Metro Bundler - WiFi IP Mode" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Get WiFi IP automatically
$wifiIP = (Get-NetIPAddress -AddressFamily IPv4 | Where-Object { 
    $_.IPAddress -notlike "127.*" -and 
    $_.IPAddress -notlike "169.*" -and 
    $_.IPAddress -notlike "172.*"
} | Select-Object -First 1).IPAddress

if ($wifiIP) {
    Write-Host "Detected WiFi IP: $wifiIP" -ForegroundColor Green
} else {
    # Fallback to manual IP
    $wifiIP = "10.244.207.81"
    Write-Host "Using configured IP: $wifiIP" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "Metro will be accessible at:" -ForegroundColor Cyan
Write-Host "  exp://$wifiIP:8082" -ForegroundColor Green
Write-Host ""
Write-Host "This works with:" -ForegroundColor Yellow
Write-Host "  - Physical devices (phones/tablets)" -ForegroundColor White
Write-Host "  - Android emulators" -ForegroundColor White
Write-Host "  - iOS simulators" -ForegroundColor White
Write-Host "  - Any device on same WiFi" -ForegroundColor White
Write-Host ""

# Set environment variable for this session
$env:REACT_NATIVE_PACKAGER_HOSTNAME = $wifiIP

Write-Host "Starting Metro bundler..." -ForegroundColor Green
Write-Host ""

# Navigate to frontend directory and start Metro
cd D:\Projects\TimeTracker\TimeTracker-Frontend
yarn start

