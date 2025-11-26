export type RootStackParamList = {
  Auth: undefined;
  Main: undefined;
  AdminLogin: undefined;
  AdminDashboard: undefined;
};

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
  MapCreation: undefined;
  MapEdit: { mapId: string } | undefined;
};

export type BottomTabParamList = {
  Activity: undefined;
  Tracking: undefined;
  Analytics: undefined;
  IndoorNav: undefined;
  Settings: undefined;
};
