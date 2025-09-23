# 📸 Backend Photo Storage API Requirements

## Overview
This document outlines the backend API endpoints needed to support photo storage functionality in the TimeTracker app.

## 🗄️ Database Schema

### Photo Storage Table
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

## 🔌 API Endpoints

### 1. Upload Photo (File System Storage)
**Endpoint:** `POST /uploads/photo`

**Request:**
- Content-Type: `multipart/form-data`
- Body:
  - `file`: Image file (required)
  - `activity_id`: String (optional)
  - `context`: String (optional) - 'activity_requirement', 'waiting', 'pause', 'notify'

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
  "message": "Photo uploaded successfully"
}
```

**Error Response:**
```json
{
  "success": false,
  "error": "Invalid file type. Please upload JPEG, PNG, or WebP images only.",
  "custom_code": "INVALID_FILE_TYPE"
}
```

### 2. Upload Photo (Base64 Storage)
**Endpoint:** `POST /uploads/photo-base64`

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

### 3. Get Photo
**Endpoint:** `GET /uploads/photo/{photo_id}`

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

### 4. Delete Photo
**Endpoint:** `DELETE /uploads/photo/{photo_id}`

**Response:**
```json
{
  "success": true,
  "message": "Photo deleted successfully"
}
```

### 5. Get Activity Photos
**Endpoint:** `GET /uploads/activity/{activity_id}/photos`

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

## 🔧 Implementation Notes

### File System Storage (Recommended)
1. **File Upload Directory:** Create `/uploads/photos/` directory
2. **File Naming:** Use UUID or timestamp-based naming: `photo_{timestamp}.jpg`
3. **File Validation:** Check file type, size limits (max 10MB)
4. **Security:** Validate file headers, not just extensions
5. **Cleanup:** Implement file cleanup when photos are deleted

### Error Handling
- **INVALID_FILE_TYPE:** File is not a valid image format
- **FILE_TOO_LARGE:** File exceeds size limit (10MB)
- **UPLOAD_FAILED:** Server error during upload
- **UNAUTHORIZED:** User not authenticated
- **PHOTO_NOT_FOUND:** Photo ID doesn't exist

### Security Considerations
1. **File Type Validation:** Check actual file headers, not just extensions
2. **Size Limits:** Enforce maximum file size (10MB recommended)
3. **Access Control:** Ensure users can only access their own photos
4. **Path Traversal:** Prevent directory traversal attacks
5. **Rate Limiting:** Implement upload rate limiting

### Performance Optimization
1. **Image Compression:** Compress images on upload
2. **Thumbnail Generation:** Create thumbnails for faster loading
3. **CDN Integration:** Use CDN for photo delivery
4. **Caching:** Implement proper caching headers

## 🚀 Quick Start Implementation

### Python/FastAPI Example
```python
from fastapi import FastAPI, UploadFile, File, Form
from fastapi.responses import JSONResponse
import uuid
import os
from pathlib import Path

app = FastAPI()

# Create upload directory
UPLOAD_DIR = Path("uploads/photos")
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

@app.post("/uploads/photo")
async def upload_photo(
    file: UploadFile = File(...),
    activity_id: str = Form(None),
    context: str = Form(None)
):
    try:
        # Validate file type
        if not file.content_type.startswith('image/'):
            return JSONResponse(
                status_code=400,
                content={"success": False, "error": "Invalid file type", "custom_code": "INVALID_FILE_TYPE"}
            )
        
        # Generate unique filename
        photo_id = str(uuid.uuid4())
        file_extension = file.filename.split('.')[-1] if '.' in file.filename else 'jpg'
        filename = f"{photo_id}.{file_extension}"
        file_path = UPLOAD_DIR / filename
        
        # Save file
        with open(file_path, "wb") as buffer:
            content = await file.read()
            buffer.write(content)
        
        # Save to database
        photo_data = {
            "id": photo_id,
            "activity_id": activity_id,
            "photo_url": f"/uploads/photos/{filename}",
            "file_path": str(file_path),
            "mime_type": file.content_type,
            "file_size": len(content),
            "context": context,
            "created_at": datetime.utcnow().isoformat()
        }
        
        # TODO: Insert into database
        
        return JSONResponse(
            status_code=200,
            content={"success": True, "data": photo_data, "message": "Photo uploaded successfully"}
        )
        
    except Exception as e:
        return JSONResponse(
            status_code=500,
            content={"success": False, "error": str(e), "custom_code": "UPLOAD_FAILED"}
        )
```

## 📋 Testing Checklist

- [ ] File upload with valid image formats (JPEG, PNG, WebP)
- [ ] File upload with invalid formats (rejected)
- [ ] File size limits (10MB max)
- [ ] Authentication required for uploads
- [ ] Photo retrieval by ID
- [ ] Photo deletion
- [ ] Activity photo listing
- [ ] Error handling for all scenarios
- [ ] File cleanup on deletion
- [ ] Security validation (file headers, path traversal)

## 🔗 Integration with Frontend

The frontend is already configured to use these endpoints. Once you implement the backend:

1. **File System Storage:** Frontend will use `POST /uploads/photo`
2. **Base64 Storage:** Frontend will use `POST /uploads/photo-base64` (optional)
3. **Photo Retrieval:** Frontend will use `GET /uploads/photo/{id}`
4. **Photo Deletion:** Frontend will use `DELETE /uploads/photo/{id}`

The frontend includes fallback handling, so it will work even if the backend is not ready yet (using mock responses).
