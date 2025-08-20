import { Dimensions } from "react-native";

const { width, height } = Dimensions.get("window");

const guidelineBaseWidth = 350;
const guidelineBaseHeight = 680;

export const horizontalScale = (size: number): number => (width / guidelineBaseWidth) * size;
export const verticalScale = (size: number): number => (height / guidelineBaseHeight) * size;
export const moderateScale = (size: number, factor: number = 0.5): number =>
  size + (horizontalScale(size) - size) * factor;

export const screenSize = Math.sqrt(width * height) / 100;

//Provide percentage like 0 to 100
export const screenWidth = (percentage: number): number => {
  return (percentage / 100) * width;
};

export const validateMessage = (text: string): boolean => {
  if (text.length >= 5 && text.length <= 250) {
    return true;
  }
  return false;
};

interface PasswordValidationResult {
  status: boolean;
  message: string;
}

export const validatePassword = (oldPass: string, newPass: string, confirmPass: string): PasswordValidationResult => {
  try {
    // Check if new password matches confirmation
    if (newPass !== confirmPass) {
      return {
        status: false,
        message: "New password and confirmation do not match",
      };
    }

    // Check if new password is the same as the old password
    if (newPass === oldPass) {
      return {
        status: false,
        message: "New password should be different from the old password",
      };
    }

    // Password validation rules for the new password
    if (newPass.length < 8) {
      return {
        status: false,
        message: "Password should be at least 8 characters long",
      };
    }

    if (!/[A-Z]/.test(newPass)) {
      return {
        status: false,
        message: "Password should contain at least one uppercase letter",
      };
    }

    if (!/[a-z]/.test(newPass)) {
      return {
        status: false,
        message: "Password should contain at least one lowercase letter",
      };
    }

    if (!/\d/.test(newPass)) {
      return {
        status: false,
        message: "Password should contain at least one digit",
      };
    }

    if (!/[ !@#$%^&*()_+{}\[\]:;<>,.?/~`]/.test(newPass)) {
      return {
        status: false,
        message: "Password should contain at least one special character",
      };
    }

    return { status: true, message: "Password is valid" };
  } catch (err) {
    console.log("Error coming from validatePassword()", err);
    return { status: false, message: "Validation error occurred" };
  }
};
