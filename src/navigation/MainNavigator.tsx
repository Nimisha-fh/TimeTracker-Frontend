import React from "react";
import { createStackNavigator } from "@react-navigation/stack";
import { MainStackParamList } from "./types";
import BottomTabNavigator from "./BottomTabNavigator";
import {
  PRIMARY_ORANGE,
  DARK_GRAY,
  MEDIUM_GRAY,
  LIGHT_GRAY,
  WHITE,
} from "@colors";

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
      {/* Add other main screens here as needed */}
    </Stack.Navigator>
  );
};

export default MainNavigator;
