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
} from 'react-native';
import { Icon } from '@rneui/themed';
import { horizontalScale, verticalScale, moderateScale } from '@/utils/scaleUtils';
import { PRIMARY_ORANGE, DARK_GRAY, MEDIUM_GRAY, WHITE, LIGHT_GRAY } from '@/constants/colors';

interface ReportDetailsModalProps {
  visible: boolean;
  onComplete: (addresses: number, articles: number, rfidPercentage: number) => void;
  onCancel: () => void;
}

const ReportDetailsModal: React.FC<ReportDetailsModalProps> = ({
  visible,
  onComplete,
  onCancel,
}) => {
  const [addresses, setAddresses] = useState('');
  const [articles, setArticles] = useState('');
  const [rfidPercentage, setRfidPercentage] = useState('');

  // Reset form when modal opens
  useEffect(() => {
    if (visible) {
      setAddresses('');
      setArticles('');
      setRfidPercentage('');
    }
  }, [visible]);

  const validateAndSubmit = () => {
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

    // All validations passed, submit
    onComplete(addressesNum, articlesNum, rfidNum);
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
});

export default ReportDetailsModal;
