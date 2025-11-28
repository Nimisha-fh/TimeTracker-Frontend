import React from "react";
import { createStackNavigator } from "@react-navigation/stack";
import { MainStackParamList } from "./types";
import BottomTabNavigator from "./BottomTabNavigator";
import NoticeComposeScreen from "@/screens/NoticeComposeScreen";
import {
  PRIMARY_ORANGE,
  DARK_GRAY,
  MEDIUM_GRAY,
  LIGHT_GRAY,
  WHITE,
} from "../constants/colors";

const Stack = createStackNavigator<MainStackParamList>();

const MainNavigator: React.FC = () => {
  return (
    <Stack.Navigator
      initialRouteName="Dashboard"
      screenOptions={{
        headerStyle: {
          backgroundColor: PRIMARY_ORANGE,
        },
        headerTintColor: WHITE,
        headerTitleStyle: {
          fontWeight: "bold",
        },
      }}
    >
      <Stack.Screen
        name="Dashboard"
        component={BottomTabNavigator}
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="NoticeCompose"
        component={NoticeComposeScreen}
        options={{
          headerShown: true,
          title: 'New Notice',
        }}
      />
    </Stack.Navigator>
  );
};

// ✅ CRITICAL FIX: Memoize to prevent re-renders when unrelated Redux state changes
export default React.memo(MainNavigator);
