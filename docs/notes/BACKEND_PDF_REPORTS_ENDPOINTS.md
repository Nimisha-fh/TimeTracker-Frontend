# 📄 Backend Requirements: PDF Reports Management

## 📋 Overview

The Admin Panel needs endpoints to manage PDF reports that users generate from the Analytics screen.

---

## 🎯 **How It Works:**

### **User Flow:**
1. User goes to **Analytics screen**
2. User taps **"Export PDF"** button
3. Frontend generates PDF using `generateActivityPDFReport()`
4. **Frontend uploads PDF to backend** via `POST /reports/upload`
5. Backend stores PDF file and metadata
6. Admin can view all reports in **Admin Panel → PDF Reports tab**

---

## 🔐 **Required Endpoints:**

### **1. POST /reports/upload**

**Purpose:** Upload generated PDF report  
**Authentication:** User JWT token (any authenticated user)  
**Method:** POST  
**Content-Type:** `multipart/form-data`

#### **Request:**

```javascript
FormData {
  pdf_file: {
    uri: "file:///path/to/Activity_Report_2025-11-06.pdf",
    name: "Activity_Report_2025-11-06.pdf",
    type: "application/pdf"
  },
  workday_id: "690c8c2ff34d4bb81345e6dc",
  date: "2025-11-06"  // YYYY-MM-DD
}
```

#### **Response (200 OK):**

```json
{
  "success": true,
  "message": "PDF report uploaded successfully",
  "data": {
    "report_id": "report_123abc",
    "file_path": "/storage/reports/68ffd478655a13c09f107fdc/2025-11-06_activity_report.pdf",
    "file_name": "Activity_Report_2025-11-06.pdf",
    "file_size_bytes": 245678,
    "download_url": "http://10.209.117.65:8000/reports/report_123abc/download",
    "uploaded_at": "2025-11-06T13:30:45.123Z"
  }
}
```

---

### **2. GET /admin/dashboard/reports**

**Purpose:** List all PDF reports for admin oversight  
**Authentication:** Admin JWT token  
**Method:** GET

#### **Query Parameters:**

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `limit` | integer | `100` | Number of reports to return |
| `sort` | string | `date_desc` | Sort order: `date_desc`, `date_asc`, `size_desc` |
| `user_id` | string | - | Filter by specific user |
| `date_from` | string | - | Filter from date (YYYY-MM-DD) |
| `date_to` | string | - | Filter to date (YYYY-MM-DD) |

#### **Response (200 OK):**

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": "report_123abc",
        "userId": "68ffd478655a13c09f107fdc",
        "username": "professor11",
        "userFullName": "Professor Eleven",
        "date": "2025-11-06",
        "generatedAt": "2025-11-06T13:30:45.123Z",
        "fileUrl": "http://10.209.117.65:8000/reports/report_123abc/download",
        "fileName": "Activity_Report_2025-11-06.pdf",
        "fileSizeBytes": 245678,
        "workdayId": "690c8c2ff34d4bb81345e6dc",
        "stats": {
          "totalActivities": 3,
          "totalDuration": "00:02:55",
          "noticesCount": 1
        }
      }
    ],
    "total": 25,
    "nextCursor": null
  }
}
```

---

### **3. GET /reports/{report_id}/download**

**Purpose:** Download specific PDF report  
**Authentication:** Admin JWT token OR User JWT token (if owns the report)  
**Method:** GET

#### **Response:**

```
Content-Type: application/pdf
Content-Disposition: attachment; filename="Activity_Report_2025-11-06.pdf"

[PDF file binary data]
```

---

### **4. DELETE /admin/reports/{report_id}**

**Purpose:** Delete a PDF report  
**Authentication:** Admin JWT token  
**Method:** DELETE

#### **Response (200 OK):**

```json
{
  "success": true,
  "message": "Report deleted successfully"
}
```

---

## 📂 **File Storage Structure:**

### **Recommended Directory Structure:**

```
storage/
└── reports/
    ├── {user_id}/
    │   ├── 2025-11-06_activity_report.pdf
    │   ├── 2025-11-05_activity_report.pdf
    │   └── 2025-11-04_activity_report.pdf
    └── ...
```

### **File Naming Convention:**

```
{date}_activity_report.pdf
Example: 2025-11-06_activity_report.pdf
```

---

## 💾 **Database Schema:**

### **Collection: `pdf_reports`**

```javascript
{
  _id: ObjectId("..."),
  report_id: "report_123abc",  // Unique identifier
  user_id: ObjectId("68ffd478655a13c09f107fdc"),
  workday_id: ObjectId("690c8c2ff34d4bb81345e6dc"),
  date: "2025-11-06",  // YYYY-MM-DD
  file_path: "/storage/reports/68ffd478655a13c09f107fdc/2025-11-06_activity_report.pdf",
  file_name: "Activity_Report_2025-11-06.pdf",
  file_size_bytes: 245678,
  uploaded_at: ISODate("2025-11-06T13:30:45.123Z"),
  
  // Optional metadata extracted from PDF or workday
  stats: {
    total_activities: 3,
    total_duration_seconds: 175,
    total_duration_formatted: "00:02:55",
    notices_count: 1,
    work_percentage: 67.43,
    idle_percentage: 32.57
  },
  
  // Indexing
  created_at: ISODate("2025-11-06T13:30:45.123Z"),
  updated_at: ISODate("2025-11-06T13:30:45.123Z"),
}
```

### **Indexes:**

```javascript
// For fast queries
db.pdf_reports.createIndex({ user_id: 1, date: -1 });
db.pdf_reports.createIndex({ date: -1 });
db.pdf_reports.createIndex({ uploaded_at: -1 });
```

---

## 🔧 **Implementation Example (FastAPI):**

### **1. Upload Endpoint:**

```python
from fastapi import APIRouter, Depends, File, UploadFile, Form, HTTPException
from app.core.auth import get_current_user
import os
import uuid
from datetime import datetime

router = APIRouter(prefix="/reports", tags=["reports"])

@router.post("/upload")
async def upload_pdf_report(
    pdf_file: UploadFile = File(...),
    workday_id: str = Form(...),
    date: str = Form(...),  # YYYY-MM-DD
    current_user = Depends(get_current_user)
):
    """
    Upload a PDF activity report
    
    Args:
        pdf_file: PDF file to upload
        workday_id: Associated workday ID
        date: Report date (YYYY-MM-DD)
        current_user: Authenticated user
    """
    try:
        # Validate file type
        if not pdf_file.filename.endswith('.pdf'):
            raise HTTPException(status_code=400, detail="Only PDF files are allowed")
        
        # Generate unique report ID
        report_id = f"report_{uuid.uuid4().hex[:12]}"
        
        # Create user directory if doesn't exist
        user_dir = f"storage/reports/{current_user['id']}"
        os.makedirs(user_dir, exist_ok=True)
        
        # Save file
        file_name = f"{date}_activity_report.pdf"
        file_path = os.path.join(user_dir, file_name)
        
        with open(file_path, "wb") as f:
            content = await pdf_file.read()
            f.write(content)
        
        file_size = len(content)
        
        # Save metadata to database
        report_doc = {
            "report_id": report_id,
            "user_id": current_user["id"],
            "workday_id": workday_id,
            "date": date,
            "file_path": file_path,
            "file_name": file_name,
            "file_size_bytes": file_size,
            "uploaded_at": datetime.utcnow().isoformat(),
            "created_at": datetime.utcnow(),
            "updated_at": datetime.utcnow(),
        }
        
        await reports_collection.insert_one(report_doc)
        
        # Build download URL
        base_url = str(request.base_url).rstrip('/')
        download_url = f"{base_url}/reports/{report_id}/download"
        
        return {
            "success": True,
            "message": "PDF report uploaded successfully",
            "data": {
                "report_id": report_id,
                "file_path": file_path,
                "file_name": file_name,
                "file_size_bytes": file_size,
                "download_url": download_url,
                "uploaded_at": report_doc["uploaded_at"]
            }
        }
        
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to upload PDF report: {str(e)}"
        )
```

---

### **2. Admin List Endpoint:**

```python
from fastapi import APIRouter, Depends, Query
from app.core.auth import get_current_admin

@router.get("/admin/dashboard/reports")
async def get_admin_reports(
    limit: int = Query(100, ge=1, le=500),
    sort: str = Query("date_desc", regex="^(date_desc|date_asc|size_desc)$"),
    user_id: str = None,
    date_from: str = None,
    date_to: str = None,
    current_admin = Depends(get_current_admin)
):
    """
    Get all PDF reports for admin dashboard
    """
    try:
        # Build query
        query = {}
        
        if user_id:
            query["user_id"] = user_id
        
        if date_from or date_to:
            query["date"] = {}
            if date_from:
                query["date"]["$gte"] = date_from
            if date_to:
                query["date"]["$lte"] = date_to
        
        # Sort
        sort_field = "date" if "date" in sort else "file_size_bytes"
        sort_direction = -1 if "desc" in sort else 1
        
        # Fetch reports
        reports = await reports_collection.find(query)\
            .sort(sort_field, sort_direction)\
            .limit(limit)\
            .to_list(limit)
        
        # Populate user information
        for report in reports:
            user = await users_collection.find_one({"_id": report["user_id"]})
            if user:
                report["username"] = user.get("username")
                report["userFullName"] = user.get("fullName") or \
                    f"{user.get('first_name', '')} {user.get('last_name', '')}".strip()
            
            # Build file URL
            base_url = str(request.base_url).rstrip('/')
            report["fileUrl"] = f"{base_url}/reports/{report['report_id']}/download"
        
        return {
            "success": True,
            "data": {
                "items": reports,
                "total": len(reports),
                "nextCursor": None
            }
        }
        
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to fetch reports: {str(e)}"
        )
```

---

### **3. Download Endpoint:**

```python
from fastapi.responses import FileResponse
from pathlib import Path

@router.get("/reports/{report_id}/download")
async def download_report(
    report_id: str,
    current_user = Depends(get_current_user)  # User or admin
):
    """
    Download PDF report
    
    Users can only download their own reports
    Admins can download any report
    """
    try:
        # Fetch report from database
        report = await reports_collection.find_one({"report_id": report_id})
        
        if not report:
            raise HTTPException(status_code=404, detail="Report not found")
        
        # Check permissions (user can only download their own, admin can download any)
        is_admin = current_user.get("role") == "admin" or current_user.get("type") == "admin"
        is_owner = str(report["user_id"]) == str(current_user["id"])
        
        if not (is_admin or is_owner):
            raise HTTPException(status_code=403, detail="Not authorized to download this report")
        
        # Check if file exists
        file_path = report["file_path"]
        if not os.path.exists(file_path):
            raise HTTPException(status_code=404, detail="PDF file not found on server")
        
        # Return file
        return FileResponse(
            path=file_path,
            media_type="application/pdf",
            filename=report["file_name"],
            headers={
                "Content-Disposition": f'attachment; filename="{report["file_name"]}"'
            }
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to download report: {str(e)}"
        )
```

---

### **4. Delete Endpoint:**

```python
@router.delete("/admin/reports/{report_id}")
async def delete_report(
    report_id: str,
    current_admin = Depends(get_current_admin)
):
    """
    Delete PDF report (Admin only)
    """
    try:
        # Fetch report
        report = await reports_collection.find_one({"report_id": report_id})
        
        if not report:
            raise HTTPException(status_code=404, detail="Report not found")
        
        # Delete file from storage
        file_path = report["file_path"]
        if os.path.exists(file_path):
            os.remove(file_path)
        
        # Delete from database
        await reports_collection.delete_one({"report_id": report_id})
        
        return {
            "success": True,
            "message": "Report deleted successfully"
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to delete report: {str(e)}"
        )
```

---

## 🔄 **Frontend Integration:**

### **When User Exports PDF:**

The `generateActivityPDFReport()` function in `src/utils/pdfReportGenerator.ts` needs to be updated to upload the PDF after generation.

**Current behavior:**
- ✅ Generates PDF
- ✅ Saves locally
- ✅ Opens sharing dialog

**New behavior:**
- ✅ Generates PDF
- ✅ Saves locally
- ✅ **Uploads to backend** via `POST /reports/upload`
- ✅ Opens sharing dialog

---

## 📊 **Stats Extraction (Optional Enhancement):**

Backend can extract stats from the workday data:

```python
async def extract_report_stats(workday_id: str):
    """
    Extract statistics from workday for report metadata
    """
    workday = await workdays_collection.find_one({"_id": workday_id})
    activities = await activity_logs_collection.find({"workday_id": workday_id}).to_list(100)
    notices = await notices_collection.find({"workdayId": workday_id}).to_list(100)
    
    total_duration_seconds = sum(a.get("duration_seconds", 0) for a in activities)
    
    return {
        "total_activities": len(activities),
        "total_duration_seconds": total_duration_seconds,
        "total_duration_formatted": format_duration(total_duration_seconds),
        "notices_count": len(notices),
        "work_percentage": workday.get("summary", {}).get("active_percentage", 0),
        "idle_percentage": workday.get("summary", {}).get("buffer_percentage", 0),
    }
```

---

## 🧪 **Testing:**

### **Test Upload:**

```bash
curl -X POST "http://10.209.117.65:8000/reports/upload" \
  -H "Authorization: Bearer USER_JWT_TOKEN" \
  -F "pdf_file=@Activity_Report_2025-11-06.pdf" \
  -F "workday_id=690c8c2ff34d4bb81345e6dc" \
  -F "date=2025-11-06"
```

### **Test Admin List:**

```bash
curl -X GET "http://10.209.117.65:8000/admin/dashboard/reports?limit=10&sort=date_desc" \
  -H "Authorization: Bearer ADMIN_JWT_TOKEN"
```

### **Test Download:**

```bash
curl -X GET "http://10.209.117.65:8000/reports/report_123abc/download" \
  -H "Authorization: Bearer ADMIN_JWT_TOKEN" \
  --output downloaded_report.pdf
```

### **Test Delete:**

```bash
curl -X DELETE "http://10.209.117.65:8000/admin/reports/report_123abc" \
  -H "Authorization: Bearer ADMIN_JWT_TOKEN"
```

---

## ✅ **Implementation Checklist:**

### **Backend:**
- [ ] Create `POST /reports/upload` endpoint
- [ ] Create file storage directory structure
- [ ] Create `GET /admin/dashboard/reports` endpoint
- [ ] Create `GET /reports/{id}/download` endpoint
- [ ] Create `DELETE /admin/reports/{id}` endpoint
- [ ] Add authentication middleware
- [ ] Create database collection `pdf_reports`
- [ ] Add database indexes
- [ ] Handle file cleanup on delete
- [ ] Return absolute file URLs (not hardcoded IPs)

### **Frontend:**
- [x] Create PDFReportsTab component
- [x] Replace Monitor tab with PDF Reports tab
- [ ] Update `generateActivityPDFReport()` to upload PDF
- [ ] Add download functionality
- [ ] Add delete confirmation
- [ ] Add error handling
- [ ] Test upload flow
- [ ] Test admin view

---

## 🎯 **Benefits:**

✅ **Centralized Storage:** All PDFs stored on server  
✅ **Admin Oversight:** Admins can review all reports  
✅ **Historical Data:** Keep track of all generated reports  
✅ **Easy Access:** Download any report anytime  
✅ **Space Management:** Admins can delete old reports  

---

## 📞 **Questions?**

Need clarification on:
- File storage implementation
- Authentication flow
- Stats extraction
- Database schema

Let me know! 🚀

