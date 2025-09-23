import React, { useState } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { Icon } from '@rneui/themed';
import DevReportModal from './DevReportModal';
import NetworkTest from './NetworkTest';
import ActivitySwitchingTest from './ActivitySwitchingTest';
import {
  PRIMARY_ORANGE,
  WHITE,
} from '@/constants/colors';
import { horizontalScale, verticalScale, moderateScale } from '@/utils/scaleUtils';

interface DevFABProps {
  screenName: string;
}

const DevFAB: React.FC<DevFABProps> = ({ screenName }) => {
  const [modalVisible, setModalVisible] = useState(false);
  const [networkTestVisible, setNetworkTestVisible] = useState(false);
  const [activityTestVisible, setActivityTestVisible] = useState(false);

  if (!__DEV__) return null;

  return (
    <>
      <TouchableOpacity
        style={styles.fab}
        onPress={() => setModalVisible(true)}
        activeOpacity={0.8}
      >
        <Icon
          name="bug-outline"
          type="ionicon"
          size={moderateScale(20)}
          color={WHITE}
        />
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.fab, { bottom: verticalScale(160) }]}
        onPress={() => setNetworkTestVisible(true)}
        activeOpacity={0.8}
      >
        <Icon
          name="wifi"
          type="ionicon"
          size={moderateScale(20)}
          color={WHITE}
        />
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.fab, { bottom: verticalScale(220) }]}
        onPress={() => setActivityTestVisible(true)}
        activeOpacity={0.8}
      >
        <Icon
          name="swap-horizontal"
          type="ionicon"
          size={moderateScale(20)}
          color={WHITE}
        />
      </TouchableOpacity>

      <DevReportModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        screenName={screenName}
      />

      {networkTestVisible && (
        <NetworkTest onClose={() => setNetworkTestVisible(false)} />
      )}

      {activityTestVisible && (
        <ActivitySwitchingTest onTestComplete={() => setActivityTestVisible(false)} />
      )}
    </>
  );
};

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    bottom: verticalScale(100), // Above bottom tabs
    right: horizontalScale(20),
    width: horizontalScale(50),
    height: verticalScale(50),
    borderRadius: moderateScale(25),
    backgroundColor: PRIMARY_ORANGE,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
});

export default DevFAB;

