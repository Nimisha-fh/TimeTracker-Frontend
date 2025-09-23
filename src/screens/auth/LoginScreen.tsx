import * as React from "react";
import { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  EmitterSubscription,
  Platform,
  Image,
  ScrollView,
  Keyboard,
} from "react-native";
import { Input, Button, Icon } from "@rneui/themed";
import { SafeAreaView } from "react-native-safe-area-context";
import { horizontalScale, verticalScale, moderateScale } from "@/utils/scaleUtils";
import { PRIMARY_ORANGE, DARK_GRAY, MEDIUM_GRAY, LIGHT_GRAY, WHITE } from "@/constants/colors";
import { StackNavigationProp } from "@react-navigation/stack";
import { AuthStackParamList } from "@/navigation/types";
import { useAppSelector, useAppDispatch } from "@/store/hooks";
import { login, clearError } from "@/store/slices/authSlice";
import { devReport } from "@/utils/devReport";

type LoginScreenNavigationProp = StackNavigationProp<
  AuthStackParamList,
  "Login"
>;

interface LoginScreenProps {
  navigation: LoginScreenNavigationProp;
}

const LoginScreen: React.FC<LoginScreenProps> = ({ navigation }) => {
  const dispatch = useAppDispatch();
  const [usernameOrEmail, setUsernameOrEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const { loading, error } = useAppSelector((state) => state.auth);
  const [isKeyboardVisible, setKeyboardVisible] = useState(false);

  useEffect(() => {
    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const showSub: EmitterSubscription = Keyboard.addListener(showEvent, () => {
      setKeyboardVisible(true);
    });
    const hideSub: EmitterSubscription = Keyboard.addListener(hideEvent, () => {
      setKeyboardVisible(false);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  // ✅ FIX: Clear error when component mounts
  useEffect(() => {
    dispatch(clearError());
  }, [dispatch]);

  // ✅ FIX: Show error alert when there's an error
  useEffect(() => {
    if (error) {
      Alert.alert("Login Failed", String(error));
    }
  }, [error]);

  const handleLogin = async () => {
    if (__DEV__) {
      devReport.trackUiAction("LoginScreen", "Login", "handleLogin");
    }

    if (!usernameOrEmail.trim() || !password.trim()) {
      Alert.alert("Error", "Please fill in all fields");
      return;
    }

    try {
      // ✅ FIX: Determine if input is username or email and use appropriate field
      const isEmail = usernameOrEmail.includes('@');
      const loginCredentials = isEmail 
        ? { email: usernameOrEmail.trim(), password }
        : { username: usernameOrEmail.trim(), password };

      await dispatch(login(loginCredentials)).unwrap();
      
      // If successful, Redux will automatically update the state
      // and the RootNavigator will switch to the main app
    } catch (error) {
      // Error is already handled by the useEffect above
      console.error("Login error:", error);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Header Section */}
          <View style={styles.headerSection}>
            <Image
              source={require("@assets/images/appLogo.png")}
              style={styles.logo}
            />
            <Text style={styles.title}>Welcome Back</Text>
            <Text style={styles.subtitle}>Sign in to your account</Text>
          </View>

          {/* Form Section */}
          <View style={styles.formSection}>
            <Input
              placeholder="Username or Email"
              value={usernameOrEmail}
              onChangeText={setUsernameOrEmail}
              leftIcon={{
                type: "ionicon",
                name: "person-outline",
                color: PRIMARY_ORANGE,
              }}
              containerStyle={styles.inputContainer}
              inputStyle={styles.input}
              autoCapitalize="none"
              autoCorrect={false}
            />

            <Input
              placeholder="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              leftIcon={{
                type: "ionicon",
                name: "lock-closed-outline",
                color: PRIMARY_ORANGE,
              }}
              rightIcon={{
                type: "ionicon",
                name: showPassword ? "eye-off-outline" : "eye-outline",
                color: MEDIUM_GRAY,
                onPress: () => setShowPassword(!showPassword),
              }}
              containerStyle={styles.inputContainer}
              inputStyle={styles.input}
              autoCapitalize="none"
            />
          </View>
        </ScrollView>
        {/* Button always above the keyboard */}
        <View style={styles.buttonWrapper}>
          <Button
            title={loading ? "Signing In..." : "Sign In"}
            onPress={handleLogin}
            disabled={loading}
            buttonStyle={styles.loginButton}
            titleStyle={styles.loginButtonText}
          />
          <TouchableOpacity
            onPress={() => navigation.navigate("Register")}
            style={styles.registerLink}
          >
            <Text style={styles.registerText}>
              Don't have an account? <Text style={styles.registerLinkText}>Sign Up</Text>
            </Text>
          </TouchableOpacity>
          
          {/* Admin Access Button */}
          <TouchableOpacity
            onPress={() => navigation.navigate("AdminLogin")}
            style={styles.adminAccessButton}
          >
            <Icon name="admin-panel-settings" size={16} color={MEDIUM_GRAY} />
            <Text style={styles.adminAccessText}>🔐 Admin Access</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => navigation.navigate("ForgotPassword")}
            style={styles.forgotPasswordLink}
          >
            <Text style={styles.forgotPasswordText}>Forgot Password?</Text>
          </TouchableOpacity>
        </View>
              </KeyboardAvoidingView>
        
        {/* 🔥 DEV-ONLY: Development diagnostics FAB */}
        {__DEV__ && (
          <View style={styles.devFab}>
            <TouchableOpacity
              style={styles.devFabButton}
              onPress={() => {
                console.log("🔍 [DEV] LoginScreen Dev Report");
                console.log("Current state:", { usernameOrEmail, password: "***" });
              }}
            >
              <Text style={styles.devFabText}>🐛</Text>
            </TouchableOpacity>
          </View>
        )}
      </SafeAreaView>
    );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: WHITE,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: horizontalScale(20),
  },
  headerSection: {
    alignItems: "center",
    justifyContent: "flex-start",
    marginBottom: verticalScale(20),
  },
  logo: {
    width: horizontalScale(120), // reduce size
    height: verticalScale(120),
    resizeMode: "contain",
  },
  title: {
    fontSize: moderateScale(28),
    fontWeight: "bold",
    color: PRIMARY_ORANGE,
    marginTop: verticalScale(20),
  },
  subtitle: {
    fontSize: moderateScale(16),
    color: MEDIUM_GRAY,
    marginTop: verticalScale(8),
  },
  formSection: {
    justifyContent: "center",
  },
  inputContainer: {
    marginBottom: verticalScale(20),
  },
  input: {
    fontSize: moderateScale(16),
    color: DARK_GRAY,
  },
  buttonContainer: {
    marginTop: verticalScale(20),
    marginBottom: verticalScale(20),
  },
  button: {
    backgroundColor: PRIMARY_ORANGE,
    borderRadius: moderateScale(12),
    paddingVertical: verticalScale(15),
    elevation: 3,
    shadowColor: PRIMARY_ORANGE,
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  buttonText: {
    fontSize: moderateScale(16),
    fontWeight: "600",
  },
  forgotPassword: {
    alignItems: "center",
    marginTop: verticalScale(10),
  },
  forgotPasswordText: {
    color: PRIMARY_ORANGE,
    fontSize: moderateScale(14),
    fontWeight: "500",
  },
  footerSection: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: verticalScale(30),
  },
  footerText: {
    color: MEDIUM_GRAY,
    fontSize: moderateScale(14),
  },
  signUpText: {
    color: PRIMARY_ORANGE,
    fontSize: moderateScale(14),
    fontWeight: "600",
  },
  buttonWrapper: {
    paddingHorizontal: horizontalScale(20),
    backgroundColor: WHITE,
  },
  loginButton: {
    backgroundColor: PRIMARY_ORANGE,
    borderRadius: moderateScale(12),
    paddingVertical: verticalScale(15),
    elevation: 3,
    shadowColor: PRIMARY_ORANGE,
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  loginButtonText: {
    fontSize: moderateScale(16),
    fontWeight: "600",
  },
  registerLink: {
    alignItems: "center",
    marginTop: verticalScale(10),
  },
  registerText: {
    color: MEDIUM_GRAY,
    fontSize: moderateScale(14),
  },
  adminAccessButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: verticalScale(15),
    paddingVertical: verticalScale(10),
    paddingHorizontal: horizontalScale(20),
    borderRadius: moderateScale(8),
    borderWidth: 1,
    borderColor: LIGHT_GRAY,
    backgroundColor: '#F8F9FA',
  },
  adminAccessText: {
    color: MEDIUM_GRAY,
    fontSize: moderateScale(14),
    marginLeft: horizontalScale(8),
    fontWeight: '500',
  },
  registerLinkText: {
    color: PRIMARY_ORANGE,
    fontSize: moderateScale(14),
    fontWeight: "600",
  },
  forgotPasswordLink: {
    alignItems: "center",
    marginTop: verticalScale(10),
  },
  devFab: {
    position: "absolute",
    bottom: verticalScale(100),
    right: horizontalScale(20),
  },
  devFabButton: {
    width: horizontalScale(50),
    height: verticalScale(50),
    borderRadius: moderateScale(25),
    backgroundColor: PRIMARY_ORANGE,
    justifyContent: "center",
    alignItems: "center",
    elevation: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  devFabText: {
    fontSize: moderateScale(20),
    color: WHITE,
  },
});

export default LoginScreen;
