import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Image,
} from 'react-native';
import { Icon } from '@rneui/themed';
import * as ImagePicker from 'expo-image-picker';
import { horizontalScale, verticalScale, moderateScale } from '@/utils/scaleUtils';
import { PRIMARY_ORANGE, DARK_GRAY, MEDIUM_GRAY, WHITE, LIGHT_GRAY } from '@/constants/colors';

interface ReportDetailsModalProps {
  visible: boolean;
  onComplete: (
    addresses: number,
    articles: number,
    rfidPercentage: number,
    isCaptain?: boolean,
    productivityLevel?: 'high' | 'low',
    meetingsCount?: number,
    comments?: string,
    photoUri?: string,
    lqtPhotoUri?: string
  ) => void;
  onCancel: () => void;
}

const ReportDetailsModal: React.FC<ReportDetailsModalProps> = ({
  visible,
  onComplete,
  onCancel,
}) => {
  const [isCaptain, setIsCaptain] = useState<boolean | null>(null);
  const [addresses, setAddresses] = useState('');
  const [articles, setArticles] = useState('');
  const [rfidPercentage, setRfidPercentage] = useState('');
  const [productivityLevel, setProductivityLevel] = useState<'high' | 'low' | ''>('');
  const [meetingsCount, setMeetingsCount] = useState('');
  const [comments, setComments] = useState('');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [lqtPhotoUri, setLqtPhotoUri] = useState<string | null>(null);

  // Reset form when modal opens
  useEffect(() => {
    if (visible) {
      setIsCaptain(null);
      setAddresses('');
      setArticles('');
      setRfidPercentage('');
      setProductivityLevel('');
      setMeetingsCount('');
      setComments('');
      setPhotoUri(null);
      setLqtPhotoUri(null);
    }
  }, [visible]);

  const handleCameraCapture = async (forLqt: boolean = false) => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Camera permission is required to capture photos. Please enable camera access in your device settings.');
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 0.8,
        base64: false,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        if (forLqt) {
          setLqtPhotoUri(result.assets[0].uri);
        } else {
          setPhotoUri(result.assets[0].uri);
        }
      }
    } catch (error) {
      console.error('Error capturing photo:', error);
      Alert.alert('Camera Error', 'Failed to capture photo. Please try again.');
    }
  };

  const handleGalleryPick = async (forLqt: boolean = false) => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Gallery permission is required to select photos.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 0.8,
        base64: false,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        if (forLqt) {
          setLqtPhotoUri(result.assets[0].uri);
        } else {
          setPhotoUri(result.assets[0].uri);
        }
      }
    } catch (error) {
      console.error('Error picking image:', error);
      Alert.alert('Gallery Error', 'Failed to pick image. Please try again.');
    }
  };

  const validateAndSubmit = () => {
    // Validate captain selection
    if (isCaptain === null) {
      Alert.alert('Required Field', 'Please select if you are a captain or not.');
      return;
    }

    // Validate addresses
    const addressesNum = parseInt(addresses.trim(), 10);
    if (!addresses.trim() || isNaN(addressesNum) || addressesNum < 0) {
      Alert.alert('Invalid Input', 'Please enter a valid number of picking addresses (0 or greater).');
      return;
    }

    // Validate articles
    const articlesNum = parseInt(articles.trim(), 10);
    if (!articles.trim() || isNaN(articlesNum) || articlesNum < 0) {
      Alert.alert('Invalid Input', 'Please enter a valid number of articles picked (0 or greater).');
      return;
    }

    // Validate RFID percentage
    const rfidNum = parseFloat(rfidPercentage.trim());
    if (!rfidPercentage.trim() || isNaN(rfidNum) || rfidNum < 0 || rfidNum > 100) {
      Alert.alert('Invalid Input', 'Please enter a valid RFID percentage (0-100).');
      return;
    }

    // If captain, validate captain-specific fields
    if (isCaptain) {
      if (!productivityLevel) {
        Alert.alert('Required Field', 'Please select productivity level (High or Low).');
        return;
      }

      const meetingsNum = parseInt(meetingsCount.trim(), 10);
      if (!meetingsCount.trim() || isNaN(meetingsNum) || meetingsNum < 0) {
        Alert.alert('Invalid Input', 'Please enter a valid number of meetings (0 or greater).');
        return;
      }

      if (!photoUri) {
        Alert.alert('Required Field', 'Please capture a picture of the picking number. This is required for captains.');
        return;
      }

      if (!lqtPhotoUri) {
        Alert.alert('Required Field', 'Please capture a picture of LQT. This is required for captains.');
        return;
      }
    }

    // All validations passed, submit
    onComplete(
      addressesNum,
      articlesNum,
      rfidNum,
      isCaptain || undefined,
      isCaptain && productivityLevel ? (productivityLevel as 'high' | 'low') : undefined,
      isCaptain ? parseInt(meetingsCount.trim(), 10) : undefined,
      isCaptain ? comments.trim() : undefined,
      isCaptain && photoUri ? photoUri : undefined,
      isCaptain && lqtPhotoUri ? lqtPhotoUri : undefined
    );
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onCancel}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.overlay}
      >
        <View style={styles.overlay}>
          <View style={styles.modalContainer}>
            <View style={styles.header}>
              <Text style={styles.title}>📊 Report Details</Text>
              <TouchableOpacity onPress={onCancel} style={styles.closeButton}>
                <Icon name="close" type="ionicon" size={moderateScale(24)} color={DARK_GRAY} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.content} keyboardShouldPersistTaps="handled">
              <Text style={styles.description}>
                Please enter the logistics details for this report:
              </Text>

              {/* Captain Question */}
              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>Are you a captain? *</Text>
                <View style={styles.radioContainer}>
                  <TouchableOpacity
                    style={styles.radioOption}
                    onPress={() => setIsCaptain(true)}
                  >
                    <View style={styles.radioCircle}>
                      {isCaptain === true && <View style={styles.radioSelected} />}
                    </View>
                    <Text style={styles.radioLabel}>Yes</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.radioOption}
                    onPress={() => setIsCaptain(false)}
                  >
                    <View style={styles.radioCircle}>
                      {isCaptain === false && <View style={styles.radioSelected} />}
                    </View>
                    <Text style={styles.radioLabel}>No</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Picking Addresses Input */}
              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>Picking Addresses *</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="Enter number of addresses"
                  placeholderTextColor={MEDIUM_GRAY}
                  value={addresses}
                  onChangeText={setAddresses}
                  keyboardType="number-pad"
                  returnKeyType="next"
                />
              </View>

              {/* Articles Picked Input */}
              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>Articles Picked *</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="Enter number of articles"
                  placeholderTextColor={MEDIUM_GRAY}
                  value={articles}
                  onChangeText={setArticles}
                  keyboardType="number-pad"
                  returnKeyType="next"
                />
              </View>

              {/* RFID Percentage Input */}
              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>RFID Percentage *</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="Enter RFID percentage (0-100)"
                  placeholderTextColor={MEDIUM_GRAY}
                  value={rfidPercentage}
                  onChangeText={setRfidPercentage}
                  keyboardType="decimal-pad"
                  returnKeyType="done"
                />
                <Text style={styles.inputHint}>Enter a value between 0 and 100</Text>
              </View>

              {/* Captain-Specific Fields */}
              {isCaptain === true && (
                <>
                  {/* Productivity Level */}
                  <View style={styles.inputContainer}>
                    <Text style={styles.inputLabel}>Productivity Level *</Text>
                    <View style={styles.radioContainer}>
                      <TouchableOpacity
                        style={styles.radioOption}
                        onPress={() => setProductivityLevel('high')}
                      >
                        <View style={styles.radioCircle}>
                          {productivityLevel === 'high' && <View style={styles.radioSelected} />}
                        </View>
                        <Text style={styles.radioLabel}>High</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.radioOption}
                        onPress={() => setProductivityLevel('low')}
                      >
                        <View style={styles.radioCircle}>
                          {productivityLevel === 'low' && <View style={styles.radioSelected} />}
                        </View>
                        <Text style={styles.radioLabel}>Low</Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  {/* Meetings Count */}
                  <View style={styles.inputContainer}>
                    <Text style={styles.inputLabel}>Number of Meetings *</Text>
                    <TextInput
                      style={styles.textInput}
                      placeholder="Enter number of meetings conducted"
                      placeholderTextColor={MEDIUM_GRAY}
                      value={meetingsCount}
                      onChangeText={setMeetingsCount}
                      keyboardType="number-pad"
                      returnKeyType="next"
                    />
                  </View>

                  {/* Additional Comments */}
                  <View style={styles.inputContainer}>
                    <Text style={styles.inputLabel}>Additional Comments</Text>
                    <TextInput
                      style={[styles.textInput, styles.textArea]}
                      placeholder="Enter any additional comments (optional)"
                      placeholderTextColor={MEDIUM_GRAY}
                      value={comments}
                      onChangeText={setComments}
                      multiline
                      numberOfLines={4}
                      textAlignVertical="top"
                      returnKeyType="done"
                    />
                  </View>

                  {/* Photo Capture - Picking Number */}
                  <View style={styles.inputContainer}>
                    <Text style={styles.photoHeadingLabel}>📸 Picture of Picking Number *</Text>
                    <Text style={styles.inputHint}>Required for captains - to match with worker numbers later</Text>
                    
                    {photoUri ? (
                      <View style={styles.photoContainer}>
                        <Image source={{ uri: photoUri }} style={styles.photoPreview} />
                        <TouchableOpacity
                          style={styles.removePhotoButton}
                          onPress={() => setPhotoUri(null)}
                        >
                          <Icon name="close" type="ionicon" size={moderateScale(20)} color={WHITE} />
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <View style={styles.photoButtonsContainer}>
                        <TouchableOpacity
                          style={styles.photoButton}
                          onPress={() => handleCameraCapture(false)}
                        >
                          <Icon name="camera" type="ionicon" size={moderateScale(24)} color={PRIMARY_ORANGE} />
                          <Text style={styles.photoButtonText}>Camera</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.photoButton}
                          onPress={() => handleGalleryPick(false)}
                        >
                          <Icon name="image" type="ionicon" size={moderateScale(24)} color={PRIMARY_ORANGE} />
                          <Text style={styles.photoButtonText}>Gallery</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>

                  {/* Photo Capture - LQT */}
                  <View style={styles.inputContainer}>
                    <Text style={styles.photoHeadingLabel}>📸 Picture of LQT *</Text>
                    <Text style={styles.inputHint}>Required for captains</Text>
                    
                    {lqtPhotoUri ? (
                      <View style={styles.photoContainer}>
                        <Image source={{ uri: lqtPhotoUri }} style={styles.photoPreview} />
                        <TouchableOpacity
                          style={styles.removePhotoButton}
                          onPress={() => setLqtPhotoUri(null)}
                        >
                          <Icon name="close" type="ionicon" size={moderateScale(20)} color={WHITE} />
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <View style={styles.photoButtonsContainer}>
                        <TouchableOpacity
                          style={styles.photoButton}
                          onPress={() => handleCameraCapture(true)}
                        >
                          <Icon name="camera" type="ionicon" size={moderateScale(24)} color={PRIMARY_ORANGE} />
                          <Text style={styles.photoButtonText}>Camera</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.photoButton}
                          onPress={() => handleGalleryPick(true)}
                        >
                          <Icon name="image" type="ionicon" size={moderateScale(24)} color={PRIMARY_ORANGE} />
                          <Text style={styles.photoButtonText}>Gallery</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                </>
              )}
            </ScrollView>

            {/* Action Buttons */}
            <View style={styles.buttonContainer}>
              <TouchableOpacity
                style={[styles.button, styles.cancelButton]}
                onPress={onCancel}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.button, styles.submitButton]}
                onPress={validateAndSubmit}
              >
                <Text style={styles.submitButtonText}>Generate PDF</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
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
    width: '90%',
    maxWidth: 400,
    backgroundColor: WHITE,
    borderRadius: 16,
    maxHeight: '80%',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: horizontalScale(20),
    borderBottomWidth: 1,
    borderBottomColor: LIGHT_GRAY,
  },
  title: {
    fontSize: moderateScale(20),
    fontWeight: 'bold',
    color: DARK_GRAY,
  },
  closeButton: {
    padding: horizontalScale(4),
  },
  content: {
    padding: horizontalScale(20),
  },
  description: {
    fontSize: moderateScale(14),
    color: MEDIUM_GRAY,
    marginBottom: verticalScale(20),
    lineHeight: 20,
  },
  inputContainer: {
    marginBottom: verticalScale(20),
  },
  inputLabel: {
    fontSize: moderateScale(14),
    fontWeight: '600',
    color: DARK_GRAY,
    marginBottom: verticalScale(8),
  },
  photoHeadingLabel: {
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    color: DARK_GRAY,
    marginBottom: verticalScale(8),
  },
  textInput: {
    borderWidth: 1,
    borderColor: LIGHT_GRAY,
    borderRadius: 8,
    padding: horizontalScale(12),
    fontSize: moderateScale(16),
    color: DARK_GRAY,
    backgroundColor: WHITE,
  },
  inputHint: {
    fontSize: moderateScale(12),
    color: MEDIUM_GRAY,
    marginTop: verticalScale(4),
  },
  buttonContainer: {
    flexDirection: 'row',
    padding: horizontalScale(20),
    borderTopWidth: 1,
    borderTopColor: LIGHT_GRAY,
    gap: horizontalScale(12),
  },
  button: {
    flex: 1,
    paddingVertical: verticalScale(12),
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButton: {
    backgroundColor: LIGHT_GRAY,
  },
  cancelButtonText: {
    fontSize: moderateScale(16),
    fontWeight: '600',
    color: DARK_GRAY,
  },
  submitButton: {
    backgroundColor: PRIMARY_ORANGE,
  },
  submitButtonText: {
    fontSize: moderateScale(16),
    fontWeight: '600',
    color: WHITE,
  },
  radioContainer: {
    flexDirection: 'row',
    gap: horizontalScale(20),
  },
  radioOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: horizontalScale(8),
  },
  radioCircle: {
    width: moderateScale(20),
    height: moderateScale(20),
    borderRadius: moderateScale(10),
    borderWidth: 2,
    borderColor: PRIMARY_ORANGE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: {
    width: moderateScale(12),
    height: moderateScale(12),
    borderRadius: moderateScale(6),
    backgroundColor: PRIMARY_ORANGE,
  },
  radioLabel: {
    fontSize: moderateScale(16),
    color: DARK_GRAY,
  },
  textArea: {
    minHeight: verticalScale(100),
    paddingTop: verticalScale(12),
  },
  photoContainer: {
    position: 'relative',
    marginTop: verticalScale(8),
  },
  photoPreview: {
    width: '100%',
    height: verticalScale(200),
    borderRadius: 8,
    resizeMode: 'cover',
  },
  removePhotoButton: {
    position: 'absolute',
    top: verticalScale(8),
    right: horizontalScale(8),
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    borderRadius: moderateScale(15),
    width: moderateScale(30),
    height: moderateScale(30),
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoButtonsContainer: {
    flexDirection: 'row',
    gap: horizontalScale(12),
    marginTop: verticalScale(8),
  },
  photoButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: horizontalScale(8),
    padding: verticalScale(12),
    borderWidth: 2,
    borderColor: PRIMARY_ORANGE,
    borderRadius: 8,
    backgroundColor: WHITE,
  },
  photoButtonText: {
    fontSize: moderateScale(14),
    fontWeight: '600',
    color: PRIMARY_ORANGE,
  },
});

export default ReportDetailsModal;
