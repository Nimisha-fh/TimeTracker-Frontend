# Frontend Response Handler Documentation

## Overview

The frontend now includes a comprehensive response handler system that works with the new standardized backend responses. This system provides:

- **Standardized Response Parsing**: Automatically parses backend responses with custom codes
- **Error Type Classification**: Categorizes errors into validation, authentication, server, etc.
- **User-Friendly Messages**: Provides human-readable error messages based on custom codes
- **Type Safety**: Full TypeScript support with proper interfaces
- **Easy Integration**: Simple hooks and utilities for components

## Response Format

The frontend now expects and handles the standardized backend response format:

```typescript
interface BackendResponse<T> {
  success: boolean;
  data: T | null;
  message: string;
  custom_code: number;
}
```

## Frontend Response Interface

The frontend converts backend responses to an enhanced format:

```typescript
interface ApiResponse<T> {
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
```

## Response Codes

The frontend includes all the same response codes as the backend:

```typescript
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
};
```

## Core Functions

### `parseBackendResponse(response, data)`

Parses a backend response and converts it to the frontend format:

```typescript
import { parseBackendResponse } from "@/utils/responseHandler";

const response = await fetch("/api/endpoint");
const data = await response.json();
const parsedResponse = parseBackendResponse(response, data);
```

### `getUserFriendlyMessage(customCode, fallbackMessage?)`

Gets a user-friendly error message based on the custom code:

```typescript
import { getUserFriendlyMessage, ResponseCodes } from "@/utils/responseHandler";

const message = getUserFriendlyMessage(ResponseCodes.INVALID_CREDENTIALS);
// Returns: "Invalid username or password. Please try again."
```

### `isSuccessResponse(response)`

Checks if a response indicates success:

```typescript
import { isSuccessResponse } from "@/utils/responseHandler";

if (isSuccessResponse(response)) {
  // Handle success
}
```

### `isAuthError(response)`

Checks if a response indicates an authentication error:

```typescript
import { isAuthError } from "@/utils/responseHandler";

if (isAuthError(response)) {
  // Handle authentication error
}
```

### `isValidationError(response)`

Checks if a response indicates a validation error:

```typescript
import { isValidationError } from "@/utils/responseHandler";

if (isValidationError(response)) {
  // Handle validation error
}
```

### `isServerError(response)`

Checks if a response indicates a server error:

```typescript
import { isServerError } from "@/utils/responseHandler";

if (isServerError(response)) {
  // Handle server error
}
```

## Error Types

The system categorizes errors into different types:

```typescript
export enum ErrorType {
  VALIDATION = "validation",
  AUTHENTICATION = "authentication",
  AUTHORIZATION = "authorization",
  SERVER = "server",
  NETWORK = "network",
  UNKNOWN = "unknown",
}
```

## Custom Hook: `useErrorHandler`

A custom hook for handling errors in components:

```typescript
import { useErrorHandler } from '@/utils/useErrorHandler';

const MyComponent = () => {
  const { handleApiError, showError, showSuccess } = useErrorHandler();

  const handleApiCall = async () => {
    const response = await apiService.someMethod();

    if (response.success) {
      showSuccess('Operation completed successfully!');
    } else {
      handleApiError(response, 'Operation Failed');
    }
  };

  return (
    // Your component JSX
  );
};
```

## Service Integration

### Updated Auth Service

The Auth service has been updated to use the new response handler:

```typescript
import {
  ApiResponse,
  BackendResponse,
  parseBackendResponse,
  handleNetworkError,
} from "@/utils/responseHandler";

class AuthService {
  private async makeRequest<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    try {
      const response = await fetch(url, options);
      const data: BackendResponse<T> = await response.json();
      return parseBackendResponse(response, data);
    } catch (error) {
      return handleNetworkError();
    }
  }

  async login(credentials: LoginRequest): Promise<ApiResponse<AuthResponse>> {
    return this.makeRequest<AuthResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify(credentials),
    });
  }
}
```

### Updated AuthContext

The AuthContext now handles the new response format:

```typescript
import { isSuccessResponse, isAuthError } from "@/utils/responseHandler";

const login = async (username: string, password: string): Promise<boolean> => {
  try {
    const response = await authService.login({ username, password });

    if (isSuccessResponse(response) && response.data) {
      // Handle success
      return true;
    }

    if (isAuthError(response)) {
      // Handle authentication error
      return false;
    }

    return false;
  } catch (error) {
    return false;
  }
};
```

## Component Usage Examples

### Basic Error Handling

```typescript
import React, { useState } from 'react';
import { Alert } from 'react-native';
import { useAuth } from '@/context/AuthContext';
import { useErrorHandler } from '@/utils/useErrorHandler';

const LoginScreen = () => {
  const [isLoading, setIsLoading] = useState(false);
  const { login } = useAuth();
  const { handleApiError } = useErrorHandler();

  const handleLogin = async () => {
    setIsLoading(true);
    try {
      const success = await login(username, password);
      if (!success) {
        Alert.alert('Login Failed', 'Please check your credentials');
      }
    } catch (error) {
      Alert.alert('Error', 'An unexpected error occurred');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    // Your component JSX
  );
};
```

### Advanced Error Handling

```typescript
import React, { useState } from 'react';
import { useErrorHandler } from '@/utils/useErrorHandler';
import { isValidationError, isAuthError, isServerError } from '@/utils/responseHandler';

const MyComponent = () => {
  const { handleApiError, showError } = useErrorHandler();
  const [isLoading, setIsLoading] = useState(false);

  const handleApiCall = async () => {
    setIsLoading(true);
    try {
      const response = await apiService.someMethod();

      if (response.success) {
        // Handle success
        showSuccess('Operation completed!');
      } else {
        // Handle different error types
        if (isValidationError(response)) {
          handleApiError(response, 'Validation Error');
        } else if (isAuthError(response)) {
          handleApiError(response, 'Authentication Error');
        } else if (isServerError(response)) {
          handleApiError(response, 'Server Error');
        } else {
          handleApiError(response, 'Error');
        }
      }
    } catch (error) {
      showError('Network error occurred');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    // Your component JSX
  );
};
```

## User-Friendly Messages

The system provides user-friendly messages for common error codes:

- **Invalid Credentials**: "Invalid username or password. Please try again."
- **Account Deactivated**: "Your account has been deactivated. Please contact support."
- **Token Expired**: "Your session has expired. Please log in again."
- **Username Exists**: "Username already exists. Please choose a different one."
- **Email Exists**: "Email already exists. Please use a different email."
- **Missing Required Field**: "Please fill in all required fields."
- **Invalid Email Format**: "Please enter a valid email address."
- **Server Error**: "Something went wrong. Please try again later."

## Migration Guide

### Before (Old Format)

```typescript
// Old service method
async login(credentials: LoginRequest): Promise<ApiResponse<AuthResponse>> {
  const response = await fetch('/auth/login', {
    method: 'POST',
    body: JSON.stringify(credentials),
  });

  const data = await response.json();

  if (!response.ok) {
    return {
      error: data.error || 'An error occurred',
      status: response.status,
    };
  }

  return {
    data,
    status: response.status,
  };
}

// Old component usage
const handleLogin = async () => {
  const response = await authService.login(credentials);

  if (response.error) {
    Alert.alert('Error', response.error);
    return;
  }

  // Handle success
};
```

### After (New Format)

```typescript
// New service method
async login(credentials: LoginRequest): Promise<ApiResponse<AuthResponse>> {
  try {
    const response = await fetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });

    const data: BackendResponse<AuthResponse> = await response.json();
    return parseBackendResponse(response, data);
  } catch (error) {
    return handleNetworkError();
  }
}

// New component usage
const handleLogin = async () => {
  const response = await authService.login(credentials);

  if (isSuccessResponse(response)) {
    // Handle success
  } else {
    handleApiError(response, 'Login Failed');
  }
};
```

## Benefits

1. **Consistency**: All API responses are handled consistently
2. **Type Safety**: Full TypeScript support with proper interfaces
3. **Error Classification**: Automatic categorization of different error types
4. **User-Friendly Messages**: Human-readable error messages
5. **Easy Integration**: Simple hooks and utilities for components
6. **Maintainability**: Centralized error handling logic
7. **Debugging**: Custom codes make it easier to identify issues

## Testing

You can test the response handler by:

1. Making API calls to your backend endpoints
2. Checking that responses are properly parsed
3. Verifying that error messages are user-friendly
4. Testing different error scenarios (validation, auth, server errors)

The system is designed to work seamlessly with the new backend response format and provides a robust foundation for handling all types of API responses in your React Native application.
