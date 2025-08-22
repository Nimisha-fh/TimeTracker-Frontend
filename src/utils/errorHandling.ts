// 🔥 SECURITY & ERROR HANDLING: Consistent error codes and messages
// Maps backend error codes to user-friendly messages
// Ensures consistent error handling across the app

export enum AuthErrorCode {
  INVALID_CREDENTIALS = 'INVALID_CREDENTIALS',
  EMAIL_EXISTS = 'EMAIL_EXISTS',
  USERNAME_EXISTS = 'USERNAME_EXISTS',
  WEAK_PASSWORD = 'WEAK_PASSWORD',
  INVALID_EMAIL = 'INVALID_EMAIL',
  UNAUTHORIZED = 'UNAUTHORIZED',
  INVALID_REFRESH_TOKEN = 'INVALID_REFRESH_TOKEN',
  REFRESH_TOKEN_EXPIRED = 'REFRESH_TOKEN_EXPIRED',
  ACCOUNT_LOCKED = 'ACCOUNT_LOCKED',
  NETWORK_ERROR = 'NETWORK_ERROR',
  UNKNOWN_ERROR = 'UNKNOWN_ERROR',
}

export interface ApiError {
  success: false;
  message: string;
  customCode?: string;
  status?: number;
}

// 🔥 SECURITY: User-friendly error messages (no sensitive info)
const ERROR_MESSAGES: Record<AuthErrorCode, string> = {
  [AuthErrorCode.INVALID_CREDENTIALS]: 'Invalid credentials. Please check your username/email and password.',
  [AuthErrorCode.EMAIL_EXISTS]: 'An account with this email already exists.',
  [AuthErrorCode.USERNAME_EXISTS]: 'This username is already taken.',
  [AuthErrorCode.WEAK_PASSWORD]: 'Password must be at least 8 characters with letters and numbers.',
  [AuthErrorCode.INVALID_EMAIL]: 'Please enter a valid email address.',
  [AuthErrorCode.UNAUTHORIZED]: 'You are not authorized to perform this action.',
  [AuthErrorCode.INVALID_REFRESH_TOKEN]: 'Your session has expired. Please log in again.',
  [AuthErrorCode.REFRESH_TOKEN_EXPIRED]: 'Your session has expired. Please log in again.',
  [AuthErrorCode.ACCOUNT_LOCKED]: 'Your account has been temporarily locked. Please try again later.',
  [AuthErrorCode.NETWORK_ERROR]: 'Network error. Please check your connection and try again.',
  [AuthErrorCode.UNKNOWN_ERROR]: 'An unexpected error occurred. Please try again.',
};

// 🔥 SECURITY: Map backend error codes to frontend codes
const BACKEND_ERROR_MAP: Record<string, AuthErrorCode> = {
  'INVALID_CREDENTIALS': AuthErrorCode.INVALID_CREDENTIALS,
  'EMAIL_EXISTS': AuthErrorCode.EMAIL_EXISTS,
  'USERNAME_EXISTS': AuthErrorCode.USERNAME_EXISTS,
  'WEAK_PASSWORD': AuthErrorCode.WEAK_PASSWORD,
  'INVALID_EMAIL': AuthErrorCode.INVALID_EMAIL,
  'UNAUTHORIZED': AuthErrorCode.UNAUTHORIZED,
  'INVALID_REFRESH_TOKEN': AuthErrorCode.INVALID_REFRESH_TOKEN,
  'REFRESH_TOKEN_EXPIRED': AuthErrorCode.REFRESH_TOKEN_EXPIRED,
  'ACCOUNT_LOCKED': AuthErrorCode.ACCOUNT_LOCKED,
};

export class AuthError extends Error {
  public readonly code: AuthErrorCode;
  public readonly status?: number;
  public readonly originalError?: any;

  constructor(code: AuthErrorCode, message?: string, status?: number, originalError?: any) {
    super(message || ERROR_MESSAGES[code]);
    this.name = 'AuthError';
    this.code = code;
    this.status = status;
    this.originalError = originalError;
  }
}

// 🔥 SECURITY: Parse backend error response and return consistent error
export function parseAuthError(error: any): AuthError {
  // Handle network errors
  if (error.code === 'ERR_NETWORK' || error.message?.includes('Network Error')) {
    return new AuthError(AuthErrorCode.NETWORK_ERROR);
  }

  // Handle axios error response
  if (error.response?.data) {
    const backendError = error.response.data;
    const customCode = backendError.customCode || backendError.custom_code;
    const status = error.response.status;

    // Map backend error code to frontend code
    if (customCode && BACKEND_ERROR_MAP[customCode]) {
      return new AuthError(
        BACKEND_ERROR_MAP[customCode],
        backendError.message,
        status,
        error
      );
    }

    // Handle HTTP status codes
    switch (status) {
      case 401:
        return new AuthError(AuthErrorCode.UNAUTHORIZED, backendError.message, status, error);
      case 409:
        if (backendError.message?.includes('email')) {
          return new AuthError(AuthErrorCode.EMAIL_EXISTS, backendError.message, status, error);
        }
        if (backendError.message?.includes('username')) {
          return new AuthError(AuthErrorCode.USERNAME_EXISTS, backendError.message, status, error);
        }
        break;
      case 423:
        return new AuthError(AuthErrorCode.ACCOUNT_LOCKED, backendError.message, status, error);
    }

    // Return backend message if available
    return new AuthError(
      AuthErrorCode.UNKNOWN_ERROR,
      backendError.message || ERROR_MESSAGES[AuthErrorCode.UNKNOWN_ERROR],
      status,
      error
    );
  }

  // Handle generic errors
  return new AuthError(AuthErrorCode.UNKNOWN_ERROR, error.message, undefined, error);
}

// 🔥 SECURITY: Get user-friendly error message
export function getErrorMessage(error: AuthError | any): string {
  if (error instanceof AuthError) {
    return error.message;
  }
  
  if (typeof error === 'string') {
    return error;
  }
  
  if (error?.message) {
    return error.message;
  }
  
  return ERROR_MESSAGES[AuthErrorCode.UNKNOWN_ERROR];
}

// 🔥 SECURITY: Check if error requires logout
export function requiresLogout(error: AuthError): boolean {
  return [
    AuthErrorCode.UNAUTHORIZED,
    AuthErrorCode.INVALID_REFRESH_TOKEN,
    AuthErrorCode.REFRESH_TOKEN_EXPIRED,
  ].includes(error.code);
}

// 🔥 SECURITY: Check if error is retryable
export function isRetryableError(error: AuthError): boolean {
  return [
    AuthErrorCode.NETWORK_ERROR,
    AuthErrorCode.UNKNOWN_ERROR,
  ].includes(error.code);
}

// 🔥 SECURITY: Log error without sensitive information
export function logError(error: AuthError, context?: string): void {
  const logData = {
    code: error.code,
    status: error.status,
    context,
    timestamp: new Date().toISOString(),
  };
  
  console.error('Auth Error:', logData);
  
  // Log original error details in development only
  if (__DEV__ && error.originalError) {
    console.error('Original Error:', error.originalError);
  }
}
