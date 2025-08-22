import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  Clipboard,
} from 'react-native';
import { Icon } from '@rneui/themed';
import { devReport } from '@/utils/devReport';
import {
  PRIMARY_ORANGE,
  DARK_GRAY,
  MEDIUM_GRAY,
  LIGHT_GRAY,
  WHITE,
  BLACK,
} from '@/constants/colors';
import { horizontalScale, verticalScale, moderateScale } from '@/utils/scaleUtils';

interface DevReportModalProps {
  visible: boolean;
  onClose: () => void;
  screenName: string;
}

const DevReportModal: React.FC<DevReportModalProps> = ({
  visible,
  onClose,
  screenName,
}) => {
  const [reportType, setReportType] = useState<'screen' | 'full'>('screen');

  const copyToClipboard = async () => {
    try {
      const report = reportType === 'screen' 
        ? devReport.generateScreenReport(screenName)
        : devReport.generateFullReport();
      
      await Clipboard.setString(report);
      Alert.alert('Copied!', 'Report copied to clipboard');
    } catch (error) {
      Alert.alert('Error', 'Failed to copy to clipboard');
    }
  };

  const clearActions = () => {
    devReport.clearActions();
    Alert.alert('Cleared!', 'All actions cleared');
  };

  const getReportText = () => {
    return reportType === 'screen' 
      ? devReport.generateScreenReport(screenName)
      : devReport.generateFullReport();
  };

  if (!__DEV__) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Dev Report</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Icon name="close" type="ionicon" size={24} color={WHITE} />
          </TouchableOpacity>
        </View>

        {/* Report Type Toggle */}
        <View style={styles.toggleContainer}>
          <TouchableOpacity
            style={[
              styles.toggleButton,
              reportType === 'screen' && styles.toggleButtonActive
            ]}
            onPress={() => setReportType('screen')}
          >
            <Text style={[
              styles.toggleButtonText,
              reportType === 'screen' && styles.toggleButtonTextActive
            ]}>
              Screen Report
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.toggleButton,
              reportType === 'full' && styles.toggleButtonActive
            ]}
            onPress={() => setReportType('full')}
          >
            <Text style={[
              styles.toggleButtonText,
              reportType === 'full' && styles.toggleButtonTextActive
            ]}>
              Full Report
            </Text>
          </TouchableOpacity>
        </View>

        {/* Actions */}
        <View style={styles.actionsContainer}>
          <TouchableOpacity style={styles.actionButton} onPress={copyToClipboard}>
            <Icon name="copy-outline" type="ionicon" size={16} color={WHITE} />
            <Text style={styles.actionButtonText}>Copy Report</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.actionButton, styles.clearButton]} onPress={clearActions}>
            <Icon name="trash-outline" type="ionicon" size={16} color={WHITE} />
            <Text style={styles.actionButtonText}>Clear Actions</Text>
          </TouchableOpacity>
        </View>

        {/* Report Content */}
        <ScrollView style={styles.reportContainer} showsVerticalScrollIndicator={false}>
          <Text style={styles.reportText}>{getReportText()}</Text>
        </ScrollView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: WHITE,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: PRIMARY_ORANGE,
    paddingHorizontal: horizontalScale(20),
    paddingVertical: verticalScale(15),
    paddingTop: verticalScale(50), // Account for status bar
  },
  headerTitle: {
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    color: WHITE,
  },
  closeButton: {
    padding: horizontalScale(5),
  },
  toggleContainer: {
    flexDirection: 'row',
    backgroundColor: LIGHT_GRAY,
    margin: horizontalScale(20),
    borderRadius: moderateScale(8),
    padding: horizontalScale(4),
  },
  toggleButton: {
    flex: 1,
    paddingVertical: verticalScale(10),
    alignItems: 'center',
    borderRadius: moderateScale(6),
  },
  toggleButtonActive: {
    backgroundColor: WHITE,
  },
  toggleButtonText: {
    fontSize: moderateScale(14),
    color: MEDIUM_GRAY,
    fontWeight: '500',
  },
  toggleButtonTextActive: {
    color: PRIMARY_ORANGE,
    fontWeight: '600',
  },
  actionsContainer: {
    flexDirection: 'row',
    paddingHorizontal: horizontalScale(20),
    marginBottom: verticalScale(15),
    gap: horizontalScale(10),
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: PRIMARY_ORANGE,
    paddingHorizontal: horizontalScale(15),
    paddingVertical: verticalScale(8),
    borderRadius: moderateScale(6),
    gap: horizontalScale(5),
  },
  clearButton: {
    backgroundColor: '#F44336',
  },
  actionButtonText: {
    color: WHITE,
    fontSize: moderateScale(12),
    fontWeight: '600',
  },
  reportContainer: {
    flex: 1,
    paddingHorizontal: horizontalScale(20),
  },
  reportText: {
    fontSize: moderateScale(12),
    fontFamily: 'monospace',
    color: BLACK,
    lineHeight: moderateScale(18),
  },
});

export default DevReportModal;

