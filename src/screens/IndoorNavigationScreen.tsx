import React from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from "react-native";
import CustomHeader from "../components/CustomHeader";
import {
  PRIMARY_ORANGE,
  WHITE,
  DARK_GRAY,
  LIGHT_GRAY,
  MEDIUM_GRAY,
} from "../constants/colors";

const IndoorNavigationScreen: React.FC = () => {
  return (
    <SafeAreaView style={styles.safeArea}>
      <CustomHeader title="Indoor Navigation" />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Indoor Positioning (Beacon Mode)</Text>
        <Text style={styles.paragraph}>
          This module scans real BLE beacons every few seconds, sends readings to the backend, and
          renders the calculated position on your warehouse map. Make sure you have already created
          a map with fingerprint points and uploaded beacon configs before starting live tracking.
        </Text>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick checklist</Text>
          <Text style={styles.listItem}>• Beacon APK installed (development build)</Text>
          <Text style={styles.listItem}>• Bluetooth + Location enabled on the device</Text>
          <Text style={styles.listItem}>• Map created with fingerprint points</Text>
          <Text style={styles.listItem}>• Workday started (if required by backend)</Text>
        </View>

        <TouchableOpacity
          style={styles.primaryButton}
          onPress={() => {
            // Placeholder until full UI is restored
            alert(
              "Live indoor navigation UI is coming soon. Beacon scanning is already active in the background."
            );
          }}
        >
          <Text style={styles.primaryButtonText}>Start Live Navigation</Text>
        </TouchableOpacity>

        <Text style={styles.paragraph}>
          Need to tweak beacon configs or collect new fingerprint points? Use the Map Creation
          screen from the Admin tab. Once you are ready, come back here and start the live session
          to see your position update in the indoor map.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: DARK_GRAY,
  },
  content: {
    padding: 20,
    backgroundColor: WHITE,
  },
  title: {
    fontSize: 22,
    fontWeight: "600",
    color: DARK_GRAY,
    marginBottom: 16,
  },
  paragraph: {
    fontSize: 15,
    color: MEDIUM_GRAY,
    lineHeight: 22,
    marginBottom: 20,
  },
  section: {
    backgroundColor: LIGHT_GRAY,
    padding: 15,
    borderRadius: 12,
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "500",
    color: DARK_GRAY,
    marginBottom: 8,
  },
  listItem: {
    fontSize: 14,
    color: DARK_GRAY,
    marginBottom: 4,
  },
  primaryButton: {
    backgroundColor: PRIMARY_ORANGE,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    marginBottom: 24,
  },
  primaryButtonText: {
    color: WHITE,
    fontSize: 16,
    fontWeight: "600",
  },
});

export default IndoorNavigationScreen;

