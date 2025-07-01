import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Image,
  ScrollView,
} from "react-native";
import { Input, Button } from "@rneui/themed";
import { SafeAreaView } from "react-native-safe-area-context";
import { horizontalScale, verticalScale, moderateScale } from "@scaleUtils";
import { PRIMARY_ORANGE, DARK_GRAY, MEDIUM_GRAY, WHITE } from "@colors";
import { StackNavigationProp } from "@react-navigation/stack";
import { AuthStackParamList } from "@/navigation/types";
import { useAuth } from "@/context/AuthContext";

type LoginScreenNavigationProp = StackNavigationProp<
  AuthStackParamList,
  "Login"
>;

interface LoginScreenProps {
  navigation: LoginScreenNavigationProp;
}

const LoginScreen: React.FC<LoginScreenProps> = ({ navigation }) => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const { login } = useAuth();

  const handleLogin = async () => {
    if (!username.trim() || !password.trim()) {
      Alert.alert("Error", "Please fill in all fields");
      return;
    }

    setIsLoading(true);
    try {
      const success = await login(username.trim(), password);

      if (!success) {
        Alert.alert("Login Failed", "Invalid username or password");
      }
      // If successful, the AuthContext will automatically update
      // and the RootNavigator will switch to the main app
    } catch (error) {
      Alert.alert("Error", "An unexpected error occurred");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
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

            <Button
              title={isLoading ? "Signing In..." : "Sign In"}
              onPress={handleLogin}
              disabled={isLoading}
              containerStyle={styles.buttonContainer}
              buttonStyle={styles.button}
              titleStyle={styles.buttonText}
              loading={isLoading}
            />

            <TouchableOpacity
              style={styles.forgotPassword}
              onPress={() => navigation.navigate("ForgotPassword")}
            >
              <Text style={styles.forgotPasswordText}>Forgot Password?</Text>
            </TouchableOpacity>
          </View>

          {/* Footer Section */}
          <View style={styles.footerSection}>
            <Text style={styles.footerText}>Don't have an account? </Text>
            <TouchableOpacity onPress={() => navigation.navigate("Register")}>
              <Text style={styles.signUpText}>Sign Up</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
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
    marginTop: verticalScale(40),
    marginBottom: verticalScale(40),
  },
  logo: {
    width: horizontalScale(200),
    height: verticalScale(200),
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
    flex: 1,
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
});

export default LoginScreen;
