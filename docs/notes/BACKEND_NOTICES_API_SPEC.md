# Backend API Specification: Camera Notice + Optional Comment + PDF Integration

**Project:** TimeTracker  
**Frontend:** React Native (Expo)  
**Backend Base URL (Dev):** http://192.168.178.157:8000 (Android/emulator) or http://localhost:8000 (iOS simulator)

---

## Overview

This spec defines the backend endpoints required to support:
- **General camera notice:** user captures photo → upload → create notice (no comment required).
- **Optional text-only comment:** user posts a comment without a photo.
- **PDF export integration:** fetch notices by date and include them in the "Additional Notices" section of the activity report.

All endpoints require `Authorization: Bearer <token>`.

---

## Authentication

- **Header:** `Authorization: Bearer <accessToken>`
- **Enforcement:** all endpoints require valid token; verify user belongs to the org.
- **Errors:** 401 (UNAUTHORIZED), 403 (FORBIDDEN_SCOPE).

---

## 1) Multipart Image Upload

### Endpoint
**POST /uploads/photo**

### Request
- **Content-Type:** `multipart/form-data`
- **Fields:**
  - `file`: binary image (jpeg/png/webp) **REQUIRED**
  - `context`: string **OPTIONAL** (use `"notify"` for general notices)

### Response (200)
```json
{
  "success": true,
  "message": "uploaded",
  "data": {
    "image_id": "img_ab12cd34",
    "photo_url": "http://192.168.178.157:8000/uploads/user123/2025/11/01/original.jpg",
    "thumbnail_url": "http://192.168.178.157:8000/uploads/user123/2025/11/01/original_thumb.jpg",
    "mime_type": "image/jpeg",
    "size_bytes": 123456,
    "width": 1600,
    "height": 1200,
    "uploaded_ts": 1730212345678
  }
}
```

### Validation and Limits
- **Valid mimes:** `image/jpeg`, `image/png`, `image/webp`
- **Max size:** 10 MB
- **Thumbnail:** generate and return `thumbnail_url` (256px long edge)
- **Storage:** save media record with `image_id` for later reference in notices

### Error Responses
- **400:** `INVALID_MIME`, `FILE_TOO_LARGE`
- **401:** `UNAUTHORIZED`
- **500:** `UPLOAD_FAILED`

### Notes
- Return **absolute URLs** (include `http://192.168.178.157:8000` prefix) so PDF can fetch images.
- Strip EXIF metadata by default.
- Optional AV/malware scan if required.

---

## 2) Create Notice

**POST /notices**

### Request (JSON)
```json
{
  "text": "optional string",
  "mediaIds": ["img_ab12cd34"],
  "visibilityScope": "org",
  "targetIds": [],
  "clientId": "uuid-optional"
}
```

### Fields
- **text:** `string | null | undefined` **OPTIONAL** (may be empty if `mediaIds` present)
- **mediaIds:** `string[]` **OPTIONAL** (if omitted, `text` must be non-empty)
- **visibilityScope:** `"org" | "team" | "custom"` **REQUIRED**
- **targetIds:** `string[]` **OPTIONAL** (required for `team`/`custom` scopes)
- **clientId:** `string` **OPTIONAL** (idempotency key)

### Response (201)
```json
{
  "success": true,
  "data": {
    "id": "notice_123",
    "createdAt": "2025-10-30T10:22:11Z",
    "author": { "id": "user_1", "name": "Alice" },
    "text": "optional string",
    "attachments": [
      {
        "id": "img_ab12cd34",
        "url": "http://192.168.178.157:8000/uploads/user123/2025/11/01/original.jpg",
        "thumbnailUrl": "http://192.168.178.157:8000/uploads/user123/2025/11/01/original_thumb.jpg",
        "mime": "image/jpeg",
        "width": 1600,
        "height": 1200
      }
    ],
    "visibilityScope": "org",
    "targetIds": []
  },
  "message": "created"
}
```

### Validation Rules
- If `mediaIds` present → `text` optional (may be empty/null/omitted).
- If `mediaIds` empty/omitted → `text` required (non-empty, 1–1000 chars after trim).
- `visibilityScope` enforcement:
  - `"org"`: user must belong to org.
  - `"team"`: user must belong to teams in `targetIds`.
- Max `mediaIds` per notice: 5.

### Error Responses
- **400:** `VALIDATION_ERROR` (empty notice), `INVALID_MEDIA_ID`, `LIMIT_EXCEEDED`
- **401:** `UNAUTHORIZED`
- **403:** `FORBIDDEN_SCOPE`
- **404:** `MEDIA_NOT_FOUND`
- **409:** `IDEMPOTENT_REPLAY`
- **429:** `RATE_LIMITED`

---

## 3) List Notices (for PDF export)

**GET /notices**

### Query Parameters
- **date:** `YYYY-MM-DD` **OPTIONAL** (fetch notices for specific day)
- **scope:** `"org" | "team" | "mine"` **OPTIONAL** (default: `"org"`)
- **limit:** `number` **OPTIONAL** (default: 20; max: 100)
- **cursor:** `string` **OPTIONAL** (for pagination)

### Response (200)
```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": "notice_123",
        "createdAt": "2025-10-30T10:22:11Z",
        "author": { "id": "user_1", "name": "Alice" },
        "text": "optional string",
        "attachments": [
          {
            "id": "img_ab12cd34",
            "url": "http://192.168.178.157:8000/uploads/user123/2025/11/01/original.jpg",
            "thumbnailUrl": "http://192.168.178.157:8000/uploads/user123/2025/11/01/original_thumb.jpg"
          }
        ]
      }
    ],
    "nextCursor": null
  }
}
```

### Sorting
- Order by `(createdAt DESC, id DESC)` for stable pagination.

### Error Responses
- **401:** `UNAUTHORIZED`
- **403:** `FORBIDDEN_SCOPE`

### Notes
- Filter by `date` (preferred for PDF export).
- Return **absolute URLs** for `url` and `thumbnailUrl` in attachments.

---

## Frontend Integration Flows

### Flow A: Camera General Notice (No Comment)

1. User taps orange camera button on Activity screen.
2. Frontend captures photo via `expo-image-picker`.
3. Frontend uploads:
   - `POST /uploads/photo` (multipart) with `context=notify`
   - Response: `{ data: { image_id, photo_url, thumbnail_url } }`
4. Frontend creates notice:
   - `POST /notices` with `{ mediaIds: [image_id], visibilityScope: "org" }`
   - Response: `{ data: { id, createdAt, author, attachments } }`
5. Frontend shows: `Alert.alert('Posted', 'Your photo notice has been posted.')`

### Flow B: Comment-Only Notice

1. User taps gray comment button on Activity screen.
2. Frontend navigates to `NoticeComposeScreen` (no photo).
3. User types optional text (0–1000 chars).
4. Frontend posts:
   - `POST /notices` with `{ text: "...", visibilityScope: "org" }`
   - Response: `{ data: { id, createdAt, author, text } }`
5. Frontend shows: `Alert.alert('Posted', 'Your notice has been posted.')`

### Flow C: PDF Export (Analytics Screen)

1. User taps Export PDF on Analytics screen.
2. Frontend fetches notices:
   - `GET /notices?date=YYYY-MM-DD&scope=org&limit=50`
   - Response: `{ data: { items: Notice[] } }`
3. Frontend generates PDF with:
   - `generateActivityPDFReport({ dayLogs, username, notices: items })`
   - PDF includes "Additional Notices" section with timestamp, author, text, and image thumbnails.
4. Frontend opens sharing dialog to save/share PDF.

---

## Example Requests (curl)

### Upload Photo
```bash
curl -X POST http://192.168.178.157:8000/uploads/photo \
  -H "Authorization: Bearer <token>" \
  -F "file=@photo.jpg" \
  -F "context=notify"
```

### Create Notice (photo only, no comment)
```bash
curl -X POST http://192.168.178.157:8000/notices \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"mediaIds":["img_abc123"],"visibilityScope":"org"}'
```

### Create Notice (text only, no photo)
```bash
curl -X POST http://192.168.178.157:8000/notices \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"text":"Line is down for 5 mins, FYI.","visibilityScope":"org"}'
```

### List Notices for PDF
```bash
curl -X GET "http://192.168.178.157:8000/notices?date=2025-10-30&scope=org&limit=50" \
  -H "Authorization: Bearer <token>"
```

---

## Data Model

### Media Table
```sql
media:
  id: string (PK)
  ownerUserId: string
  orgId: string
  storageKey: string
  url: string (absolute)
  thumbnailUrl: string (absolute)
  mime: string
  sizeBytes: number
  width: number
  height: number
  createdAt: timestamp
```

### Notice Table
```sql
notice:
  id: string (PK)
  orgId: string
  authorUserId: string
  text: string nullable
  visibilityScope: 'org' | 'team' | 'custom'
  targetIds: json/array nullable
  createdAt: timestamp
  updatedAt: timestamp
```

### Notice-Media Join Table
```sql
notice_media:
  noticeId: string (FK → notice.id)
  mediaId: string (FK → media.id)
  (composite PK)
```

---

## Security and Privacy

- **EXIF stripping:** remove EXIF metadata by default.
- **Signed URLs (optional):** if media is private, return short-lived signed URLs (1-hour TTL).
- **AV scan (optional):** run malware scan before finalizing media.
- **Content-type validation:** verify actual mime matches declared mime.
- **Rate limiting:** enforce per-user quotas on uploads and notice creation.

---

## Frontend Status

✅ Camera button on Activity screen (orange FAB)  
✅ Comment button on Activity screen (gray FAB)  
✅ Upload service with snake_case/camelCase normalization  
✅ Notices service with `createNotice()` and `getNotices()`  
✅ NoticeComposeScreen for text-only or photo+comment  
✅ PDF generator "Additional Notices" section  
✅ AnalyticsScreen integration to fetch notices and pass to PDF  
✅ Camera permissions in `app.config.js`  
✅ Navigation route for `NoticeCompose`  

All frontend code is ready. Backend can now implement/test the endpoints as specified.

