import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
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
import AdminTabNavigation, { AdminTab } from '@/components/AdminTabNavigation';
import ActivityManagementTab from '@/screens/admin/tabs/ActivityManagementTab';
import UserManagementTab from '@/screens/admin/tabs/UserManagementTab';
import PictureGalleryTab from '@/screens/admin/tabs/PictureGalleryTab';
import PDFReportsTab from '@/screens/admin/tabs/PDFReportsTab';
import MonitoringTab from '@/screens/admin/tabs/MonitoringTab';

interface AdminDashboardProps {
  navigation: any;
}

const AdminDashboard: React.FC<AdminDashboardProps> = ({ navigation }) => {
  const [activeTab, setActiveTab] = useState('activities');
  const [isSaving, setIsSaving] = useState(false);

  // Define admin tabs
  const adminTabs: AdminTab[] = [
    {
      id: 'activities',
      label: 'Activities',
      icon: 'list',
      component: ActivityManagementTab,
    },
    {
      id: 'users',
      label: 'Users',
      icon: 'people',
      component: UserManagementTab,
    },
    {
      id: 'notices',
      label: 'Notices',
      icon: 'notifications',
      component: PictureGalleryTab,
    },
    {
      id: 'reports',
      label: 'PDFs',
      icon: 'description',
      component: PDFReportsTab,
    },
  ];

  const currentTab = adminTabs.find(tab => tab.id === activeTab);
  const CurrentTabComponent = currentTab?.component || ActivityManagementTab;

  const handleTabChange = (tabId: string) => {
    setActiveTab(tabId);
  };

  const handleSaveAndLogout = async () => {
    setIsSaving(true);
    try {
      // All changes are already saved when created/updated in individual tabs
      // This is just a confirmation step
      Alert.alert(
        'Save & Logout',
        'All changes have been saved. Do you want to logout?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Logout',
            onPress: () => {
              setIsSaving(false);
              navigation.navigate('Auth');
            },
          },
        ]
      );
    } finally {
      setIsSaving(false);
    }
  };


  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Icon name="arrow-back" size={24} color={WHITE} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Admin Dashboard</Text>
        <TouchableOpacity
          style={styles.logoutButton}
          onPress={handleSaveAndLogout}
          disabled={isSaving}
        >
          {isSaving ? (
            <ActivityIndicator size="small" color={WHITE} />
          ) : (
            <Icon name="logout" size={24} color={WHITE} />
          )}
        </TouchableOpacity>
      </View>

      {/* Tab Navigation */}
      <AdminTabNavigation
        tabs={adminTabs}
        activeTab={activeTab}
        onTabChange={handleTabChange}
      />

      {/* Tab Content */}
      <CurrentTabComponent navigation={navigation} />

        {/* Save & Logout Button */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.saveLogoutButton, isSaving && styles.saveLogoutButtonDisabled]}
          onPress={handleSaveAndLogout}
          disabled={isSaving}
        >
          <Icon name="save-alt" size={20} color={WHITE} />
          <Text style={styles.saveLogoutButtonText}>
            {isSaving ? 'Saving...' : 'Save & Logout'}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: DARK_GRAY,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: horizontalScale(20),
    paddingVertical: verticalScale(16),
    backgroundColor: DARK_GRAY,
  },
  backButton: {
    padding: moderateScale(8),
  },
  headerTitle: {
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    color: WHITE,
  },
  logoutButton: {
    padding: moderateScale(8),
  },
  footer: {
    paddingHorizontal: horizontalScale(20),
    paddingVertical: verticalScale(16),
    backgroundColor: DARK_GRAY,
    borderTopWidth: 1,
    borderTopColor: MEDIUM_GRAY,
  },
  saveLogoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4CAF50',
    borderRadius: moderateScale(12),
    paddingVertical: verticalScale(16),
  },
  saveLogoutButtonDisabled: {
    backgroundColor: MEDIUM_GRAY,
  },
  saveLogoutButtonText: {
    color: WHITE,
    fontSize: moderateScale(16),
    fontWeight: 'bold',
    marginLeft: horizontalScale(8),
  },
});

export default AdminDashboard;
