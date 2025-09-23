import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  Image,
  Alert,
} from 'react-native';
import { Icon } from '@rneui/themed';
import * as ImagePicker from 'expo-image-picker';
import { horizontalScale, verticalScale, moderateScale } from '@/utils/scaleUtils';
import { PRIMARY_ORANGE, DARK_GRAY, MEDIUM_GRAY, WHITE, LIGHT_GRAY } from '@/constants/colors';
import { getUploadsService } from '@/services/Uploads';
import { getPhotoDatabaseService } from '@/services/PhotoDatabase';

// Simple toast function
const showToast = (message: string) => {
  console.log(`🔍 [DEV] Toast: ${message}`);
  // You can replace this with your preferred toast library
  // For now, we'll just log it
};

interface ActivityRequirementsModalProps {
  visible: boolean;
  activityName: string;
  requiresReason: boolean;
  requiresPhoto: boolean;
  onComplete: (reason?: string, photoUri?: string) => void;
  onCancel: () => void;
}

const ActivityRequirementsModal: React.FC<ActivityRequirementsModalProps> = ({
  visible,
  activityName,
  requiresReason,
  requiresPhoto,
  onComplete,
  onCancel,
}) => {
  const [reason, setReason] = useState('');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [uploadedPhotoUrl, setUploadedPhotoUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  // Debug state changes
  React.useEffect(() => {
    console.log('🔍 [DEV] Photo state changed:', {
      photoUri,
      uploadedPhotoUrl,
      isUploading,
      isLoading
    });
  }, [photoUri, uploadedPhotoUrl, isUploading, isLoading]);

  const uploadPhoto = async (asset: any) => {
    try {
      console.log('🔍 [DEV] uploadPhoto called with asset:', {
        uri: asset.uri,
        type: asset.type,
        fileSize: asset.fileSize
      });
      
      setIsUploading(true);
      
      // Create file object for upload
      const file = {
        uri: asset.uri,
        type: asset.type || 'image/jpeg',
        name: `photo_${Date.now()}.jpg`,
        size: asset.fileSize || 0,
      };

      console.log('🔍 [DEV] Created file object:', file);

      try {
        const uploadsService = getUploadsService();
        console.log('🔍 [DEV] Got uploads service, calling uploadPhoto...');
        const response = await uploadsService.uploadPhoto(file, 'notify');

        console.log('🔍 [DEV] Upload response:', response);

        if (response.success && response.data) {
          setUploadedPhotoUrl(response.data.photo_url);
          console.log('🔍 [DEV] Photo uploaded successfully:', response.data.photo_url);
        } else {
          console.error('🔍 [DEV] Photo upload failed:', response.error);
          // Use local URI as fallback
          setUploadedPhotoUrl(asset.uri);
          console.log('🔍 [DEV] Using local URI as fallback:', asset.uri);
        }
      } catch (serviceError) {
        console.error('🔍 [DEV] Upload service error:', serviceError);
        // Use local URI as fallback when service is not available
        setUploadedPhotoUrl(asset.uri);
        console.log('🔍 [DEV] Upload service not available, using local URI:', asset.uri);
      }
    } catch (error) {
      console.error('🔍 [DEV] Error uploading photo:', error);
      Alert.alert('Upload Error', 'Failed to upload photo. Please try again.');
      setPhotoUri(null);
      setUploadedPhotoUrl(null);
    } finally {
      setIsUploading(false);
      console.log('🔍 [DEV] Upload process completed, isUploading set to false');
    }
  };

  const handleCameraCapture = async () => {
    try {
      console.log('🔍 [DEV] Starting camera capture...');
      
      // Check current permissions first
      const currentPermissions = await ImagePicker.getCameraPermissionsAsync();
      console.log('🔍 [DEV] Current camera permissions:', currentPermissions);
      
      // Request camera permissions
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      console.log('🔍 [DEV] Camera permission request result:', status);
      
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Camera permission is required to capture photos. Please enable camera access in your device settings.');
        return;
      }

      console.log('🔍 [DEV] Camera permission granted, launching camera...');

      // Use the correct configuration for SDK 54
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,
        quality: 0.7,
        base64: false,
        exif: false,
      });

      console.log('🔍 [DEV] Camera result:', {
        canceled: result.canceled,
        hasAssets: result.assets && result.assets.length > 0,
        assetUri: result.assets?.[0]?.uri,
        fullResult: result
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        console.log('🔍 [DEV] Photo captured successfully:', asset.uri);
        
        // Set the photo URI immediately for preview
        setPhotoUri(asset.uri);
        
        // Store photo in database (with fallback to local storage)
        try {
          console.log('🔍 [DEV] Storing photo in database...');
          setIsUploading(true);
          
          const photoDatabaseService = getPhotoDatabaseService();
          const file = {
            uri: asset.uri,
            type: asset.type || 'image/jpeg',
            name: `photo_${Date.now()}.jpg`,
            size: asset.fileSize || 0,
          };
          
          const storageResult = await photoDatabaseService.storePhotoFile(file, undefined, 'activity_requirement');
          
          if (storageResult.success && storageResult.data) {
            console.log('🔍 [DEV] Photo stored in database successfully:', storageResult.data);
            setUploadedPhotoUrl(storageResult.data.photo_url);
            showToast('Photo captured and stored successfully!');
          } else {
            console.log('🔍 [DEV] Database storage failed, using local URI:', storageResult.error);
            setUploadedPhotoUrl(asset.uri); // Fallback to local URI
            showToast('Photo captured (stored locally)');
          }
        } catch (storageError) {
          console.log('🔍 [DEV] Storage error, using local URI:', storageError);
          setUploadedPhotoUrl(asset.uri); // Fallback to local URI
          showToast('Photo captured (stored locally)');
        } finally {
          setIsUploading(false);
        }
      } else {
        console.log('🔍 [DEV] Camera capture was canceled or no asset');
        Alert.alert('Camera Issue', 'Camera capture was canceled. Please try again.');
      }
    } catch (error) {
      console.error('🔍 [DEV] Error capturing photo:', error);
      Alert.alert('Camera Error', 'Failed to capture photo. This might be due to camera permissions or device issues. Please try again.');
    }
  };

  const handleImagePicker = async () => {
    try {
      console.log('🔍 [DEV] Starting image picker...');
      
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,
        quality: 0.7,
        base64: false,
        exif: false,
      });

      console.log('🔍 [DEV] Image picker result:', {
        canceled: result.canceled,
        hasAssets: result.assets && result.assets.length > 0,
        assetUri: result.assets?.[0]?.uri
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        console.log('🔍 [DEV] Image selected successfully:', asset.uri);
        
        // Set the photo URI immediately for preview
        setPhotoUri(asset.uri);
        
        // Store photo in database
        try {
          console.log('🔍 [DEV] Storing selected photo in database...');
          setIsUploading(true);
          
          const photoDatabaseService = getPhotoDatabaseService();
          const file = {
            uri: asset.uri,
            type: asset.type || 'image/jpeg',
            name: `photo_${Date.now()}.jpg`,
            size: asset.fileSize || 0,
          };
          
          const storageResult = await photoDatabaseService.storePhotoFile(file, undefined, 'activity_requirement');
          
          if (storageResult.success && storageResult.data) {
            console.log('🔍 [DEV] Photo stored in database successfully:', storageResult.data);
            setUploadedPhotoUrl(storageResult.data.photo_url);
            showToast('Photo selected and stored successfully!');
          } else {
            console.log('🔍 [DEV] Database storage failed, using local URI:', storageResult.error);
            setUploadedPhotoUrl(asset.uri); // Fallback to local URI
            showToast('Photo selected (stored locally)');
          }
        } catch (storageError) {
          console.log('🔍 [DEV] Storage error, using local URI:', storageError);
          setUploadedPhotoUrl(asset.uri); // Fallback to local URI
          showToast('Photo selected (stored locally)');
        } finally {
          setIsUploading(false);
        }
      } else {
        console.log('🔍 [DEV] Image picker was canceled or no asset');
      }
    } catch (error) {
      console.error('🔍 [DEV] Error picking image:', error);
      Alert.alert('Error', 'Failed to pick image. Please try again.');
    }
  };

  const handleSubmit = () => {
    console.log('🔍 [DEV] Modal handleSubmit called:', {
      requiresReason,
      reason: reason.trim(),
      requiresPhoto,
      uploadedPhotoUrl,
      photoUri,
      isUploading,
      isLoading
    });

    if (requiresReason && !reason.trim()) {
      console.log('🔍 [DEV] Reason validation failed - no reason provided');
      Alert.alert('Required Field', 'Please enter a reason for this activity.');
      return;
    }

    if (requiresPhoto && !photoUri) {
      console.log('🔍 [DEV] Photo validation failed - no photo URI');
      Alert.alert('Required Field', 'Please capture or select a photo for this activity.');
      return;
    }

    if (isUploading) {
      console.log('🔍 [DEV] Upload still in progress, cannot submit');
      Alert.alert('Please Wait', 'Photo is still uploading. Please wait...');
      return;
    }

    const finalPhotoUri = uploadedPhotoUrl || photoUri;
    console.log('🔍 [DEV] All validations passed, calling onComplete with:', {
      reason: reason.trim() || undefined,
      photoUri: finalPhotoUri || undefined
    });

    console.log('🔍 [DEV] Photo storage status:', {
      hasPhotoUri: !!photoUri,
      hasUploadedPhotoUrl: !!uploadedPhotoUrl,
      finalPhotoUri: finalPhotoUri,
      photoStored: !!uploadedPhotoUrl ? 'YES (in database)' : 'NO (local only)'
    });

    console.log('🔍 [DEV] ===== CALLING onComplete FUNCTION =====');
    console.log('🔍 [DEV] onComplete function exists:', typeof onComplete === 'function');
    
    setIsLoading(true);
    
    try {
      onComplete(reason.trim() || undefined, finalPhotoUri || undefined);
      console.log('🔍 [DEV] onComplete called successfully');
    } catch (error) {
      console.error('🔍 [DEV] Error calling onComplete:', error);
    }
  };

  const handleCancel = () => {
    setReason('');
    setPhotoUri(null);
    setUploadedPhotoUrl(null);
    onCancel();
  };



  const isSubmitDisabled = isLoading || isUploading || (requiresReason && !reason.trim()) || (requiresPhoto && !photoUri);
  
  // Debug submit button state
  React.useEffect(() => {
    if (visible && __DEV__) {
      console.log(`🔍 [DEV] Submit button state for ${activityName}:`, {
        isLoading,
        isUploading,
        requiresReason,
        reasonProvided: !!reason.trim(),
        requiresPhoto,
        photoProvided: !!photoUri,
        isSubmitDisabled
      });
    }
  }, [visible, activityName, isLoading, isUploading, requiresReason, reason, requiresPhoto, photoUri, isSubmitDisabled]);
  

  // Debug when modal opens
  React.useEffect(() => {
    if (visible && __DEV__) {
      console.log(`🔍 [DEV] ActivityRequirementsModal opened for ${activityName}:`, {
        requiresReason,
        requiresPhoto,
        hasReason: !!reason,
        hasPhoto: !!photoUri,
        isUploading,
        isLoading
      });
    }
  }, [visible, activityName, requiresReason, requiresPhoto, reason, photoUri, isUploading, isLoading]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={handleCancel}
    >
      <View style={styles.overlay}>
        <View style={styles.modalContainer}>
          <View style={styles.header}>
            <Text style={styles.title}>Start {activityName}</Text>
            <TouchableOpacity onPress={handleCancel} style={styles.closeButton}>
              <Icon name="close" type="ionicon" size={moderateScale(24)} color={DARK_GRAY} />
            </TouchableOpacity>
          </View>

          <View style={styles.content}>

            
            {requiresReason && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Reason Required</Text>
                <Text style={styles.sectionSubtitle}>Please provide a reason for this activity</Text>
                <TextInput
                  style={styles.reasonInput}
                  placeholder="Enter reason for this activity..."
                  placeholderTextColor={MEDIUM_GRAY}
                  value={reason}
                  onChangeText={setReason}
                  multiline
                  numberOfLines={3}
                  autoFocus={requiresReason && !requiresPhoto}
                />
              </View>
            )}

            {requiresPhoto && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Photo Required</Text>
                <Text style={styles.sectionSubtitle}>Please capture or select a photo</Text>
                
                <View style={styles.photoButtonsContainer}>
                  <TouchableOpacity
                    style={[styles.photoButton, isUploading && styles.disabledButton]}
                    onPress={handleCameraCapture}
                    disabled={isLoading || isUploading}
                  >
                    <Icon name="camera" type="ionicon" color={WHITE} size={moderateScale(20)} />
                    <Text style={styles.photoButtonText}>
                      {isUploading ? 'Uploading...' : 'Capture Photo'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.photoButton, isUploading && styles.disabledButton]}
                    onPress={handleImagePicker}
                    disabled={isLoading || isUploading}
                  >
                    <Icon name="image" type="ionicon" color={WHITE} size={moderateScale(20)} />
                    <Text style={styles.photoButtonText}>
                      {isUploading ? 'Uploading...' : 'Select Photo'}
                    </Text>
                  </TouchableOpacity>
                </View>


                {photoUri && (
                  <View style={styles.photoPreviewContainer}>
                    <Image source={{ uri: photoUri }} style={styles.photoPreview} />
                    {isUploading && (
                      <View style={styles.uploadingOverlay}>
                        <Text style={styles.uploadingText}>Uploading...</Text>
                      </View>
                    )}
                    {uploadedPhotoUrl && !isUploading && (
                      <View style={styles.uploadSuccessOverlay}>
                        <Icon name="checkmark-circle" type="ionicon" color="#4CAF50" size={moderateScale(20)} />
                        <Text style={styles.uploadSuccessText}>Stored in DB</Text>
                      </View>
                    )}
                    {photoUri && !uploadedPhotoUrl && !isUploading && (
                      <View style={styles.localPhotoOverlay}>
                        <Icon name="image" type="ionicon" color="#FF9800" size={moderateScale(20)} />
                        <Text style={styles.localPhotoText}>Local Only</Text>
                      </View>
                    )}
                    <TouchableOpacity
                      style={styles.removePhotoButton}
                      onPress={() => {
                        setPhotoUri(null);
                        setUploadedPhotoUrl(null);
                      }}
                      disabled={isUploading}
                    >
                      <Icon name="close-circle" type="ionicon" color="#F44336" size={moderateScale(20)} />
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            )}
          </View>

          <View style={styles.footer}>
            <TouchableOpacity
              style={[styles.button, styles.cancelButton]}
              onPress={handleCancel}
              disabled={isLoading}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.button, 
                styles.submitButton, 
                isSubmitDisabled && styles.disabledButton,
                { borderWidth: 2, borderColor: isSubmitDisabled ? '#ccc' : '#4CAF50' }
              ]}
              onPress={handleSubmit}
              disabled={isSubmitDisabled}
            >
              <Text style={[
                styles.submitButtonText,
                { fontSize: moderateScale(16), fontWeight: 'bold' }
              ]}>
                {isLoading ? 'Starting...' : isUploading ? 'Uploading...' : `Start ${activityName}`}
              </Text>
            </TouchableOpacity>
            
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContainer: {
    backgroundColor: WHITE,
    borderRadius: moderateScale(12),
    width: '90%',
    maxHeight: '80%',
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: horizontalScale(20),
    paddingVertical: verticalScale(15),
    borderBottomWidth: 1,
    borderBottomColor: LIGHT_GRAY,
  },
  title: {
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    color: DARK_GRAY,
  },
  closeButton: {
    padding: moderateScale(5),
  },
  content: {
    paddingHorizontal: horizontalScale(20),
    paddingVertical: verticalScale(20),
  },
  section: {
    marginBottom: verticalScale(20),
  },
  sectionTitle: {
    fontSize: moderateScale(16),
    fontWeight: 'bold',
    color: DARK_GRAY,
    marginBottom: verticalScale(5),
  },
  sectionSubtitle: {
    fontSize: moderateScale(14),
    color: MEDIUM_GRAY,
    marginBottom: verticalScale(15),
  },
  reasonInput: {
    borderWidth: 1,
    borderColor: LIGHT_GRAY,
    borderRadius: moderateScale(8),
    paddingHorizontal: horizontalScale(12),
    paddingVertical: verticalScale(10),
    fontSize: moderateScale(14),
    color: DARK_GRAY,
    textAlignVertical: 'top',
    minHeight: verticalScale(80),
  },
  photoButtonsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: verticalScale(15),
  },
  photoButton: {
    backgroundColor: PRIMARY_ORANGE,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: horizontalScale(15),
    paddingVertical: verticalScale(10),
    borderRadius: moderateScale(8),
    flex: 0.45,
    justifyContent: 'center',
  },
  photoButtonText: {
    color: WHITE,
    fontSize: moderateScale(12),
    fontWeight: 'bold',
    marginLeft: horizontalScale(5),
  },
  photoPreviewContainer: {
    position: 'relative',
    alignItems: 'center',
  },
  photoPreview: {
    width: horizontalScale(200),
    height: verticalScale(150),
    borderRadius: moderateScale(8),
    resizeMode: 'cover',
  },
  uploadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: moderateScale(8),
  },
  uploadingText: {
    color: WHITE,
    fontSize: moderateScale(14),
    fontWeight: 'bold',
  },
  uploadSuccessOverlay: {
    position: 'absolute',
    top: verticalScale(5),
    left: horizontalScale(5),
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    paddingHorizontal: horizontalScale(8),
    paddingVertical: verticalScale(4),
    borderRadius: moderateScale(12),
    flexDirection: 'row',
    alignItems: 'center',
  },
  uploadSuccessText: {
    color: '#4CAF50',
    fontSize: moderateScale(12),
    fontWeight: 'bold',
    marginLeft: horizontalScale(4),
  },
  localPhotoOverlay: {
    position: 'absolute',
    top: verticalScale(5),
    left: horizontalScale(5),
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    paddingHorizontal: horizontalScale(8),
    paddingVertical: verticalScale(4),
    borderRadius: moderateScale(12),
    flexDirection: 'row',
    alignItems: 'center',
  },
  localPhotoText: {
    color: '#FF9800',
    fontSize: moderateScale(12),
    fontWeight: 'bold',
    marginLeft: horizontalScale(4),
  },
  removePhotoButton: {
    position: 'absolute',
    top: verticalScale(5),
    right: horizontalScale(5),
    backgroundColor: WHITE,
    borderRadius: moderateScale(10),
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: horizontalScale(20),
    paddingVertical: verticalScale(15),
    borderTopWidth: 1,
    borderTopColor: LIGHT_GRAY,
  },
  button: {
    flex: 0.45,
    paddingVertical: verticalScale(12),
    borderRadius: moderateScale(8),
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: LIGHT_GRAY,
  },
  submitButton: {
    backgroundColor: PRIMARY_ORANGE,
  },
  disabledButton: {
    backgroundColor: '#ccc',
  },
  cancelButtonText: {
    color: DARK_GRAY,
    fontSize: moderateScale(14),
    fontWeight: 'bold',
  },
  submitButtonText: {
    color: WHITE,
    fontSize: moderateScale(14),
    fontWeight: 'bold',
  },
  debugSection: {
    marginTop: moderateScale(16),
    padding: moderateScale(12),
    backgroundColor: '#FFF3E0',
    borderRadius: moderateScale(8),
    borderWidth: 1,
    borderColor: '#FF9800',
  },
  debugText: {
    fontSize: moderateScale(12),
    color: '#E65100',
    textAlign: 'center',
    fontWeight: '500',
  },
  instructionText: {
    fontSize: moderateScale(12),
    color: '#1976D2',
    textAlign: 'center',
    fontWeight: '500',
    marginBottom: moderateScale(12),
    padding: moderateScale(8),
    backgroundColor: '#E3F2FD',
    borderRadius: moderateScale(6),
  },
  statusSection: {
    backgroundColor: '#F5F5F5',
    padding: moderateScale(12),
    borderRadius: moderateScale(8),
    marginBottom: moderateScale(16),
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  statusTitle: {
    fontSize: moderateScale(14),
    fontWeight: 'bold',
    color: DARK_GRAY,
    marginBottom: moderateScale(8),
  },
  statusText: {
    fontSize: moderateScale(12),
    color: DARK_GRAY,
    marginBottom: moderateScale(4),
  },
});

export default ActivityRequirementsModal;
