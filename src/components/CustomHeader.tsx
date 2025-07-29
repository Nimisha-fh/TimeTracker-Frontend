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
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: WHITE, // Use PRIMARY_ORANGE if available
    width: "100%",
    minHeight: verticalScale(56), // Ensures header is visible
    paddingTop: verticalScale(10),
    paddingBottom: verticalScale(10),
  },
  logo: {
    height: verticalScale(60),
    width: horizontalScale(120),
  },
});

export default CustomHeader;
