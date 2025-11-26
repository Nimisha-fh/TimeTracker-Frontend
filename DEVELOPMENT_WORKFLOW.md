# Development Workflow Guide

## 🔄 When to Rebuild vs Hot Reload

### ✅ **Hot Reload Works (No Rebuild Needed)**

These changes work instantly with hot reload:

- **JavaScript/TypeScript changes**
  - Component code
  - Functions
  - Logic changes
  - State management (Redux)
  
- **React changes**
  - UI components
  - Styling
  - Navigation
  - Forms
  
- **API changes**
  - API calls
  - Data fetching
  - Backend integration
  
- **Configuration (non-native)**
  - Redux slices
  - Services
  - Utilities

**Example:**
```typescript
// Change this component → Hot reload works!
const MyComponent = () => {
  return <Text>Hello World</Text>; // ← Change this, see instantly
};
```

---

### 🔨 **Rebuild Required**

You need to rebuild when:

1. **Adding/Removing Native Modules**
   ```bash
   # Adding a new native library
   yarn add react-native-camera
   # → Need to rebuild!
   ```

2. **Changing Native Configuration**
   - `app.json` / `app.config.js` plugins
   - Android permissions
   - iOS permissions
   - Native build settings

3. **Changing Native Code**
   - Android Java/Kotlin code
   - iOS Swift/Objective-C code
   - Native module modifications

---

## 📱 **Your Workflow**

### **Step 1: Initial Build (One Time)**
```bash
# Build development client
eas build --platform android --profile development

# Install on your phone
# Download APK and install
```

### **Step 2: Daily Development**
```bash
# Start dev server
yarn start

# Open development build app on phone
# Scan QR code or enter URL

# Now make changes:
# - Edit components → See instantly! ✨
# - Fix bugs → See instantly! ✨
# - Add features → See instantly! ✨
```

### **Step 3: Rebuild Only When Needed**
```bash
# Only if you:
# - Add new native module
# - Change app.json plugins
# - Change native permissions

eas build --platform android --profile development
```

---

## 🎯 **Real Example**

**Week 1:**
- ✅ Build development build (includes beacons)
- ✅ Install on phone

**Week 2-4:**
- ✅ Fix UI bugs → Hot reload works
- ✅ Add new screens → Hot reload works
- ✅ Update API calls → Hot reload works
- ✅ Change Redux state → Hot reload works
- ❌ No rebuild needed!

**Week 5:**
- ❌ Add new native library → Rebuild needed
- ✅ After rebuild, continue with hot reload

---

## 💡 **Tips**

1. **Keep the development build installed** on your phone
2. **Use hot reload** for 95% of your work
3. **Only rebuild** when adding native modules
4. **Test on physical device** for beacons (emulators don't work)

---

## 🚀 **Quick Commands**

```bash
# Start dev server (use this daily)
yarn start

# Rebuild (only when needed)
eas build --platform android --profile development

# Check if device connected
npx expo run:android --device
```

---

**Bottom Line:** Build once, develop with hot reload! 🔥

