import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, ScrollView, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { getProfile, logout } from '@/store/slices/authSlice';
import { clearSession, hardRefresh } from '@/utils/sessionUtils';
import { fetchMaps } from '@/store/slices/indoorNavigationSlice';
import { PRIMARY_ORANGE, DARK_GRAY, MEDIUM_GRAY, WHITE, LIGHT_GRAY } from '@/constants/colors';
import { horizontalScale, verticalScale, moderateScale } from '@/utils/scaleUtils';

const SimpleTestScreen: React.FC = () => {
  console.log('🔧 [SIMPLE_TEST] SimpleTestScreen component rendered successfully!');
  
  const dispatch = useAppDispatch();
  const navigation = useNavigation<any>();
  const { user, loading } = useAppSelector((state) => state.auth);
  const { availableMaps } = useAppSelector((state) => state.indoorNavigation);



  const handleLogout = async () => {
    try {
      console.log('🔍 [SIMPLE_TEST] Starting logout process...');
      
      // Call centralized logout utility
      await clearSession();
      
      // Dispatch logout action to clear Redux state
      await dispatch(logout());
      
      console.log('🔍 [SIMPLE_TEST] Logout completed successfully');
      Alert.alert("Logout", "Successfully logged out!");
      
    } catch (error: any) {
      console.error('🔍 [SIMPLE_TEST] Logout error:', error);
      Alert.alert("Logout Error", "Failed to logout: " + (error?.message || 'Unknown error'));
    }
  };

  const handleRefreshApp = async () => {
    try {
      console.log('🔍 [SIMPLE_TEST] Starting app refresh...');
      
      // Call hardRefresh utility
      await hardRefresh();
      
      console.log('🔍 [SIMPLE_TEST] App refresh completed successfully');
      Alert.alert("Refresh", "App refreshed successfully!");
      
    } catch (error: any) {
      console.error('🔍 [SIMPLE_TEST] Refresh error:', error);
      Alert.alert("Refresh Error", "Failed to refresh: " + (error?.message || 'Unknown error'));
    }
  };

  const handleChangePassword = () => {
    Alert.alert(
      "Change Password",
      "This feature will be available soon. For now, you can reset your password from the login screen.",
      [
        { text: "OK", style: "default" }
      ]
    );
  };

  const handleCreateIndoorMap = () => {
    console.log('🗺️ [SETTINGS] Create Indoor Map pressed');
    navigation.navigate('MapCreation');
  };

  const handleEditIndoorMap = async () => {
    console.log('🗺️ [SETTINGS] Edit Indoor Map pressed');
    try {
      // Fetch available maps
      await dispatch(fetchMaps()).unwrap();
      
      if (availableMaps.length === 0) {
        Alert.alert(
          "No Maps",
          "You don't have any maps yet. Please create a map first.",
          [{ text: "OK" }]
        );
        return;
      }

      // Show map selection dialog
      const mapOptions = availableMaps.map(map => map.name);
      mapOptions.push('Cancel');

      Alert.alert(
        "Select Map to Edit",
        "Choose a map to edit:",
        mapOptions.map((name, index) => ({
          text: name,
          onPress: index < availableMaps.length ? () => {
            // TODO: Navigate to MapEditScreen when implemented
            Alert.alert(
              "Edit Map",
              `Map editing screen will be implemented. Selected map: ${name}`,
              [{ text: "OK" }]
            );
          } : undefined,
          style: index === mapOptions.length - 1 ? 'cancel' : 'default',
        }))
      );
    } catch (error) {
      console.error('Failed to fetch maps:', error);
      Alert.alert("Error", "Failed to load maps. Please try again.");
    }
  };

    return (
    <SafeAreaView style={styles.container}>
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        <View style={styles.content}>
          {/* Header Section with Logo */}
          <View style={styles.headerSection}>
            <Image
              source={require('../assets/images/appLogo.png')}
              style={styles.logo}
            />
            <Text style={styles.title}>Settings</Text>
            <Text style={styles.subtitle}>Manage your account</Text>
          </View>

          {/* User Profile Section */}
          <View style={styles.profileSection}>
            <View style={styles.userCard}>
              <View style={styles.userAvatar}>
                <Text style={styles.avatarText}>
                  {user?.username?.charAt(0).toUpperCase() || 'U'}
                </Text>
              </View>
              
              <View style={styles.userDetails}>
                <Text style={styles.userName}>{user?.username || 'John Doe'}</Text>
                <Text style={styles.userEmail}>{user?.email || 'john.doe@example.com'}</Text>
                <Text style={styles.userType}>Type: User</Text>
                <Text style={styles.userStatus}>Status: Active</Text>
              </View>
            </View>
            
            {/* Hardcoded User Data */}
            <View style={styles.userInfoCard}>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Language:</Text>
                <Text style={styles.infoValue}>English</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Country:</Text>
                <Text style={styles.infoValue}>Germany</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Last Login:</Text>
                <Text style={styles.infoValue}>Today, 2:30 PM</Text>
              </View>
            </View>
          </View>

          {/* Indoor Navigation Section */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>🗺️ Indoor Navigation</Text>
            <View style={styles.buttonWrapper}>
              <TouchableOpacity 
                style={[styles.actionButton, styles.indoorNavButton]} 
                onPress={handleCreateIndoorMap}
              >
                <Text style={styles.actionButtonText}>➕ Create Indoor Map</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={[styles.actionButton, styles.indoorNavButton]} 
                onPress={handleEditIndoorMap}
              >
                <Text style={styles.actionButtonText}>✏️ Edit Indoor Map</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Action Buttons */}
          <View style={styles.buttonWrapper}>
            <TouchableOpacity style={styles.actionButton} onPress={handleChangePassword}>
              <Text style={styles.actionButtonText}>🔐 Change Password</Text>
            </TouchableOpacity>
            
            <TouchableOpacity style={styles.actionButton} onPress={handleRefreshApp}>
              <Text style={styles.actionButtonText}>🔄 Refresh App</Text>
            </TouchableOpacity>
            
            <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
              <Text style={styles.logoutButtonText}>🚪 Logout</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: WHITE,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: horizontalScale(20),
  },
  headerSection: {
    alignItems: "center",
    justifyContent: "flex-start",
    marginBottom: verticalScale(20),
  },
  logo: {
    width: horizontalScale(120),
    height: verticalScale(120),
    resizeMode: "contain",
  },
  title: {
    fontSize: moderateScale(28),
    fontWeight: "bold",
    color: PRIMARY_ORANGE,
    marginTop: verticalScale(20),
  },
  subtitle: {
    fontSize: moderateScale(16),
    color: MEDIUM_GRAY,
    marginTop: verticalScale(8),
  },
  profileSection: {
    marginBottom: verticalScale(24),
  },
  userCard: {
    backgroundColor: LIGHT_GRAY,
    borderRadius: moderateScale(12),
    padding: verticalScale(20),
    marginBottom: verticalScale(16),
    flexDirection: 'row',
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  userAvatar: {
    width: horizontalScale(60),
    height: verticalScale(60),
    borderRadius: moderateScale(30),
    backgroundColor: PRIMARY_ORANGE,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: horizontalScale(16),
  },
  avatarText: {
    fontSize: moderateScale(24),
    fontWeight: '600',
    color: WHITE,
  },
  userDetails: {
    flex: 1,
  },
  userName: {
    fontSize: moderateScale(18),
    fontWeight: '600',
    color: DARK_GRAY,
    marginBottom: verticalScale(4),
  },
  userEmail: {
    fontSize: moderateScale(14),
    color: MEDIUM_GRAY,
    marginBottom: verticalScale(4),
  },
  userType: {
    fontSize: moderateScale(12),
    color: MEDIUM_GRAY,
    marginBottom: verticalScale(2),
  },
  userStatus: {
    fontSize: moderateScale(12),
    color: '#4CAF50',
    fontWeight: '500',
  },
  userInfoCard: {
    backgroundColor: LIGHT_GRAY,
    borderRadius: moderateScale(12),
    padding: verticalScale(16),
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 1,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: verticalScale(8),
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  infoLabel: {
    fontSize: moderateScale(14),
    color: MEDIUM_GRAY,
  },
  infoValue: {
    fontSize: moderateScale(14),
    color: DARK_GRAY,
    fontWeight: '500',
  },
  section: {
    marginBottom: verticalScale(24),
  },
  sectionTitle: {
    fontSize: moderateScale(18),
    fontWeight: '600',
    color: DARK_GRAY,
    marginBottom: verticalScale(12),
    paddingHorizontal: horizontalScale(20),
  },
  buttonWrapper: {
    paddingHorizontal: horizontalScale(20),
    backgroundColor: WHITE,
    marginTop: verticalScale(20),
  },
  indoorNavButton: {
    backgroundColor: '#4CAF50',
    marginBottom: verticalScale(10),
  },
  actionButton: {
    backgroundColor: PRIMARY_ORANGE,
    borderRadius: moderateScale(10),
    paddingVertical: verticalScale(12),
    paddingHorizontal: horizontalScale(20),
    marginBottom: verticalScale(10),
    alignItems: 'center',
    elevation: 3,
    shadowColor: PRIMARY_ORANGE,
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  actionButtonText: {
    fontSize: moderateScale(14),
    fontWeight: "600",
    color: WHITE,
  },
  logoutButton: {
    backgroundColor: '#F44336',
    borderRadius: moderateScale(10),
    paddingVertical: verticalScale(12),
    paddingHorizontal: horizontalScale(20),
    alignItems: 'center',
    elevation: 3,
    shadowColor: '#F44336',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  logoutButtonText: {
    fontSize: moderateScale(14),
    fontWeight: "600",
    color: WHITE,
  },
});

export default SimpleTestScreen;
