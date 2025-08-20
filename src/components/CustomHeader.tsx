import React from "react";
import { View, Image, StyleSheet, Text } from "react-native";
import { WHITE, PRIMARY_ORANGE, DARK_GRAY } from "@/constants/colors";
import { horizontalScale, verticalScale, moderateScale } from "@/utils/scaleUtils";
import { useAppSelector } from "@/store/hooks";

interface CustomHeaderProps {
  title?: string;
}

const CustomHeader: React.FC<CustomHeaderProps> = ({ title }) => {
  // FIX: Added user name display by accessing Redux store
  const { user } = useAppSelector((state) => state.auth);
  
  return (
    <View style={styles.container}>
      <View style={styles.leftSection}>
        <Image
          source={require("@/assets/images/appLogo.png")}
          style={styles.logo}
          resizeMode="contain"
        />
      </View>
      
      <View style={styles.rightSection}>
        {/* FIX: Display user's name at the top */}
        {user && (
          <View style={styles.userInfo}>
            <Text style={styles.welcomeText}>Welcome,</Text>
            <Text style={styles.userName}>
              {user.first_name && user.last_name 
                ? `${user.first_name} ${user.last_name}`
                : user.username
              }
            </Text>
          </View>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: WHITE,
    width: "100%",
    height: verticalScale(70), // Increased height to accommodate user info
    paddingHorizontal: horizontalScale(15),
    paddingTop: verticalScale(8),
    paddingBottom: verticalScale(8),
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 5,
  },
  leftSection: {
    flex: 1,
    alignItems: "flex-start",
  },
  logo: {
    height: verticalScale(35),
    width: horizontalScale(80),
  },
  rightSection: {
    flex: 2,
    alignItems: "flex-end",
  },
  userInfo: {
    alignItems: "flex-end",
  },
  welcomeText: {
    fontSize: moderateScale(12),
    color: DARK_GRAY,
    fontWeight: "400",
  },
  userName: {
    fontSize: moderateScale(16),
    color: PRIMARY_ORANGE,
    fontWeight: "bold",
    marginTop: verticalScale(2),
  },
});

export default CustomHeader;
