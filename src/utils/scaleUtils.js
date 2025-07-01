import { Dimensions } from "react-native";
const { width, height } = Dimensions.get("window");

const guidelineBaseWidth = 350;
const guidelineBaseHeight = 680;

export const horizontalScale = (size) => (width / guidelineBaseWidth) * size;
export const verticalScale = (size) => (height / guidelineBaseHeight) * size;
export const moderateScale = (size, factor = 0.5) =>
  size + (horizontalScale(size) - size) * factor;

export const screenSize = Math.sqrt(width * height) / 100;

//Provide percentage like 0 to 100
export const screenWidth = (percentage) => {
  return (percentage / 100) * width;
};

export const validateMessage = (text) => {
  if (text.length >= 5 && text.length <= 250) {
    return true;
  }
  return false;
};

export const validatePassword = (oldPass, newPass, confirmPass) => {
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
  }
};
