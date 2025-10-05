# Admin Dashboard Implementation Contract

## Overview

This document defines the exact contract for implementing the admin dashboard with tab-based navigation. All endpoints, request/response formats, and implementation details are specified for both backend and frontend teams.

## Backend Implementation Contract

### 1. New Router: `app/routers/admin_dashboard.py`

Create new router with the following endpoints:

#### User Management Endpoints
```python
@router.get("/users", response_model=dict)
async def get_users(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    status: str = Query(None),
    search: str = Query(None),
    current_admin: AdminUser = Depends(AdminAuthManager.get_current_admin)
):
    """Get paginated list of users with current status"""

@router.get("/users/{user_id}", response_model=dict)
async def get_user_details(
    user_id: str,
    current_admin: AdminUser = Depends(AdminAuthManager.get_current_admin)
):
    """Get detailed user information"""

@router.get("/users/{user_id}/activities", response_model=dict)
async def get_user_activities(
    user_id: str,
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1, le=50),
    current_admin: AdminUser = Depends(AdminAuthManager.get_current_admin)
):
    """Get user activity history"""
```

#### Picture Gallery Endpoints
```python
@router.get("/pictures", response_model=dict)
async def get_pictures(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    user_id: str = Query(None),
    activity_type: str = Query(None),
    date_from: str = Query(None),
    date_to: str = Query(None),
    current_admin: AdminUser = Depends(AdminAuthManager.get_current_admin)
):
    """Get paginated list of pictures with metadata"""

@router.get("/pictures/{image_id}", response_model=dict)
async def get_picture_details(
    image_id: str,
    current_admin: AdminUser = Depends(AdminAuthManager.get_current_admin)
):
    """Get picture metadata and details"""

@router.get("/pictures/{image_id}/file")
async def serve_picture_file(
    image_id: str,
    current_admin: AdminUser = Depends(AdminAuthManager.get_current_admin)
):
    """Serve actual image file"""

@router.get("/pictures/{image_id}/thumbnail")
async def serve_picture_thumbnail(
    image_id: str,
    size: int = Query(300, ge=100, le=500),
    current_admin: AdminUser = Depends(AdminAuthManager.get_current_admin)
):
    """Serve thumbnail version of image"""
```

#### Monitoring Endpoints
```python
@router.get("/monitoring/overview", response_model=dict)
async def get_system_overview(
    current_admin: AdminUser = Depends(AdminAuthManager.get_current_admin)
):
    """Get system overview and statistics"""

@router.get("/monitoring/active-users", response_model=dict)
async def get_active_users(
    current_admin: AdminUser = Depends(AdminAuthManager.get_current_admin)
):
    """Get currently active users with their activities"""
```

### 2. Update `main.py`

Add the new router to main.py:
```python
from app.routers.admin_dashboard import router as admin_dashboard

# Add after existing admin routers
app.include_router(admin_dashboard, prefix="/admin/dashboard", tags=["Admin Dashboard"])
```

### 3. Response Format Contract

All endpoints MUST follow this exact response format:

#### Success Response
```json
{
  "success": true,
  "message": "Operation completed successfully",
  "data": {
    // Response data here
  }
}
```

#### Error Response
```json
{
  "success": false,
  "message": "Error description",
  "data": null,
  "customCode": "ERROR_CODE"
}
```

### 4. Specific Response Contracts

#### Users List Response
```json
{
  "success": true,
  "message": "Users retrieved successfully",
  "data": {
    "users": [
      {
        "id": "user_id",
        "username": "john_doe",
        "email": "john@example.com",
        "first_name": "John",
        "last_name": "Doe",
        "is_active": true,
        "role": "user",
        "last_login": "2025-01-15T10:30:00Z",
        "current_activity": {
          "id": "activity_id",
          "type": "assembly",
          "name": "Assembly Work",
          "start_time": "2025-01-15T09:00:00Z",
          "status": "active",
          "duration_minutes": 90
        },
        "current_workday": {
          "id": "workday_id",
          "status": "active",
          "start_time": "2025-01-15T08:00:00Z",
          "total_duration_minutes": 150
        }
      }
    ],
    "pagination": {
      "total": 50,
      "page": 1,
      "limit": 20,
      "has_more": true,
      "total_pages": 3
    }
  }
}
```

#### Pictures List Response
```json
{
  "success": true,
  "message": "Pictures retrieved successfully",
  "data": {
    "pictures": [
      {
        "id": "photo_id",
        "photo_url": "/admin/dashboard/pictures/photo_id/file",
        "thumbnail_url": "/admin/dashboard/pictures/photo_id/thumbnail",
        "user_info": {
          "id": "user_id",
          "username": "john_doe",
          "name": "John Doe"
        },
        "activity_info": {
          "id": "activity_id",
          "type": "assembly",
          "name": "Assembly Work",
          "start_time": "2025-01-15T09:00:00Z",
          "status": "active"
        },
        "upload_metadata": {
          "upload_time": "2025-01-15T09:15:00Z",
          "context": "activity_requirement",
          "file_size": 1024000,
          "width": 1920,
          "height": 1080,
          "mime_type": "image/jpeg"
        }
      }
    ],
    "pagination": {
      "total": 100,
      "page": 1,
      "limit": 20,
      "has_more": true,
      "total_pages": 5
    }
  }
}
```

#### System Overview Response
```json
{
  "success": true,
  "message": "System overview retrieved successfully",
  "data": {
    "total_users": 50,
    "active_users": 25,
    "users_working": 15,
    "users_on_break": 5,
    "total_activities_today": 120,
    "system_health": "healthy",
    "last_updated": "2025-01-15T10:30:00Z"
  }
}
```

## Frontend Implementation Contract

### 1. Tab Structure

Implement exactly 4 tabs in horizontal navigation:

```jsx
const adminTabs = [
  {
    id: 'activities',
    label: 'Activity Management',
    component: ActivityManagement, // Existing component
    endpoint: '/admin/activities'
  },
  {
    id: 'users',
    label: 'User Management',
    component: UserManagement,
    endpoint: '/admin/dashboard/users'
  },
  {
    id: 'pictures',
    label: 'Picture Gallery',
    component: PictureGallery,
    endpoint: '/admin/dashboard/pictures'
  },
  {
    id: 'monitoring',
    label: 'Monitoring',
    component: Monitoring,
    endpoint: '/admin/dashboard/monitoring'
  }
]
```

### 2. Authentication Contract

Use existing admin authentication:
```javascript
// Login (existing)
const loginResponse = await fetch('/admin/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username, password })
})

// Extract token and use for all requests
const { access_token } = await loginResponse.json()

// Use token in all dashboard requests
const headers = {
  'Authorization': `Bearer ${access_token}`,
  'Content-Type': 'application/json'
}
```

### 3. API Integration Contract

#### User Management Tab
```javascript
// Get users list
const getUsers = async (page = 1, limit = 20, filters = {}) => {
  const params = new URLSearchParams({
    page: page.toString(),
    limit: limit.toString(),
    ...filters
  })
  
  const response = await fetch(`/admin/dashboard/users?${params}`, {
    headers: { 'Authorization': `Bearer ${token}` }
  })
  
  return await response.json()
}

// Get user details
const getUserDetails = async (userId) => {
  const response = await fetch(`/admin/dashboard/users/${userId}`, {
    headers: { 'Authorization': `Bearer ${token}` }
  })
  
  return await response.json()
}

// Get user activities
const getUserActivities = async (userId, page = 1, limit = 10) => {
  const params = new URLSearchParams({
    page: page.toString(),
    limit: limit.toString()
  })
  
  const response = await fetch(`/admin/dashboard/users/${userId}/activities?${params}`, {
    headers: { 'Authorization': `Bearer ${token}` }
  })
  
  return await response.json()
}
```

#### Picture Gallery Tab
```javascript
// Get pictures list
const getPictures = async (page = 1, limit = 20, filters = {}) => {
  const params = new URLSearchParams({
    page: page.toString(),
    limit: limit.toString(),
    ...filters
  })
  
  const response = await fetch(`/admin/dashboard/pictures?${params}`, {
    headers: { 'Authorization': `Bearer ${token}` }
  })
  
  return await response.json()
}

// Get picture details
const getPictureDetails = async (imageId) => {
  const response = await fetch(`/admin/dashboard/pictures/${imageId}`, {
    headers: { 'Authorization': `Bearer ${token}` }
  })
  
  return await response.json()
}

// Serve picture file
const getPictureFile = async (imageId) => {
  const response = await fetch(`/admin/dashboard/pictures/${imageId}/file`, {
    headers: { 'Authorization': `Bearer ${token}` }
  })
  
  return response.blob()
}

// Get thumbnail
const getThumbnail = async (imageId, size = 300) => {
  const params = new URLSearchParams({ size: size.toString() })
  
  const response = await fetch(`/admin/dashboard/pictures/${imageId}/thumbnail?${params}`, {
    headers: { 'Authorization': `Bearer ${token}` }
  })
  
  return response.blob()
}
```

#### Monitoring Tab
```javascript
// Get system overview
const getSystemOverview = async () => {
  const response = await fetch('/admin/dashboard/monitoring/overview', {
    headers: { 'Authorization': `Bearer ${token}` }
  })
  
  return await response.json()
}

// Get active users
const getActiveUsers = async () => {
  const response = await fetch('/admin/dashboard/monitoring/active-users', {
    headers: { 'Authorization': `Bearer ${token}` }
  })
  
  return await response.json()
}
```

### 4. Component Structure Contract

#### Tab Navigation Component
```jsx
function AdminTabNavigation({ activeTab, onTabChange }) {
  return (
    <div className="admin-tabs">
      {adminTabs.map(tab => (
        <button
          key={tab.id}
          className={`tab-button ${activeTab === tab.id ? 'active' : ''}`}
          onClick={() => onTabChange(tab.id)}
        >
          {tab.label}
        </button>
      ))}
    </div>
  )
}
```

#### User Management Component
```jsx
function UserManagement() {
  const [users, setUsers] = useState([])
  const [pagination, setPagination] = useState({})
  const [loading, setLoading] = useState(false)
  
  const loadUsers = async (page = 1) => {
    setLoading(true)
    try {
      const response = await getUsers(page)
      if (response.success) {
        setUsers(response.data.users)
        setPagination(response.data.pagination)
      }
    } catch (error) {
      console.error('Failed to load users:', error)
    } finally {
      setLoading(false)
    }
  }
  
  // Component implementation
}
```

#### Picture Gallery Component
```jsx
function PictureGallery() {
  const [pictures, setPictures] = useState([])
  const [pagination, setPagination] = useState({})
  const [loading, setLoading] = useState(false)
  
  const loadPictures = async (page = 1, filters = {}) => {
    setLoading(true)
    try {
      const response = await getPictures(page, 20, filters)
      if (response.success) {
        setPictures(response.data.pictures)
        setPagination(response.data.pagination)
      }
    } catch (error) {
      console.error('Failed to load pictures:', error)
    } finally {
      setLoading(false)
    }
  }
  
  // Component implementation
}
```

#### Monitoring Component
```jsx
function Monitoring() {
  const [overview, setOverview] = useState({})
  const [activeUsers, setActiveUsers] = useState([])
  const [loading, setLoading] = useState(false)
  
  const loadData = async () => {
    setLoading(true)
    try {
      const [overviewResponse, usersResponse] = await Promise.all([
        getSystemOverview(),
        getActiveUsers()
      ])
      
      if (overviewResponse.success) {
        setOverview(overviewResponse.data)
      }
      
      if (usersResponse.success) {
        setActiveUsers(usersResponse.data.users)
      }
    } catch (error) {
      console.error('Failed to load monitoring data:', error)
    } finally {
      setLoading(false)
    }
  }
  
  // Component implementation
}
```

### 5. Error Handling Contract

```javascript
const handleApiError = (error, response) => {
  if (!response.success) {
    // Show error message
    console.error('API Error:', response.message)
    // Display user-friendly error message
    return
  }
  
  if (error) {
    // Handle network errors
    console.error('Network Error:', error)
    // Display network error message
    return
  }
}
```

### 6. Loading States Contract

```jsx
// Loading spinner component
function LoadingSpinner() {
  return (
    <div className="loading-spinner">
      <div className="spinner"></div>
      <p>Loading...</p>
    </div>
  )
}

// Use in components
{loading ? <LoadingSpinner /> : <ComponentContent />}
```

## Implementation Timeline

### Backend Implementation (Today)
1. **Create `admin_dashboard.py` router** with all endpoints
2. **Update `main.py`** to include new router
3. **Test all endpoints** with Postman/curl
4. **Verify authentication** works correctly
5. **Test pagination** and filtering
6. **Test file serving** for pictures

### Frontend Implementation (Today)
1. **Create tab navigation** structure
2. **Implement User Management tab** with API integration
3. **Implement Picture Gallery tab** with image handling
4. **Implement Monitoring tab** with real-time updates
5. **Test all API integrations** and functionality
6. **Test responsive design** and user experience

## Testing Checklist

### Backend Testing
- [ ] All endpoints return correct response format
- [ ] Authentication works on all endpoints
- [ ] Pagination works correctly
- [ ] Filtering works for all parameters
- [ ] File serving works for pictures
- [ ] Thumbnail generation works
- [ ] Error handling works correctly

### Frontend Testing
- [ ] Tab navigation works
- [ ] All API calls work
- [ ] Loading states display correctly
- [ ] Error handling works
- [ ] Pagination works
- [ ] Filtering works
- [ ] Responsive design works
- [ ] Authentication flow works

## Success Criteria

### Backend Success
- All endpoints return data in specified format
- Authentication works correctly
- No impact on existing functionality
- Performance is acceptable

### Frontend Success
- Tab navigation works smoothly
- All data displays correctly
- User experience is good
- No breaking changes to existing features

## Ready for Implementation

This contract provides everything needed for both backend and frontend implementation. All specifications, response formats, and integration points are clearly defined.

**Backend Team**: Ready to implement the router and endpoints
**Frontend Team**: Ready to implement the tab-based interface

Let's build this admin dashboard today! 🚀
