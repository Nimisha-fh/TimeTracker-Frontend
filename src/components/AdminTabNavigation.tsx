import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { Icon } from '@rneui/themed';
import { horizontalScale, verticalScale, moderateScale } from '@/utils/scaleUtils';
import {
  PRIMARY_ORANGE,
  DARK_GRAY,
  MEDIUM_GRAY,
  LIGHT_GRAY,
  WHITE,
  BLACK,
} from '@/constants/colors';

export interface AdminTab {
  id: string;
  label: string;
  icon: string;
  component: React.ComponentType<any>;
}

interface AdminTabNavigationProps {
  tabs: AdminTab[];
  activeTab: string;
  onTabChange: (tabId: string) => void;
}

const AdminTabNavigation: React.FC<AdminTabNavigationProps> = ({
  tabs,
  activeTab,
  onTabChange,
}) => {
  console.log('AdminTabNavigation rendering with tabs:', tabs.length, tabs.map(t => t.id));
  
  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {tabs.map((tab) => {
          console.log('Rendering tab:', tab.id, tab.label);
          return (
            <TouchableOpacity
              key={tab.id}
              style={[
                styles.tab,
                activeTab === tab.id && styles.activeTab,
              ]}
              onPress={() => onTabChange(tab.id)}
              activeOpacity={0.7}
            >
            <Icon
              name={tab.icon}
              size={moderateScale(18)}
              color={activeTab === tab.id ? WHITE : MEDIUM_GRAY}
              style={styles.tabIcon}
            />
            <Text
              style={[
                styles.tabText,
                activeTab === tab.id && styles.activeTabText,
              ]}
              numberOfLines={1}
            >
              {tab.label}
            </Text>
          </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: DARK_GRAY,
    borderBottomWidth: 1,
    borderBottomColor: MEDIUM_GRAY,
  },
  scrollContent: {
    paddingHorizontal: horizontalScale(8),
    paddingVertical: verticalScale(8),
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: horizontalScale(8),
    paddingVertical: verticalScale(6),
    marginRight: horizontalScale(6),
    borderRadius: moderateScale(6),
    backgroundColor: 'transparent',
    minWidth: horizontalScale(70),
    justifyContent: 'center',
  },
  activeTab: {
    backgroundColor: PRIMARY_ORANGE,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  tabIcon: {
    marginRight: horizontalScale(8),
  },
  tabText: {
    fontSize: moderateScale(11),
    fontWeight: '600',
    color: MEDIUM_GRAY,
    textAlign: 'center',
  },
  activeTabText: {
    color: WHITE,
    fontWeight: 'bold',
  },
});

export default AdminTabNavigation;
