# 🌐 ngrok Setup Guide - Alternative Solution

## What is ngrok?
ngrok creates a **secure public URL** that tunnels to your local backend. Your phone can then access the backend through this public URL, bypassing AP Isolation completely.

---

## ✅ Step-by-Step Setup

### Step 1: Install ngrok

1. Go to: https://ngrok.com/download
2. Download for Windows
3. Extract the ZIP file
4. Or use Chocolatey:
   ```powershell
   choco install ngrok
   ```

---

### Step 2: Create ngrok Account (Free)

1. Go to: https://dashboard.ngrok.com/signup
2. Sign up (free account is enough)
3. Get your **authtoken** from: https://dashboard.ngrok.com/get-started/your-authtoken

---

### Step 3: Configure ngrok

```powershell
# Add your authtoken (one-time setup)
ngrok config add-authtoken YOUR_TOKEN_HERE
```

---

### Step 4: Start Your Backend

Make sure your backend is running:

```bash
cd D:\Projects\TimeTracker\TimeTracker-Backend
uvicorn main:app --host 0.0.0.0 --port 8000
```

---

### Step 5: Start ngrok Tunnel

Open a **NEW terminal** and run:

```bash
ngrok http 8000
```

You'll see output like:

```
ngrok                                                               

Session Status    online
Account           Your Name (Plan: Free)
Version           3.x.x
Region            Europe (eu)
Latency           23ms
Web Interface     http://127.0.0.1:4040
Forwarding        https://abc123def456.ngrok-free.app -> http://localhost:8000

Connections       ttl  opn  rt1  rt5  p50  p90
                  0    0    0.00 0.00 0.00 0.00
```

**Copy the HTTPS URL** (e.g., `https://abc123def456.ngrok-free.app`)

---

### Step 6: Update Backend Configuration

Edit `backend-config.ts`:

```typescript
export const BACKEND_CONFIG = {
  LOCAL_IP: 'http://192.168.178.157:8000',
  HOTSPOT_IP: 'http://10.209.117.65:8000',
  
  // ADD YOUR NGROK URL HERE (with https://)
  NGROK_URL: 'https://abc123def456.ngrok-free.app',  // ← Paste your URL
  
  USE_MOCK: false,
  AUTO_DETECT_HOTSPOT: true,
};
```

**IMPORTANT**: 
- Use the HTTPS URL (not http)
- Don't add `:8000` to the ngrok URL
- Don't add trailing slash

---

### Step 7: Restart Your App

1. Stop Metro bundler (Ctrl+C)
2. Clear cache and restart:
   ```bash
   yarn start --reset-cache
   ```

---

### Step 8: Test Connection

From your phone's browser, visit:
```
https://abc123def456.ngrok-free.app/health
```

You should see:
```json
{
  "success": true,
  "message": "Health check completed",
  ...
}
```

✅ **It works!** Your app can now connect!

---

## 🎯 Advantages of ngrok

- ✅ Works from **anywhere** (not just same network)
- ✅ Works with **university AP Isolation**
- ✅ Both devices stay on eduroam
- ✅ HTTPS encryption (secure)
- ✅ Can share with team members for testing
- ✅ No need to change WiFi networks

---

## ⚠️ Limitations (Free Plan)

- ❌ URL changes each time you restart ngrok
- ❌ Slower than direct connection (adds latency ~50-200ms)
- ❌ Requires internet connection
- ❌ Request limits (40 requests/minute on free plan)

**Solution for changing URL:**
- Upgrade to paid plan ($8/month) for **fixed URL**
- Or just update `NGROK_URL` each time you restart

---

## 🔥 Pro Tips

### 1. Keep ngrok Running

Don't close the ngrok terminal! Keep it running while developing.

### 2. Monitor Requests

Open http://localhost:4040 in your browser to see all API requests in real-time.

### 3. Auto-restart Backend

If your backend crashes, ngrok will show errors. Just restart the backend.

### 4. Backend Configuration Priority

The app uses URLs in this order:
1. ✅ NGROK_URL (if set) ← Highest priority
2. PUBLIC_URL (if set)
3. HOTSPOT_IP (if AUTO_DETECT_HOTSPOT is true)
4. LOCAL_IP (default)

---

## 🆚 ngrok vs Mobile Hotspot Comparison

| Feature | Mobile Hotspot | ngrok |
|---------|---------------|-------|
| **Speed** | ⚡ Fast (local) | 🐌 Slower (internet) |
| **Setup** | ⚙️ Medium | ⚙️ Easy |
| **Stability** | ✅ Very stable | ✅ Stable |
| **Offline** | ✅ Works offline | ❌ Needs internet |
| **Cost** | 💰 Free | 💰 Free (limited) |
| **IP Changes** | 📍 When hotspot restarts | 📍 When ngrok restarts |
| **Sharing** | ❌ Only your device | ✅ Anyone with URL |

---

## 🔧 Troubleshooting

### Issue: "tunnel not found"
- ✅ Check if ngrok is still running
- ✅ Copy the NEW URL from ngrok terminal

### Issue: "502 Bad Gateway"
- ✅ Backend is not running. Start it first.

### Issue: "Too many requests"
- ✅ Free plan limit reached. Wait 1 minute or upgrade.

### Issue: App still uses old IP
- ✅ Clear app cache: `yarn start --reset-cache`
- ✅ Reload app on phone (shake → Reload)

---

## 🎓 For Development at University

**Recommended Setup:**

1. **For quick testing:** Use ngrok (easier)
2. **For intensive development:** Use mobile hotspot (faster)
3. **For production:** Deploy backend to cloud (Heroku/Railway/Vercel)

---

## 📝 Quick Command Reference

```bash
# Start backend
cd backend
uvicorn main:app --host 0.0.0.0 --port 8000

# Start ngrok (in another terminal)
ngrok http 8000

# Update config with ngrok URL
# Edit backend-config.ts → NGROK_URL: 'https://xxx.ngrok-free.app'

# Restart frontend
cd frontend
yarn start --reset-cache
```

---

## ✅ You're All Set!

Choose the method that works best for you. Both will solve the AP Isolation problem on university WiFi! 🎉

