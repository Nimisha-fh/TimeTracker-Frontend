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
import { epochToBerlinDateTime, validateAndConvertTimestamp } from '@/utils/timeUtils';
import { getUploadsService } from '@/services/Uploads';
import { getPhotoDatabaseService } from '@/services/PhotoDatabase';
import { getActiveBackendUrl } from '../../backend-config';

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
  onAutoStartSuccess: (activityData: any, activityName: string) => void;
  onCancel: () => void;
  workdayId?: string;
  activityType?: string;
}

const ActivityRequirementsModal: React.FC<ActivityRequirementsModalProps> = ({
  visible,
  activityName,
  requiresReason,
  requiresPhoto,
  onComplete,
  onAutoStartSuccess,
  onCancel,
  workdayId,
  activityType,
}) => {
  // Direct logging of props when component receives them
  console.log('🔍 [MODAL PROPS] ActivityRequirementsModal received props:', {
    visible,
    activityName,
    requiresReason,
    requiresPhoto,
    workdayId,
    activityType
  });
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

  // Debug button states
  React.useEffect(() => {
    if (visible && __DEV__) {
      console.log(`🔍 [DEV] Button states for ${activityName}:`, {
        cameraButtonDisabled: isLoading || isUploading,
        galleryButtonDisabled: isLoading || isUploading,
        isLoading,
        isUploading,
        requiresPhoto,
        requiresReason
      });
    }
  }, [visible, activityName, isLoading, isUploading, requiresPhoto, requiresReason]);


  const handleCameraCapture = async () => {
    try {
      console.log('📸 Starting camera capture...');
      
      // Request camera permissions
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      
      if (status !== 'granted') {
        console.log('❌ Camera permission denied');
        Alert.alert('Permission Required', 'Camera permission is required to capture photos. Please enable camera access in your device settings.');
        return;
      }

      console.log('📸 Camera permission granted, launching camera...');
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,
        quality: 0.7,
        base64: false,
        exif: false,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        console.log('📸 Photo captured successfully:', asset.uri);
        
        // Set the photo URI immediately for preview
        setPhotoUri(asset.uri);
        
        // Upload photo first, then start activity
        await uploadPhoto(asset.uri);
      } else {
        console.log('📸 Camera capture was canceled');
      }
    } catch (error) {
      console.error('❌ Error capturing photo:', error);
      Alert.alert('Camera Error', 'Failed to capture photo. Please try again.');
    }
  };

  const uploadPhoto = async (photoUri: string) => {
    try {
      console.log('📤 Starting photo upload...');
      console.log('📤 Upload context:', {
        workdayId,
        activityType,
        reason: reason || 'none',
        photoUri
      });
      setIsUploading(true);
      
      // Get current workday ID and activity type from props
      if (!workdayId || !activityType) {
        console.error('❌ Missing workdayId or activityType for upload');
        showToast('Missing required data for upload');
        return;
      }
      
      // Build FormData
      const formData = new FormData();
      formData.append('file', {
        uri: photoUri,
        name: `photo_${Date.now()}.jpg`,
        type: 'image/jpeg'
      } as any);
      formData.append('workday_id', workdayId);
      formData.append('activity_type', activityType);
      formData.append('context', 'activity_requirement');
      formData.append('auto_start', 'true');
      
      if (reason) {
        formData.append('reason', reason);
      }
      
      console.log('🔍 FormData contents:', {
        workday_id: workdayId,
        activity_type: activityType,
        context: 'activity_requirement',
        auto_start: 'true',
        reason: reason || 'not provided',
        file: {
          uri: photoUri,
          name: `photo_${Date.now()}.jpg`,
          type: 'image/jpeg'
        }
      });
      
      // Get auth token
      const { secureTokenStorage } = await import('@/utils/secureStorage');
      const token = await secureTokenStorage.getAccessToken();
      
      console.log('📤 Calling /uploads/photo API...');
      
      // ✅ FIX: Use dynamic backend URL from configuration (supports ngrok, hotspot, local IP)
      const backendUrl = getActiveBackendUrl();
      const uploadUrl = `${backendUrl}/uploads/photo`;
      console.log('📤 Upload URL:', uploadUrl);
      
      // Call API
      const response = await fetch(uploadUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });
      
      console.log('📤 /uploads/photo response received, status:', response.status);
      const responseData = await response.json();
      console.log('📤 /uploads/photo response data:', responseData);
      
      // Check for successful upload response
      if (responseData.success) {
        console.log("📤 Upload response:", responseData);
        
        // Check if auto-start was successful
        if (responseData.data?.activity && responseData.data.activity.status === 'active') {
          const activity = responseData.data.activity;
          const photoUrl = responseData.data.activity.photo_url || responseData.data.upload?.photo_url;
          
          // Backend now sends start_ts as epoch milliseconds
          const backendStartTs = activity.start_ts;
          
          console.log('🔍 Backend auto-start timestamp (ORIGINAL - for duration calculation):', {
            originalBackendTs: backendStartTs,
            backendType: typeof backendStartTs,
            backendISO: new Date(backendStartTs).toISOString(),
            backendLocal: new Date(backendStartTs).toLocaleString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }),
            currentTime: new Date().toLocaleString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }),
            currentTimestamp: Date.now(),
            currentISO: new Date().toISOString(),
            timeDifference: Date.now() - backendStartTs,
            timeDifferenceMinutes: Math.floor((Date.now() - backendStartTs) / (1000 * 60)),
            isValid: Number.isFinite(backendStartTs)
          });
          
          // Use ORIGINAL backend timestamp for accurate duration calculation
          const activityWithOriginalTime = {
            ...activity,
            start_ts: backendStartTs // Use original backend timestamp
          };
          
          console.log("✅ Activity auto-started (ORIGINAL BACKEND TIMESTAMP):", activityWithOriginalTime);
          console.log('⚡ Activity details:', {
            id: activity.activity_id || activity.id,
            type: activity.type,
            start_ts: activityWithOriginalTime.start_ts,
            status: activity.status
          });
          
          setUploadedPhotoUrl(photoUrl);
          
          // Extract activity name from backend response - use type if activityName is empty
          const finalActivityName = activityName || activity.type || 'Unknown Activity';
          
          // Call the auto-start success handler with ORIGINAL timestamp
          console.log('🚀 About to call onAutoStartSuccess with ORIGINAL timestamp:', {
            activityWithOriginalTime,
            originalActivityName: activityName,
            finalActivityName: finalActivityName,
            activityType: activity.type,
            originalStartTs: backendStartTs
          });
          onAutoStartSuccess(activityWithOriginalTime, finalActivityName);
          console.log('✅ onAutoStartSuccess called successfully');
          
          // Show success toast with adjusted timestamp for display (+2 hours)
          const displayStartTs = backendStartTs + (2 * 60 * 60 * 1000); // Add 2 hours for display only
          const startTimeFormatted = new Date(displayStartTs).toLocaleString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false
          });
          
          showToast(`✅ Activity started at ${startTimeFormatted}`);
          
          // Close modal since activity is already started
          setTimeout(() => {
            handleCancel();
          }, 1500); // Give time for success toast to show
          
        } else if (responseData.data?.upload) {
          // Just photo upload, no auto-start
          console.log("✅ Photo uploaded:", responseData.data.upload);
          const photoUrl = responseData.data.upload.photo_url;
          
          setUploadedPhotoUrl(photoUrl);
          showToast('✅ Photo uploaded successfully');
          onComplete(reason, photoUrl);
        } else {
          // Success but unexpected response structure
          console.log("✅ Upload successful but unexpected response structure:", responseData);
          showToast('✅ Upload successful');
          onComplete(reason);
        }
      } else {
        // Upload failed
        console.error("❌ Upload failed:", responseData.message);
        showToast(`❌ Upload failed: ${responseData.message || 'Unknown error'}`);
      }
    } catch (error) {
      console.error('❌ Error uploading photo:', error);
      showToast('Upload failed, please try again');
    } finally {
      setIsUploading(false);
    }
  };

  const handleImagePicker = async () => {
    try {
      console.log('📸 Starting gallery selection...');
      
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,
        quality: 0.7,
        base64: false,
        exif: false,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        console.log('📸 Photo selected successfully:', asset.uri);
        
        // Set the photo URI immediately for preview
        setPhotoUri(asset.uri);
        
        // Upload photo first, then start activity
        await uploadPhoto(asset.uri);
      } else {
        console.log('📸 Gallery selection was canceled');
      }
    } catch (error) {
      console.error('❌ Error picking image:', error);
      Alert.alert('Error', 'Failed to pick image. Please try again.');
    }
  };

  const handleSubmit = () => {
    if (requiresReason && !reason.trim()) {
      Alert.alert('Required Field', 'Please enter a reason for this activity.');
      return;
    }

    if (requiresPhoto && !photoUri) {
      Alert.alert('Required Field', 'Please capture or select a photo for this activity.');
      return;
    }

    if (isUploading) {
      Alert.alert('Please Wait', 'Photo is still uploading. Please wait...');
      return;
    }

    const finalPhotoUri = uploadedPhotoUrl || photoUri;
    
    setIsLoading(true);
    
    try {
      onComplete(reason.trim() || undefined, finalPhotoUri || undefined);
    } catch (error) {
      console.error('🔍 [DEV] Error calling onComplete:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancel = () => {
    setReason('');
    setPhotoUri(null);
    setUploadedPhotoUrl(null);
    setIsLoading(false);
    setIsUploading(false);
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
        isLoading,
        workdayId,
        activityType
      });
      console.log(`🔍 [DEV] Modal props:`, {
        visible,
        activityName,
        requiresReason,
        requiresPhoto,
        workdayId,
        activityType
      });
    }
  }, [visible, activityName, requiresReason, requiresPhoto, reason, photoUri, isUploading, isLoading, workdayId, activityType]);

  // Debug render conditions
  console.log('🔍 [MODAL RENDER] ActivityRequirementsModal render called with:', {
    visible,
    activityName,
    requiresReason,
    requiresPhoto
  });
  
  if (visible && __DEV__) {
    console.log(`🔍 [DEV] Modal render - requiresReason: ${requiresReason}, requiresPhoto: ${requiresPhoto}`);
    console.log(`🔍 [DEV] Modal render - will show reason field: ${requiresReason}`);
    console.log(`🔍 [DEV] Modal render - will show photo section: ${requiresPhoto}`);
  }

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
            <Text style={styles.title}>
              {requiresPhoto && requiresReason ? `Add Requirements for ${activityName}` : `Start ${activityName}`}
            </Text>
            <TouchableOpacity onPress={handleCancel} style={styles.closeButton}>
              <Icon name="close" type="ionicon" size={moderateScale(24)} color={DARK_GRAY} />
            </TouchableOpacity>
          </View>

          <View style={styles.content}>
            {/* Activity Description */}
            <View style={styles.activityInfoSection}>
              <Text style={styles.activityNameText}>{activityName}</Text>
              <Text style={styles.activityDescriptionText}>
                {requiresReason && requiresPhoto 
                  ? "Please provide a reason and photo to start this activity"
                  : requiresReason 
                  ? "Please provide a reason to start this activity"
                  : "Please take a photo to start this activity"
                }
              </Text>
            </View>


            {/* Reason Input Section */}
            {requiresReason && (
              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>Reason *</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="Brief reason for this activity..."
                  placeholderTextColor={MEDIUM_GRAY}
                  value={reason}
                  onChangeText={setReason}
                  autoFocus={true}
                  returnKeyType="done"
                />
              </View>
            )}

            {/* Photo Section */}
            {requiresPhoto && (
              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>Photo *</Text>
                
                {!photoUri ? (
                  <View style={styles.photoButtonsRow}>
                    <TouchableOpacity
                      style={styles.photoButton}
                      onPress={() => {
                        console.log('🔍 [DEV] Camera button pressed - starting camera capture');
                        console.log('🔍 [DEV] Button state:', { isLoading, isUploading, disabled: isLoading || isUploading });
                        handleCameraCapture();
                      }}
                      disabled={isLoading || isUploading}
                    >
                      <Icon name="camera" type="ionicon" color={WHITE} size={moderateScale(18)} />
                      <Text style={styles.photoButtonText}>Take Photo</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.photoButton}
                      onPress={() => {
                        console.log('🔍 [DEV] Gallery button pressed - starting image picker');
                        console.log('🔍 [DEV] Button state:', { isLoading, isUploading, disabled: isLoading || isUploading });
                        handleImagePicker();
                      }}
                      disabled={isLoading || isUploading}
                    >
                      <Icon name="images" type="ionicon" color={WHITE} size={moderateScale(18)} />
                      <Text style={styles.photoButtonText}>Gallery</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={styles.photoPreviewRow}>
                    <Image source={{ uri: photoUri }} style={styles.photoThumbnail} />
                    <View style={styles.photoInfo}>
                      <Text style={styles.photoStatus}>
                        {isUploading ? 'Uploading...' : uploadedPhotoUrl ? '✓ Ready' : '📷 Selected'}
                      </Text>
                      <TouchableOpacity
                        style={styles.changeButton}
                        onPress={() => {
                          setPhotoUri(null);
                          setUploadedPhotoUrl(null);
                        }}
                        disabled={isUploading}
                      >
                        <Text style={styles.changeButtonText}>Change</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </View>
            )}
          </View>

          {/* Hide footer buttons when both photo and reason are required (auto-start mode) */}
          {!(requiresPhoto && requiresReason) && (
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
          )}

          {/* Show auto-start message when both photo and reason are required */}
          {requiresPhoto && requiresReason && (
            <View style={styles.autoStartFooter}>
              <Text style={styles.autoStartText}>
                📸📝 Activity will start automatically after photo upload
              </Text>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContainer: {
    backgroundColor: WHITE,
    borderRadius: moderateScale(20),
    width: '90%',
    maxWidth: horizontalScale(400),
    maxHeight: '80%',
    elevation: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: horizontalScale(24),
    paddingVertical: verticalScale(20),
    borderBottomWidth: 1,
    borderBottomColor: '#E8E8E8',
    backgroundColor: '#FAFAFA',
    borderTopLeftRadius: moderateScale(20),
    borderTopRightRadius: moderateScale(20),
  },
  title: {
    fontSize: moderateScale(20),
    fontWeight: '700',
    color: '#2C2C2C',
    letterSpacing: 0.5,
  },
  closeButton: {
    padding: moderateScale(5),
  },
  content: {
    paddingHorizontal: horizontalScale(24),
    paddingVertical: verticalScale(24),
  },
  // Activity Info Section
  activityInfoSection: {
    backgroundColor: '#F8F9FA',
    padding: horizontalScale(20),
    borderRadius: moderateScale(12),
    marginBottom: verticalScale(20),
    borderLeftWidth: 4,
    borderLeftColor: PRIMARY_ORANGE,
  },
  activityNameText: {
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    color: DARK_GRAY,
    marginBottom: verticalScale(4),
  },
  activityDescriptionText: {
    fontSize: moderateScale(14),
    color: MEDIUM_GRAY,
    lineHeight: moderateScale(20),
  },
  // Simple Input Container
  inputContainer: {
    marginBottom: verticalScale(16),
    paddingHorizontal: horizontalScale(4),
  },
  inputLabel: {
    fontSize: moderateScale(14),
    fontWeight: '600',
    color: DARK_GRAY,
    marginBottom: verticalScale(8),
  },
  textInput: {
    borderWidth: 1.5,
    borderColor: '#E0E0E0',
    borderRadius: moderateScale(10),
    paddingHorizontal: horizontalScale(16),
    paddingVertical: verticalScale(12),
    fontSize: moderateScale(14),
    color: DARK_GRAY,
    backgroundColor: WHITE,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  // Photo Buttons Row
  photoButtonsRow: {
    flexDirection: 'row',
    gap: horizontalScale(12),
  },
  photoButton: {
    flex: 1,
    backgroundColor: PRIMARY_ORANGE,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: verticalScale(14),
    paddingHorizontal: horizontalScale(16),
    borderRadius: moderateScale(12),
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
  },
  photoButtonText: {
    color: WHITE,
    fontSize: moderateScale(14),
    fontWeight: '500',
    marginLeft: horizontalScale(6),
  },
  // Photo Preview Row
  photoPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8F9FA',
    padding: horizontalScale(12),
    borderRadius: moderateScale(6),
    borderWidth: 1,
    borderColor: '#E9ECEF',
  },
  photoThumbnail: {
    width: horizontalScale(60),
    height: verticalScale(45),
    borderRadius: moderateScale(4),
    resizeMode: 'cover',
  },
  photoInfo: {
    flex: 1,
    marginLeft: horizontalScale(12),
    justifyContent: 'space-between',
  },
  photoStatus: {
    fontSize: moderateScale(14),
    color: DARK_GRAY,
    marginBottom: verticalScale(4),
  },
  changeButton: {
    alignSelf: 'flex-start',
    paddingHorizontal: horizontalScale(8),
    paddingVertical: verticalScale(4),
    backgroundColor: '#E3F2FD',
    borderRadius: moderateScale(4),
  },
  changeButtonText: {
    color: '#1976D2',
    fontSize: moderateScale(12),
    fontWeight: '500',
  },
  // Legacy styles (keeping for compatibility)
  inputSection: {
    marginBottom: verticalScale(24),
    backgroundColor: WHITE,
    borderRadius: moderateScale(8),
    borderWidth: 1,
    borderColor: '#E9ECEF',
    overflow: 'hidden',
  },
  inputHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: horizontalScale(16),
    paddingVertical: verticalScale(12),
    backgroundColor: '#F8F9FA',
    borderBottomWidth: 1,
    borderBottomColor: '#E9ECEF',
  },
  inputSectionTitle: {
    fontSize: moderateScale(16),
    fontWeight: '600',
    color: DARK_GRAY,
    marginLeft: horizontalScale(8),
    flex: 1,
  },
  requiredBadge: {
    backgroundColor: '#DC3545',
    color: WHITE,
    fontSize: moderateScale(10),
    fontWeight: 'bold',
    paddingHorizontal: horizontalScale(8),
    paddingVertical: verticalScale(2),
    borderRadius: moderateScale(10),
    overflow: 'hidden',
  },
  // Reason Input Styles
  reasonInput: {
    borderWidth: 0,
    paddingHorizontal: horizontalScale(16),
    paddingVertical: verticalScale(12),
    fontSize: moderateScale(14),
    color: DARK_GRAY,
    textAlignVertical: 'top',
    minHeight: verticalScale(80),
  },
  // Photo Section Styles (Legacy - keeping for compatibility)
  photoSelectionContainer: {
    padding: horizontalScale(16),
  },
  photoButtonsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: horizontalScale(12),
  },
  // Photo Preview Styles
  photoPreviewSection: {
    padding: horizontalScale(16),
  },
  photoPreviewContainer: {
    position: 'relative',
    alignItems: 'center',
    marginBottom: verticalScale(12),
  },
  photoPreview: {
    width: '100%',
    height: verticalScale(180),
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
  // Photo Action Buttons
  photoActionsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  removePhotoButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: horizontalScale(12),
    paddingVertical: verticalScale(8),
    backgroundColor: '#FFF5F5',
    borderRadius: moderateScale(6),
    borderWidth: 1,
    borderColor: '#FED7D7',
  },
  removePhotoText: {
    color: '#E53E3E',
    fontSize: moderateScale(12),
    fontWeight: '500',
    marginLeft: horizontalScale(4),
  },
  retakePhotoButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: horizontalScale(12),
    paddingVertical: verticalScale(8),
    backgroundColor: '#FFF5F0',
    borderRadius: moderateScale(6),
    borderWidth: 1,
    borderColor: '#FBD38D',
  },
  retakePhotoText: {
    color: PRIMARY_ORANGE,
    fontSize: moderateScale(12),
    fontWeight: '500',
    marginLeft: horizontalScale(4),
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: horizontalScale(24),
    paddingVertical: verticalScale(20),
    borderTopWidth: 1,
    borderTopColor: '#E8E8E8',
    backgroundColor: '#FAFAFA',
    borderBottomLeftRadius: moderateScale(20),
    borderBottomRightRadius: moderateScale(20),
  },
  autoStartFooter: {
    paddingHorizontal: horizontalScale(24),
    paddingVertical: verticalScale(20),
    backgroundColor: '#F0F8FF',
    borderTopWidth: 1,
    borderTopColor: '#B0D4FF',
    borderBottomLeftRadius: moderateScale(20),
    borderBottomRightRadius: moderateScale(20),
    alignItems: 'center',
  },
  autoStartText: {
    fontSize: moderateScale(14),
    fontWeight: '500',
    color: '#1976D2',
    textAlign: 'center',
    lineHeight: moderateScale(20),
  },
  button: {
    flex: 0.45,
    paddingVertical: verticalScale(14),
    borderRadius: moderateScale(12),
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  cancelButton: {
    backgroundColor: '#F5F5F5',
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  submitButton: {
    backgroundColor: PRIMARY_ORANGE,
  },
  disabledButton: {
    backgroundColor: '#ccc',
  },
  cancelButtonText: {
    color: '#666666',
    fontSize: moderateScale(14),
    fontWeight: '600',
  },
  submitButtonText: {
    color: WHITE,
    fontSize: moderateScale(14),
    fontWeight: '600',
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
