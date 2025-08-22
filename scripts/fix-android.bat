@echo off
echo Fixing Android emulator and ADB issues...

echo Killing ADB server...
adb kill-server

echo Starting ADB server...
adb start-server

echo Restarting emulator...
adb reboot

echo Waiting for device...
adb wait-for-device

echo Android fix completed!
echo You can now try running: yarn start

