import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { logout, getProfile } from '../store/slices/authSlice';
import { getCurrentWorkday } from '../store/slices/workdaySlice';
import { clearSession, hardRefresh } from '../utils/sessionUtils';
import { Icon } from '@rneui/themed';
import { PRIMARY_ORANGE, DARK_GRAY, MEDIUM_GRAY, LIGHT_GRAY, WHITE } from '../constants/colors';

const SettingsScreen: React.FC = () => {
  console.log('🔧 [SETTINGS] SettingsScreen component rendered successfully!');
  
  const dispatch = useAppDispatch();
  const { user, loading } = useAppSelector((state) => state.auth);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Fetch profile on focus
  useFocusEffect(
    React.useCallback(() => {
      const fetchProfile = async () => {
        try {
          if (__DEV__) console.log('🔍 [FOCUS] Settings screen focused - fetching profile');
          setProfileError(null);
          await dispatch(getProfile()).unwrap();
          if (__DEV__) console.log('🔍 [SETTINGS] Profile fetched successfully');
        } catch (error: any) {
          const errorCode = error?.status || error?.code || 'unknown';
          if (__DEV__) console.error(`🔍 [SETTINGS] Profile fetch failed: ${errorCode}`, error);
          setProfileError(`Failed to load profile: ${errorCode}`);
        }
      };

      fetchProfile();
    }, [dispatch])
  );

  // Refresh app functionality
  const handleRefreshApp = async () => {
    if (__DEV__) console.log('🔍 [SETTINGS] refresh clicked');

    try {
      setRefreshing(true);
      setProfileError(null);
      
      // Use existing hard refresh util
      await hardRefresh();
      
      // Re-fetch profile and workday data
      await dispatch(getProfile()).unwrap();
      await dispatch(getCurrentWorkday()).unwrap();
      
      if (__DEV__) console.log('🔍 [SETTINGS] refresh completed successfully');
      Alert.alert("Success", "App data refreshed successfully!");
    } catch (error: any) {
      const errorCode = error?.status || error?.code || 'unknown';
      if (__DEV__) console.error('🔍 [SETTINGS] refresh error:', errorCode);
      Alert.alert("Error", "Failed to refresh app data. Please try again.");
    } finally {
      setRefreshing(false);
    }
  };

  // Logout functionality
  const handleLogout = async () => {
    if (__DEV__) console.log('🔍 [SETTINGS] logout clicked');

    Alert.alert("Logout", "Are you sure you want to log out?", [
      {
        text: "Cancel",
        style: "cancel",
      },
      {
        text: "Logout",
        style: "destructive",
        onPress: async () => {
          try {
            // Use existing logout util
            await clearSession();
            
            // Navigation reset → Login screen
            dispatch(logout());
            
            if (__DEV__) console.log('🔍 [SETTINGS] Logout completed, navigating to Login screen');
          } catch (error) {
            if (__DEV__) console.error('🔍 [SETTINGS] Logout error:', error);
            Alert.alert("Error", "Failed to logout. Please try again.");
          }
        },
      },
    ]);
  };

  // Show loading if profile data is being fetched
  if (loading || !user) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Icon name="settings" type="ionicon" size={24} color={WHITE} />
          <Text style={styles.headerTitle}>Settings</Text>
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={PRIMARY_ORANGE} />
          <Text style={styles.loadingText}>Loading settings...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Icon name="settings" type="ionicon" size={24} color={WHITE} />
        <Text style={styles.headerTitle}>Settings</Text>
      </View>
      
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        {/* Profile Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Icon name="person" type="ionicon" size={20} color={PRIMARY_ORANGE} />
            <Text style={styles.sectionTitle}>User Profile</Text>
          </View>
          
          {profileError ? (
            <View style={styles.errorContainer}>
              <Icon name="alert-circle" type="ionicon" size={20} color="#F44336" />
              <Text style={styles.errorText}>{profileError}</Text>
            </View>
          ) : (
            <View style={styles.profileCard}>
              <View style={styles.profileRow}>
                <View style={styles.profileLabelContainer}>
                  <Icon name="person-outline" type="ionicon" size={16} color={MEDIUM_GRAY} />
                  <Text style={styles.profileLabel}>Username</Text>
                </View>
                <Text style={styles.profileValue}>{user?.username || 'N/A'}</Text>
              </View>
              
              <View style={styles.profileRow}>
                <View style={styles.profileLabelContainer}>
                  <Icon name="mail-outline" type="ionicon" size={16} color={MEDIUM_GRAY} />
                  <Text style={styles.profileLabel}>Email</Text>
                </View>
                <Text style={styles.profileValue}>{user?.email || 'N/A'}</Text>
              </View>
              
              <View style={styles.profileRow}>
                <View style={styles.profileLabelContainer}>
                  <Icon name="shield-outline" type="ionicon" size={16} color={MEDIUM_GRAY} />
                  <Text style={styles.profileLabel}>Role</Text>
                </View>
                <Text style={styles.profileValue}>{user?.role || 'User'}</Text>
              </View>
              
              <View style={styles.profileRow}>
                <View style={styles.profileLabelContainer}>
                  <Icon name="checkmark-circle-outline" type="ionicon" size={16} color={MEDIUM_GRAY} />
                  <Text style={styles.profileLabel}>Status</Text>
                </View>
                <View style={styles.statusContainer}>
                  <Icon 
                    name={user?.is_active ? "checkmark-circle" : "close-circle"} 
                    type="ionicon" 
                    size={16} 
                    color={user?.is_active ? '#4CAF50' : '#F44336'} 
                  />
                  <Text style={[styles.profileValue, { color: user?.is_active ? '#4CAF50' : '#F44336' }]}>
                    {user?.is_active ? 'Active' : 'Inactive'}
                  </Text>
                </View>
              </View>
            </View>
          )}
        </View>

        {/* Action Buttons */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Icon name="construct" type="ionicon" size={20} color={PRIMARY_ORANGE} />
            <Text style={styles.sectionTitle}>Actions</Text>
          </View>
          
          <TouchableOpacity 
            style={[styles.actionButton, styles.refreshButton, refreshing && styles.disabledButton]} 
            onPress={handleRefreshApp}
            disabled={refreshing}
          >
            {refreshing ? (
              <View style={styles.buttonContent}>
                <ActivityIndicator size="small" color={WHITE} />
                <Text style={styles.buttonText}>Refreshing...</Text>
              </View>
            ) : (
              <View style={styles.buttonContent}>
                <Icon name="refresh" type="ionicon" size={20} color={WHITE} />
                <Text style={styles.buttonText}>Refresh App</Text>
              </View>
            )}
          </TouchableOpacity>
          
          <TouchableOpacity style={[styles.actionButton, styles.logoutButton]} onPress={handleLogout}>
            <View style={styles.buttonContent}>
              <Icon name="log-out-outline" type="ionicon" size={20} color={WHITE} />
              <Text style={styles.buttonText}>Log out</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* App Info */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Icon name="information-circle" type="ionicon" size={20} color={PRIMARY_ORANGE} />
            <Text style={styles.sectionTitle}>App Information</Text>
          </View>
          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <Icon name="time-outline" type="ionicon" size={16} color={MEDIUM_GRAY} />
              <Text style={styles.infoText}>TimeTracker App</Text>
            </View>
            <View style={styles.infoRow}>
              <Icon name="code-outline" type="ionicon" size={16} color={MEDIUM_GRAY} />
              <Text style={styles.infoText}>Version 1.0.0</Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  header: {
    backgroundColor: PRIMARY_ORANGE,
    paddingVertical: 15,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: WHITE,
    marginLeft: 10,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: MEDIUM_GRAY,
    marginTop: 15,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
  },
  section: {
    marginBottom: 30,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: DARK_GRAY,
    marginLeft: 10,
  },
  profileCard: {
    backgroundColor: WHITE,
    borderRadius: 12,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  profileRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: LIGHT_GRAY,
  },
  profileLabelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  profileLabel: {
    fontSize: 14,
    color: MEDIUM_GRAY,
    fontWeight: '500',
    marginLeft: 8,
  },
  profileValue: {
    fontSize: 14,
    color: DARK_GRAY,
    fontWeight: '600',
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  errorContainer: {
    backgroundColor: '#FFEBEE',
    borderRadius: 12,
    padding: 20,
    borderWidth: 1,
    borderColor: '#F44336',
    flexDirection: 'row',
    alignItems: 'center',
  },
  errorText: {
    fontSize: 14,
    color: '#F44336',
    marginLeft: 10,
    flex: 1,
  },
  actionButton: {
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 20,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  refreshButton: {
    backgroundColor: '#2196F3',
  },
  logoutButton: {
    backgroundColor: '#F44336',
  },
  disabledButton: {
    backgroundColor: MEDIUM_GRAY,
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    color: WHITE,
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 10,
  },
  infoCard: {
    backgroundColor: WHITE,
    borderRadius: 12,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  infoText: {
    fontSize: 14,
    color: MEDIUM_GRAY,
    marginLeft: 10,
  },
});

export default SettingsScreen;
