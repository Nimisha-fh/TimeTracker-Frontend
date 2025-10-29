import React from 'react';
import { View, Text, TouchableOpacity, Alert } from 'react-native';
// Backend upload disabled - Reports service not needed
// import { reportsService } from '../services/Reports';

export const PDFUploadTest: React.FC = () => {
  const testPDFUpload = async () => {
    try {
      // Backend upload disabled - Reports service not needed
      // const result = await reportsService.getPDFReports();
      
      // if (result.success) {
      //   Alert.alert('Success', `Found ${result.data?.files.length || 0} PDF reports`);
      // } else {
      //   Alert.alert('Error', result.error || 'Failed to fetch PDF reports');
      // }
      Alert.alert('Info', 'PDF upload service disabled');
    } catch (error) {
      Alert.alert('Error', 'Test failed');
    }
  };

  return (
    <View style={{ padding: 20 }}>
      <TouchableOpacity onPress={testPDFUpload}>
        <Text>Test PDF Upload Service</Text>
      </TouchableOpacity>
    </View>
  );
};

