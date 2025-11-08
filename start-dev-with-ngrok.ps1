# TimeTracker Development Startup Script with ngrok
# This script starts ngrok, updates backend config, and starts Metro

Write-Host "🚀 Starting TimeTracker Development Environment..." -ForegroundColor Cyan
Write-Host ""

# Step 1: Check if ngrok is available
Write-Host "📡 Checking ngrok..." -ForegroundColor Yellow
if (-not (Test-Path "$env:USERPROFILE\ngrok.exe")) {
    Write-Host "❌ ngrok.exe not found in user profile!" -ForegroundColor Red
    Write-Host "Please install ngrok from: https://ngrok.com/download" -ForegroundColor Yellow
    exit 1
}
Write-Host "✅ ngrok found" -ForegroundColor Green

# Step 2: Start ngrok in background and capture output
Write-Host ""
Write-Host "🌐 Starting ngrok tunnel for backend (port 8000)..." -ForegroundColor Yellow

# Kill any existing ngrok processes
Get-Process | Where-Object {$_.ProcessName -like "*ngrok*"} | Stop-Process -Force -ErrorAction SilentlyContinue

# Start ngrok and save output to temp file
$ngrokLogFile = "$env:TEMP\ngrok-output.txt"
Start-Process -FilePath "$env:USERPROFILE\ngrok.exe" -ArgumentList "http", "8000", "--log=stdout" -NoNewWindow -RedirectStandardOutput $ngrokLogFile

# Wait for ngrok to start
Write-Host "⏳ Waiting for ngrok to initialize..." -ForegroundColor Yellow
Start-Sleep -Seconds 8

# Extract ngrok URL from log or API
try {
    $ngrokUrl = (Invoke-WebRequest -Uri "http://localhost:4040/api/tunnels" -UseBasicParsing | ConvertFrom-Json).tunnels[0].public_url
    
    if ($ngrokUrl -like "http://*") {
        $ngrokUrl = $ngrokUrl -replace "^http://", "https://"
    }
    
    Write-Host "✅ ngrok tunnel started!" -ForegroundColor Green
    Write-Host "🔗 Public URL: $ngrokUrl" -ForegroundColor Cyan
} catch {
    Write-Host "❌ Failed to get ngrok URL. Please check ngrok manually." -ForegroundColor Red
    Write-Host "Opening ngrok web interface..." -ForegroundColor Yellow
    Start-Process "http://localhost:4040"
    Write-Host ""
    Write-Host "Please copy the HTTPS URL from ngrok and paste it here:" -ForegroundColor Yellow
    $ngrokUrl = Read-Host "ngrok URL"
}

# Step 3: Update backend-config.ts
Write-Host ""
Write-Host "📝 Updating backend-config.ts..." -ForegroundColor Yellow

$configPath = "backend-config.ts"
if (Test-Path $configPath) {
    $configContent = Get-Content $configPath -Raw
    
    # Replace NGROK_URL value
    $configContent = $configContent -replace "NGROK_URL: '[^']*'", "NGROK_URL: '$ngrokUrl'"
    $configContent = $configContent -replace "NGROK_URL: null", "NGROK_URL: '$ngrokUrl'"
    
    Set-Content -Path $configPath -Value $configContent
    Write-Host "✅ backend-config.ts updated with ngrok URL" -ForegroundColor Green
} else {
    Write-Host "⚠️ backend-config.ts not found, skipping..." -ForegroundColor Yellow
}

# Step 4: Display instructions
Write-Host ""
Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Cyan
Write-Host "✅ SETUP COMPLETE!" -ForegroundColor Green
Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Cyan
Write-Host ""
Write-Host "📋 Next Steps:" -ForegroundColor Yellow
Write-Host "1. ✅ ngrok is running: $ngrokUrl" -ForegroundColor White
Write-Host "2. ✅ backend-config.ts is updated" -ForegroundColor White
Write-Host "3. 🚀 Starting Metro Bundler..." -ForegroundColor White
Write-Host ""
Write-Host "Press Ctrl+C to stop this script and Metro" -ForegroundColor Gray
Write-Host ""

# Step 5: Start Metro in tunnel mode
Write-Host "🚀 Starting Metro Bundler in tunnel mode..." -ForegroundColor Yellow
Write-Host ""

npx expo start --tunnel --clear

# Cleanup on exit
Write-Host ""
Write-Host "🛑 Stopping development environment..." -ForegroundColor Yellow
Get-Process | Where-Object {$_.ProcessName -like "*ngrok*"} | Stop-Process -Force -ErrorAction SilentlyContinue
Write-Host "✅ Cleanup complete" -ForegroundColor Green

