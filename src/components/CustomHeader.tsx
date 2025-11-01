import React from "react";
import { View, Image, StyleSheet, Text, TouchableOpacity } from "react-native";
import { WHITE, PRIMARY_ORANGE, DARK_GRAY } from "@/constants/colors";
import { horizontalScale, verticalScale, moderateScale } from "@/utils/scaleUtils";
import { useAppSelector } from "@/store/hooks";
import { Icon } from "@rneui/themed";

interface CustomHeaderProps {
  title?: string;
  rightActionIconName?: string; // ionicon name, e.g., "camera-outline"
  onRightActionPress?: () => void;
}

const CustomHeader: React.FC<CustomHeaderProps> = ({ title, rightActionIconName, onRightActionPress }) => {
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
      
      <View style={styles.centerSection}>
        {!!title && <Text style={styles.titleText}>{title}</Text>}
      </View>
      
      <View style={styles.rightSection}>
        {/* Right action (optional) */}
        {rightActionIconName && onRightActionPress && (
          <TouchableOpacity onPress={onRightActionPress} style={styles.rightActionButton} activeOpacity={0.8}>
            <Icon name={rightActionIconName} type="ionicon" color={PRIMARY_ORANGE} size={moderateScale(22)} />
          </TouchableOpacity>
        )}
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
  centerSection: {
    flex: 1,
    alignItems: "center",
  },
  titleText: {
    fontSize: moderateScale(16),
    fontWeight: "700",
    color: DARK_GRAY,
  },
  logo: {
    height: verticalScale(35),
    width: horizontalScale(80),
  },
  rightSection: {
    flex: 2,
    alignItems: "flex-end",
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: horizontalScale(10),
  },
  rightActionButton: {
    paddingHorizontal: horizontalScale(8),
    paddingVertical: verticalScale(6),
    borderRadius: moderateScale(8),
    backgroundColor: 'transparent',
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
