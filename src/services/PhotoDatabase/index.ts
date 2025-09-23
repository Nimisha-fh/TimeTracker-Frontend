import { AxiosInstance } from "axios";

export interface StoredPhoto {
  id: string;
  activity_id?: string;
  photo_url: string;
  photo_data?: string; // Base64 data for direct storage
  mime_type: string;
  file_size: number;
  width: number;
  height: number;
  created_at: string;
}

export interface PhotoStorageResponse {
  success: boolean;
  data?: StoredPhoto;
  error?: string;
  message?: string;
}

class PhotoDatabaseService {
  private axiosInstance: AxiosInstance;

  constructor(axiosInstance: AxiosInstance) {
    this.axiosInstance = axiosInstance;
  }

  /**
   * Store photo in database (File System approach)
   * This is the recommended approach for your current setup
   */
  async storePhotoFile(
    file: any, // ImagePicker asset
    activityId?: string,
    context?: string
  ): Promise<PhotoStorageResponse> {
    try {
      console.log('🔍 [DEV] Storing photo file in database:', {
        fileName: file.name || 'photo.jpg',
        fileSize: file.size,
        activityId,
        context
      });

      // Create FormData for file upload
      const formData = new FormData();
      formData.append('file', file);
      
      if (activityId) {
        formData.append('activity_id', activityId);
      }
      if (context) {
        formData.append('context', context);
      }

      // Upload file to server
      const response = await this.axiosInstance.post('/uploads/photo', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      if (response.data.success) {
        console.log('🔍 [DEV] Photo stored successfully:', response.data.data);
        return {
          success: true,
          data: response.data.data,
          message: 'Photo stored successfully'
        };
      } else {
        return {
          success: false,
          error: response.data.error || 'Failed to store photo'
        };
      }

    } catch (error: any) {
      console.error('🔍 [DEV] Photo storage error:', error);
      
      // Mock response for development when backend is not ready
      if (error.response?.status === 404) {
        console.log('🔍 [DEV] Backend not ready, using mock photo storage');
        const mockPhoto: StoredPhoto = {
          id: `photo_${Date.now()}`,
          activity_id: activityId,
          photo_url: `https://example.com/photos/photo_${Date.now()}.jpg`,
          mime_type: file.type || 'image/jpeg',
          file_size: file.size || 123456,
          width: 1920,
          height: 1080,
          created_at: new Date().toISOString()
        };
        
        return {
          success: true,
          data: mockPhoto,
          message: 'Photo stored (mock)'
        };
      }

      return {
        success: false,
        error: `Failed to store photo: ${error.message}`
      };
    }
  }

  /**
   * Store photo as Base64 directly in database
   * Alternative approach for smaller images
   */
  async storePhotoBase64(
    base64Data: string,
    metadata: {
      mimeType: string;
      width: number;
      height: number;
      fileSize: number;
    },
    activityId?: string
  ): Promise<PhotoStorageResponse> {
    try {
      console.log('🔍 [DEV] Storing photo as Base64 in database:', {
        dataSize: base64Data.length,
        metadata,
        activityId
      });

      const response = await this.axiosInstance.post('/uploads/photo-base64', {
        photo_data: base64Data,
        metadata: metadata,
        activity_id: activityId
      });

      if (response.data.success) {
        console.log('🔍 [DEV] Base64 photo stored successfully:', response.data.data);
        return {
          success: true,
          data: response.data.data,
          message: 'Base64 photo stored successfully'
        };
      } else {
        return {
          success: false,
          error: response.data.error || 'Failed to store base64 photo'
        };
      }

    } catch (error: any) {
      console.error('🔍 [DEV] Base64 photo storage error:', error);
      
      // Mock response for development
      if (error.response?.status === 404) {
        console.log('🔍 [DEV] Backend not ready, using mock base64 storage');
        const mockPhoto: StoredPhoto = {
          id: `base64_${Date.now()}`,
          activity_id: activityId,
          photo_data: base64Data,
          photo_url: `data:${metadata.mimeType};base64,${base64Data.split(',')[1]}`,
          mime_type: metadata.mimeType,
          file_size: metadata.fileSize,
          width: metadata.width,
          height: metadata.height,
          created_at: new Date().toISOString()
        };
        
        return {
          success: true,
          data: mockPhoto,
          message: 'Base64 photo stored (mock)'
        };
      }

      return {
        success: false,
        error: `Failed to store base64 photo: ${error.message}`
      };
    }
  }

  /**
   * Get stored photo by ID
   */
  async getPhoto(photoId: string): Promise<PhotoStorageResponse> {
    try {
      console.log('🔍 [DEV] Getting photo from database:', photoId);

      const response = await this.axiosInstance.get(`/uploads/photo/${photoId}`);

      if (response.data.success) {
        return {
          success: true,
          data: response.data.data,
          message: 'Photo retrieved successfully'
        };
      } else {
        return {
          success: false,
          error: response.data.error || 'Photo not found'
        };
      }

    } catch (error: any) {
      console.error('🔍 [DEV] Get photo error:', error);
      return {
        success: false,
        error: `Failed to get photo: ${error.message}`
      };
    }
  }

  /**
   * Delete stored photo
   */
  async deletePhoto(photoId: string): Promise<PhotoStorageResponse> {
    try {
      console.log('🔍 [DEV] Deleting photo from database:', photoId);

      const response = await this.axiosInstance.delete(`/uploads/photo/${photoId}`);

      if (response.data.success) {
        return {
          success: true,
          message: 'Photo deleted successfully'
        };
      } else {
        return {
          success: false,
          error: response.data.error || 'Failed to delete photo'
        };
      }

    } catch (error: any) {
      console.error('🔍 [DEV] Delete photo error:', error);
      return {
        success: false,
        error: `Failed to delete photo: ${error.message}`
      };
    }
  }

  /**
   * Get all photos for an activity
   */
  async getActivityPhotos(activityId: string): Promise<PhotoStorageResponse> {
    try {
      console.log('🔍 [DEV] Getting photos for activity:', activityId);

      const response = await this.axiosInstance.get(`/uploads/activity/${activityId}/photos`);

      if (response.data.success) {
        return {
          success: true,
          data: response.data.data,
          message: 'Activity photos retrieved successfully'
        };
      } else {
        return {
          success: false,
          error: response.data.error || 'Failed to get activity photos'
        };
      }

    } catch (error: any) {
      console.error('🔍 [DEV] Get activity photos error:', error);
      return {
        success: false,
        error: `Failed to get activity photos: ${error.message}`
      };
    }
  }
}

let photoDatabaseServiceInstance: PhotoDatabaseService | null = null;

export const initializePhotoDatabaseService = (axiosInstance: AxiosInstance) => {
  photoDatabaseServiceInstance = new PhotoDatabaseService(axiosInstance);
};

export const getPhotoDatabaseService = (): PhotoDatabaseService => {
  if (!photoDatabaseServiceInstance) {
    throw new Error(
      "PhotoDatabaseService not initialized. Call initializePhotoDatabaseService first."
    );
  }
  return photoDatabaseServiceInstance;
};

export default PhotoDatabaseService;
