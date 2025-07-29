import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import CustomHeader from "@/components/CustomHeader";
import { DARK_GRAY, MEDIUM_GRAY, LIGHT_GRAY, WHITE } from "@colors";
import { horizontalScale, verticalScale, moderateScale } from "@scaleUtils";

const HistoryScreen: React.FC = () => {
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <CustomHeader title="Analytics" />
      <View style={styles.content}>
        <Text style={styles.title}>Analytics</Text>
        <Text style={styles.subtitle}>View your analytics and reports</Text>
        <Text style={styles.description}>
          This screen will display your analytics, charts, and performance
          reports.
        </Text>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: WHITE,
  },
  content: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: horizontalScale(20),
  },
  title: {
    fontSize: moderateScale(24),
    fontWeight: "bold",
    color: DARK_GRAY,
    marginBottom: verticalScale(10),
  },
  subtitle: {
    fontSize: moderateScale(18),
    color: MEDIUM_GRAY,
    marginBottom: verticalScale(20),
  },
  description: {
    fontSize: moderateScale(16),
    color: LIGHT_GRAY,
    textAlign: "center",
    lineHeight: moderateScale(24),
  },
});

export default HistoryScreen;
