module.exports = {
  expo: {
    name: "TimeTracker",
    slug: "timetracker",
    version: "1.0.0",
    orientation: "portrait",
    icon: "./assets/icon.png",
    userInterfaceStyle: "light",
    splash: {
      image: "./assets/splash-icon.png",
      resizeMode: "contain",
      backgroundColor: "#ffffff"
    },
    assetBundlePatterns: [
      "**/*"
    ],
    ios: {
      supportsTablet: true,
      infoPlist: {
        NSLocationWhenInUseUsageDescription: "TimeTracker needs location access to track your workday activities and indoor navigation using beacons and WiFi.",
        NSLocationAlwaysUsageDescription: "TimeTracker needs location access to track your workday activities and indoor navigation using beacons and WiFi.",
        NSBluetoothAlwaysUsageDescription: "TimeTracker needs Bluetooth access to detect beacons for indoor positioning."
      }
    },
    android: {
      package: "com.timetracker.app",
      adaptiveIcon: {
        foregroundImage: "./assets/adaptive-icon.png",
        backgroundColor: "#ffffff"
      },
      permissions: [
        "ACCESS_FINE_LOCATION",
        "ACCESS_COARSE_LOCATION",
        "BLUETOOTH",
        "BLUETOOTH_ADMIN",
        "BLUETOOTH_SCAN",
        "BLUETOOTH_CONNECT"
      ]
    },
    web: {
      favicon: "./assets/favicon.png"
    },
    // 🔥 FORCE PORT 8082: Ensure Expo always uses port 8082
    extra: {
      // Metro bundler configuration
      metro: {
        port: 8082,
        // Prevent port switching
        portCheckTimeout: 0,
        portCheck: false,
      },
      // EAS Project ID
      eas: {
        projectId: "6380e636-c362-42b6-b43a-ecde7aa14f15"
      },
    },
    // 🔥 DEVELOPMENT SERVER CONFIGURATION
    developmentClient: {
      silentLaunch: true,
    },
    // 🔥 FORCE TUNNEL MODE - Bypass VPN issues
    hostType: 'tunnel',
    // 🔥 PLUGINS CONFIGURATION (only installed plugins)
    plugins: [
      "expo-dev-client",
      [
        "expo-build-properties",
        {
          android: {
            minSdkVersion: 24,
            compileSdkVersion: 35,
            targetSdkVersion: 35,
            gradlePluginVersion: "8.5.2",
            kotlinVersion: "2.1.20",
            ndkVersion: "27.1.12297006",
          },
        },
      ],
      [
        "expo-image-picker",
        {
          photosPermission: "The app accesses your photos to let you share them with your friends.",
        },
      ],
      [
        "expo-location",
        {
          locationWhenInUsePermission: "Allow TimeTracker to use your location for activity tracking.",
        },
      ],
    ],
  },
};
