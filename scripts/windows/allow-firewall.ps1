# Allow backend and Metro bundler through Windows Firewall
# Run this script as Administrator

Write-Host "Adding Windows Firewall rules for TimeTracker..." -ForegroundColor Green

# Allow Backend Server (port 8000)
New-NetFirewallRule -DisplayName "TimeTracker Backend Server" -Direction Inbound -Protocol TCP -LocalPort 8000 -Action Allow -Profile Any

# Allow Metro Bundler (port 8081)
New-NetFirewallRule -DisplayName "TimeTracker Metro Bundler" -Direction Inbound -Protocol TCP -LocalPort 8081 -Action Allow -Profile Any

# Allow Expo Dev Server (port 8082)
New-NetFirewallRule -DisplayName "TimeTracker Expo Dev Server" -Direction Inbound -Protocol TCP -LocalPort 8082 -Action Allow -Profile Any

Write-Host "Firewall rules added successfully!" -ForegroundColor Green
Write-Host "You can now connect your phone to the app." -ForegroundColor Cyan





