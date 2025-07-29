import React from "react";
import { View, Image, StyleSheet } from "react-native";
// If you have a color constant, import it:
import { WHITE } from "@/constants/colors";
import { horizontalScale, verticalScale } from "@scaleUtils";

interface CustomHeaderProps {
  title?: string;
}

const CustomHeader: React.FC<CustomHeaderProps> = ({ title }) => (
  <View style={styles.container}>
    <Image
      source={require("@/assets/images/appLogo.png")}
      style={styles.logo}
      resizeMode="contain"
    />
  </View>
);

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: WHITE, // Use PRIMARY_ORANGE if available
    width: "100%",
    height: verticalScale(60), // Fixed height instead of flex: 1
    paddingTop: verticalScale(8),
    paddingBottom: verticalScale(8),
  },
  logo: {
    height: verticalScale(40), // Reduced logo height
    width: horizontalScale(100), // Reduced logo width
  },
});

export default CustomHeader;
