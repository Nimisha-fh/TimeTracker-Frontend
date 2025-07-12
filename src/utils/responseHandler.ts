/**
 * Frontend Response Handler for standardized backend responses
 * Handles the new response format with success, data, message, and custom_code
 */

// Custom response codes from backend (matching backend/app/utils/response_codes.py)
export const ResponseCodes = {
  // Authentication & Authorization (1000-1999)
  LOGIN_SUCCESS: 1001,
  LOGIN_FAILED: 1002,
  LOGOUT_SUCCESS: 1003,
  REGISTER_SUCCESS: 1004,
  REGISTER_FAILED: 1005,
  TOKEN_REFRESH_SUCCESS: 1006,
  TOKEN_REFRESH_FAILED: 1007,
  INVALID_CREDENTIALS: 1008,
  ACCOUNT_DEACTIVATED: 1009,
  TOKEN_EXPIRED: 1010,
  TOKEN_INVALID: 1011,
  ACCESS_DENIED: 1012,
  MISSING_AUTH_HEADER: 1013,

  // User Management (2000-2999)
  USER_CREATED: 2001,
  USER_UPDATED: 2002,
  USER_DELETED: 2003,
  USER_FOUND: 2004,
  USER_NOT_FOUND: 2005,
  USERNAME_EXISTS: 2006,
  EMAIL_EXISTS: 2007,
  PROFILE_UPDATED: 2008,
  PASSWORD_CHANGED: 2009,
  PASSWORD_RESET_SENT: 2010,

  // Session Management (3000-3999)
  SESSION_STARTED: 3001,
  SESSION_STOPPED: 3002,
  SESSION_PAUSED: 3003,
  SESSION_RESUMED: 3004,
  SESSION_FOUND: 3005,
  SESSION_NOT_FOUND: 3006,
  SESSION_ALREADY_ACTIVE: 3007,
  NO_ACTIVE_SESSION: 3008,
  SESSION_DATA_SAVED: 3009,
  SESSION_CREATED: 3010,
  SESSION_UPDATED: 3011,
  SESSION_DELETED: 3012,
  SESSION_COMPLETED: 3013,
  SESSIONS_LISTED: 3014,

  // Validation Errors (10000-10999)
  VALIDATION_ERROR: 10001,
  MISSING_REQUIRED_FIELD: 10002,
  INVALID_EMAIL_FORMAT: 10003,
  INVALID_PASSWORD_FORMAT: 10004,
  INVALID_USERNAME_FORMAT: 10005,
  INVALID_DATE_FORMAT: 10006,
  INVALID_COORDINATES: 10007,
  INVALID_FILE_FORMAT: 10008,
  FILE_TOO_LARGE: 10009,
  INVALID_JSON_FORMAT: 10010,

  // Server Errors (11000-11999)
  INTERNAL_SERVER_ERROR: 11001,
  DATABASE_ERROR: 11002,
  FILE_UPLOAD_ERROR: 11003,
  FILE_PROCESSING_ERROR: 11004,
  EXTERNAL_API_ERROR: 11005,
  EMAIL_SEND_ERROR: 11006,
  ENCRYPTION_ERROR: 11007,
  DECRYPTION_ERROR: 11008,
  CONFIGURATION_ERROR: 11009,
  PERMISSION_ERROR: 11010,
} as const;

// Response code categories for easier handling
export const ResponseCategories = {
  AUTHENTICATION: [
    1001, 1002, 1003, 1004, 1005, 1006, 1007, 1008, 1009, 1010, 1011, 1012,
    1013,
  ],
  USER_MANAGEMENT: [2001, 2002, 2003, 2004, 2005, 2006, 2007, 2008, 2009, 2010],
  SESSION_MANAGEMENT: [
    3001, 3002, 3003, 3004, 3005, 3006, 3007, 3008, 3009, 3010, 3011, 3012,
    3013, 3014,
  ],
  VALIDATION_ERRORS: [
    10001, 10002, 10003, 10004, 10005, 10006, 10007, 10008, 10009, 10010,
  ],
  SERVER_ERRORS: [
    11001, 11002, 11003, 11004, 11005, 11006, 11007, 11008, 11009, 11010,
  ],
};

// Standardized backend response interface
export interface BackendResponse<T = any> {
  success: boolean;
  data: T | null;
  message: string;
  custom_code: number;
}

// Enhanced API response interface for frontend
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message: string;
  customCode: number;
  status: number;
  isValidationError: boolean;
  isAuthError: boolean;
  isServerError: boolean;
}

// Error types for better error handling
export enum ErrorType {
  VALIDATION = "validation",
  AUTHENTICATION = "authentication",
  AUTHORIZATION = "authorization",
  SERVER = "server",
  NETWORK = "network",
  UNKNOWN = "unknown",
}

export interface ErrorInfo {
  type: ErrorType;
  message: string;
  customCode: number;
  details?: any;
}

/**
 * Parse backend response and convert to frontend format
 */
export function parseBackendResponse<T>(
  response: Response,
  data: BackendResponse<T>
): ApiResponse<T> {
  const isValidationError = ResponseCategories.VALIDATION_ERRORS.includes(
    data.custom_code
  );
  const isAuthError = ResponseCategories.AUTHENTICATION.includes(
    data.custom_code
  );
  const isServerError = ResponseCategories.SERVER_ERRORS.includes(
    data.custom_code
  );

  return {
    success: data.success,
    data: data.success ? data.data || undefined : undefined,
    error: data.success ? undefined : data.message,
    message: data.message,
    customCode: data.custom_code,
    status: response.status,
    isValidationError,
    isAuthError,
    isServerError,
  };
}

/**
 * Get error information from API response
 */
export function getErrorInfo(response: ApiResponse): ErrorInfo {
  if (response.isValidationError) {
    return {
      type: ErrorType.VALIDATION,
      message: response.message,
      customCode: response.customCode,
      details: response.data,
    };
  }

  if (response.isAuthError) {
    return {
      type: ErrorType.AUTHENTICATION,
      message: response.message,
      customCode: response.customCode,
    };
  }

  if (response.customCode === ResponseCodes.ACCESS_DENIED) {
    return {
      type: ErrorType.AUTHORIZATION,
      message: response.message,
      customCode: response.customCode,
    };
  }

  if (response.isServerError) {
    return {
      type: ErrorType.SERVER,
      message: response.message,
      customCode: response.customCode,
    };
  }

  return {
    type: ErrorType.UNKNOWN,
    message: response.message,
    customCode: response.customCode,
  };
}

/**
 * Get user-friendly error message based on custom code
 */
export function getUserFriendlyMessage(
  customCode: number,
  fallbackMessage?: string
): string {
  switch (customCode) {
    // Authentication errors
    case ResponseCodes.INVALID_CREDENTIALS:
      return "Invalid username or password. Please try again.";
    case ResponseCodes.ACCOUNT_DEACTIVATED:
      return "Your account has been deactivated. Please contact support.";
    case ResponseCodes.TOKEN_EXPIRED:
      return "Your session has expired. Please log in again.";
    case ResponseCodes.TOKEN_INVALID:
      return "Invalid session. Please log in again.";
    case ResponseCodes.ACCESS_DENIED:
      return "You don't have permission to perform this action.";
    case ResponseCodes.MISSING_AUTH_HEADER:
      return "Authentication required. Please log in.";

    // User management errors
    case ResponseCodes.USERNAME_EXISTS:
      return "Username already exists. Please choose a different one.";
    case ResponseCodes.EMAIL_EXISTS:
      return "Email already exists. Please use a different email.";
    case ResponseCodes.USER_NOT_FOUND:
      return "User not found.";

    // Validation errors
    case ResponseCodes.MISSING_REQUIRED_FIELD:
      return "Please fill in all required fields.";
    case ResponseCodes.INVALID_EMAIL_FORMAT:
      return "Please enter a valid email address.";
    case ResponseCodes.INVALID_PASSWORD_FORMAT:
      return "Password must meet the requirements.";
    case ResponseCodes.INVALID_USERNAME_FORMAT:
      return "Username format is invalid.";
    case ResponseCodes.INVALID_DATE_FORMAT:
      return "Invalid date format.";
    case ResponseCodes.FILE_TOO_LARGE:
      return "File is too large. Please choose a smaller file.";

    // Server errors
    case ResponseCodes.INTERNAL_SERVER_ERROR:
      return "Something went wrong. Please try again later.";
    case ResponseCodes.DATABASE_ERROR:
      return "Database error. Please try again later.";
    case ResponseCodes.FILE_UPLOAD_ERROR:
      return "File upload failed. Please try again.";
    case ResponseCodes.EXTERNAL_API_ERROR:
      return "Service temporarily unavailable. Please try again later.";

    default:
      return (
        fallbackMessage || "An unexpected error occurred. Please try again."
      );
  }
}

/**
 * Check if response indicates success
 */
export function isSuccessResponse(response: ApiResponse): boolean {
  return response.success && response.status >= 200 && response.status < 300;
}

/**
 * Check if response indicates authentication error
 */
export function isAuthError(response: ApiResponse): boolean {
  return (
    response.isAuthError || response.customCode === ResponseCodes.ACCESS_DENIED
  );
}

/**
 * Check if response indicates validation error
 */
export function isValidationError(response: ApiResponse): boolean {
  return response.isValidationError;
}

/**
 * Check if response indicates server error
 */
export function isServerError(response: ApiResponse): boolean {
  return response.isServerError;
}

/**
 * Handle network errors
 */
export function handleNetworkError(): ApiResponse {
  return {
    success: false,
    error: "Network error occurred",
    message: "Please check your internet connection and try again.",
    customCode: 0,
    status: 0,
    isValidationError: false,
    isAuthError: false,
    isServerError: false,
  };
}
