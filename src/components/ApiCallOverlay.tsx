import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { Icon } from '@rneui/themed';
import { PRIMARY_ORANGE, WHITE, DARK_GRAY, MEDIUM_GRAY } from '@/constants/colors';
import { horizontalScale, verticalScale, moderateScale } from '@/utils/scaleUtils';

interface ApiCall {
  method: string;
  url: string;
  status: number;
  timestamp: number;
}

interface ApiCallOverlayProps {
  apiCalls: ApiCall[];
}

const ApiCallOverlay: React.FC<ApiCallOverlayProps> = ({ apiCalls }) => {
  const [isVisible, setIsVisible] = useState(false);

  if (!__DEV__ || apiCalls.length === 0) {
    return null;
  }

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString();
  };

  const getStatusColor = (status: number) => {
    if (status >= 200 && status < 300) return '#4CAF50';
    if (status >= 400 && status < 500) return '#FF9800';
    if (status >= 500) return '#F44336';
    return MEDIUM_GRAY;
  };

  return (
    <>
      {/* Toggle Button */}
      <TouchableOpacity
        style={styles.toggleButton}
        onPress={() => setIsVisible(!isVisible)}
      >
        <Icon name="code" type="ionicon" size={16} color={WHITE} />
        <Text style={styles.toggleText}>API</Text>
      </TouchableOpacity>

      {/* Overlay */}
      {isVisible && (
        <View style={styles.overlay}>
          <View style={styles.header}>
            <Text style={styles.title}>API Calls (Last 5)</Text>
            <TouchableOpacity onPress={() => setIsVisible(false)}>
              <Icon name="close" type="ionicon" size={20} color={DARK_GRAY} />
            </TouchableOpacity>
          </View>
          <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
            {apiCalls.map((call, index) => (
              <View key={index} style={styles.callItem}>
                <View style={styles.callHeader}>
                  <Text style={[styles.method, { color: getStatusColor(call.status) }]}>
                    {call.method}
                  </Text>
                  <Text style={styles.status}>{call.status}</Text>
                  <Text style={styles.time}>{formatTime(call.timestamp)}</Text>
                </View>
                <Text style={styles.url} numberOfLines={2}>
                  {call.url}
                </Text>
              </View>
            ))}
          </ScrollView>
        </View>
      )}
    </>
  );
};

const styles = StyleSheet.create({
  toggleButton: {
    position: 'absolute',
    top: 100,
    right: 20,
    backgroundColor: PRIMARY_ORANGE,
    borderRadius: moderateScale(20),
    paddingHorizontal: horizontalScale(12),
    paddingVertical: verticalScale(8),
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 1000,
  },
  toggleText: {
    color: WHITE,
    fontSize: moderateScale(12),
    fontWeight: 'bold',
    marginLeft: horizontalScale(4),
  },
  overlay: {
    position: 'absolute',
    top: 150,
    right: 20,
    width: horizontalScale(300),
    maxHeight: verticalScale(400),
    backgroundColor: WHITE,
    borderRadius: moderateScale(8),
    borderWidth: 1,
    borderColor: MEDIUM_GRAY,
    zIndex: 1001,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: horizontalScale(12),
    borderBottomWidth: 1,
    borderBottomColor: MEDIUM_GRAY,
  },
  title: {
    fontSize: moderateScale(14),
    fontWeight: 'bold',
    color: DARK_GRAY,
  },
  content: {
    maxHeight: verticalScale(300),
  },
  callItem: {
    padding: horizontalScale(12),
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  callHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: verticalScale(4),
  },
  method: {
    fontSize: moderateScale(12),
    fontWeight: 'bold',
    marginRight: horizontalScale(8),
  },
  status: {
    fontSize: moderateScale(12),
    color: DARK_GRAY,
    marginRight: horizontalScale(8),
  },
  time: {
    fontSize: moderateScale(10),
    color: MEDIUM_GRAY,
    marginLeft: 'auto',
  },
  url: {
    fontSize: moderateScale(11),
    color: DARK_GRAY,
    fontFamily: 'monospace',
  },
});

export default ApiCallOverlay;



