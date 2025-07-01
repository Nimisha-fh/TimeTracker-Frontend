import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Image,
} from "react-native";
import { Input, Button } from "@rneui/themed";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  horizontalScale,
  verticalScale,
  moderateScale,
  validatePassword,
} from "@scaleUtils";
import {
  PRIMARY_ORANGE,
  DARK_GRAY,
  MEDIUM_GRAY,
  LIGHT_GRAY,
  WHITE,
} from "@colors";
import { StackNavigationProp } from "@react-navigation/stack";
import { AuthStackParamList } from "@/navigation/types";
import { useAuth } from "@/context/AuthContext";

type RegisterScreenNavigationProp = StackNavigationProp<
  AuthStackParamList,
  "Register"
>;

interface RegisterScreenProps {
  navigation: RegisterScreenNavigationProp;
}

const RegisterScreen: React.FC<RegisterScreenProps> = ({ navigation }) => {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const { register } = useAuth();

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

    setIsLoading(true);
    try {
      const success = await register(username.trim(), email.trim(), password);

      if (success) {
        Alert.alert("Success", "Account created successfully!");
        // The AuthContext will automatically update and switch to main app
      } else {
        Alert.alert(
          "Registration Failed",
          "Please try again with different credentials"
        );
      }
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

            <Button
              title={isLoading ? "Creating Account..." : "Create Account"}
              onPress={handleRegister}
              disabled={isLoading}
              containerStyle={styles.buttonContainer}
              buttonStyle={styles.button}
              titleStyle={styles.buttonText}
              loading={isLoading}
            />
          </View>

          {/* Footer Section */}
          <View style={styles.footerSection}>
            <Text style={styles.footerText}>Already have an account? </Text>
            <TouchableOpacity onPress={() => navigation.navigate("Login")}>
              <Text style={styles.signInText}>Sign In</Text>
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
});

export default RegisterScreen;
