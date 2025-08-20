import * as React from "react";
import { useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Image,
  Linking,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import CustomHeader from "@/components/CustomHeader";
import { Card, Button, Icon } from "@rneui/themed";
import {
  PRIMARY_ORANGE,
  DARK_GRAY,
  MEDIUM_GRAY,
  LIGHT_GRAY,
  WHITE,
} from "@/constants/colors";
import { horizontalScale, verticalScale, moderateScale } from "@/utils/scaleUtils";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { logout } from "@/store/slices/authSlice";
import { getAuthService } from "@/services/Auth";

const SUPPORT_EMAIL = "support@example.com";
const APP_VERSION = "v1.0.0";

const ProfileScreen: React.FC = () => {
  const dispatch = useAppDispatch();
  const { user, loading } = useAppSelector((state) => state.auth);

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

  const displayName =
    user?.first_name || user?.last_name
      ? `${user?.first_name || ""} ${user?.last_name || ""}`.trim()
      : user?.username;

  // Show loading if profile data is being fetched
  if (loading || !user) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: WHITE }}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={PRIMARY_ORANGE} />
          <Text style={styles.loadingText}>Loading profile...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: WHITE }}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile Picture & Name */}
        <View style={styles.profileSection}>
          <View style={styles.avatarWrapper}>
            {user?.profile_picture ? (
              <Image
                source={{ uri: user.profile_picture }}
                style={styles.avatar}
              />
            ) : (
              <View style={[styles.avatar, styles.avatarPlaceholder]}>
                <Icon
                  name="user"
                  type="feather"
                  color={MEDIUM_GRAY}
                  size={48}
                />
              </View>
            )}
          </View>
          <Text style={styles.profileName}>{displayName || "User"}</Text>
        </View>

        {/* General Info */}
        <Card containerStyle={styles.sectionCard}>
          <Card.Title style={styles.sectionTitle}>General</Card.Title>
          <View style={styles.sectionContent}>
            <View style={styles.infoRow}>
              <Icon
                name="user"
                type="feather"
                color={PRIMARY_ORANGE}
                size={18}
              />
              <Text style={styles.infoLabel}>Username</Text>
              <Text style={styles.infoValue}>{user?.username || "-"}</Text>
            </View>
            {user?.first_name && (
              <View style={styles.infoRow}>
                <Icon
                  name="user"
                  type="feather"
                  color={PRIMARY_ORANGE}
                  size={18}
                />
                <Text style={styles.infoLabel}>First Name</Text>
                <Text style={styles.infoValue}>{user.first_name}</Text>
              </View>
            )}
            {user?.last_name && (
              <View style={styles.infoRow}>
                <Icon
                  name="user"
                  type="feather"
                  color={PRIMARY_ORANGE}
                  size={18}
                />
                <Text style={styles.infoLabel}>Last Name</Text>
                <Text style={styles.infoValue}>{user.last_name}</Text>
              </View>
            )}
            <View style={styles.infoRow}>
              <Icon
                name="mail"
                type="feather"
                color={PRIMARY_ORANGE}
                size={18}
              />
              <Text style={styles.infoLabel}>Email</Text>
              <Text style={styles.infoValue}>{user?.email || "-"}</Text>
            </View>
            {user?.role && (
              <View style={styles.infoRow}>
                <Icon
                  name="shield"
                  type="feather"
                  color={PRIMARY_ORANGE}
                  size={18}
                />
                <Text style={styles.infoLabel}>Role</Text>
                <Text style={styles.infoValue}>{user.role}</Text>
              </View>
            )}
          </View>
        </Card>

        {/* Preferences */}
        {(user?.preferred_language || user?.gender) && (
          <Card containerStyle={styles.sectionCard}>
            <Card.Title style={styles.sectionTitle}>Preferences</Card.Title>
            <View style={styles.sectionContent}>
              {user?.preferred_language && (
                <View style={styles.infoRow}>
                  <Icon
                    name="globe"
                    type="feather"
                    color={PRIMARY_ORANGE}
                    size={18}
                  />
                  <Text style={styles.infoLabel}>Language</Text>
                  <Text style={styles.infoValue}>
                    {user.preferred_language}
                  </Text>
                </View>
              )}
              {user?.gender && (
                <View style={styles.infoRow}>
                  <Icon
                    name="user"
                    type="feather"
                    color={PRIMARY_ORANGE}
                    size={18}
                  />
                  <Text style={styles.infoLabel}>Gender</Text>
                  <Text style={styles.infoValue}>{user.gender}</Text>
                </View>
              )}
            </View>
          </Card>
        )}

        {/* Contact */}
        {user?.contact_number && (
          <Card containerStyle={styles.sectionCard}>
            <Card.Title style={styles.sectionTitle}>Contact</Card.Title>
            <View style={styles.sectionContent}>
              <View style={styles.infoRow}>
                <Icon
                  name="phone"
                  type="feather"
                  color={PRIMARY_ORANGE}
                  size={18}
                />
                <Text style={styles.infoLabel}>Mobile</Text>
                <Text style={styles.infoValue}>{user.contact_number}</Text>
              </View>
            </View>
          </Card>
        )}

        {/* Security */}
        <Card containerStyle={styles.sectionCard}>
          <Card.Title style={styles.sectionTitle}>Security</Card.Title>
          <View style={styles.sectionContent}>
            <View style={styles.infoRow}>
              <Icon
                name="lock"
                type="feather"
                color={PRIMARY_ORANGE}
                size={18}
              />
              <Text style={styles.infoLabel}>Status</Text>
              <Text style={styles.infoValue}>
                {user?.is_active ? "Active" : "Inactive"}
              </Text>
            </View>
            <View style={styles.infoRow}>
              <Icon
                name="calendar"
                type="feather"
                color={PRIMARY_ORANGE}
                size={18}
              />
              <Text style={styles.infoLabel}>Member Since</Text>
              <Text style={styles.infoValue}>
                {user?.created_at
                  ? new Date(user.created_at).toLocaleDateString()
                  : "N/A"}
              </Text>
            </View>
            {user?.last_login && (
              <View style={styles.infoRow}>
                <Icon
                  name="clock"
                  type="feather"
                  color={PRIMARY_ORANGE}
                  size={18}
                />
                <Text style={styles.infoLabel}>Last Login</Text>
                <Text style={styles.infoValue}>
                  {new Date(user.last_login).toLocaleString()}
                </Text>
              </View>
            )}
          </View>
        </Card>

        {/* Logout Button */}
        <Button
          title="Log out"
          onPress={handleLogout}
          containerStyle={styles.logoutButtonContainer}
          buttonStyle={styles.logoutButton}
          titleStyle={styles.logoutButtonText}
        />

        {/* Support & Version */}
        <View style={styles.footerContainer}>
          <Text style={styles.footerText}>
            Difficulties? Email{" "}
            <Text
              style={styles.footerLink}
              onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`)}
            >
              {SUPPORT_EMAIL}
            </Text>
          </Text>
          <Text style={styles.footerVersion}>Version {APP_VERSION}</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: WHITE,
  },
  loadingText: {
    fontSize: moderateScale(16),
    color: MEDIUM_GRAY,
    marginTop: verticalScale(16),
  },
  scrollContent: {
    paddingHorizontal: horizontalScale(16),
    paddingBottom: verticalScale(30),
    backgroundColor: WHITE,
  },
  profileSection: {
    alignItems: "center",
    marginTop: verticalScale(24),
    marginBottom: verticalScale(12),
  },
  avatarWrapper: {
    borderRadius: 60,
    borderWidth: 2,
    borderColor: LIGHT_GRAY,
    padding: 4,
    marginBottom: verticalScale(8),
  },
  avatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: LIGHT_GRAY,
  },
  avatarPlaceholder: {
    justifyContent: "center",
    alignItems: "center",
  },
  profileName: {
    fontSize: moderateScale(20),
    fontWeight: "bold",
    color: DARK_GRAY,
    marginTop: verticalScale(4),
  },
  sectionCard: {
    borderRadius: moderateScale(12),
    marginBottom: verticalScale(16),
    borderWidth: 1,
    borderColor: LIGHT_GRAY,
    elevation: 0,
    shadowColor: WHITE,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    padding: 0,
  },
  sectionTitle: {
    fontSize: moderateScale(16),
    fontWeight: "600",
    color: DARK_GRAY,
    marginTop: verticalScale(8),
    marginBottom: verticalScale(4),
  },
  sectionContent: {
    paddingHorizontal: horizontalScale(16),
    paddingBottom: verticalScale(12),
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: verticalScale(8),
    borderBottomWidth: 1,
    borderBottomColor: LIGHT_GRAY,
  },
  infoLabel: {
    flex: 1,
    fontSize: moderateScale(14),
    color: MEDIUM_GRAY,
    marginLeft: horizontalScale(8),
  },
  infoValue: {
    flex: 1.2,
    fontSize: moderateScale(14),
    color: DARK_GRAY,
    fontWeight: "500",
    textAlign: "right",
  },
  logoutButtonContainer: {
    marginTop: verticalScale(20),
    marginBottom: verticalScale(8),
    paddingHorizontal: horizontalScale(16),
  },
  logoutButton: {
    backgroundColor: WHITE,
    borderRadius: moderateScale(12),
    borderWidth: 1,
    borderColor: PRIMARY_ORANGE,
    paddingVertical: verticalScale(14),
  },
  logoutButtonText: {
    fontSize: moderateScale(16),
    fontWeight: "600",
    color: PRIMARY_ORANGE,
  },
  footerContainer: {
    alignItems: "center",
    marginTop: verticalScale(16),
    marginBottom: verticalScale(8),
  },
  footerText: {
    fontSize: moderateScale(13),
    color: MEDIUM_GRAY,
    marginBottom: verticalScale(2),
  },
  footerLink: {
    color: PRIMARY_ORANGE,
    textDecorationLine: "underline",
  },
  footerVersion: {
    fontSize: moderateScale(12),
    color: LIGHT_GRAY,
    marginTop: verticalScale(2),
  },
});

export default ProfileScreen;
