# 🔔 Backend Requirement: Admin Notices Endpoint

## 📋 Overview
The frontend Admin Panel needs a new endpoint to fetch all notices (photos + comments) for admin oversight.

---

## 🎯 Required Endpoint

### **GET /admin/notices**

**Purpose:** Fetch all organization notices for admin dashboard  
**Authentication:** Requires admin JWT token  
**Method:** GET  

---

## 📝 Request

### **Headers:**
```
Authorization: Bearer {admin_jwt_token}
Content-Type: application/json
```

### **Query Parameters:**
```javascript
{
  "scope": "org",        // Optional: "org" | "team" | "mine"
  "limit": 100,          // Optional: Number of notices to return
  "date": "2025-11-08",  // Optional: Filter by date (YYYY-MM-DD)
  "cursor": "string"     // Optional: For pagination
}
```

---

## ✅ Response Format

### **Success Response (200 OK):**

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": "690c8c97f34d4bb81345e6e0",
        "orgId": "org_123",
        "authorUserId": "68ffd478655a13c09f107fdc",
        "author": {
          "id": "68ffd478655a13c09f107fdc",
          "username": "professor11",
          "fullName": "Professor Eleven"
        },
        "text": "Optional comment text",
        "attachments": [
          {
            "id": "img_c6aa41ff",
            "url": "http://10.209.117.65:8000/files/68ffd478655a13c09f107fdc/2025/11/img_c6aa41ff.jpg",
            "thumbnailUrl": "http://10.209.117.65:8000/files/68ffd478655a13c09f107fdc/2025/11/img_c6aa41ff_thumb.jpg",
            "mime": "image/jpeg",
            "sizeBytes": 1024000,
            "width": 1200,
            "height": 1600,
            "createdAt": "2025-11-06T11:55:03.473551"
          }
        ],
        "visibilityScope": "org",
        "createdAt": "2025-11-06T11:55:03.473551",
        "activityId": "activity_123",
        "activityType": "task1",
        "activityName": "Task 1"
      }
    ],
    "nextCursor": null
  }
}
```

### **Error Response (401 Unauthorized):**
```json
{
  "success": false,
  "error": "Admin authentication required",
  "status": 401
}
```

---

## 🔐 Authentication Requirements

### **Admin Token Verification:**

The endpoint MUST:
1. ✅ Accept the admin JWT token from `Authorization` header
2. ✅ Verify the token contains `type: "admin"` claim
3. ✅ Return 401 if token is missing or invalid
4. ✅ Return 401 if token is user token (not admin)

### **FastAPI Example:**

```python
from fastapi import APIRouter, Depends, HTTPException, Query
from typing import Optional
from app.core.auth import get_current_admin  # Your admin auth dependency

router = APIRouter(prefix="/admin", tags=["admin"])

@router.get("/notices")
async def get_admin_notices(
    scope: str = Query("org", regex="^(org|team|mine)$"),
    limit: int = Query(100, ge=1, le=500),
    date: Optional[str] = Query(None, regex="^\d{4}-\d{2}-\d{2}$"),
    cursor: Optional[str] = None,
    current_admin = Depends(get_current_admin)  # ← Admin auth required!
):
    """
    Get all notices for admin dashboard
    
    Args:
        scope: Visibility scope (org/team/mine)
        limit: Maximum number of notices to return
        date: Optional date filter (YYYY-MM-DD)
        cursor: Pagination cursor
        current_admin: Authenticated admin user
    
    Returns:
        List of notices with full details
    """
    try:
        # Build query
        query = {}
        
        if date:
            # Filter by date
            query["createdAt"] = {
                "$gte": f"{date}T00:00:00",
                "$lt": f"{date}T23:59:59"
            }
        
        if scope == "org":
            query["visibilityScope"] = "org"
        
        # Fetch notices from database
        notices = await notices_collection.find(query)\
            .sort("createdAt", -1)\
            .limit(limit)\
            .to_list(limit)
        
        # Populate author information
        for notice in notices:
            if notice.get("authorUserId"):
                user = await users_collection.find_one({"_id": notice["authorUserId"]})
                if user:
                    notice["author"] = {
                        "id": str(user["_id"]),
                        "username": user.get("username"),
                        "fullName": user.get("fullName") or f"{user.get('first_name', '')} {user.get('last_name', '')}".strip()
                    }
        
        return {
            "success": True,
            "data": {
                "items": notices,
                "nextCursor": None  # Implement pagination if needed
            }
        }
        
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to fetch notices: {str(e)}"
        )
```

---

## 📊 What Frontend Expects

### **Notice Object Structure:**

Each notice in the `items` array should have:

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `id` | string | ✅ | Unique notice ID |
| `authorUserId` | string | ✅ | User who created the notice |
| `author` | object | ⚠️ Recommended | User details (username, fullName) |
| `text` | string/null | ❌ | Comment text (if comment notice) |
| `attachments` | array | ❌ | Photo attachments (if photo notice) |
| `visibilityScope` | string | ✅ | "org", "team", or "custom" |
| `createdAt` | string | ✅ | ISO 8601 timestamp |
| `activityType` | string | ⚠️ Recommended | Activity type when notice was created |
| `activityName` | string | ⚠️ Recommended | Activity display name |

---

## 🎨 Frontend Display

The admin will see:
- 📸 **Photo notices** with thumbnail and full-size view
- 💬 **Comment notices** with text content
- 📋 **Activity context** (which activity it was during)
- 👤 **User information** (who created it)
- 🕐 **Timestamp** (when it was created)

---

## ✅ Testing

### **Test with curl:**

```bash
curl -X GET "http://localhost:8000/admin/notices?scope=org&limit=10" \
  -H "Authorization: Bearer YOUR_ADMIN_JWT_TOKEN" \
  -H "Content-Type: application/json"
```

### **Expected:**
- ✅ Returns 200 with notices array
- ✅ Each notice has required fields
- ✅ Attachments include URL and thumbnailUrl
- ✅ Activity information is populated

---

## 🔧 Implementation Checklist

- [ ] Create `/admin/notices` GET endpoint
- [ ] Add admin authentication middleware
- [ ] Query notices from database
- [ ] Populate author information
- [ ] Populate activity information
- [ ] Sort by `createdAt` descending (newest first)
- [ ] Return proper response format
- [ ] Handle errors (401, 500)
- [ ] Test with Postman/curl
- [ ] Test with frontend admin panel

---

## 📞 Questions?

If you need clarification on:
- Notice data structure
- Authentication flow
- Response format
- Any other details

Please let me know! 🚀

