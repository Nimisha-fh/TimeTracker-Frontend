# 📸 BACKEND PHOTO STORAGE REQUIREMENTS
## Complete Implementation Guide for Photo Storage in TimeTracker

---

## 🎯 **OVERVIEW**

Your backend needs to implement photo storage functionality to support the activity requirements system. This builds on your existing admin-user activity flow and adds the ability to store and retrieve photos when activities require them.

---

## 🗄️ **1. DATABASE SCHEMA**

### **Add Photo Storage Table:**
```sql
CREATE TABLE activity_photos (
    id VARCHAR(36) PRIMARY KEY,
    activity_id VARCHAR(36), -- Optional: link to specific activity
    photo_url VARCHAR(500) NOT NULL, -- URL to access the photo
    file_path VARCHAR(500) NOT NULL, -- Server file path
    mime_type VARCHAR(50) NOT NULL, -- image/jpeg, image/png, etc.
    file_size INTEGER NOT NULL, -- File size in bytes
    width INTEGER, -- Image width in pixels
    height INTEGER, -- Image height in pixels
    context VARCHAR(50), -- 'activity_requirement', 'waiting', 'pause', 'notify'
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    INDEX idx_activity_id (activity_id),
    INDEX idx_context (context),
    INDEX idx_created_at (created_at)
);
```

---

## 🔌 **2. API ENDPOINTS TO IMPLEMENT**

### **A. Upload Photo (File System Storage)**
**Endpoint:** `POST /uploads/photo`

**Purpose:** Store photo files on server and save metadata in database

**Request:**
- Content-Type: `multipart/form-data`
- Body:
  - `file`: Image file (required)
  - `activity_id`: String (optional)
  - `context`: String (optional) - 'activity_requirement', 'waiting', 'pause', 'notify'

**Response (Success):**
```json
{
  "success": true,
  "data": {
    "id": "photo_123456789",
    "activity_id": "activity_123",
    "photo_url": "https://yourdomain.com/uploads/photos/photo_123456789.jpg",
    "file_path": "/uploads/photos/photo_123456789.jpg",
    "mime_type": "image/jpeg",
    "file_size": 123456,
    "width": 1920,
    "height": 1080,
    "context": "activity_requirement",
    "created_at": "2025-01-20T10:30:00Z"
  },
  "message": "Photo uploaded successfully"
}
```

**Response (Error):**
```json
{
  "success": false,
  "error": "Invalid file type. Please upload JPEG, PNG, or WebP images only.",
  "custom_code": "INVALID_FILE_TYPE"
}
```

### **B. Upload Photo (Base64 Storage)**
**Endpoint:** `POST /uploads/photo-base64`

**Purpose:** Store photos as Base64 strings directly in database (alternative method)

**Request:**
```json
{
  "photo_data": "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQ...",
  "metadata": {
    "mimeType": "image/jpeg",
    "width": 1920,
    "height": 1080,
    "fileSize": 123456
  },
  "activity_id": "activity_123"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "base64_123456789",
    "activity_id": "activity_123",
    "photo_data": "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQ...",
    "photo_url": "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQ...",
    "mime_type": "image/jpeg",
    "file_size": 123456,
    "width": 1920,
    "height": 1080,
    "created_at": "2025-01-20T10:30:00Z"
  },
  "message": "Base64 photo stored successfully"
}
```

### **C. Get Photo**
**Endpoint:** `GET /uploads/photo/{photo_id}`

**Purpose:** Retrieve photo information by ID

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "photo_123456789",
    "activity_id": "activity_123",
    "photo_url": "https://yourdomain.com/uploads/photos/photo_123456789.jpg",
    "file_path": "/uploads/photos/photo_123456789.jpg",
    "mime_type": "image/jpeg",
    "file_size": 123456,
    "width": 1920,
    "height": 1080,
    "context": "activity_requirement",
    "created_at": "2025-01-20T10:30:00Z"
  },
  "message": "Photo retrieved successfully"
}
```

### **D. Delete Photo**
**Endpoint:** `DELETE /uploads/photo/{photo_id}`

**Purpose:** Delete photo file and database record

**Response:**
```json
{
  "success": true,
  "message": "Photo deleted successfully"
}
```

### **E. Get Activity Photos**
**Endpoint:** `GET /uploads/activity/{activity_id}/photos`

**Purpose:** Get all photos associated with an activity

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "photo_123456789",
      "activity_id": "activity_123",
      "photo_url": "https://yourdomain.com/uploads/photos/photo_123456789.jpg",
      "mime_type": "image/jpeg",
      "file_size": 123456,
      "width": 1920,
      "height": 1080,
      "context": "activity_requirement",
      "created_at": "2025-01-20T10:30:00Z"
    }
  ],
  "message": "Activity photos retrieved successfully"
}
```

---

## 🔧 **3. IMPLEMENTATION REQUIREMENTS**

### **File System Storage (Recommended):**

1. **Create Upload Directory:**
   ```bash
   mkdir -p uploads/photos
   ```

2. **File Naming Convention:**
   - Use UUID or timestamp: `photo_{timestamp}.jpg`
   - Include file extension based on MIME type

3. **File Validation:**
   - Check file headers (not just extensions)
   - Validate MIME types: `image/jpeg`, `image/png`, `image/webp`
   - Enforce size limits: max 10MB

4. **Security Measures:**
   - Prevent directory traversal attacks
   - Validate file content
   - Implement access control
   - Rate limiting for uploads

### **Error Handling:**
- **INVALID_FILE_TYPE:** File is not a valid image format
- **FILE_TOO_LARGE:** File exceeds size limit (10MB)
- **UPLOAD_FAILED:** Server error during upload
- **UNAUTHORIZED:** User not authenticated
- **PHOTO_NOT_FOUND:** Photo ID doesn't exist

---

## 🚀 **4. INTEGRATION WITH EXISTING SYSTEM**

### **Activity Start with Photo:**
When users start activities that require photos, the frontend will:

1. **Capture/Select Photo** → Store in database
2. **Get Photo URL** → From storage response
3. **Start Activity** → Include photo URL in activity start request

### **Activity Start API Enhancement:**
Your existing activity start endpoint should accept:
```json
{
  "workday_id": "workday_123",
  "activity_type": "quality_task",
  "start_ts": 1758209843573,
  "reason": "Quality check for batch #123", // Optional
  "photo_url": "https://yourdomain.com/uploads/photos/photo_123456789.jpg" // Optional
}
```

---

## 🧪 **5. TESTING CHECKLIST**

### **Photo Upload:**
- [ ] Upload valid image formats (JPEG, PNG, WebP)
- [ ] Reject invalid file formats
- [ ] Enforce file size limits (10MB max)
- [ ] Generate unique file names
- [ ] Save metadata to database
- [ ] Return proper response format

### **Photo Retrieval:**
- [ ] Get photo by ID
- [ ] Get activity photos
- [ ] Handle non-existent photos
- [ ] Return proper error messages

### **Photo Deletion:**
- [ ] Delete file from filesystem
- [ ] Remove database record
- [ ] Handle non-existent photos
- [ ] Clean up orphaned files

### **Integration:**
- [ ] Activity start with photo URL
- [ ] Photo validation in activity requirements
- [ ] Error handling for missing photos
- [ ] Authentication for photo access

---

## 📋 **6. IMPLEMENTATION PRIORITY**

### **Phase 1 (Critical):**
1. **File System Storage** - `POST /uploads/photo`
2. **Photo Retrieval** - `GET /uploads/photo/{id}`
3. **Basic Error Handling** - File validation, size limits

### **Phase 2 (Important):**
1. **Photo Deletion** - `DELETE /uploads/photo/{id}`
2. **Activity Photos** - `GET /uploads/activity/{id}/photos`
3. **Security Enhancements** - Access control, rate limiting

### **Phase 3 (Optional):**
1. **Base64 Storage** - `POST /uploads/photo-base64`
2. **Thumbnail Generation** - Create smaller versions
3. **CDN Integration** - For better performance

---

## 🔗 **7. FRONTEND INTEGRATION**

The frontend is already configured to use these endpoints:

### **Current Status:**
- ✅ Photo capture functionality implemented
- ✅ Database storage service ready
- ✅ Fallback handling for missing backend
- ✅ Mock responses for development

### **What Happens:**
1. **User captures photo** → Frontend calls `POST /uploads/photo`
2. **Backend stores photo** → Returns photo URL and metadata
3. **Activity starts** → Photo URL included in activity start request
4. **Photo accessible** → Via returned URL for future reference

---

## 🎯 **8. SUCCESS CRITERIA**

### **Backend is Ready When:**
- [ ] `POST /uploads/photo` accepts multipart file uploads
- [ ] Photos are stored in filesystem with unique names
- [ ] Photo metadata is saved in database
- [ ] `GET /uploads/photo/{id}` returns photo information
- [ ] File validation prevents invalid uploads
- [ ] Size limits are enforced (10MB max)
- [ ] Proper error responses are returned

### **Expected Frontend Logs (Success):**
```
LOG  🔍 [DEV] Storing photo in database...
LOG  🔍 [DEV] Photo stored in database successfully: {...}
LOG  🔍 [DEV] Toast: Photo captured and stored successfully!
```

### **Expected Frontend Logs (Fallback):**
```
LOG  🔍 [DEV] Backend not ready, using mock photo storage
LOG  🔍 [DEV] Photo stored (mock)
```

---

## 🚨 **9. CRITICAL NOTES**

### **Authentication:**
- Photo upload endpoints should require authentication
- Use existing JWT token system
- Admin and user tokens should both work

### **File Security:**
- Validate file headers, not just extensions
- Prevent directory traversal attacks
- Implement proper access controls
- Consider file scanning for malware

### **Performance:**
- Implement file size limits
- Consider image compression
- Use proper HTTP headers for caching
- Monitor disk space usage

### **Backup & Recovery:**
- Include photos in database backups
- Consider file system backups
- Implement cleanup for orphaned files
- Plan for disaster recovery

---

## 📞 **10. SUPPORT**

### **Frontend is Ready:**
The frontend implementation is complete and will work with mock data until your backend is ready. Once you implement these endpoints, the photo storage functionality will work seamlessly.

### **Testing:**
Use the "Mock Photo (Debug)" button in the frontend to test the complete flow without needing real photo capture.

### **Questions:**
If you need clarification on any endpoint or implementation detail, refer to the detailed API documentation in `docs/BACKEND_PHOTO_STORAGE_API.md`.

---

**Once you implement these photo storage endpoints, the complete activity requirements system (reason + photo) will work end-to-end!** 🚀
