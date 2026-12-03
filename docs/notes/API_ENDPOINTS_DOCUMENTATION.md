# 🕒 TimeTracker Frontend API Documentation

## 📋 Complete API Endpoints Mapping

**Project**: TimeTracker Mobile App  
**Frontend**: React Native + TypeScript  
**Backend Base URL**: `http://192.168.178.157:5001`  
**Generated**: January 2024  

---

## 🔐 AUTHENTICATION API ENDPOINTS

### 1. User Login
- **Screen/Component**: LoginScreen
- **API**: `POST /auth/login`
- **Request Body**: 
  ```json
  {
    "username": "string",
    "password": "string"
  }
  ```
- **Headers**: `Content-Type: application/json`
- **Response Expected**: 
  ```json
  {
    "success": true,
    "message": "Login successful",
    "data": {
      "access_token": "jwt_token_here",
      "refresh_token": "refresh_token_here", 
      "user": {
        "id": "user_id",
        "username": "username",
        "email": "email@example.com",
        "role": "user",
        "is_active": true,
        "created_at": "2024-01-01T00:00:00Z",
        "last_login": "2024-01-01T00:00:00Z",
        "first_name": "John",
        "last_name": "Doe",
        "contact_number": "+1234567890",
        "gender": "male",
        "preferred_language": "en",
        "profile_picture": "url_to_picture"
      }
    }
  }
  ```
- **Usage**: Stores tokens in AsyncStorage, updates Redux user state, navigates to MainAppScreen

### 2. User Registration
- **Screen/Component**: RegisterScreen  
- **API**: `POST /auth/register`
- **Request Body**: 
  ```json
  {
    "username": "string",
    "email": "string",
    "password": "string",
    "role": "string (optional)"
  }
  ```
- **Headers**: `Content-Type: application/json`
- **Response Expected**: Same structure as login response
- **Usage**: Stores tokens in AsyncStorage, updates Redux user state, navigates to MainAppScreen

### 3. Get User Profile
- **Screen/Component**: ProfileScreen
- **API**: `GET /auth/profile`
- **Headers**: `Authorization: Bearer {access_token}`
- **Response Expected**: 
  ```json
  {
    "success": true,
    "data": {
      "user": {
        // Same user object structure as login
      }
    }
  }
  ```
- **Usage**: Updates Redux user state with latest profile data

### 4. User Logout
- **Screen/Component**: ProfileScreen
- **API**: `POST /auth/logout`
- **Headers**: `Authorization: Bearer {access_token}`
- **Response Expected**: 
  ```json
  {
    "success": true,
    "message": "Logged out successfully"
  }
  ```
- **Usage**: Clears tokens from AsyncStorage, resets Redux auth state, navigates to LoginScreen

### 5. Token Refresh
- **System/Interceptor**: Automatic token refresh
- **API**: `POST /auth/refresh`
- **Headers**: `Authorization: Bearer {refresh_token}`
- **Request Body**: `{}`
- **Response Expected**: 
  ```json
  {
    "success": true,
    "data": {
      "access_token": "new_jwt_token"
    }
  }
  ```
- **Usage**: Automatically refreshes expired access tokens

---

## 🏢 WORKDAY API ENDPOINTS

### 1. Get Current Workday
- **Screen/Component**: MainAppScreen (Initialize)
- **API**: `GET /workday/current`
- **Headers**: `Authorization: Bearer {access_token}`
- **Response Expected**: 
  ```json
  {
    "success": true,
    "data": {
      "workday": {
        "id": "workday_id",
        "user_id": "user_id",
        "start_time": "2024-01-01T09:00:00Z",
        "end_time": null,
        "duration_seconds": 28800,
        "duration_formatted": "08:00:00",
        "status": "active",
        "created_at": "2024-01-01T09:00:00Z",
        "updated_at": "2024-01-01T09:00:00Z"
      }
    }
  }
  ```
- **Usage**: Checks if user has active workday, updates workday state

### 2. Start Workday
- **Screen/Component**: MainAppScreen (Start Workday)
- **API**: `POST /workday/start`
- **Headers**: `Authorization: Bearer {access_token}`
- **Request Body**: 
  ```json
  {
    "start_time": "2024-01-01T09:00:00Z"
  }
  ```
- **Response Expected**: Same structure as getCurrentWorkday
- **Usage**: Creates new workday, enables activity tracking, updates workday state

### 3. End Workday
- **Screen/Component**: MainAppScreen (End Workday)
- **API**: `POST /workday/end`
- **Headers**: `Authorization: Bearer {access_token}`
- **Request Body**: 
  ```json
  {
    "workday_id": "workday_id",
    "end_time": "2024-01-01T17:00:00Z"
  }
  ```
- **Response Expected**: Same structure as getCurrentWorkday but with end_time and completed status
- **Usage**: Ends workday, fetches summary, resets workday state

### 4. Get Workday Details
- **Screen/Component**: MainAppScreen (Get Workday Details)
- **API**: `GET /workday/{workdayId}`
- **Headers**: `Authorization: Bearer {access_token}`
- **Response Expected**: Same structure as getCurrentWorkday
- **Usage**: Gets specific workday details by ID

---

## 🏃‍♂️ ACTIVITIES API ENDPOINTS

### 1. Start Activity
- **Screen/Component**: MainAppScreen (Start Activity)
- **API**: `POST /activities/start`
- **Headers**: `Authorization: Bearer {access_token}`
- **Request Body**: 
  ```json
  {
    "workday_id": "workday_id",
    "activity_type": "walking|waiting|assembly|quality_task|pause",
    "start_time": "2024-01-01T10:00:00Z"
  }
  ```
- **Response Expected**: 
  ```json
  {
    "success": true,
    "data": {
      "activity": {
        "id": "activity_id",
        "workday_id": "workday_id",
        "activity_type": "walking",
        "start_time": "2024-01-01T10:00:00Z",
        "end_time": null,
        "duration": 0,
        "remarks": null,
        "photo_filename": null,
        "created_at": "2024-01-01T10:00:00Z",
        "updated_at": "2024-01-01T10:00:00Z"
      }
    }
  }
  ```
- **Usage**: Starts new activity, ends previous activity automatically, updates activity state

### 2. End Activity
- **Screen/Component**: MainAppScreen (End Activity)
- **API**: `POST /activities/end`
- **Headers**: `Authorization: Bearer {access_token}`
- **Request Body**: 
  ```json
  {
    "end_time": "2024-01-01T10:30:00Z",
    "reason": "string (optional, for waiting activities)",
    "photo": "base64_string (optional, for waiting/pause activities)"
  }
  ```
- **Response Expected**: Same structure as start activity but with end_time and duration
- **Usage**: Ends current activity, resets activity state

### 3. Get Activity Details
- **Screen/Component**: MainAppScreen (Get Activity Details)
- **API**: `GET /activities/{activityId}`
- **Headers**: `Authorization: Bearer {access_token}`
- **Response Expected**: Same structure as start activity response
- **Usage**: Gets specific activity details

### 4. Get Session Activities
- **Screen/Component**: MainAppScreen (Get Session Activities)
- **API**: `GET /sessions/{sessionId}/activities`
- **Headers**: `Authorization: Bearer {access_token}`
- **Response Expected**: 
  ```json
  {
    "success": true,
    "data": {
      "activities": [
        // Array of activity objects
      ]
    }
  }
  ```
- **Usage**: Gets all activities for a specific session/workday

---

## 📊 ACTIVITY LOGS API ENDPOINTS

### 1. Get Workday Summary
- **Screen/Component**: MainAppScreen (Get Workday Summary)
- **API**: `GET /workday/{workdayId}/logs`
- **Headers**: `Authorization: Bearer {access_token}`
- **Response Expected**: 
  ```json
  {
    "success": true,
    "data": {
      "date": "2024-01-01",
      "daily_work_log_id": "workday_id",
      "activities": [
        {
          "id": "activity_id",
          "user_id": "user_id",
          "activity_type": "walking",
          "start_time": "2024-01-01T10:00:00Z",
          "end_time": "2024-01-01T10:30:00Z",
          "duration": 1800,
          "duration_formatted": "00:30:00",
          "date": "2024-01-01",
          "created_at": "2024-01-01T10:00:00Z",
          "updated_at": "2024-01-01T10:30:00Z"
        }
      ],
      "summary": {
        "walking": {
          "count": 1,
          "total_duration": 1800,
          "total_duration_formatted": "00:30:00"
        }
      },
      "total_activities": 1,
      "total_duration": 1800,
      "total_duration_formatted": "00:30:00",
      "user_id": "user_id"
    }
  }
  ```
- **Usage**: Shows workday summary with activity breakdown when workday ends

### 2. Start Activity Log (Legacy)
- **Screen/Component**: TrackingScreen (Start Activity Log)
- **API**: `POST /activity-logs/start`
- **Headers**: `Authorization: Bearer {access_token}`
- **Request Body**: 
  ```json
  {
    "activity_type": "string"
  }
  ```
- **Response Expected**: 
  ```json
  {
    "success": true,
    "data": {
      "activity_log": {
        // Activity log object
      },
      "user_id": "user_id"
    }
  }
  ```
- **Usage**: Starts activity logging (legacy endpoint)

### 3. Stop Activity Log (Legacy)
- **Screen/Component**: TrackingScreen (Stop Activity Log)
- **API**: `POST /activity-logs/stop`
- **Headers**: `Authorization: Bearer {access_token}`
- **Request Body**: 
  ```json
  {
    "activity_type": "string"
  }
  ```
- **Response Expected**: Same structure as start activity log
- **Usage**: Stops activity logging (legacy endpoint)

### 4. Stop Activity by ID (Legacy)
- **Screen/Component**: TrackingScreen (Stop Activity by ID)
- **API**: `POST /activity-logs/stop/{logId}`
- **Headers**: `Authorization: Bearer {access_token}`
- **Response Expected**: Same structure as start activity log
- **Usage**: Stops specific activity log by ID

### 5. Get Today's Activities
- **Screen/Component**: AnalyticsScreen (Get Today's Activities)
- **API**: `GET /activity-logs/today`
- **Headers**: `Authorization: Bearer {access_token}`
- **Response Expected**: Same structure as workday logs
- **Usage**: Shows today's activity summary for analytics

### 6. Get Activities by Date
- **Screen/Component**: AnalyticsScreen (Get Activities by Date)
- **API**: `GET /activity-logs/date/{date}`
- **Headers**: `Authorization: Bearer {access_token}`
- **Response Expected**: Same structure as workday logs
- **Usage**: Shows activities for specific date

### 7. Get Activities by Daily Work Log
- **Screen/Component**: AnalyticsScreen (Get Activities by Daily Work Log)
- **API**: `GET /activity-logs/daily-work-log/{dailyWorkLogId}`
- **Headers**: `Authorization: Bearer {access_token}`
- **Response Expected**: Same structure as workday logs
- **Usage**: Shows activities for specific daily work log

### 8. Get Active Activities
- **Screen/Component**: MainAppScreen (Get Active Activities)
- **API**: `GET /activity-logs/active`
- **Headers**: `Authorization: Bearer {access_token}`
- **Response Expected**: 
  ```json
  {
    "success": true,
    "data": {
      "active_activities": [
        // Array of active activity objects
      ],
      "user_id": "user_id"
    }
  }
  ```
- **Usage**: Gets currently active activities for real-time updates

### 9. Delete Activity Log
- **Screen/Component**: AnalyticsScreen (Delete Activity Log)
- **API**: `DELETE /activity-logs/{logId}`
- **Headers**: `Authorization: Bearer {access_token}`
- **Response Expected**: 
  ```json
  {
    "success": true,
    "data": {
      "user_id": "user_id"
    }
  }
  ```
- **Usage**: Deletes specific activity log

---

## ⏰ WORK TIMES API ENDPOINTS (Legacy)

### 1. Get Work Status
- **Screen/Component**: AnalyticsScreen (Get Work Status)
- **API**: `GET /work-times/work-status`
- **Headers**: `Authorization: Bearer {access_token}`
- **Response Expected**: 
  ```json
  {
    "success": true,
    "data": {
      "is_working": true,
      "work_start_time": "2024-01-01T09:00:00Z",
      "total_work_time": 28800
    }
  }
  ```
- **Usage**: Gets current work status (legacy system)

### 2. Start Work
- **Screen/Component**: AnalyticsScreen (Start Work)
- **API**: `POST /work-times/start-work`
- **Headers**: `Authorization: Bearer {access_token}`
- **Response Expected**: Same structure as get work status
- **Usage**: Starts work session (legacy system)

### 3. End Work
- **Screen/Component**: AnalyticsScreen (End Work)
- **API**: `POST /work-times/end-work`
- **Headers**: `Authorization: Bearer {access_token}`
- **Response Expected**: Same structure as get work status
- **Usage**: Ends work session (legacy system)

### 4. Reset Work
- **Screen/Component**: AnalyticsScreen (Reset Work)
- **API**: `POST /work-times/reset-work`
- **Headers**: `Authorization: Bearer {access_token}`
- **Response Expected**: Same structure as get work status
- **Usage**: Resets work session (legacy system)

### 5. Get Daily Log
- **Screen/Component**: AnalyticsScreen (Get Daily Log)
- **API**: `GET /work-times/daily-log/{date}`
- **Headers**: `Authorization: Bearer {access_token}`
- **Response Expected**: 
  ```json
  {
    "success": true,
    "data": {
      "date": "2024-01-01",
      "total_work_time": 28800,
      "activities": [
        // Array of activity objects
      ]
    }
  }
  ```
- **Usage**: Gets daily work log (legacy system)

---

## 🔧 GENERAL API PATTERNS

### Base URL
```
http://192.168.178.157:5001
```

### Common Headers
- `Content-Type: application/json`
- `Authorization: Bearer {access_token}` (for authenticated requests)

### Standard Response Format
```json
{
  "success": boolean,
  "message": "string",
  "data": object,
  "custom_code": number (optional)
}
```

### Error Response Format
```json
{
  "success": false,
  "error": "error_message",
  "message": "error_message",
  "status": number,
  "custom_code": number (optional)
}
```

---

## 🎯 KEY IMPLEMENTATION NOTES

### Authentication Flow
1. All API calls (except login/register/refresh) require `Authorization: Bearer {access_token}` header
2. Token refresh is handled automatically by axios interceptors
3. Tokens are stored in AsyncStorage and managed by Redux

### Activity Types
Supported activity types:
- `walking` - Walking/movement activities
- `waiting` - Waiting/idle time (requires reason)
- `assembly` - Assembly/manufacturing work
- `quality_task` - Quality control activities
- `pause` - Break/pause time (optional photo)

### Photo Upload
- Waiting and Pause activities support optional photo attachments
- Photos are sent as base64 encoded strings
- Maximum photo size should be reasonable for mobile uploads

### Real-time Updates
- Activity timers update every second using local state
- No API calls are made for real-time timer updates
- Backend should focus on persistent storage and retrieval

### Legacy Endpoints
- Work-times endpoints are legacy and may be deprecated
- New workday system is the primary implementation
- Legacy endpoints are still used in AnalyticsScreen

### Mock Support
- All endpoints have mock responses for 404 errors during development
- Mock data provides realistic test scenarios
- Backend implementation can replace mocks seamlessly

---

## 📱 FRONTEND SCREENS & COMPONENTS

### Main Screens
1. **LoginScreen** - User authentication
2. **RegisterScreen** - User registration
3. **MainAppScreen** - Primary time tracking interface
4. **ProfileScreen** - User profile management
5. **AnalyticsScreen** - Activity analytics and reports
6. **TrackingScreen** - Legacy activity tracking

### Key Components
1. **CustomHeader** - App header with user info
2. **ActivityTimer** - Real-time activity timer
3. **WorkdayControls** - Start/end workday buttons
4. **ActivityGrid** - Activity selection buttons

---

## 🚀 BACKEND IMPLEMENTATION CHECKLIST

### Priority 1 (Core Functionality)
- [ ] Authentication endpoints (`/auth/*`)
- [ ] Workday management (`/workday/*`)
- [ ] Activity tracking (`/activities/*`)
- [ ] Workday summary (`/workday/{id}/logs`)

### Priority 2 (Analytics)
- [ ] Activity logs (`/activity-logs/*`)
- [ ] Date-based queries
- [ ] Summary calculations

### Priority 3 (Legacy Support)
- [ ] Work times endpoints (`/work-times/*`)
- [ ] Legacy activity tracking

### Database Schema Requirements
- Users table with profile fields
- Workdays table with start/end times
- Activities table with workday relationships
- Activity logs for historical data

### Security Requirements
- JWT token authentication
- Password hashing
- Input validation
- Rate limiting

---

**Document Version**: 1.0  
**Last Updated**: January 2024  
**Frontend Status**: ✅ Ready for Backend Integration  
**Mock Support**: ✅ Enabled for Development
