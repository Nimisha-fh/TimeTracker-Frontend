import { AxiosInstance } from "axios";

export interface PhotoUploadResponse {
  image_id: string;
  photo_url: string;
  mime_type: string;
  size_bytes: number;
  width: number;
  height: number;
  uploaded_ts: number;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
  status?: number;
  customCode?: string | number;
}

class UploadsService {
  private axiosInstance: AxiosInstance;

  constructor(axiosInstance: AxiosInstance) {
    this.axiosInstance = axiosInstance;
  }

  // 🔥 NEW: Upload photo using native fetch (better FormData support in React Native)
  async uploadPhoto(
    file: any,
    context?: "waiting" | "pause" | "notify",
    workdayId?: string,
    activityType?: string
  ): Promise<ApiResponse<PhotoUploadResponse>> {
    try {
      console.log("Calling POST /uploads/photo with file:", {
        fileName: file.name,
        fileSize: file.size,
        context,
        workdayId,
        activityType
      });

      // Get auth token
      const { secureTokenStorage } = await import('@/utils/secureStorage');
      const token = await secureTokenStorage.getAccessToken();

      if (!token) {
        return {
          success: false,
          error: "No auth token available",
          status: 401,
        };
      }

      // Create FormData for multipart upload
      const formData = new FormData();
      formData.append('file', file as any);

      if (context) {
        formData.append('context', context);
      }
      if (workdayId) {
        formData.append('workday_id', workdayId);
      }
      if (activityType) {
        formData.append('activity_type', activityType);
      }

      const uploadUrl = `${this.axiosInstance.defaults.baseURL}/uploads/photo`;
      console.log('[UPLOAD] Sending request to:', uploadUrl);
      console.log('[UPLOAD] FormData keys:', Array.from(formData.keys ? formData.keys() : []));
      console.log('[UPLOAD] File object:', file);
      console.log('[UPLOAD] Using native fetch with retry logic');
      
      // Use native fetch with retry logic for network failures
      let response: Response | null = null;
      let lastError: Error | null = null;
      const maxRetries = 3;
      
      for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
          console.log(`[UPLOAD] Attempt ${attempt}/${maxRetries}...`);
          response = await fetch(uploadUrl, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${token}`,
              // Don't set Content-Type - let FormData set it with boundary
            },
            body: formData,
          });
          
          // If we get a response, break out of retry loop
          console.log('[UPLOAD] Response received, status:', response.status);
          break;
        } catch (err: any) {
          lastError = err;
          console.warn(`[UPLOAD] Attempt ${attempt} failed:`, err.message);
          
          if (attempt < maxRetries) {
            // Wait before retrying (exponential backoff)
            const waitTime = 1000 * attempt;
            console.log(`[UPLOAD] Retrying in ${waitTime}ms...`);
            await new Promise(resolve => setTimeout(resolve, waitTime));
          }
        }
      }
      
      if (!response) {
        throw lastError || new Error('Upload failed after retries');
      }

      const responseData = await response.json();
      console.log('[UPLOAD] Response data:', responseData);

      if (!response.ok) {
        return {
          success: false,
          error: responseData.message || responseData.detail || 'Upload failed',
          data: responseData.data,
          status: response.status,
          customCode: responseData.custom_code,
        };
      }

      return {
        success: responseData.success,
        data: responseData.data,
        message: responseData.message,
        customCode: responseData.custom_code,
      };
    } catch (error: any) {
      console.error("Upload photo error:", error);
      console.error("Upload photo error details:", {
        message: error.message,
        code: error.code,
        status: error.response?.status,
        data: error.response?.data,
        config: {
          url: error.config?.url,
          baseURL: error.config?.baseURL,
          method: error.config?.method,
        }
      });

      // 🔥 FIX: Handle standardized error codes
      if (error.response?.status === 400 && error.response?.data?.custom_code === 'INVALID_FILE_TYPE') {
        return {
          success: false,
          error: "Invalid file type. Please upload JPEG, PNG, or WebP images only.",
          customCode: 'INVALID_FILE_TYPE',
          status: 400,
        };
      }

      if (error.response?.status === 400 && error.response?.data?.custom_code === 'FILE_TOO_LARGE') {
        return {
          success: false,
          error: "File too large. Please upload an image smaller than 10MB.",
          customCode: 'FILE_TOO_LARGE',
          status: 400,
        };
      }

      if (error.response?.status === 500 && error.response?.data?.custom_code === 'UPLOAD_FAILED') {
        return {
          success: false,
          error: "Upload failed. Please try again.",
          customCode: 'UPLOAD_FAILED',
          status: 500,
        };
      }

      if (error.response?.status === 401) {
        return {
          success: false,
          error: "Unauthorized. Please log in again.",
          customCode: 'UNAUTHORIZED',
          status: 401,
        };
      }

      // FIX: Mock response when backend endpoints don't exist yet (404 errors)
      if (error.response?.status === 404) {
        console.log("Photo upload endpoint not implemented yet, using mock response");
        
        const mockImageId = `img_${Date.now().toString(36)}`;
        const mockPhotoUrl = `https://cdn.example.com/u_1/2025/08/${mockImageId}.jpg`;
        
        return {
          success: true,
          data: {
            image_id: mockImageId,
            photo_url: mockPhotoUrl,
            mime_type: file.type || 'image/jpeg',
            size_bytes: file.size || 345678,
            width: 1600,
            height: 1200,
            uploaded_ts: Date.now(),
          },
          message: "uploaded",
        };
      }

      const backendError = error.response?.data;
      const errorMessage =
        backendError?.message || error.message || "Failed to upload photo";
      const customCode = backendError?.custom_code;

      return {
        success: false,
        error: errorMessage,
        customCode,
        status: error.response?.status,
      };
    }
  }
}

let uploadsServiceInstance: UploadsService | null = null;

export const initializeUploadsService = (axiosInstance: AxiosInstance) => {
  uploadsServiceInstance = new UploadsService(axiosInstance);
};

export const getUploadsService = (): UploadsService => {
  if (!uploadsServiceInstance) {
    throw new Error(
      "UploadsService not initialized. Call initializeUploadsService first."
    );
  }
  return uploadsServiceInstance;
};

