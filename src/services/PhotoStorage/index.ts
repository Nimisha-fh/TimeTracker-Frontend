import { AxiosInstance } from "axios";
import * as ImagePicker from 'expo-image-picker';

export interface PhotoMetadata {
  mimeType: string;
  width: number;
  height: number;
  fileSize: number;
  orientation?: number;
}

export interface PhotoStorageResult {
  success: boolean;
  photoId?: string;
  photoUrl?: string;
  photoData?: string; // For base64 storage
  metadata?: PhotoMetadata;
  error?: string;
}

export type StorageType = 'file' | 'base64' | 'cloud';

class PhotoStorageService {
  private axiosInstance: AxiosInstance;

  constructor(axiosInstance: AxiosInstance) {
    this.axiosInstance = axiosInstance;
  }

  /**
   * Capture photo with specified storage type
   */
  async capturePhoto(storageType: StorageType = 'file'): Promise<PhotoStorageResult> {
    try {
      console.log(`🔍 [DEV] Capturing photo with storage type: ${storageType}`);

      // Request camera permissions
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        return {
          success: false,
          error: 'Camera permission is required to capture photos.'
        };
      }

      // Launch camera with appropriate configuration
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: [ImagePicker.MediaType.Images],
        allowsEditing: false,
        quality: 0.7,
        base64: storageType === 'base64', // Include base64 if needed
      });

      if (result.canceled || !result.assets[0]) {
        return {
          success: false,
          error: 'Photo capture was canceled.'
        };
      }

      const asset = result.assets[0];
      const metadata: PhotoMetadata = {
        mimeType: asset.type || 'image/jpeg',
        width: asset.width || 0,
        height: asset.height || 0,
        fileSize: asset.fileSize || 0,
        orientation: asset.orientation
      };

      console.log(`🔍 [DEV] Photo captured successfully:`, {
        uri: asset.uri,
        metadata: metadata
      });

      // Store based on storage type
      switch (storageType) {
        case 'base64':
          return await this.storeAsBase64(asset, metadata);
        case 'file':
          return await this.storeAsFile(asset, metadata);
        case 'cloud':
          return await this.storeInCloud(asset, metadata);
        default:
          return await this.storeAsFile(asset, metadata);
      }

    } catch (error: any) {
      console.error('🔍 [DEV] Photo capture error:', error);
      return {
        success: false,
        error: `Failed to capture photo: ${error.message}`
      };
    }
  }

  /**
   * Store photo as file (current implementation)
   */
  private async storeAsFile(asset: any, metadata: PhotoMetadata): Promise<PhotoStorageResult> {
    try {
      console.log('🔍 [DEV] Storing photo as file...');

      const file = {
        uri: asset.uri,
        type: metadata.mimeType,
        name: `photo_${Date.now()}.jpg`,
        size: metadata.fileSize,
      };

      const response = await this.axiosInstance.post("/uploads/photo", this.createFormData(file), {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      if (response.data.success) {
        return {
          success: true,
          photoId: response.data.data.image_id,
          photoUrl: response.data.data.photo_url,
          metadata: metadata
        };
      } else {
        return {
          success: false,
          error: response.data.error || 'Failed to upload photo'
        };
      }

    } catch (error: any) {
      console.error('🔍 [DEV] File storage error:', error);
      
      // Mock response for development
      if (error.response?.status === 404) {
        return {
          success: true,
          photoId: `img_${Date.now().toString(36)}`,
          photoUrl: `https://cdn.example.com/photos/${Date.now()}.jpg`,
          metadata: metadata
        };
      }

      return {
        success: false,
        error: `File storage failed: ${error.message}`
      };
    }
  }

  /**
   * Store photo as Base64 in database
   */
  private async storeAsBase64(asset: any, metadata: PhotoMetadata): Promise<PhotoStorageResult> {
    try {
      console.log('🔍 [DEV] Storing photo as Base64...');

      if (!asset.base64) {
        return {
          success: false,
          error: 'Base64 data not available'
        };
      }

      const base64Data = `data:${metadata.mimeType};base64,${asset.base64}`;

      const response = await this.axiosInstance.post("/uploads/photo-base64", {
        photo_data: base64Data,
        metadata: metadata
      });

      if (response.data.success) {
        return {
          success: true,
          photoId: response.data.data.photo_id,
          photoData: base64Data,
          metadata: metadata
        };
      } else {
        return {
          success: false,
          error: response.data.error || 'Failed to store base64 photo'
        };
      }

    } catch (error: any) {
      console.error('🔍 [DEV] Base64 storage error:', error);
      
      // Mock response for development
      if (error.response?.status === 404) {
        const mockBase64 = `data:${metadata.mimeType};base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==`;
        return {
          success: true,
          photoId: `base64_${Date.now().toString(36)}`,
          photoData: mockBase64,
          metadata: metadata
        };
      }

      return {
        success: false,
        error: `Base64 storage failed: ${error.message}`
      };
    }
  }

  /**
   * Store photo in cloud storage
   */
  private async storeInCloud(asset: any, metadata: PhotoMetadata): Promise<PhotoStorageResult> {
    try {
      console.log('🔍 [DEV] Storing photo in cloud...');

      const file = {
        uri: asset.uri,
        type: metadata.mimeType,
        name: `photo_${Date.now()}.jpg`,
        size: metadata.fileSize,
      };

      const response = await this.axiosInstance.post("/uploads/photo-cloud", this.createFormData(file), {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      if (response.data.success) {
        return {
          success: true,
          photoId: response.data.data.photo_id,
          photoUrl: response.data.data.cloud_url,
          metadata: metadata
        };
      } else {
        return {
          success: false,
          error: response.data.error || 'Failed to upload to cloud'
        };
      }

    } catch (error: any) {
      console.error('🔍 [DEV] Cloud storage error:', error);
      
      // Mock response for development
      if (error.response?.status === 404) {
        return {
          success: true,
          photoId: `cloud_${Date.now().toString(36)}`,
          photoUrl: `https://s3.amazonaws.com/your-bucket/photos/${Date.now()}.jpg`,
          metadata: metadata
        };
      }

      return {
        success: false,
        error: `Cloud storage failed: ${error.message}`
      };
    }
  }

  /**
   * Create FormData for file uploads
   */
  private createFormData(file: any): FormData {
    const formData = new FormData();
    formData.append('file', file);
    return formData;
  }

  /**
   * Get stored photo by ID
   */
  async getPhoto(photoId: string, storageType: StorageType = 'file'): Promise<PhotoStorageResult> {
    try {
      console.log(`🔍 [DEV] Getting photo ${photoId} with storage type: ${storageType}`);

      const response = await this.axiosInstance.get(`/uploads/photo/${photoId}`, {
        params: { storage_type: storageType }
      });

      if (response.data.success) {
        return {
          success: true,
          photoId: response.data.data.photo_id,
          photoUrl: response.data.data.photo_url,
          photoData: response.data.data.photo_data,
          metadata: response.data.data.metadata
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
  async deletePhoto(photoId: string, storageType: StorageType = 'file'): Promise<PhotoStorageResult> {
    try {
      console.log(`🔍 [DEV] Deleting photo ${photoId} with storage type: ${storageType}`);

      const response = await this.axiosInstance.delete(`/uploads/photo/${photoId}`, {
        params: { storage_type: storageType }
      });

      if (response.data.success) {
        return {
          success: true,
          photoId: photoId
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
}

let photoStorageServiceInstance: PhotoStorageService | null = null;

export const initializePhotoStorageService = (axiosInstance: AxiosInstance) => {
  photoStorageServiceInstance = new PhotoStorageService(axiosInstance);
};

export const getPhotoStorageService = (): PhotoStorageService => {
  if (!photoStorageServiceInstance) {
    throw new Error(
      "PhotoStorageService not initialized. Call initializePhotoStorageService first."
    );
  }
  return photoStorageServiceInstance;
};

export default PhotoStorageService;
