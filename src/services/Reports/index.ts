import { ApiResponse } from '../../types/api';
import { AxiosInstance } from 'axios';

export interface PDFUploadRequest {
  pdf_file: any; // File object for FormData (React Native format: { uri, name, type })
  workday_id: string;
  date: string; // YYYY-MM-DD format
}

export interface PDFUploadResponse {
  success: boolean;
  message?: string;
  error?: string;
  data?: {
    pdf_id: string;              // e.g., "pdf_workday123_1"
    file_path: string;
    file_name: string;            // e.g., "Activity_Report_2024-10-29_workday123_1.pdf"
    sequence_number: number;      // Version number: 1, 2, 3, etc.
    download_url: string;         // e.g., "/reports/download-pdf?workday_id=...&sequence=1"
  };
}

export interface PDFListResponse {
  success: boolean;
  data?: {
    pdfs: Array<{
      pdf_id: string;
      workday_id: string | null;
      date: string;
      sequence_number: number | null;  // Version number
      file_name: string;
      file_path: string;
      created_at: string;
      size_bytes: number;
      download_url: string;
    }>;
  };
  error?: string;
}

class ReportsService {
  private baseUrl = '/api/reports';
  private axiosInstance: AxiosInstance;

  constructor(axiosInstance: AxiosInstance) {
    this.axiosInstance = axiosInstance;
  }

  /**
   * Upload a generated PDF report to the backend
   */
  async uploadPDFReport(request: PDFUploadRequest): Promise<ApiResponse<PDFUploadResponse>> {
    try {
      // Validate required fields before making request
      if (!request.pdf_file || !request.pdf_file.uri) {
        throw new Error('PDF file is required');
      }
      if (!request.workday_id || request.workday_id.trim() === '') {
        throw new Error('workday_id is required');
      }
      if (!request.date || request.date.trim() === '') {
        throw new Error('date is required');
      }
      
      // Validate date format (YYYY-MM-DD)
      const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
      if (!dateRegex.test(request.date)) {
        throw new Error('Invalid date format. Expected YYYY-MM-DD');
      }
      
      // Ensure file name has .pdf extension
      let fileName = request.pdf_file.name || 'report.pdf';
      if (!fileName.toLowerCase().endsWith('.pdf')) {
        fileName = fileName.endsWith('.') ? fileName + 'pdf' : fileName + '.pdf';
        console.warn('⚠️ [PDF UPLOAD] File name missing .pdf extension, adding it:', fileName);
      }
      
      // Log the full URL being used for PDF upload
      const fullUploadUrl = `${this.axiosInstance.defaults.baseURL}${this.baseUrl}/upload-pdf`;
      console.log('📤 [PDF UPLOAD] ============================================');
      console.log('📤 [PDF UPLOAD] Base URL:', this.axiosInstance.defaults.baseURL);
      console.log('📤 [PDF UPLOAD] Endpoint:', `${this.baseUrl}/upload-pdf`);
      console.log('📤 [PDF UPLOAD] Full URL:', fullUploadUrl);
      console.log('📤 [PDF UPLOAD] Expected URLs:');
      console.log('   • Android Emulator: http://10.0.2.2:8000/api/reports/upload-pdf');
      console.log('   • Real Android Device: http://<your-computer-ip>:8000/api/reports/upload-pdf');
      console.log('📤 [PDF UPLOAD] FormData format: CORRECT ✅');
      console.log('   - pdf_file: File object with { uri, name, type }');
      console.log('   - workday_id: String field');
      console.log('   - date: String field (YYYY-MM-DD)');
      
      // Create FormData for multipart/form-data upload (React Native global FormData)
      const formData = new FormData();
      
      // Add PDF file (REQUIRED - field name must be exactly "pdf_file")
      // React Native FormData format: { uri, name, type }
      // Backend expects: field name "pdf_file" with actual file object
      formData.append('pdf_file', {
        uri: request.pdf_file.uri,
        name: fileName, // Ensure .pdf extension
        type: request.pdf_file.type || 'application/pdf'
      } as any);
      
      // Add workday_id (REQUIRED - field name must be exactly "workday_id")
      formData.append('workday_id', request.workday_id);
      
      // Add date (REQUIRED - field name must be exactly "date", format: YYYY-MM-DD)
      formData.append('date', request.date);
      
      console.log('📤 [PDF UPLOAD] FormData payload (CORRECT FORMAT):');
      console.log('   ✅ pdf_file: { uri, name, type } - ACTUAL FILE OBJECT');
      console.log('   ✅ workday_id:', request.workday_id);
      console.log('   ✅ date:', request.date);
      console.log('   📄 File details:', {
        name: fileName,
        uri: request.pdf_file.uri,
        type: request.pdf_file.type || 'application/pdf',
        size: '~' + Math.round((request.pdf_file.uri.length || 0) / 1000) + 'KB'
      });
      
      // Use axiosInstance with FormData (axios will set Content-Type automatically)
      // DO NOT manually set Content-Type - axios will set it with boundary for FormData
      // Authorization header is already set by axios interceptor
      const response = await this.axiosInstance.post(`${this.baseUrl}/upload-pdf`, formData, {
        headers: {
          // DO NOT set Content-Type - axios will set it automatically with boundary for FormData
          // Authorization header is already set by axios interceptor
        },
        transformRequest: (data) => {
          // Let FormData handle the transformation
          return data;
        },
      });
      
      console.log('📥 [PDF UPLOAD] Response received:', response.data);
      
      // Check if this is a mock response (backend unavailable)
      if (response.data?.custom_code === 9999 || (response.data?.success === false && !response.data?.details)) {
        console.warn('⚠️ [PDF UPLOAD] Mock response detected - backend unavailable');
        return {
          success: false,
          status: response.status || 503,
          error: response.data?.message || 'Backend server not available',
          data: null
        };
      }
      
      // Handle specific error status codes per API spec
      if (response.status === 401) {
        console.error('❌ [PDF UPLOAD] Authentication error (401)');
        return {
          success: false,
          status: 401,
          error: 'Authentication required. Please log in again.',
          data: null
        };
      }
      
      if (response.status === 422) {
        // Validation error - show details from backend
        const details = response.data?.details || [];
        const errorMessages = details.map((d: any) => `${d.loc?.join('.')}: ${d.msg}`).join(', ');
        console.error('❌ [PDF UPLOAD] Validation error (422):', errorMessages);
        return {
          success: false,
          status: 422,
          error: response.data?.message || 'Request validation failed',
          data: null
        };
      }
      
      if (response.status === 400) {
        console.error('❌ [PDF UPLOAD] Bad request (400):', response.data?.message);
        return {
          success: false,
          status: 400,
          error: response.data?.message || 'Invalid request',
          data: null
        };
      }
      
      // Check if response indicates success (per API spec: success: true and 200 status)
      if (response.data?.success === true && response.status >= 200 && response.status < 300) {
        console.log('✅ [PDF UPLOAD] Success:', response.data);
        console.log('📄 [PDF UPLOAD] PDF ID:', response.data?.data?.pdf_id);
        console.log('📄 [PDF UPLOAD] File name:', response.data?.data?.file_name);
        console.log('🔢 [PDF UPLOAD] Sequence number:', response.data?.data?.sequence_number);
        console.log('📁 [PDF UPLOAD] File path:', response.data?.data?.file_path);
        
        return {
          success: true,
          status: response.status,
          data: response.data
        };
      }
      
      // If we get here, something unexpected happened
      console.warn('⚠️ [PDF UPLOAD] Unexpected response format:', response.data);
      return {
        success: false,
        status: response.status || 500,
        error: response.data?.message || 'Unexpected response format',
        data: null
      };
    } catch (error: any) {
      console.error('❌ [PDF UPLOAD] Failed:', error);
      console.error('❌ [PDF UPLOAD] Request payload:', {
        workday_id: request.workday_id,
        date: request.date,
        file_name: request.pdf_file?.name,
        file_uri: request.pdf_file?.uri,
        file_type: request.pdf_file?.type,
      });
      console.error('❌ [PDF UPLOAD] Error response:', error.response?.data);
      console.error('❌ [PDF UPLOAD] Error status:', error.response?.status);
      
      // Handle network errors
      if (error.code === 'ERR_NETWORK' || error.message === 'Network Error') {
        return {
          success: false,
          status: 0,
          error: 'Network error. Please check your connection and ensure the backend server is running.',
          data: null
        };
      }
      
      // Handle specific HTTP error codes
      if (error.response?.status === 401) {
        return {
          success: false,
          status: 401,
          error: 'Authentication required. Please log in again.',
          data: null
        };
      }
      
      if (error.response?.status === 422) {
        const details = error.response?.data?.details || [];
        const errorMessages = details.map((d: any) => `${d.loc?.join('.')}: ${d.msg}`).join(', ');
        return {
          success: false,
          status: 422,
          error: error.response?.data?.message || errorMessages || 'Request validation failed',
          data: null
        };
      }
      
      if (error.response?.status === 400) {
        return {
          success: false,
          status: 400,
          error: error.response?.data?.message || 'Invalid request',
          data: null
        };
      }
      
      return {
        success: false,
        status: error.response?.status || 500,
        error: error.response?.data?.message || error.response?.data?.error || error.message || 'Failed to upload PDF report',
        data: null
      };
    }
  }

  /**
   * Get list of uploaded PDF reports for a user
   */
  async getPDFReports(userId?: string): Promise<ApiResponse<PDFListResponse>> {
    try {
      const params = userId ? { user_id: userId } : {};
      const response = await this.axiosInstance.get(`${this.baseUrl}/list-pdfs`, { params });
      return {
        success: true,
        status: response.status,
        data: response.data
      };
    } catch (error: any) {
      console.error('Failed to fetch PDF reports:', error);
      return {
        success: false,
        status: error.response?.status || 500,
        error: error.response?.data?.message || 'Failed to fetch PDF reports',
        data: null
      };
    }
  }

  /**
   * Download PDF by workday ID (returns latest version)
   */
  async downloadPDFByWorkday(workdayId: string): Promise<ApiResponse<{ file_url: string; file_name: string }>> {
    try {
      const response = await this.axiosInstance.get(`${this.baseUrl}/download-pdf`, {
        params: { workday_id: workdayId },
        responseType: 'blob',
      });
      
      // Create blob URL from response
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const fileUrl = URL.createObjectURL(blob);
      
      return {
        success: true,
        status: response.status,
        data: {
          file_url: fileUrl,
          file_name: `Activity_Report_${workdayId}.pdf`,
        }
      };
    } catch (error: any) {
      console.error('Failed to download PDF report:', error);
      return {
        success: false,
        status: error.response?.status || 500,
        error: error.response?.data?.message || 'Failed to download PDF report',
        data: null
      };
    }
  }

  /**
   * Download specific PDF version by workday ID and sequence number
   */
  async downloadPDFByVersion(
    workdayId: string,
    sequence: number
  ): Promise<ApiResponse<{ file_url: string; file_name: string }>> {
    try {
      const response = await this.axiosInstance.get(`${this.baseUrl}/download-pdf`, {
        params: { workday_id: workdayId, sequence },
        responseType: 'blob',
      });
      
      // Create blob URL from response
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const fileUrl = URL.createObjectURL(blob);
      
      return {
        success: true,
        status: response.status,
        data: {
          file_url: fileUrl,
          file_name: `Activity_Report_${workdayId}_v${sequence}.pdf`,
        }
      };
    } catch (error: any) {
      console.error('Failed to download PDF report:', error);
      return {
        success: false,
        status: error.response?.status || 500,
        error: error.response?.data?.message || 'Failed to download PDF report',
        data: null
      };
    }
  }

  /**
   * Download a specific PDF report by filename (legacy method, kept for compatibility)
   * @deprecated Use downloadPDFByWorkday or downloadPDFByVersion instead
   */
  async downloadPDFReport(filename: string): Promise<ApiResponse<{ file_url: string }>> {
    try {
      const response = await this.axiosInstance.get(`${this.baseUrl}/download-pdf/${filename}`);
      return {
        success: true,
        status: response.status,
        data: response.data
      };
    } catch (error: any) {
      console.error('Failed to download PDF report:', error);
      return {
        success: false,
        status: error.response?.status || 500,
        error: error.response?.data?.message || 'Failed to download PDF report',
        data: null
      };
    }
  }

  /**
   * Delete a PDF report
   */
  async deletePDFReport(filename: string): Promise<ApiResponse<{ success: boolean }>> {
    try {
      const response = await this.axiosInstance.delete(`${this.baseUrl}/delete-pdf/${filename}`);
      return {
        success: true,
        status: response.status,
        data: response.data
      };
    } catch (error: any) {
      console.error('Failed to delete PDF report:', error);
      return {
        success: false,
        status: error.response?.status || 500,
        error: error.response?.data?.message || 'Failed to delete PDF report',
        data: null
      };
    }
  }
}

let reportsServiceInstance: ReportsService | null = null;

export const initializeReportsService = (axiosInstance: AxiosInstance) => {
  reportsServiceInstance = new ReportsService(axiosInstance);
};

export const getReportsService = (): ReportsService => {
  if (!reportsServiceInstance) {
    throw new Error(
      "ReportsService not initialized. Call initializeReportsService first."
    );
  }
  return reportsServiceInstance;
};

// Export singleton for backward compatibility
export const reportsService = {
  uploadPDFReport: (request: PDFUploadRequest) => {
    if (!reportsServiceInstance) {
      throw new Error("ReportsService not initialized");
    }
    return reportsServiceInstance.uploadPDFReport(request);
  },
  getPDFReports: (userId?: string) => {
    if (!reportsServiceInstance) {
      throw new Error("ReportsService not initialized");
    }
    return reportsServiceInstance.getPDFReports(userId);
  },
  downloadPDFByWorkday: (workdayId: string) => {
    if (!reportsServiceInstance) {
      throw new Error("ReportsService not initialized");
    }
    return reportsServiceInstance.downloadPDFByWorkday(workdayId);
  },
  downloadPDFByVersion: (workdayId: string, sequence: number) => {
    if (!reportsServiceInstance) {
      throw new Error("ReportsService not initialized");
    }
    return reportsServiceInstance.downloadPDFByVersion(workdayId, sequence);
  },
  downloadPDFReport: (filename: string) => {
    if (!reportsServiceInstance) {
      throw new Error("ReportsService not initialized");
    }
    return reportsServiceInstance.downloadPDFReport(filename);
  },
  deletePDFReport: (filename: string) => {
    if (!reportsServiceInstance) {
      throw new Error("ReportsService not initialized");
    }
    return reportsServiceInstance.deletePDFReport(filename);
  },
};
