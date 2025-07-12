# Redux and Axios Migration

This document outlines the migration from React Context to Redux for state management and the implementation of Axios with interceptors for API calls.

## Changes Made

### 1. Redux Store Setup

- **Store Structure**: Created a centralized Redux store with RTK (Redux Toolkit)
- **Auth Slice**: Implemented authentication state management with async thunks
- **Hooks**: Created typed Redux hooks for easier state access

### 2. Axios Provider with Interceptors

- **Request Interceptor**: Automatically adds authentication tokens to requests
- **Response Interceptor**: Handles token refresh and automatic logout on 401 errors
- **Error Handling**: Centralized error handling for network requests

### 3. Auth Service Refactor

- **Axios Integration**: Replaced fetch with axios for all API calls
- **Redux Integration**: Auth service now dispatches Redux actions for state updates
- **Token Management**: Automatic token refresh and storage management

### 4. Component Updates

- **Removed AuthContext**: All components now use Redux for state management
- **Updated Screens**: Login, Register, Profile, and MainApp screens updated to use Redux
- **Navigation**: RootNavigator updated to use Redux state for authentication checks

## File Structure

```
src/
├── providers/
│   ├── AxiosProvider.tsx      # Axios instance with interceptors
│   ├── ReduxProvider.tsx      # Redux store provider
│   └── AppProvider.tsx        # Combined providers
├── store/
│   ├── index.ts              # Redux store configuration
│   ├── hooks.ts              # Typed Redux hooks
│   └── slices/
│       └── authSlice.ts      # Authentication state management
└── services/
    └── Auth/
        └── index.ts          # Updated auth service with axios
```

## Key Features

### Axios Interceptors

1. **Request Interceptor**: Automatically adds Bearer token to all requests
2. **Response Interceptor**:
   - Handles 401 errors with automatic token refresh
   - Retries failed requests with new tokens
   - Logs out user if refresh fails

### Redux State Management

1. **Authentication State**: User data, authentication status, loading states
2. **Async Actions**: Login, register, logout, and profile fetching
3. **Error Handling**: Centralized error state management

### Benefits

1. **Centralized State**: All app state managed in one place
2. **Automatic Token Management**: No manual token handling needed
3. **Better Error Handling**: Consistent error handling across the app
4. **Type Safety**: Full TypeScript support with typed hooks
5. **Scalability**: Easy to add new slices and features

## Usage

### In Components

```typescript
import { useAppSelector, useAppDispatch } from "@/store/hooks";
import { getAuthService } from "@/services/Auth";

const MyComponent = () => {
  const { user, loading, error } = useAppSelector((state) => state.auth);
  const dispatch = useAppDispatch();

  const handleLogin = async () => {
    const authService = getAuthService();
    const response = await authService.login({ username, password });
    // Redux state automatically updated
  };
};
```

### API Calls

```typescript
import { useAxios } from "@/providers/AxiosProvider";

const MyComponent = () => {
  const { axiosInstance } = useAxios();

  const fetchData = async () => {
    const response = await axiosInstance.get("/api/data");
    // Token automatically added, refresh handled if needed
  };
};
```

## Dependencies Required

Make sure to install these dependencies:

```bash
npm install @reduxjs/toolkit react-redux axios
```

## Migration Notes

- AuthContext has been completely removed
- All authentication logic moved to Redux and Auth service
- Components now use Redux hooks instead of useContext
- API calls use axios with automatic token management
- Error handling is now centralized in Redux state
