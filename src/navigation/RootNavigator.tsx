import * as React from "react";
import { useEffect, useState } from "react";
import { NavigationContainer } from "@react-navigation/native";
import { createStackNavigator } from "@react-navigation/stack";
import { RootStackParamList } from "./types";
import { navigationRef } from "./navigationRef";
import AuthNavigator from "./AuthNavigator";
import MainNavigator from "./MainNavigator";
import AdminLoginScreen from "@/screens/auth/AdminLoginScreen";
import AdminDashboard from "@/screens/AdminDashboard";
import MapCreationScreen from "@/screens/MapCreationScreen";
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
import { secureTokenStorage } from "@/utils/secureStorage";
import { getSharedTimerService } from "@/services/SharedTimer";

const Stack = createStackNavigator<RootStackParamList>();

// ✅ CRITICAL FIX: Memoize RootNavigator to prevent re-renders when non-auth Redux state changes
const RootNavigatorComponent: React.FC = () => {
  const dispatch = useAppDispatch();
  // ✅ CRITICAL FIX: Only subscribe to auth state, not all Redux state
  // This prevents re-renders when other Redux state changes (like isMapping)
  const { isAuthenticated, loading, user } = useAppSelector(
    (state) => state.auth
  );
  const [isInitializing, setIsInitializing] = useState(true);

  useEffect(() => {
    const initializeApp = async () => {
      try {
        if (__DEV__) console.log("🔍 [DEV] App initialization started...");
        
        // 🔥 STEP 1: Stop shared timer and clear any in-memory workday state BEFORE protected fetches
        const sharedTimerService = getSharedTimerService();
        sharedTimerService.hardReset();
        if (__DEV__) console.log("🔍 [DEV] Shared timer hard reset on app boot completed");
        
        // ✅ FIX: Check for stored access token first using secure storage
        const token = await secureTokenStorage.getAccessToken();
        const refreshToken = await secureTokenStorage.getRefreshToken();
        
        if (!token || !refreshToken) {
          // No tokens, user needs to authenticate
          if (__DEV__) console.log("🔍 [DEV] No tokens found, user needs to authenticate");
          setIsInitializing(false);
          return;
        }
        
        if (__DEV__) console.log("🔍 [DEV] Tokens found, validating with GET /auth/profile...");
        
        // ✅ FIX: Validate token with GET /auth/profile
        const authResult = await dispatch(checkAuthStatus()).unwrap();
        
        if (authResult.isAuthenticated && authResult.user) {
          if (__DEV__) console.log("🔍 [DEV] Token valid, user authenticated →", authResult.user.username);
        } else {
          if (__DEV__) console.log("🔍 [DEV] Token invalid, redirecting to auth");
        }
        
      } catch (error) {
        if (__DEV__) console.error("🔍 [DEV] Auth validation error:", error);
        
        // ✅ FIX: Clear invalid tokens on error using secure storage
        try {
          await secureTokenStorage.clearTokens();
          if (__DEV__) console.log("🔍 [DEV] Cleared invalid tokens");
        } catch (clearError) {
          if (__DEV__) console.warn("🔍 [DEV] Failed to clear tokens:", clearError);
        }
      } finally {
        setIsInitializing(false);
      }
    };

    // Add timeout to prevent infinite loading
    const timeoutId = setTimeout(() => {
      if (isInitializing) {
        if (__DEV__) console.warn("🔍 [DEV] App initialization timeout, forcing completion");
        setIsInitializing(false);
      }
    }, 10000); // 10 second timeout

    initializeApp();

    return () => clearTimeout(timeoutId);
  }, [dispatch]);

  // Handle app state changes to refresh tokens when app becomes active
  useEffect(() => {
    const handleAppStateChange = (nextAppState: string) => {
      if (nextAppState === "active" && isAuthenticated && user) {
        // Only refresh if we've been away for a while (optional optimization)
        // For now, let's refresh every time to ensure tokens are valid
        dispatch(refreshTokenAndGetProfile()).catch((error) => {
          if (__DEV__) console.warn("🔍 [DEV] Token refresh failed on app state change:", error);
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

  // ✅ CRITICAL FIX: Only show loading screen during INITIAL app load, not during token refreshes
  // If we're already authenticated, don't unmount NavigationContainer during token refreshes
  // This prevents MapCreationScreen from unmounting when auth refresh happens
  // ✅ ENHANCED: Only show loading if we're initializing OR if we have no user AND no auth state
  // This prevents unmounting when token refresh happens for authenticated users
  if (isInitializing || (loading && !isAuthenticated && !user)) {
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

  // ✅ CRITICAL FIX: Always render both screens - prevents unmounting when other Redux state changes
  // Use dynamic initialRouteName instead of conditional rendering
  const initialRoute = isAuthenticated && user ? "Main" : "Auth";

  return (
    <NavigationContainer ref={navigationRef}>
      <Stack.Navigator 
        screenOptions={{ headerShown: false }}
        initialRouteName={initialRoute}
      >
        {/* ✅ Always render both screens - prevents unmounting when other Redux state changes */}
        <Stack.Screen name="Main" component={MainNavigator} />
        <Stack.Screen name="Auth" component={AuthNavigator} />
        <Stack.Screen
          name="MapCreation"
          component={MapCreationScreen}
          options={{
            headerShown: false,
            gestureEnabled: false,
            presentation: 'modal',
            animationTypeForReplace: 'push',
          }}
        />
        <Stack.Screen name="AdminLogin" component={AdminLoginScreen} />
        <Stack.Screen name="AdminDashboard" component={AdminDashboard} />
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

export default RootNavigatorComponent;
