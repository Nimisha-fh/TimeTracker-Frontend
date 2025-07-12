import React from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import CustomHeader from "@/components/CustomHeader";
import { Card, Button } from "@rneui/themed";
import {
  PRIMARY_ORANGE,
  DARK_GRAY,
  MEDIUM_GRAY,
  LIGHT_GRAY,
  WHITE,
} from "@colors";
import { horizontalScale, verticalScale, moderateScale } from "@scaleUtils";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { logout } from "@/store/slices/authSlice";

import { getAuthService } from "@/services/Auth";

const ProfileScreen: React.FC = () => {
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((state) => state.auth);

  const handleLogout = async () => {
    Alert.alert("Logout", "Are you sure you want to logout?", [
      {
        text: "Cancel",
        style: "cancel",
      },
      {
        text: "Logout",
        style: "destructive",
        onPress: async () => {
          try {
            const authService = getAuthService();
            await authService.logout();
            dispatch(logout());
          } catch (error) {
            Alert.alert("Error", "Failed to logout");
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <CustomHeader />
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.title}>Profile</Text>

        {/* User Info Card */}
        <Card containerStyle={styles.userCard}>
          <Card.Title style={styles.cardTitle}>User Information</Card.Title>
          <View style={styles.userInfo}>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Username:</Text>
              <Text style={styles.infoValue}>{user?.username}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Email:</Text>
              <Text style={styles.infoValue}>{user?.email}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Role:</Text>
              <Text style={styles.infoValue}>{user?.role}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Status:</Text>
              <Text
                style={[
                  styles.infoValue,
                  {
                    color: user?.is_active ? PRIMARY_ORANGE : MEDIUM_GRAY,
                  },
                ]}
              >
                {user?.is_active ? "Active" : "Inactive"}
              </Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Member Since:</Text>
              <Text style={styles.infoValue}>
                {user?.created_at
                  ? new Date(user.created_at).toLocaleDateString()
                  : "N/A"}
              </Text>
            </View>
          </View>
        </Card>

        {/* Settings Card */}
        <Card containerStyle={styles.settingsCard}>
          <Card.Title style={styles.cardTitle}>Settings</Card.Title>
          <View style={styles.settingsContainer}>
            <TouchableOpacity style={styles.settingItem}>
              <Text style={styles.settingText}>Edit Profile</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.settingItem}>
              <Text style={styles.settingText}>Change Password</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.settingItem}>
              <Text style={styles.settingText}>Notifications</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.settingItem}>
              <Text style={styles.settingText}>Privacy Settings</Text>
            </TouchableOpacity>
          </View>
        </Card>

        {/* Logout Button */}
        <Button
          title="Logout"
          onPress={handleLogout}
          containerStyle={styles.logoutButtonContainer}
          buttonStyle={styles.logoutButton}
          titleStyle={styles.logoutButtonText}
        />
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: LIGHT_GRAY,
  },
  scrollContent: {
    paddingHorizontal: horizontalScale(20),
    paddingBottom: verticalScale(30),
  },
  title: {
    fontSize: moderateScale(28),
    fontWeight: "bold",
    color: DARK_GRAY,
    marginTop: verticalScale(20),
    marginBottom: verticalScale(20),
  },
  userCard: {
    borderRadius: moderateScale(12),
    marginBottom: verticalScale(20),
    elevation: 3,
    shadowColor: WHITE,
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
  },
  cardTitle: {
    fontSize: moderateScale(18),
    fontWeight: "600",
    color: DARK_GRAY,
  },
  userInfo: {
    marginTop: verticalScale(10),
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: verticalScale(8),
    borderBottomWidth: 1,
    borderBottomColor: LIGHT_GRAY,
  },
  infoLabel: {
    fontSize: moderateScale(14),
    color: MEDIUM_GRAY,
    fontWeight: "500",
  },
  infoValue: {
    fontSize: moderateScale(14),
    color: DARK_GRAY,
    fontWeight: "600",
  },
  settingsCard: {
    borderRadius: moderateScale(12),
    marginBottom: verticalScale(20),
    elevation: 3,
    shadowColor: WHITE,
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
  },
  settingsContainer: {
    marginTop: verticalScale(10),
  },
  settingItem: {
    paddingVertical: verticalScale(12),
    paddingHorizontal: horizontalScale(15),
    borderBottomWidth: 1,
    borderBottomColor: LIGHT_GRAY,
  },
  settingText: {
    fontSize: moderateScale(16),
    color: DARK_GRAY,
    fontWeight: "500",
  },
  logoutButtonContainer: {
    marginTop: verticalScale(20),
  },
  logoutButton: {
    backgroundColor: LIGHT_GRAY,
    borderRadius: moderateScale(12),
    paddingVertical: verticalScale(15),
  },
  logoutButtonText: {
    fontSize: moderateScale(16),
    fontWeight: "600",
    color: DARK_GRAY,
  },
});

export default ProfileScreen;
