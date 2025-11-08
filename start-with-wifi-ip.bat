@echo off
REM Start Metro with WiFi IP (bypasses VPN IP issue)
REM This allows physical devices to connect

echo ========================================
echo   Starting Metro with WiFi IP
echo ========================================
echo.
echo This will make Metro accessible from:
echo - Physical devices (phones/tablets)
echo - Android/iOS emulators
echo - Same WiFi network devices
echo.

REM Set the WiFi IP (not VPN IP)
set REACT_NATIVE_PACKAGER_HOSTNAME=10.244.207.81

echo Metro will run on: %REACT_NATIVE_PACKAGER_HOSTNAME%:8082
echo.
echo Starting Metro bundler...
echo.

REM Start Metro with the WiFi IP
yarn start

pause

