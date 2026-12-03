# 🔧 Fix Metro Bundler Error

## Problem:
```
error Command failed with exit code 4294967295
```

Metro bundler failed to start.

---

## ✅ Quick Fix (Try These in Order):

### **Fix 1: Simple Restart**

Close all terminals, then:

```powershell
cd D:\Projects\TimeTracker\TimeTracker-Frontend
yarn start
```

---

### **Fix 2: Clear Cache & Restart**

```powershell
# Clear Expo cache
yarn expo start --clear

# OR clear Metro cache
yarn start --reset-cache
```

---

### **Fix 3: Kill Processes & Restart**

```powershell
# Kill any stuck Node processes
taskkill /F /IM node.exe /T

# Wait 5 seconds
Start-Sleep -Seconds 5

# Restart
yarn start
```

---

### **Fix 4: Clean Install (If Nothing Works)**

```powershell
# Remove node_modules and cache
Remove-Item -Recurse -Force node_modules
Remove-Item -Recurse -Force .expo

# Reinstall
yarn install

# Start fresh
yarn start
```

---

## 🎯 Expected Result:

You should see:
```
Metro waiting on exp://172.29.0.238:8083

› Press a │ open Android
› Press w │ open web
```

**WITHOUT** the error message!

---

## 📱 After Metro Starts Successfully:

**THEN** update the API URL to:
```javascript
http://10.209.117.65:8000
```

In file: `src/api/client.ts` or similar.

---

## ⚠️ Common Causes:

1. **Port conflict** - Something using port 8083
2. **Corrupted cache** - Metro cache corrupted
3. **Node process stuck** - Old process didn't close
4. **Dependencies issue** - node_modules corrupted

---

**Try Fix 1 first (simple restart), then try the others if needed!**

