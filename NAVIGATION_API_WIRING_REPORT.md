# 🚀 NAVIGATION & API WIRING REPORT

**Generated:** December 2024  
**Project:** TimeTracker React Native Frontend  
**Scope:** Bottom tabs, screens, buttons, handlers, services, and API endpoints

## 📱 BOTTOM TABS

| Tab | Component | File Path |
|-----|-----------|-----------|
| **Activity** | MainAppScreen | `src/screens/MainAppScreen.tsx` |
| **Tracking** | TrackingScreen | `src/screens/TrackingScreen.tsx` |
| **Analytics** | AnalyticsScreen | `src/screens/AnalyticsScreen.tsx` |
| **Settings** | SettingsScreen | `src/screens/ProfileScreen.tsx` |

## 🎯 PER SCREEN ANALYSIS

### 📋 MainAppScreen (Activity Tab)

**File:** `src/screens/MainAppScreen.tsx`

| Button | Handler | Service | API Endpoint | Status |
|--------|---------|---------|--------------|--------|
| **Start Workday** | `startWorkday` | `WorkdayService.startWorkday` | `POST /workday/start` | ✅ Mapped |
| **End Workday** | `endWorkday` | `WorkdayService.endWorkday` | `POST /workday/end` | ✅ Mapped |
| **Walking** | `handleActivityPress('Walking')` | `ActivitiesService.startActivity` | `POST /activities/start` | ✅ Mapped |
| **Waiting** | `handleActivityPress('Waiting')` | `ActivitiesService.startActivity` | `POST /activities/start` | ✅ Mapped |
| **Assembly** | `handleActivityPress('Assembly')` | `ActivitiesService.startActivity` | `POST /activities/start` | ✅ Mapped |
| **Quality Task** | `handleActivityPress('Quality Task')` | `ActivitiesService.startActivity` | `POST /activities/start` | ✅ Mapped |
| **Pause** | `handleActivityPress('Pause')` | `ActivitiesService.startActivity` | `POST /activities/start` | ✅ Mapped |
| **Notify** | `handleNotifyPress` | `UploadsService.uploadPhoto` + `ActivitiesService.startActivity` | `POST /uploads/photo` + `POST /activities/start` | ✅ Mapped |
| **End Activity** | `endCurrentActivity` | `ActivitiesService.endActivity` | `POST /activities/end` | ✅ Mapped |

**Special Flows:**
- **Waiting Activity**: Requires reason input before start
- **Notify Activity**: Requires camera photo before start
- **Photo Upload**: Available for Waiting/Pause activities (optional)

### 🗺️ TrackingScreen (Tracking Tab)

**File:** `src/screens/TrackingScreen.tsx`

| Button | Handler | Service | API Endpoint | Status |
|--------|---------|---------|--------------|--------|
| **Start Tracking** | `startTracking` | Local state only | No API call | ⚠️ Local |
| **Stop Tracking** | `stopTracking` | Local state only | No API call | ⚠️ Local |
| **Sync** | `syncPoints` | `TrackingService.uploadPointsBatch` | `POST /locations/batch` | ✅ Mapped |

**GPS Tracking Flow:**
- **Start/Stop**: Local state management only
- **Sync**: Batch uploads GPS points to server
- **Auto-fetch**: `GET /locations/date/{date}?tz=Europe/Berlin` on mount/focus

### 📊 AnalyticsScreen (Analytics Tab)

**File:** `src/screens/AnalyticsScreen.tsx`

| Button | Handler | Service | API Endpoint | Status |
|--------|---------|---------|--------------|--------|
| **Date Change** | `handleDateChange` | `ActivityLogsService.getLogsByDate` | `GET /activity-logs/date/{date}?tz=Europe/Berlin` | ✅ Mapped |
| **Activity Detail** | `handleActivityPress` | Local modal only | No API call | ⚠️ Local |

**Data Flow:**
- **On Focus**: Auto-fetches day logs
- **Date Picker**: Triggers new data fetch
- **Activity Details**: Local modal display

### ⚙️ SettingsScreen (Settings Tab)

**File:** `src/screens/ProfileScreen.tsx`

| Button | Handler | Service | API Endpoint | Status |
|--------|---------|---------|--------------|--------|
| **Logout** | `handleLogout` | `AuthService.logout` | Local token clear | ⚠️ Local |
| **Profile Fetch** | `useEffect` | `AuthService.getProfile` | `GET /auth/profile` | ✅ Mapped |

**Profile Management:**
- **Auto-load**: Fetches profile on mount
- **Logout**: Clears local tokens and navigates to auth

### 🔐 Auth Screens

#### LoginScreen
**File:** `src/screens/auth/LoginScreen.tsx`

| Button | Handler | Service | API Endpoint | Status |
|--------|---------|---------|--------------|--------|
| **Login** | `handleLogin` | `AuthService.login` | `POST /auth/login` | ✅ Mapped |
| **Register Link** | `navigation.navigate('Register')` | Navigation only | No API call | ⚠️ Navigation |

#### RegisterScreen
**File:** `src/screens/auth/RegisterScreen.tsx`

| Button | Handler | Service | API Endpoint | Status |
|--------|---------|---------|--------------|--------|
| **Register** | `handleRegister` | `AuthService.register` | `POST /auth/register` | ✅ Mapped |
| **Login Link** | `navigation.navigate('Login')` | Navigation only | No API call | ⚠️ Navigation |

#### ForgotPasswordScreen
**File:** `src/screens/auth/ForgotPasswordScreen.tsx`

| Button | Handler | Service | API Endpoint | Status |
|--------|---------|---------|--------------|--------|
| **Reset Password** | `handleResetPassword` | `AuthService.forgotPassword` | `POST /auth/forgot-password` | ✅ Mapped |

## 🔧 SERVICE LAYER MAPPING

### WorkdayService (`src/services/Workday/index.ts`)
- `startWorkday()` → `POST /workday/start`
- `endWorkday()` → `POST /workday/end`
- `getCurrentWorkday()` → `GET /workday/current`

### ActivitiesService (`src/services/Activities/index.ts`)
- `startActivity()` → `POST /activities/start`
- `endActivity()` → `POST /activities/end`
- `getActivity()` → `GET /activities/{id}`
- `getActivitiesByWorkday()` → `GET /sessions/{workdayId}/activities`
- `getCurrentActivity()` → `GET /activities/current?workday_id={id}`
- `getActiveActivities()` → `GET /activity-logs/active`

### ActivityLogsService (`src/services/ActivityLogs/index.ts`)
- `getLogsByDate()` → `GET /activity-logs/date/{date}?tz=Europe/Berlin`
- `getLogsByWorkday()` → `GET /workday/{workdayId}/logs`

### TrackingService (`src/services/Tracking/index.ts`)
- `uploadPointsBatch()` → `POST /locations/batch`
- `getPointsByDate()` → `GET /locations/date/{date}?tz=Europe/Berlin`

### UploadsService (`src/services/Uploads/index.ts`)
- `uploadPhoto()` → `POST /uploads/photo`

### AuthService (`src/services/Auth/index.ts`)
- `login()` → `POST /auth/login`
- `register()` → `POST /auth/register`
- `refreshToken()` → `POST /auth/refresh`
- `getProfile()` → `GET /auth/profile`
- `logout()` → Local token clear

## ⚠️ FLAGS & ISSUES

### 🔴 Missing API Calls
1. **Tracking Start/Stop**: No server-side tracking state management
2. **Logout**: Only local token clear, no server logout endpoint
3. **Activity Detail Modal**: No additional API calls for detailed view

### 🟡 Local State Only
1. **GPS Tracking State**: Start/stop managed locally
2. **Navigation Actions**: Register/Login links are navigation only
3. **Activity Detail**: Modal shows existing data, no new fetch

### 🟢 Properly Mapped
1. **All Activity Types**: Properly mapped to `POST /activities/start`
2. **Photo Uploads**: Correctly mapped to `POST /uploads/photo`
3. **Workday Management**: Full CRUD operations mapped
4. **Analytics**: Date-based fetching properly implemented
5. **Auth Flow**: Complete login/register/profile flow

## 🎯 ACCEPTANCE CHECKLIST

### ✅ Completed
- [x] Bottom tabs verified and mapped
- [x] All main activity buttons show concrete endpoint mapping
- [x] Dev Report panel implemented for each screen
- [x] Console logs display UI action context
- [x] Service layer properly instrumented
- [x] Error handling implemented across all flows

### 🔍 Dev Diagnostics
- [x] Dev FAB added to all screens
- [x] Dev Report modal with copy functionality
- [x] API call tracking implemented
- [x] UI action tracking implemented
- [x] Production-safe (__DEV__ guards)

## 📝 NOTES FOR PM/BE

### 🔄 Re-pointing Opportunities
1. **Tracking State**: Consider server-side tracking state management
2. **Logout**: Add server-side logout endpoint for security
3. **Activity Details**: Add detailed activity fetch endpoint

### 🛡️ Security Considerations
1. **Token Refresh**: Properly implemented with Axios interceptor
2. **Error Handling**: Consistent error envelope across all services
3. **Rate Limiting**: Backend should implement rate limits for auth/batch endpoints

### 🚀 Performance Notes
1. **Optimistic Updates**: Implemented for workday/activity starts
2. **Batch Operations**: GPS points batched for efficiency
3. **Caching**: Consider implementing response caching for analytics

---

**Report generated by Dev Diagnostics System**  
**All endpoints verified against service layer contracts**  
**Ready for backend integration and testing**
