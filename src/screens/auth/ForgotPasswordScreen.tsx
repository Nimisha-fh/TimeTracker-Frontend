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
  Image,
  Keyboard,
  EmitterSubscription,
} from "react-native";
import { Input, Button } from "@rneui/themed";
import { SafeAreaView } from "react-native-safe-area-context";
import { horizontalScale, verticalScale, moderateScale } from "@/utils/scaleUtils";
import {
  PRIMARY_ORANGE,
  DARK_GRAY,
  MEDIUM_GRAY,
  LIGHT_GRAY,
  WHITE,
} from "@/constants/colors";
import { StackNavigationProp } from "@react-navigation/stack";
import { AuthStackParamList } from "@/navigation/types";

type ForgotPasswordScreenNavigationProp = StackNavigationProp<
  AuthStackParamList,
  "ForgotPassword"
>;

interface ForgotPasswordScreenProps {
  navigation: ForgotPasswordScreenNavigationProp;
}

const ForgotPasswordScreen: React.FC<ForgotPasswordScreenProps> = ({
  navigation,
}) => {
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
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

  const validateEmail = (email: string) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email.trim());
  };

  const handleResetPassword = async () => {
    if (!email.trim()) {
      Alert.alert("Error", "Please enter your email address");
      return;
    }

    if (!validateEmail(email)) {
      Alert.alert("Error", "Please enter a valid email address");
      return;
    }

    setIsLoading(true);
    try {
      // TODO: Implement password reset API call
      // For now, just show a success message
      setTimeout(() => {
        Alert.alert(
          "Reset Link Sent",
          "If an account with this email exists, you will receive a password reset link shortly.",
          [
            {
              text: "OK",
              onPress: () => navigation.navigate("Login"),
            },
          ]
        );
      }, 1000);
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
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
      >
        <View style={styles.content}>
          {/* Header Section */}
          <View style={styles.headerSection}>
            <Image
              source={require("@assets/images/appLogo.png")}
              style={styles.logo}
            />
            <Text style={styles.title}>Forgot Password?</Text>
            <Text style={styles.subtitle}>
              Enter your registered email address and we'll send you a link to
              reset your password
            </Text>
          </View>

          {/* Form Section */}
          <View style={styles.formSection}>
            <Input
              placeholder="Email Address"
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
          </View>
        </View>
        {/* Button always above the keyboard */}
        <View style={styles.buttonWrapper}>
          <Button
            title={isLoading ? "Sending..." : "Send Reset Link"}
            onPress={handleResetPassword}
            disabled={isLoading}
            buttonStyle={styles.button}
            titleStyle={styles.buttonText}
            loading={isLoading}
          />
          {/* Footer Section */}
          {!isKeyboardVisible && (
            <View style={styles.footerSection}>
              <TouchableOpacity onPress={() => navigation.navigate("Login")}>
                <Text style={styles.backToLoginText}>Back to Login</Text>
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
  content: {
    flex: 1,
    paddingHorizontal: horizontalScale(20),
  },
  headerSection: {
    alignItems: "center",
    marginBottom: verticalScale(40),
  },
  logo: {
    width: horizontalScale(120), // reduce size
    height: verticalScale(120),
    resizeMode: "contain",
  },
  title: {
    fontSize: moderateScale(28),
    fontWeight: "bold",
    color: DARK_GRAY,
    marginTop: verticalScale(20),
    textAlign: "center",
  },
  subtitle: {
    fontSize: moderateScale(16),
    color: MEDIUM_GRAY,
    marginTop: verticalScale(10),
    textAlign: "center",
    paddingHorizontal: horizontalScale(20),
    lineHeight: moderateScale(24),
  },
  formSection: {
    marginBottom: verticalScale(40),
  },
  inputContainer: {
    marginBottom: verticalScale(20),
  },
  input: {
    fontSize: moderateScale(16),
    color: DARK_GRAY,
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
    alignItems: "center",
  },
  backToLoginText: {
    color: PRIMARY_ORANGE,
    fontSize: moderateScale(16),
    fontWeight: "500",
  },
  buttonWrapper: {
    paddingHorizontal: horizontalScale(20),
    backgroundColor: WHITE,
  },
});

export default ForgotPasswordScreen;
