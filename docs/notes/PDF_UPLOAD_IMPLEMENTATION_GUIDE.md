# PDF Upload to Backend - Implementation Guide

## 📋 **Overview**

This document provides step-by-step instructions for implementing PDF upload functionality from the mobile app to the backend server, where PDFs will be stored in `D:\Projects\TimeTracker\pdf\` directory.

---

## 🎯 **Goals**

1. **Frontend**: Generate PDF and upload it to backend after generation
2. **Backend**: Receive PDF file and save it to `D:\Projects\TimeTracker\pdf\`
3. **Backend**: Provide API endpoints to retrieve/download PDFs
4. **Result**: PDFs accessible from Windows file system at `D:\Projects\TimeTracker\pdf\`

---

## 📱 **PART 1: Frontend Implementation**

### **Step 1: Create PDF Upload Service**

**File**: `src/services/Reports/index.ts`

```typescript
import { AxiosInstance } from "axios";

export interface UploadPDFRequest {
  workday_id: string;
  date: string; // YYYY-MM-DD format
  pdf_file: File | Blob | string; // File URI or Blob
}

export interface UploadPDFResponse {
  success: boolean;
  message?: string;
  error?: string;
  data?: {
    pdf_id: string;
    file_path: string;
    file_name: string;
    download_url?: string;
  };
}

export interface DownloadPDFResponse {
  success: boolean;
  data?: {
    file_url: string;
    file_name: string;
  };
  error?: string;
}

export interface ListPDFsResponse {
  success: boolean;
  data?: {
    pdfs: Array<{
      pdf_id: string;
      workday_id: string;
      date: string;
      file_name: string;
      file_path: string;
      created_at: string;
    }>;
  };
  error?: string;
}

class ReportsService {
  private axiosInstance: AxiosInstance;

  constructor(axiosInstance: AxiosInstance) {
    this.axiosInstance = axiosInstance;
  }

  /**
   * Upload PDF report to backend
   */
  async uploadPDF(request: UploadPDFRequest): Promise<UploadPDFResponse> {
    try {
      // Create FormData for file upload
      const formData = new FormData();
      
      // Add metadata
      formData.append('workday_id', request.workday_id);
      formData.append('date', request.date);
      
      // Add PDF file
      // If it's a file URI (from expo-file-system), we need to convert it
      if (typeof request.pdf_file === 'string') {
        // It's a file URI, we'll need to fetch it as blob
        const response = await fetch(request.pdf_file);
        const blob = await response.blob();
        formData.append('pdf_file', blob, `Activity_Report_${request.date}.pdf`);
      } else {
        // It's already a File or Blob
        formData.append('pdf_file', request.pdf_file, `Activity_Report_${request.date}.pdf`);
      }

      const response = await this.axiosInstance.post('/reports/upload-pdf', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        timeout: 30000, // 30 seconds timeout for file upload
      });

      return response.data;
    } catch (error: any) {
      console.error('Error uploading PDF:', error);
      return {
        success: false,
        error: error.response?.data?.error || error.message || 'Failed to upload PDF',
      };
    }
  }

  /**
   * Download PDF by date
   */
  async downloadPDFByDate(date: string): Promise<DownloadPDFResponse> {
    try {
      const response = await this.axiosInstance.get(`/reports/download-pdf`, {
        params: { date },
        responseType: 'blob', // Important for file download
      });

      return {
        success: true,
        data: {
          file_url: URL.createObjectURL(new Blob([response.data])),
          file_name: `Activity_Report_${date}.pdf`,
        },
      };
    } catch (error: any) {
      console.error('Error downloading PDF:', error);
      return {
        success: false,
        error: error.response?.data?.error || error.message || 'Failed to download PDF',
      };
    }
  }

  /**
   * Download PDF by workday ID
   */
  async downloadPDFByWorkday(workdayId: string): Promise<DownloadPDFResponse> {
    try {
      const response = await this.axiosInstance.get(`/reports/download-pdf`, {
        params: { workday_id: workdayId },
        responseType: 'blob',
      });

      return {
        success: true,
        data: {
          file_url: URL.createObjectURL(new Blob([response.data])),
          file_name: `Activity_Report_${workdayId}.pdf`,
        },
      };
    } catch (error: any) {
      console.error('Error downloading PDF:', error);
      return {
        success: false,
        error: error.response?.data?.error || error.message || 'Failed to download PDF',
      };
    }
  }

  /**
   * List all available PDFs
   */
  async listPDFs(): Promise<ListPDFsResponse> {
    try {
      const response = await this.axiosInstance.get('/reports/list-pdfs');
      return response.data;
    } catch (error: any) {
      console.error('Error listing PDFs:', error);
      return {
        success: false,
        error: error.response?.data?.error || error.message || 'Failed to list PDFs',
      };
    }
  }
}

export function getReportsService(): ReportsService {
  // Get axios instance from your existing setup
  const { getAxiosInstance } = require('@/services/api');
  return new ReportsService(getAxiosInstance());
}
```

---

### **Step 2: Update PDF Generator to Upload After Generation**

**File**: `src/utils/pdfReportGenerator.ts`

**Add these imports at the top:**
```typescript
import { getReportsService } from '@/services/Reports';
```

**Update the `generateActivityPDFReport` function:**

Add this code **AFTER** PDF generation and **BEFORE** the sharing dialog:

```typescript
// After PDF is generated and saved locally
// ... existing code ...

// Upload PDF to backend
if (dayLogs.workday?.id) {
  try {
    console.log('📤 Uploading PDF to backend...');
    const reportsService = getReportsService();
    const uploadResult = await reportsService.uploadPDF({
      workday_id: dayLogs.workday.id,
      date: dayLogs.date || dateStr,
      pdf_file: savedPath || uri, // Use the saved path or original URI
    });

    if (uploadResult.success) {
      console.log('✅ PDF uploaded successfully to backend');
      console.log('📁 Backend file path:', uploadResult.data?.file_path);
      console.log('📄 File name:', uploadResult.data?.file_name);
    } else {
      console.warn('⚠️ PDF upload failed:', uploadResult.error);
      // Don't throw error - local PDF is still available
    }
  } catch (uploadError) {
    console.error('❌ Error uploading PDF to backend:', uploadError);
    // Don't throw error - local PDF is still available
    // User can still use sharing dialog
  }
}
```

**Full context - where to add it:**

```typescript
export const generateActivityPDFReport = async (options: PDFReportOptions): Promise<void> => {
  try {
    // ... existing PDF generation code ...
    
    // After PDF is saved locally (savedPath is set)
    const savedPath = '...'; // From existing code
    
    // ✅ ADD THIS: Upload to backend
    if (dayLogs.workday?.id) {
      try {
        console.log('📤 Uploading PDF to backend...');
        const reportsService = getReportsService();
        const uploadResult = await reportsService.uploadPDF({
          workday_id: dayLogs.workday.id,
          date: dayLogs.date || dateStr,
          pdf_file: savedPath || uri,
        });

        if (uploadResult.success) {
          console.log('✅ PDF uploaded successfully!');
          console.log('📁 Backend path:', uploadResult.data?.file_path);
        } else {
          console.warn('⚠️ Upload failed:', uploadResult.error);
        }
      } catch (uploadError) {
        console.error('❌ Upload error:', uploadError);
      }
    }
    
    // Continue with sharing dialog...
    // ... existing sharing code ...
  }
};
```

---

### **Step 3: Update AnalyticsScreen to Show Upload Status**

**File**: `src/screens/AnalyticsScreen.tsx`

**Add upload status state:**
```typescript
const [isUploadingPDF, setIsUploadingPDF] = useState(false);
const [uploadStatus, setUploadStatus] = useState<string | null>(null);
```

**Update the `handleExportPDF` function:**
```typescript
const handleExportPDF = async () => {
  if (!dayLogs?.workday) return;
  
  setIsExportingPDF(true);
  setIsUploadingPDF(true);
  setUploadStatus(null);
  
  try {
    await generateActivityPDFReport({
      dayLogs,
      getActivityName,
      username: user?.username,
    });
    
    setUploadStatus('PDF generated and uploaded successfully!');
  } catch (error: any) {
    console.error('Error generating PDF:', error);
    setUploadStatus('Error generating PDF: ' + (error.message || 'Unknown error'));
    Alert.alert('Error', 'Failed to generate PDF report');
  } finally {
    setIsExportingPDF(false);
    setIsUploadingPDF(false);
  }
};
```

**Show upload status in UI (optional):**
```typescript
{uploadStatus && (
  <Text style={styles.uploadStatus}>{uploadStatus}</Text>
)}
```

---

## 🖥️ **PART 2: Backend Implementation**

### **Step 1: Create Upload Endpoint**

**Endpoint**: `POST /api/reports/upload-pdf`

**Request Format:**
```
Content-Type: multipart/form-data

Form Data:
- workday_id: string (required)
- date: string (required, format: YYYY-MM-DD)
- pdf_file: File (required, PDF file)
```

**Backend Implementation (Python/Django Example):**

```python
import os
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods
from django.core.files.storage import FileSystemStorage
import json

# Configuration
PDF_STORAGE_PATH = r"D:\Projects\TimeTracker\pdf"

@csrf_exempt
@require_http_methods(["POST"])
def upload_pdf(request):
    """
    Upload PDF report to backend
    
    POST /api/reports/upload-pdf
    Content-Type: multipart/form-data
    
    Form fields:
    - workday_id: string
    - date: string (YYYY-MM-DD)
    - pdf_file: File
    """
    try:
        # Get form data
        workday_id = request.POST.get('workday_id')
        date = request.POST.get('date')
        pdf_file = request.FILES.get('pdf_file')
        
        # Validate required fields
        if not workday_id:
            return JsonResponse({
                'success': False,
                'error': 'workday_id is required'
            }, status=400)
        
        if not date:
            return JsonResponse({
                'success': False,
                'error': 'date is required'
            }, status=400)
        
        if not pdf_file:
            return JsonResponse({
                'success': False,
                'error': 'pdf_file is required'
            }, status=400)
        
        # Validate file is PDF
        if not pdf_file.name.endswith('.pdf'):
            return JsonResponse({
                'success': False,
                'error': 'File must be a PDF'
            }, status=400)
        
        # Ensure PDF directory exists
        os.makedirs(PDF_STORAGE_PATH, exist_ok=True)
        
        # Generate filename
        filename = f"Activity_Report_{date}.pdf"
        file_path = os.path.join(PDF_STORAGE_PATH, filename)
        
        # Handle duplicate files (optional: add timestamp)
        if os.path.exists(file_path):
            # Option 1: Overwrite (current implementation)
            pass
            # Option 2: Add timestamp
            # timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
            # filename = f"Activity_Report_{date}_{timestamp}.pdf"
            # file_path = os.path.join(PDF_STORAGE_PATH, filename)
        
        # Save file
        with open(file_path, 'wb') as destination:
            for chunk in pdf_file.chunks():
                destination.write(chunk)
        
        # Store metadata in database (optional)
        # pdf_record = PDFReport.objects.create(
        #     workday_id=workday_id,
        #     date=date,
        #     file_path=file_path,
        #     file_name=filename,
        #     user_id=request.user.id
        # )
        
        return JsonResponse({
            'success': True,
            'message': 'PDF uploaded successfully',
            'data': {
                'pdf_id': f"pdf_{workday_id}",  # Or from database
                'file_path': file_path,
                'file_name': filename,
                'download_url': f'/api/reports/download-pdf?date={date}'
            }
        }, status=200)
        
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)
```

---

### **Step 2: Create Download Endpoint**

**Endpoint**: `GET /api/reports/download-pdf`

**Query Parameters:**
- `date` (optional): YYYY-MM-DD format
- `workday_id` (optional): Workday ID

**Backend Implementation:**

```python
from django.http import FileResponse, JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods
import os

PDF_STORAGE_PATH = r"D:\Projects\TimeTracker\pdf"

@csrf_exempt
@require_http_methods(["GET"])
def download_pdf(request):
    """
    Download PDF report
    
    GET /api/reports/download-pdf?date=2024-10-29
    or
    GET /api/reports/download-pdf?workday_id=wd_123
    """
    try:
        date = request.GET.get('date')
        workday_id = request.GET.get('workday_id')
        
        if not date and not workday_id:
            return JsonResponse({
                'success': False,
                'error': 'Either date or workday_id is required'
            }, status=400)
        
        # Determine filename
        if date:
            filename = f"Activity_Report_{date}.pdf"
        elif workday_id:
            # Look up date from workday (optional - implement based on your DB)
            # For now, assume filename pattern
            filename = f"Activity_Report_{workday_id}.pdf"
        
        file_path = os.path.join(PDF_STORAGE_PATH, filename)
        
        # Check if file exists
        if not os.path.exists(file_path):
            return JsonResponse({
                'success': False,
                'error': 'PDF file not found'
            }, status=404)
        
        # Return file
        return FileResponse(
            open(file_path, 'rb'),
            content_type='application/pdf',
            filename=filename,
            as_attachment=True
        )
        
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)
```

---

### **Step 3: Create List PDFs Endpoint**

**Endpoint**: `GET /api/reports/list-pdfs`

**Backend Implementation:**

```python
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods
import os
from datetime import datetime

PDF_STORAGE_PATH = r"D:\Projects\TimeTracker\pdf"

@csrf_exempt
@require_http_methods(["GET"])
def list_pdfs(request):
    """
    List all available PDF reports
    
    GET /api/reports/list-pdfs
    """
    try:
        pdfs = []
        
        # Check if directory exists
        if not os.path.exists(PDF_STORAGE_PATH):
            return JsonResponse({
                'success': True,
                'data': {
                    'pdfs': []
                }
            })
        
        # List all PDF files
        for filename in os.listdir(PDF_STORAGE_PATH):
            if filename.endswith('.pdf'):
                file_path = os.path.join(PDF_STORAGE_PATH, filename)
                file_stat = os.stat(file_path)
                
                # Extract date from filename (Activity_Report_YYYY-MM-DD.pdf)
                date_match = filename.replace('Activity_Report_', '').replace('.pdf', '')
                
                pdfs.append({
                    'pdf_id': f"pdf_{date_match}",
                    'workday_id': None,  # Can be populated from database
                    'date': date_match,
                    'file_name': filename,
                    'file_path': file_path,
                    'created_at': datetime.fromtimestamp(file_stat.st_mtime).isoformat(),
                    'size_bytes': file_stat.st_size,
                    'download_url': f'/api/reports/download-pdf?date={date_match}'
                })
        
        # Sort by date (newest first)
        pdfs.sort(key=lambda x: x['date'], reverse=True)
        
        return JsonResponse({
            'success': True,
            'data': {
                'pdfs': pdfs
            }
        })
        
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)
```

---

### **Step 4: Backend URL Configuration**

**Add to `urls.py`:**

```python
from django.urls import path
from . import views

urlpatterns = [
    # ... existing URLs ...
    
    # PDF Reports
    path('api/reports/upload-pdf', views.upload_pdf, name='upload_pdf'),
    path('api/reports/download-pdf', views.download_pdf, name='download_pdf'),
    path('api/reports/list-pdfs', views.list_pdfs, name='list_pdfs'),
]
```

---

## 📁 **File Storage Structure**

### **Backend Storage Location:**

```
D:\Projects\TimeTracker\pdf\
├── Activity_Report_2024-10-27.pdf
├── Activity_Report_2024-10-28.pdf
├── Activity_Report_2024-10-29.pdf
└── Activity_Report_2024-10-30.pdf
```

### **File Naming Convention:**
```
Activity_Report_YYYY-MM-DD.pdf
```

**Example:**
- `Activity_Report_2024-10-29.pdf`
- `Activity_Report_2024-10-30.pdf`

---

## 🔄 **API Flow**

### **Upload Flow:**

```
1. User clicks "Export PDF" in app
   ↓
2. Frontend generates PDF locally
   ↓
3. Frontend uploads PDF to backend
   POST /api/reports/upload-pdf
   ↓
4. Backend saves PDF to:
   D:\Projects\TimeTracker\pdf\Activity_Report_2024-10-29.pdf
   ↓
5. Backend returns success response
   ↓
6. Frontend shows sharing dialog (optional)
```

### **Download Flow:**

```
1. User requests PDF download
   GET /api/reports/download-pdf?date=2024-10-29
   ↓
2. Backend reads PDF from:
   D:\Projects\TimeTracker\pdf\Activity_Report_2024-10-29.pdf
   ↓
3. Backend returns PDF file
   ↓
4. Frontend downloads/saves PDF
```

---

## ✅ **Testing Checklist**

### **Frontend Testing:**

- [ ] PDF generates successfully
- [ ] PDF uploads to backend
- [ ] Upload success message displays
- [ ] Upload error handling works
- [ ] Local PDF still available if upload fails

### **Backend Testing:**

- [ ] Upload endpoint accepts PDF files
- [ ] PDFs saved to correct directory
- [ ] Download endpoint returns PDFs
- [ ] List endpoint shows all PDFs
- [ ] Error handling for missing files
- [ ] File validation (PDF format only)

### **Integration Testing:**

- [ ] Upload from app → PDF appears in `D:\Projects\TimeTracker\pdf\`
- [ ] Download from backend → PDF downloads correctly
- [ ] List PDFs → Shows all uploaded PDFs

---

## 🚨 **Important Notes**

### **Backend Requirements:**

1. **Directory Permissions**: Ensure backend has write permissions to `D:\Projects\TimeTracker\pdf\`
2. **File Size Limits**: Configure max file size for uploads (default: usually 10-50MB)
3. **Error Handling**: Handle disk full, permission errors, etc.
4. **Security**: Validate file types, sanitize filenames, authenticate users

### **Frontend Requirements:**

1. **Network**: Ensure device has internet connection for upload
2. **File Size**: Large PDFs may take time to upload
3. **Error Handling**: Show user-friendly error messages
4. **Fallback**: If upload fails, local PDF still available via sharing

---

## 📝 **Summary**

### **What Frontend Needs to Do:**

1. ✅ Create `ReportsService` with upload/download methods
2. ✅ Update `pdfReportGenerator.ts` to upload after generation
3. ✅ Add upload status indicators in UI
4. ✅ Handle upload errors gracefully

### **What Backend Needs to Do:**

1. ✅ Create `POST /api/reports/upload-pdf` endpoint
2. ✅ Create `GET /api/reports/download-pdf` endpoint
3. ✅ Create `GET /api/reports/list-pdfs` endpoint
4. ✅ Save PDFs to `D:\Projects\TimeTracker\pdf\`
5. ✅ Handle file operations safely

### **Result:**

- ✅ PDFs saved to `D:\Projects\TimeTracker\pdf\`
- ✅ Accessible from Windows file explorer
- ✅ Downloadable via API
- ✅ Listable via API

---

**Ready for implementation!** 🚀

---

## ✅ **FRONTEND IMPLEMENTATION COMPLETED**

### **What's Been Implemented:**

1. **ReportsService** (`src/services/Reports/index.ts`) ✅
   - PDF upload API integration
   - PDF list/download/delete endpoints
   - Error handling and response types

2. **PDF Generator Updates** (`src/utils/pdfReportGenerator.ts`) ✅
   - Added upload functionality to PDF generation
   - Base64 encoding for file upload
   - Optional upload parameter
   - User ID and workday ID integration

3. **AnalyticsScreen Updates** (`src/screens/AnalyticsScreen.tsx`) ✅
   - Added upload option dialog
   - "Save Locally Only" vs "Save & Upload to Backend" options
   - User feedback for upload success/failure

### **How to Use:**
- User clicks "Export PDF" button
- Gets dialog: "Save Locally Only" or "Save & Upload to Backend"
- If upload selected: PDF generated, saved locally, AND uploaded to backend
- Success message confirms both local save and backend upload

---

## 🎯 **Backend Implementation Required**

The frontend is ready! Now the backend needs to implement the API endpoints as specified in this guide.

