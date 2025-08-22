import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, ScrollView, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { getProfile } from '../store/slices/authSlice';

const TestSettingsScreen: React.FC = () => {
  console.log('🔧 [TEST_SETTINGS] TestSettingsScreen component rendered successfully!');
  
  const dispatch = useAppDispatch();
  const { user, loading } = useAppSelector((state) => state.auth);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Fetch profile on focus
  useFocusEffect(
    React.useCallback(() => {
      const fetchProfile = async () => {
        try {
          if (__DEV__) console.log('🔍 [FOCUS] TestSettings screen focused - fetching profile');
          setProfileError(null);
          await dispatch(getProfile()).unwrap();
          if (__DEV__) console.log('🔍 [TEST_SETTINGS] Profile fetched successfully');
        } catch (error: any) {
          const errorCode = error?.status || error?.code || 'unknown';
          if (__DEV__) console.error(`🔍 [TEST_SETTINGS] Profile fetch failed: ${errorCode}`, error);
          setProfileError(`Failed to load profile: ${errorCode}`);
        }
      };

      fetchProfile();
    }, [dispatch])
  );

  const handleTestButton = () => {
    Alert.alert("Test", "Settings screen is working!");
  };

  // Show loading if profile data is being fetched
  if (loading || !user) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>🔧 TEST SETTINGS</Text>
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="white" />
          <Text style={styles.loadingText}>Loading profile...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>🔧 TEST SETTINGS</Text>
      </View>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        {/* Profile Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>User Profile</Text>
          
          {profileError ? (
            <View style={styles.errorContainer}>
              <Text style={styles.errorText}>{profileError}</Text>
            </View>
          ) : (
            <View style={styles.profileCard}>
              <View style={styles.profileRow}>
                <Text style={styles.profileLabel}>Username:</Text>
                <Text style={styles.profileValue}>{user?.username || 'N/A'}</Text>
              </View>
              
              <View style={styles.profileRow}>
                <Text style={styles.profileLabel}>Email:</Text>
                <Text style={styles.profileValue}>{user?.email || 'N/A'}</Text>
              </View>
              
              <View style={styles.profileRow}>
                <Text style={styles.profileLabel}>Role:</Text>
                <Text style={styles.profileValue}>{user?.role || 'User'}</Text>
              </View>
              
              <View style={styles.profileRow}>
                <Text style={styles.profileLabel}>Status:</Text>
                <Text style={[styles.profileValue, { color: user?.is_active ? '#4CAF50' : '#F44336' }]}>
                  {user?.is_active ? 'Active' : 'Inactive'}
                </Text>
              </View>
            </View>
          )}
        </View>

        {/* Test Button */}
        <View style={styles.section}>
          <TouchableOpacity style={styles.testButton} onPress={handleTestButton}>
            <Text style={styles.buttonText}>Test Button</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#4CAF50',
  },
  header: {
    backgroundColor: '#2E7D32',
    paddingVertical: 20,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: 'white',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: 'white',
    marginTop: 15,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
  },
  section: {
    marginBottom: 25,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: 'white',
    marginBottom: 15,
  },
  errorContainer: {
    backgroundColor: '#FFEBEE',
    borderRadius: 8,
    padding: 15,
    borderWidth: 1,
    borderColor: '#F44336',
  },
  errorText: {
    fontSize: 14,
    color: '#F44336',
    textAlign: 'center',
  },
  profileCard: {
    backgroundColor: 'white',
    borderRadius: 8,
    padding: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  profileRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  profileLabel: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  profileValue: {
    fontSize: 14,
    color: '#333',
    fontWeight: '500',
  },
  testButton: {
    backgroundColor: '#2E7D32',
    paddingVertical: 15,
    paddingHorizontal: 30,
    borderRadius: 8,
  },
  buttonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
});

export default TestSettingsScreen;
