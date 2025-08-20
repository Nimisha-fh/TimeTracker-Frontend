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
      supportsTablet: true
    },
    android: {
      adaptiveIcon: {
        foregroundImage: "./assets/adaptive-icon.png",
        backgroundColor: "#ffffff"
      }
    },
    web: {
      favicon: "./assets/favicon.png"
    },
    // 🔥 FORCE PORT 8081: Ensure Expo always uses port 8081
    extra: {
      // Metro bundler configuration
      metro: {
        port: 8081,
        // Prevent port switching
        portCheckTimeout: 0,
        portCheck: false,
      },
    },
    // 🔥 DEVELOPMENT SERVER CONFIGURATION
    developmentClient: {
      silentLaunch: true,
    },
    // 🔥 PLUGINS CONFIGURATION (only installed plugins)
    plugins: [
      [
        "expo-image-picker",
        {
          photosPermission: "The app accesses your photos to let you share them with your friends.",
        },
      ],
    ],
  },
};
