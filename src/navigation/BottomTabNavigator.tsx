import * as React from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BottomTabParamList } from "./types";
import { Icon } from "@rneui/themed";
import {
  PRIMARY_ORANGE,
  DARK_GRAY,
  MEDIUM_GRAY,
  LIGHT_GRAY,
  WHITE,
} from "../constants/colors";
import MainAppScreen from "../screens/MainAppScreen";
import TrackingScreen from "../screens/TrackingScreen";
import AnalyticsScreen from "../screens/AnalyticsScreen";
import SimpleTestScreen from "../screens/SimpleTestScreen";
import IndoorNavigationScreen from "../screens/IndoorNavigationScreen";

const Tab = createBottomTabNavigator<BottomTabParamList>();

const BottomTabNavigator: React.FC = () => {
  const insets = useSafeAreaInsets();



  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarIcon: ({ focused, color, size }) => {
          let iconName: string;

          if (route.name === "Activity") {
            iconName = focused ? "list" : "list-outline";
          } else if (route.name === "Tracking") {
            iconName = focused ? "timer" : "timer-outline";
          } else if (route.name === "Analytics") {
            iconName = focused ? "bar-chart" : "bar-chart-outline";
          } else if (route.name === "IndoorNav") {
            iconName = focused ? "navigate" : "navigate-outline";
          } else if (route.name === "Settings") {
            iconName = focused ? "settings" : "settings-outline";
          } else {
            iconName = "help-outline";
          }

          return (
            <Icon name={iconName} type="ionicon" size={size} color={color} />
          );
        },
        tabBarActiveTintColor: PRIMARY_ORANGE,
        tabBarInactiveTintColor: MEDIUM_GRAY,
        tabBarStyle: {
          backgroundColor: WHITE,
          borderTopColor: LIGHT_GRAY,
          borderTopWidth: 1,
          paddingBottom: 5 + insets.bottom,
          paddingTop: 5,
          height: 60 + insets.bottom,
        },
        headerStyle: {
          backgroundColor: DARK_GRAY,
        },
        headerTintColor: WHITE,
        headerTitleStyle: {
          fontWeight: "bold",
        },
      })}
      screenListeners={({ navigation, route }) => ({
        tabPress: (e) => {
          // Default tab navigation behavior is sufficient
          if (__DEV__) console.log(`🔍 [TAB] pressed: ${route.name}`);
        },
      })}
    >
      <Tab.Screen
        name="Activity"
        component={MainAppScreen}
        options={{
          title: "Activity",
        }}
      />
      <Tab.Screen
        name="Tracking"
        component={TrackingScreen}
        options={{
          title: "Tracking",
        }}
      />
      <Tab.Screen
        name="Analytics"
        component={AnalyticsScreen}
        options={{
          title: "Analytics",
        }}
      />
      <Tab.Screen
        name="IndoorNav"
        component={IndoorNavigationScreen}
        options={{
          title: "Indoor Nav",
        }}
      />
      <Tab.Screen
        name="Settings"
        component={SimpleTestScreen}
        options={{
          title: "Settings",
        }}
      />
    </Tab.Navigator>
  );
};

export default BottomTabNavigator;
