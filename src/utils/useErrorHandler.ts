import { useCallback } from "react";
import { Alert } from "react-native";
import {
  ApiResponse,
  getUserFriendlyMessage,
  isAuthError,
  isValidationError,
  isServerError,
} from "./responseHandler";

interface UseErrorHandlerReturn {
  handleApiError: (response: ApiResponse, title?: string) => void;
  showError: (message: string, title?: string) => void;
  showSuccess: (message: string, title?: string) => void;
}

export const useErrorHandler = (): UseErrorHandlerReturn => {
  const handleApiError = useCallback(
    (response: ApiResponse, title: string = "Error") => {
      let errorTitle = title;
      let errorMessage = response.message;

      // Use user-friendly messages based on error type
      if (isAuthError(response)) {
        errorTitle = "Authentication Error";
        errorMessage = getUserFriendlyMessage(
          response.customCode,
          response.message
        );
      } else if (isValidationError(response)) {
        errorTitle = "Validation Error";
        errorMessage = getUserFriendlyMessage(
          response.customCode,
          response.message
        );
      } else if (isServerError(response)) {
        errorTitle = "Server Error";
        errorMessage = getUserFriendlyMessage(
          response.customCode,
          response.message
        );
      }

      Alert.alert(errorTitle, errorMessage);
    },
    []
  );

  const showError = useCallback((message: string, title: string = "Error") => {
    Alert.alert(title, message);
  }, []);

  const showSuccess = useCallback(
    (message: string, title: string = "Success") => {
      Alert.alert(title, message);
    },
    []
  );

  return {
    handleApiError,
    showError,
    showSuccess,
  };
};
