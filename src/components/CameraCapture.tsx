/**
 * Camera Capture Component
 * Provides camera functionality for capturing images during activities
 */

import React, { useState } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Modal,
  Text,
  Image,
  Dimensions,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import Icon from 'react-native-vector-icons/MaterialIcons';

interface CameraCaptureProps {
  onImageCaptured: (imageUri: string) => void;
  disabled?: boolean;
  size?: 'small' | 'medium' | 'large';
  style?: any;
}

const CameraCapture: React.FC<CameraCaptureProps> = ({
  onImageCaptured,
  disabled = false,
  size = 'medium',
  style,
}) => {
  const [isCapturing, setIsCapturing] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);

  const getSizeStyles = () => {
    switch (size) {
      case 'small':
        return { width: 40, height: 40, iconSize: 20 };
      case 'large':
        return { width: 60, height: 60, iconSize: 30 };
      default:
        return { width: 50, height: 50, iconSize: 25 };
    }
  };

  const sizeStyles = getSizeStyles();

  const requestPermissions = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(
        'Camera Permission Required',
        'Please allow camera access to capture images for your activities.',
        [{ text: 'OK' }]
      );
      return false;
    }
    return true;
  };

  const captureImage = async () => {
    if (disabled) return;

    const hasPermission = await requestPermissions();
    if (!hasPermission) return;

    setIsCapturing(true);

    try {
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
        base64: false,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const imageUri = result.assets[0].uri;
        setCapturedImage(imageUri);
        setShowPreview(true);
      }
    } catch (error) {
      console.error('Error capturing image:', error);
      Alert.alert('Error', 'Failed to capture image. Please try again.');
    } finally {
      setIsCapturing(false);
    }
  };

  const confirmImage = () => {
    if (capturedImage) {
      onImageCaptured(capturedImage);
      setCapturedImage(null);
      setShowPreview(false);
    }
  };

  const retakeImage = () => {
    setCapturedImage(null);
    setShowPreview(false);
    captureImage();
  };

  const cancelCapture = () => {
    setCapturedImage(null);
    setShowPreview(false);
  };

  return (
    <>
      <TouchableOpacity
        style={[
          styles.cameraButton,
          {
            width: sizeStyles.width,
            height: sizeStyles.height,
            opacity: disabled ? 0.5 : 1,
          },
          style,
        ]}
        onPress={captureImage}
        disabled={disabled || isCapturing}
        activeOpacity={0.7}
      >
        <Icon
          name={isCapturing ? 'camera-alt' : 'camera-alt'}
          size={sizeStyles.iconSize}
          color={disabled ? '#999' : '#FF6B35'}
        />
        {isCapturing && (
          <View style={styles.loadingOverlay}>
            <Text style={styles.loadingText}>Capturing...</Text>
          </View>
        )}
      </TouchableOpacity>

      {/* Image Preview Modal */}
      <Modal
        visible={showPreview}
        transparent={true}
        animationType="fade"
        onRequestClose={cancelCapture}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.previewContainer}>
            <Text style={styles.previewTitle}>Image Preview</Text>
            
            {capturedImage && (
              <Image source={{ uri: capturedImage }} style={styles.previewImage} />
            )}
            
            <View style={styles.previewButtons}>
              <TouchableOpacity
                style={[styles.previewButton, styles.retakeButton]}
                onPress={retakeImage}
              >
                <Icon name="refresh" size={20} color="#fff" />
                <Text style={styles.buttonText}>Retake</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[styles.previewButton, styles.confirmButton]}
                onPress={confirmImage}
              >
                <Icon name="check" size={20} color="#fff" />
                <Text style={styles.buttonText}>Use Photo</Text>
              </TouchableOpacity>
            </View>
            
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={cancelCapture}
            >
              <Icon name="close" size={24} color="#999" />
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  cameraButton: {
    backgroundColor: '#fff',
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    borderWidth: 2,
    borderColor: '#FF6B35',
    position: 'relative',
  },
  loadingOverlay: {
    position: 'absolute',
    top: -30,
    backgroundColor: '#333',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  loadingText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewContainer: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 20,
    margin: 20,
    maxWidth: '90%',
    maxHeight: '80%',
    alignItems: 'center',
  },
  previewTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
  },
  previewImage: {
    width: 300,
    height: 225,
    borderRadius: 8,
    marginBottom: 20,
  },
  previewButtons: {
    flexDirection: 'row',
    gap: 15,
  },
  previewButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 25,
    gap: 8,
  },
  retakeButton: {
    backgroundColor: '#FF9800',
  },
  confirmButton: {
    backgroundColor: '#4CAF50',
  },
  buttonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 14,
  },
  cancelButton: {
    position: 'absolute',
    top: 10,
    right: 10,
    padding: 5,
  },
});

export default CameraCapture;
