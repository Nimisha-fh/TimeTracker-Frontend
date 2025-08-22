import * as React from "react";
import { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Keyboard,
  EmitterSubscription,
} from "react-native";
import { Input, Button } from "@rneui/themed";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  horizontalScale,
  verticalScale,
  moderateScale,
  validatePassword,
} from "@/utils/scaleUtils";
import {
  PRIMARY_ORANGE,
  DARK_GRAY,
  MEDIUM_GRAY,
  LIGHT_GRAY,
  WHITE,
} from "@/constants/colors";
import { StackNavigationProp } from "@react-navigation/stack";
import { AuthStackParamList } from "@/navigation/types";
import { useAppSelector, useAppDispatch } from "@/store/hooks";
import { register, clearError } from "@/store/slices/authSlice";

type RegisterScreenNavigationProp = StackNavigationProp<
  AuthStackParamList,
  "Register"
>;

interface RegisterScreenProps {
  navigation: RegisterScreenNavigationProp;
}

const RegisterScreen: React.FC<RegisterScreenProps> = ({ navigation }) => {
  const dispatch = useAppDispatch();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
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
      Alert.alert("Registration Failed", String(error));
    }
  }, [error]);

  const validateForm = () => {
    if (!username.trim()) {
      Alert.alert("Error", "Username is required");
      return false;
    }

    if (username.trim().length < 3) {
      Alert.alert("Error", "Username must be at least 3 characters long");
      return false;
    }

    if (!email.trim()) {
      Alert.alert("Error", "Email is required");
      return false;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      Alert.alert("Error", "Please enter a valid email address");
      return false;
    }

    if (!password) {
      Alert.alert("Error", "Password is required");
      return false;
    }

    if (password !== confirmPassword) {
      Alert.alert("Error", "Passwords do not match");
      return false;
    }

    const passwordValidation = validatePassword("", password, confirmPassword);
    if (!passwordValidation || !passwordValidation.status) {
      Alert.alert(
        "Password Error",
        passwordValidation?.message || "Invalid password"
      );
      return false;
    }

    return true;
  };

  const handleRegister = async () => {
    if (!validateForm()) {
      return;
    }

    try {
      // ✅ FIX: Use Redux register action instead of direct service call
      await dispatch(register({
        username: username.trim(),
        email: email.trim(),
        password,
      })).unwrap();
      
      // If successful, Redux will automatically update the state
      // and the RootNavigator will switch to the main app
    } catch (error) {
      // Error is already handled by the useEffect above
      console.error("Registration error:", error);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardView}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Header Section */}
          <View style={styles.headerSection}>
            <Text style={styles.title}>Create Account</Text>
            <Text style={styles.subtitle}>Join us today</Text>
          </View>

          {/* Form Section */}
          <View style={styles.formSection}>
            <Input
              placeholder="Username"
              value={username}
              onChangeText={setUsername}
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
              placeholder="Email"
              value={email}
              onChangeText={setEmail}
              leftIcon={{
                type: "ionicon",
                name: "mail-outline",
                color: PRIMARY_ORANGE,
              }}
              containerStyle={styles.inputContainer}
              inputStyle={styles.input}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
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

            <Input
              placeholder="Confirm Password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry={!showConfirmPassword}
              leftIcon={{
                type: "ionicon",
                name: "lock-closed-outline",
                color: PRIMARY_ORANGE,
              }}
              rightIcon={{
                type: "ionicon",
                name: showConfirmPassword ? "eye-off-outline" : "eye-outline",
                color: MEDIUM_GRAY,
                onPress: () => setShowConfirmPassword(!showConfirmPassword),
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
            title={loading ? "Creating Account..." : "Create Account"}
            onPress={handleRegister}
            disabled={loading}
            buttonStyle={styles.button}
            titleStyle={styles.buttonText}
            loading={loading}
          />
          {/* Footer Section */}
          {!isKeyboardVisible && (
            <View style={styles.footerSection}>
              <Text style={styles.footerText}>Already have an account? </Text>
              <TouchableOpacity onPress={() => navigation.navigate("Login")}>
                <Text style={styles.signInText}>Sign In</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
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
    flex: 1,
    paddingHorizontal: horizontalScale(20),
  },
  headerSection: {
    alignItems: "center",
    marginTop: verticalScale(20),
    marginBottom: verticalScale(30),
  },
  logo: {
    width: horizontalScale(110),
    height: verticalScale(110),
    resizeMode: "contain",
  },
  title: {
    fontSize: moderateScale(28),
    fontWeight: "bold",
    color: DARK_GRAY,
    marginTop: verticalScale(15),
  },
  subtitle: {
    fontSize: moderateScale(16),
    color: MEDIUM_GRAY,
    marginTop: verticalScale(8),
  },
  formSection: {
    flex: 1,
  },
  inputContainer: {
    marginBottom: verticalScale(15),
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
    marginBottom: verticalScale(20),
  },
  buttonText: {
    fontSize: moderateScale(16),
    fontWeight: "600",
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
  signInText: {
    color: PRIMARY_ORANGE,
    fontSize: moderateScale(14),
    fontWeight: "600",
  },
  buttonWrapper: {
    paddingHorizontal: horizontalScale(20),
    backgroundColor: WHITE,
  },
});

export default RegisterScreen;
