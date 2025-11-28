import type { NavigatorScreenParams } from '@react-navigation/native';

export type AuthStackParamList = {
  Login: undefined;
  Register: undefined;
  ForgotPassword: undefined;
};

export type MainStackParamList = {
  Dashboard: undefined;
  NoticeCompose: { localUri?: string } | undefined;
  Profile: undefined;
  Settings: undefined;
  Tracking: undefined;
  History: undefined;
  MapEdit: { mapId: string } | undefined;
};

export type RootStackParamList = {
  Auth: undefined;
  Main: NavigatorScreenParams<MainStackParamList> | undefined;
  MapCreation: undefined;
  AdminLogin: undefined;
  AdminDashboard: undefined;
};

export type BottomTabParamList = {
  Activity: undefined;
  Tracking: undefined;
  Analytics: undefined;
  IndoorNav: undefined;
  Settings: undefined;
};
