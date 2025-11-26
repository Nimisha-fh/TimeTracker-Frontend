# Backend API Requirements for Camera Capture Feature

## Overview
The frontend needs to capture photos for activities and store them with proper metadata. This requires new API endpoints to handle photo uploads and retrieval for existing activities.

## Required API Endpoints

### 1. Upload Photo for Existing Activity
**Endpoint:** `POST /uploads/activity-photo`

**Purpose:** Upload a photo for an existing activity (not during activity start, but as an additional photo)

**Request Headers:**
```
Authorization: Bearer <access_token>
Content-Type: multipart/form-data
```

**Request Body (multipart/form-data):**
```
file: <image_file> (required)
activity_id: <string> (required) - ID of the existing activity
workday_id: <string> (required) - ID of the workday
context: "activity_extra" (required) - Context identifier
reason: <string> (optional) - Reason for the photo
```

**Response Format:**
```json
{
  "success": true,
  "message": "Photo uploaded successfully",
  "data": {
    "upload": {
      "photo_id": "photo_123",
      "photo_url": "https://your-domain.com/uploads/photos/photo_123.jpg",
      "uploaded_at": "2024-01-15T10:30:00Z",
      "file_size": 1024000,
      "mime_type": "image/jpeg"
    },
    "activity": {
      "activity_id": "activity_123",
      "photos": [
        "https://your-domain.com/uploads/photos/photo_123.jpg"
      ]
    }
  }
}
```

**Error Response:**
```json
{
  "success": false,
  "message": "Error message",
  "error": "Detailed error description"
}
```

### 2. Get Activity Photos
**Endpoint:** `GET /activities/{activity_id}/photos`

**Purpose:** Retrieve all photos for a specific activity

**Request Headers:**
```
Authorization: Bearer <access_token>
```

**Response Format:**
```json
{
  "success": true,
  "data": {
    "activity_id": "activity_123",
    "photos": [
      {
        "photo_id": "photo_123",
        "photo_url": "https://your-domain.com/uploads/photos/photo_123.jpg",
        "uploaded_at": "2024-01-15T10:30:00Z",
        "file_size": 1024000,
        "mime_type": "image/jpeg",
        "reason": "Quality check photo"
      }
    ]
  }
}
```

### 3. Delete Activity Photo
**Endpoint:** `DELETE /uploads/activity-photo/{photo_id}`

**Purpose:** Delete a specific photo from an activity

**Request Headers:**
```
Authorization: Bearer <access_token>
```

**Response Format:**
```json
{
  "success": true,
  "message": "Photo deleted successfully"
}
```

## Database Schema Changes

### New Table: `activity_photos`
```sql
CREATE TABLE activity_photos (
    id SERIAL PRIMARY KEY,
    photo_id VARCHAR(255) UNIQUE NOT NULL,
    activity_id VARCHAR(255) NOT NULL,
    workday_id VARCHAR(255) NOT NULL,
    photo_url TEXT NOT NULL,
    file_size INTEGER,
    mime_type VARCHAR(100),
    reason TEXT,
    uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (activity_id) REFERENCES activities(id) ON DELETE CASCADE,
    FOREIGN KEY (workday_id) REFERENCES workdays(id) ON DELETE CASCADE
);

CREATE INDEX idx_activity_photos_activity_id ON activity_photos(activity_id);
CREATE INDEX idx_activity_photos_workday_id ON activity_photos(workday_id);
```

### Update Existing Tables
```sql
-- Add photos array to activities table (if not already present)
ALTER TABLE activities ADD COLUMN IF NOT EXISTS photos TEXT[] DEFAULT '{}';

-- Update activities table to include photos in responses
-- This should be handled in the API response, not necessarily in the database
```

## File Storage Requirements

### Directory Structure
```
uploads/
├── photos/
│   ├── activity_photos/
│   │   ├── {workday_id}/
│   │   │   ├── {activity_id}/
│   │   │   │   ├── {photo_id}.jpg
│   │   │   │   └── {photo_id}_thumb.jpg
│   │   │   └── ...
│   │   └── ...
│   └── ...
```

### File Naming Convention
- **Photo ID Format:** `{timestamp}_{random_string}`
- **Example:** `1705312200_abc123def.jpg`
- **Thumbnail:** Same name with `_thumb` suffix

### Image Processing
- **Resize:** Create thumbnail (200x200px) for faster loading
- **Compression:** Compress images to reduce file size
- **Format:** Convert all images to JPEG for consistency
- **Quality:** 80% quality for main image, 60% for thumbnail

## Security Requirements

### File Upload Validation
- **File Type:** Only allow image files (JPEG, PNG, WebP)
- **File Size:** Maximum 10MB per image
- **Dimensions:** Maximum 4000x4000 pixels
- **Virus Scanning:** Scan uploaded files for malware

### Access Control
- Users can only upload photos to their own activities
- Users can only view photos from their own workdays
- Admin users can view all photos

## API Response Updates

### Update Activity Logs Response
The existing `/activity-logs/{date}` endpoint should include photos in the activity data:

```json
{
  "success": true,
  "data": {
    "workday": { ... },
    "activities": [
      {
        "id": "activity_123",
        "type": "assembly",
        "start_ts": 1705312200000,
        "end_ts": 1705315800000,
        "duration_seconds": 3600,
        "reason": "Assembly work",
        "photos": [
          "https://your-domain.com/uploads/photos/photo_123.jpg",
          "https://your-domain.com/uploads/photos/photo_124.jpg"
        ]
      }
    ],
    "summary": { ... }
  }
}
```

## Error Handling

### Common Error Scenarios
1. **Invalid Activity ID:** Return 404 with clear message
2. **File Too Large:** Return 413 with size limit information
3. **Invalid File Type:** Return 400 with allowed types
4. **Storage Full:** Return 507 with retry suggestion
5. **Permission Denied:** Return 403 with access requirements

### Error Response Format
```json
{
  "success": false,
  "message": "Human readable error message",
  "error": "Technical error details",
  "error_code": "INVALID_FILE_TYPE",
  "details": {
    "allowed_types": ["image/jpeg", "image/png"],
    "max_size": "10MB"
  }
}
```

## Testing Requirements

### Test Cases
1. **Upload Photo Success:** Valid image, valid activity ID
2. **Upload Photo Failure:** Invalid file type, file too large
3. **Get Photos Success:** Valid activity ID with photos
4. **Get Photos Empty:** Valid activity ID with no photos
5. **Delete Photo Success:** Valid photo ID
6. **Delete Photo Failure:** Invalid photo ID
7. **Permission Tests:** User can only access their own photos
8. **File Storage Tests:** Images are properly stored and accessible

### Test Data
- Create test activities with various photo counts
- Test with different image formats and sizes
- Test with edge cases (very large images, corrupted files)

## Implementation Priority

### Phase 1 (Critical)
1. Create `activity_photos` table
2. Implement `POST /uploads/activity-photo` endpoint
3. Update activity logs response to include photos
4. Basic file storage and retrieval

### Phase 2 (Important)
1. Implement `GET /activities/{activity_id}/photos` endpoint
2. Implement `DELETE /uploads/activity-photo/{photo_id}` endpoint
3. Add thumbnail generation
4. Implement proper error handling

### Phase 3 (Nice to Have)
1. Image compression and optimization
2. Advanced file validation
3. Photo metadata extraction
4. Bulk photo operations

## Notes for Backend Developer

1. **File Storage:** Consider using cloud storage (AWS S3, Google Cloud Storage) for production
2. **CDN:** Use CDN for photo delivery to improve performance
3. **Backup:** Implement regular backups of uploaded photos
4. **Monitoring:** Add logging for photo upload/download operations
5. **Rate Limiting:** Implement rate limiting for photo uploads to prevent abuse

## Frontend Integration

Once these APIs are implemented, the frontend will:
1. Show camera icon in activity details
2. Capture photos using device camera
3. Upload photos using the new API
4. Display photos in activity details and PDF reports
5. Allow photo deletion if needed

## Contact

If you have any questions about these requirements, please contact the frontend team for clarification.










