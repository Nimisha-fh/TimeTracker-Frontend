import React from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ScrollView,
} from "react-native";
import { Button, Card } from "@rneui/themed";
import { SafeAreaView } from "react-native-safe-area-context";
import LottieView from "lottie-react-native";
import { horizontalScale, verticalScale, moderateScale } from "@scaleUtils";
import {
  PRIMARY_ORANGE,
  DARK_GRAY,
  MEDIUM_GRAY,
  LIGHT_GRAY,
  WHITE,
  BLACK,
} from "@colors";
import { useAuth } from "@/context/AuthContext";

interface MainAppScreenProps {
  navigation: any;
}

const MainAppScreen: React.FC<MainAppScreenProps> = ({ navigation }) => {
  const { user, logout } = useAuth();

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
            await logout();
            // AuthContext will automatically handle the navigation
          } catch (error) {
            Alert.alert("Error", "Failed to logout");
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.welcomeSection}>
            <LottieView
              source={require("../assets/animations/medical.json")}
              autoPlay
              loop
              style={styles.headerAnimation}
            />
            <View style={styles.welcomeText}>
              <Text style={styles.welcomeTitle}>Welcome back!</Text>
              <Text style={styles.welcomeSubtitle}>
                {user?.username || "User"}
              </Text>
            </View>
          </View>
        </View>

        {/* User Info Card */}
        <Card containerStyle={styles.userCard}>
          <Card.Title style={styles.cardTitle}>Profile Information</Card.Title>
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
          </View>
        </Card>

        {/* Quick Actions */}
        <Card containerStyle={styles.actionsCard}>
          <Card.Title style={styles.cardTitle}>Quick Actions</Card.Title>
          <View style={styles.actionsContainer}>
            <TouchableOpacity style={styles.actionButton}>
              <Text style={styles.actionButtonText}>Start Tracking</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionButton}>
              <Text style={styles.actionButtonText}>View History</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionButton}>
              <Text style={styles.actionButtonText}>Settings</Text>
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
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingAnimation: {
    width: horizontalScale(100),
    height: verticalScale(100),
  },
  loadingText: {
    fontSize: moderateScale(16),
    color: MEDIUM_GRAY,
    marginTop: verticalScale(20),
  },
  scrollContent: {
    paddingHorizontal: horizontalScale(20),
    paddingBottom: verticalScale(30),
  },
  header: {
    marginTop: verticalScale(20),
    marginBottom: verticalScale(20),
  },
  welcomeSection: {
    flexDirection: "row",
    alignItems: "center",
  },
  headerAnimation: {
    width: horizontalScale(80),
    height: verticalScale(80),
  },
  welcomeText: {
    marginLeft: horizontalScale(15),
    flex: 1,
  },
  welcomeTitle: {
    fontSize: moderateScale(24),
    fontWeight: "bold",
    color: DARK_GRAY,
  },
  welcomeSubtitle: {
    fontSize: moderateScale(16),
    color: MEDIUM_GRAY,
    marginTop: verticalScale(5),
  },
  userCard: {
    borderRadius: moderateScale(12),
    marginBottom: verticalScale(20),
    elevation: 3,
    shadowColor: BLACK,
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
  actionsCard: {
    borderRadius: moderateScale(12),
    marginBottom: verticalScale(20),
    elevation: 3,
    shadowColor: BLACK,
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
  },
  actionsContainer: {
    marginTop: verticalScale(10),
  },
  actionButton: {
    backgroundColor: PRIMARY_ORANGE,
    paddingVertical: verticalScale(12),
    paddingHorizontal: horizontalScale(20),
    borderRadius: moderateScale(8),
    marginBottom: verticalScale(10),
    alignItems: "center",
  },
  actionButtonText: {
    color: WHITE,
    fontSize: moderateScale(14),
    fontWeight: "600",
  },
  logoutButtonContainer: {
    marginTop: verticalScale(20),
  },
  logoutButton: {
    backgroundColor: MEDIUM_GRAY,
    borderRadius: moderateScale(12),
    paddingVertical: verticalScale(15),
  },
  logoutButtonText: {
    fontSize: moderateScale(16),
    fontWeight: "600",
    color: DARK_GRAY,
  },
});

export default MainAppScreen;
