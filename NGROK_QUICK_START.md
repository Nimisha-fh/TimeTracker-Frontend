# 🚀 Quick Start: ngrok Setup

## Current Situation
- ✅ Backend running on: `http://10.209.117.65:8000`
- ❌ Phone IP: `10.210.251.154` (different subnet)
- ❌ Cannot connect due to network isolation

---

## Solution: ngrok Tunnel

### Option A: Automatic (if ngrok is downloaded)

1. **Download ngrok** from the browser window that just opened
2. **Extract** the ZIP file to your Downloads folder
3. **Double-click** `start-ngrok-tunnel.bat` in this project folder
4. **Copy** the HTTPS URL that appears (looks like `https://xxxx.ngrok-free.app`)
5. **Tell me the URL** and I'll update your config automatically!

---

### Option B: Manual Steps

#### Step 1: Download & Extract
- Download from: https://ngrok.com/download
- Extract `ngrok.exe` to: `C:\Users\IT\Downloads\`

#### Step 2: Run ngrok
Open PowerShell and run:
```powershell
cd C:\Users\IT\Downloads
.\ngrok.exe http 8000
```

#### Step 3: Copy the URL
You'll see output like this:
```
Forwarding    https://abc123def456.ngrok-free.app -> http://localhost:8000
```

**Copy the HTTPS URL** (the `https://abc123def456.ngrok-free.app` part)

#### Step 4: Tell Me the URL
Paste the URL here, and I'll:
- ✅ Update your `backend-config.ts` automatically
- ✅ Restart your app with the new config
- ✅ Test the connection
- ✅ Get you up and running!

---

## Alternative: Try Mobile Hotspot Again

If ngrok is too complicated, we can still try mobile hotspot:

1. Open Settings → Mobile hotspot
2. Turn it ON
3. Connect your phone to the hotspot
4. I'll update the config with the new IP

---

## What Happens Next

Once you give me the ngrok URL:

1. **I'll update** `backend-config.ts`:
   ```typescript
   NGROK_URL: 'https://your-url-here.ngrok-free.app'
   ```

2. **You restart** your React Native app:
   ```bash
   yarn start --reset-cache
   ```

3. **Your phone connects** through the ngrok tunnel! ✅

---

## Quick Test

After setup, test from your phone's browser:
```
https://your-ngrok-url.ngrok-free.app/health
```

You should see JSON response with `"success": true` ✅

---

**Let me know:**
- Did ngrok download finish?
- What's the ngrok HTTPS URL?
- Or should we try a different approach?

