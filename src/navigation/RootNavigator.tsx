import * as React from "react";
import { useEffect, useState } from "react";
import { NavigationContainer } from "@react-navigation/native";
import { createStackNavigator } from "@react-navigation/stack";
import { RootStackParamList } from "./types";
import AuthNavigator from "./AuthNavigator";
import MainNavigator from "./MainNavigator";
import { useAppSelector, useAppDispatch } from "@/store/hooks";
import {
  checkAuthStatus,
  refreshTokenAndGetProfile,
} from "@/store/slices/authSlice";
import {
  View,
  Text,
  StyleSheet,
  Image,
  AppState,
  ActivityIndicator,
} from "react-native";
import {
  PRIMARY_ORANGE,
  DARK_GRAY,
  MEDIUM_GRAY,
  LIGHT_GRAY,
  WHITE,
} from "@/constants/colors";
import { horizontalScale, verticalScale, moderateScale } from "@/utils/scaleUtils";
import AsyncStorage from "@react-native-async-storage/async-storage";

const Stack = createStackNavigator<RootStackParamList>();

const RootNavigator: React.FC = () => {
  const dispatch = useAppDispatch();
  const { isAuthenticated, loading, user } = useAppSelector(
    (state) => state.auth
  );
  const [isInitializing, setIsInitializing] = useState(true);

  useEffect(() => {
    const initializeApp = async () => {
      try {
        // ✅ FIX: Clear any invalid tokens on app start
        const token = await AsyncStorage.getItem("access_token");
        const refreshToken = await AsyncStorage.getItem("refresh_token");
        
        // If we have tokens but no user, clear them to force re-authentication
        if ((token || refreshToken) && !user) {
          console.log("Found tokens but no user, clearing tokens...");
          await AsyncStorage.multiRemove(["access_token", "refresh_token"]);
        }
        
        // Check authentication status on app launch
        await dispatch(checkAuthStatus()).unwrap();
      } catch (error) {
        console.error("Error during app initialization:", error);
        // ✅ FIX: Clear tokens on initialization error
        await AsyncStorage.multiRemove(["access_token", "refresh_token"]);
      } finally {
        setIsInitializing(false);
      }
    };

    initializeApp();
  }, [dispatch]);

  // Handle app state changes to refresh tokens when app becomes active
  useEffect(() => {
    const handleAppStateChange = (nextAppState: string) => {
      if (nextAppState === "active" && isAuthenticated && user) {
        // Only refresh if we've been away for a while (optional optimization)
        // For now, let's refresh every time to ensure tokens are valid
        dispatch(refreshTokenAndGetProfile()).catch((error) => {
          console.warn("Token refresh failed on app state change:", error);
          // Don't logout immediately, let the user continue with current session
        });
      }
    };

    const subscription = AppState.addEventListener(
      "change",
      handleAppStateChange
    );

    return () => {
      subscription?.remove();
    };
  }, [isAuthenticated, user, dispatch]);

  // ✅ FIX: Show loading screen when checking auth status or initializing
  if (loading || isInitializing) {
    return (
      <View style={styles.loadingContainer}>
        <Image
          source={require("@assets/images/appLogo.png")}
          style={styles.loadingAnimation}
          resizeMode="contain"
        />
        <Text style={styles.loadingText}>
          {isInitializing ? "Initializing..." : "Loading..."}
        </Text>
        <ActivityIndicator
          size="small"
          color={PRIMARY_ORANGE}
          style={styles.spinner}
        />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {/* ✅ FIX: Proper authentication check - show AuthNavigator if not authenticated */}
        {isAuthenticated && user ? (
          <Stack.Screen name="Main" component={MainNavigator} />
        ) : (
          <Stack.Screen name="Auth" component={AuthNavigator} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: WHITE,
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
    marginBottom: verticalScale(10),
  },
  spinner: {
    marginTop: verticalScale(10),
  },
});

export default RootNavigator;
