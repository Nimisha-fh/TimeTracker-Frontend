# Quick Java Setup Script
# Run this before building if JAVA_HOME is not set

$env:JAVA_HOME = "C:\Program Files\Eclipse Adoptium\jdk-17.0.17.10-hotspot"
$env:PATH = "$env:JAVA_HOME\bin;$env:PATH"

Write-Host "JAVA_HOME set for this session" -ForegroundColor Green
Write-Host "Java version:" -ForegroundColor Cyan
java -version

Write-Host "`nNow you can run: npx expo run:android" -ForegroundColor Yellow

