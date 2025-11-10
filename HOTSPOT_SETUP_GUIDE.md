# 📱 Mobile Hotspot Setup Guide

## Why You Need This
University WiFi (eduroam) has **AP Isolation** enabled, which prevents your phone from connecting to your laptop even though they're on the same network. This is a security feature.

---

## ✅ Solution: Use Mobile Hotspot

### Step 1: Enable Mobile Hotspot on Your Laptop

**Method A: Using Settings (Recommended)**
1. Press `Win + I` to open Settings
2. Go to: **Network & Internet** → **Mobile hotspot**
3. Turn ON **"Mobile hotspot"**
4. Note the **Network name** and **Password**
5. **Share from**: Select your current WiFi connection (eduroam)

**Method B: Using Command**
```powershell
# Run this in PowerShell as Administrator
Start-Process "ms-settings:network-mobilehotspot"
```

---

### Step 2: Check Your New Hotspot IP

After enabling hotspot, your laptop will get a NEW IP address for the hotspot interface (usually `192.168.137.1`).

**To check:**
```powershell
ipconfig
```

Look for:
- **"Local Area Connection* X"** or **"Wireless LAN adapter Local Area Connection*"**
- Note the IPv4 Address (e.g., `192.168.137.1`)

---

### Step 3: Update Backend Configuration

**IMPORTANT**: You need to update `backend-config.ts` with the NEW hotspot IP!

**File**: `backend-config.ts`

```typescript
export const BACKEND_CONFIG = {
  LOCAL_IP: 'http://192.168.178.157:8000',
  
  // UPDATE THIS with your hotspot IP (usually 192.168.137.1)
  HOTSPOT_IP: 'http://192.168.137.1:8000',  // ← Change this!
  
  AUTO_DETECT_HOTSPOT: true,  // ← Keep this true
};
```

---

### Step 4: Restart Your Backend

After changing the IP:

1. Stop your backend server (Ctrl+C)
2. Restart it:
   ```bash
   # Make sure it's listening on 0.0.0.0:8000
   uvicorn main:app --host 0.0.0.0 --port 8000
   ```

---

### Step 5: Connect Your Phone

1. On your **phone**, go to **WiFi settings**
2. **Disconnect from eduroam**
3. **Connect to your laptop's hotspot** (use the name/password from Step 1)
4. Your phone will get an IP like `192.168.137.x`

---

### Step 6: Test Connection

On your phone, open a web browser and visit:
```
http://192.168.137.1:8000/health
```

If you see JSON response with "healthy", it's working! ✅

---

### Step 7: Run Your App

1. On your laptop, run:
   ```bash
   yarn start
   ```

2. On your phone:
   - Open Expo Go
   - Scan the QR code
   - Your app should now connect to the backend!

---

## 🔥 Common Issues & Fixes

### Issue 1: "Cannot GET /health"
- ✅ **Fix**: Backend is not running. Start it first.

### Issue 2: "Connection refused"
- ✅ **Fix**: Check if backend is listening on `0.0.0.0` (not just `localhost`)
  ```bash
  # Correct way to start backend
  uvicorn main:app --host 0.0.0.0 --port 8000
  ```

### Issue 3: "Timeout error"
- ✅ **Fix**: Windows Firewall might be blocking. Allow Python through firewall.

### Issue 4: Hotspot IP is different
- ✅ **Fix**: Update `HOTSPOT_IP` in `backend-config.ts` with your actual IP

---

## 🎯 Quick Verification Checklist

Before running your app, verify:

- [ ] Mobile hotspot is ON
- [ ] Phone is connected to laptop's hotspot (NOT eduroam)
- [ ] Backend is running on `0.0.0.0:8000`
- [ ] `backend-config.ts` has correct hotspot IP
- [ ] `AUTO_DETECT_HOTSPOT: true` in config
- [ ] Can access `http://192.168.137.1:8000/health` from phone browser

---

## 📝 Notes

- **Data Usage**: Hotspot uses your laptop's internet (eduroam), so you're still using university WiFi for internet.
- **Battery**: Hotspot drains laptop battery faster. Keep it plugged in.
- **Speed**: Should be fast since it's just local communication.
- **Security**: Your hotspot is password-protected, so it's secure.

---

## Alternative: Use ngrok (if hotspot doesn't work)

If mobile hotspot doesn't work for some reason, you can use ngrok to create a public tunnel:

1. Install ngrok: https://ngrok.com/download
2. Run: `ngrok http 8000`
3. Copy the HTTPS URL (e.g., `https://abc123.ngrok.io`)
4. Update `backend-config.ts`:
   ```typescript
   NGROK_URL: 'https://abc123.ngrok.io',
   ```

This creates a public URL that works from anywhere!

