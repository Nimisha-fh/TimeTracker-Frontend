import React, { useEffect } from "react";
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
import { View, Text, StyleSheet, Image, AppState } from "react-native";
import {
  PRIMARY_ORANGE,
  DARK_GRAY,
  MEDIUM_GRAY,
  LIGHT_GRAY,
  WHITE,
} from "@colors";
import { horizontalScale, verticalScale, moderateScale } from "@scaleUtils";

const Stack = createStackNavigator<RootStackParamList>();

const RootNavigator: React.FC = () => {
  const dispatch = useAppDispatch();
  const { isAuthenticated, loading, user } = useAppSelector(
    (state) => state.auth
  );

  useEffect(() => {
    dispatch(checkAuthStatus());
  }, [dispatch]);

  // Handle app state changes to refresh tokens when app becomes active
  useEffect(() => {
    const handleAppStateChange = (nextAppState: string) => {
      if (nextAppState === "active" && isAuthenticated && user) {
        // Refresh tokens when app becomes active to ensure user stays logged in
        dispatch(refreshTokenAndGetProfile()).catch((error) => {
          console.warn("Token refresh failed on app state change:", error);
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

  // Show loading screen when checking auth status
  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <Image
          source={require("@assets/images/appLogo.png")}
          style={styles.loadingAnimation}
          resizeMode="contain"
        />
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {isAuthenticated ? (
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
  },
});

export default RootNavigator;
