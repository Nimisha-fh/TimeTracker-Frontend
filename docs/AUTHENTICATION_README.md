# Authentication Flow Implementation

This document describes the complete authentication flow implementation for the TimeTracker mobile app.

## Overview

The authentication system includes:

- **Login Screen**: User authentication with username/password
- **Registration Screen**: New user account creation
- **Forgot Password Screen**: Password reset functionality
- **Main App Screen**: Dashboard after successful authentication
- **Authentication Service**: API integration and token management

## Features

### 🔐 Authentication Features

- Secure login with username and password
- User registration with email validation
- Password strength validation
- JWT token management (access + refresh tokens)
- Automatic token refresh
- Secure logout functionality
- Persistent authentication state

### 🎨 UI/UX Features

- Modern, responsive design
- Beautiful animations using Lottie
- Form validation with user-friendly error messages
- Loading states and error handling
- Keyboard-aware forms
- Consistent styling with the app's design system

## File Structure

```
src/
├── services/
│   └── Auth/
│       └── index.ts                 # Authentication service
├── screens/
│   ├── auth/
│   │   ├── LoginScreen.tsx         # Login screen
│   │   ├── RegisterScreen.tsx      # Registration screen
│   │   ├── ForgotPasswordScreen.tsx # Password reset screen
│   │   └── index.ts                # Auth screens export
│   └── MainAppScreen.tsx           # Main app dashboard
├── constants/
│   └── colors.js                   # Color definitions
└── utils/
    └── scaleUtils.js               # Responsive scaling utilities
```

## Authentication Service

The `authService` provides the following methods:

### Core Authentication

- `login(credentials)`: Authenticate user and get tokens
- `register(userData)`: Create new user account
- `logout()`: Clear tokens and logout user
- `getProfile()`: Fetch current user profile
- `refreshToken()`: Refresh access token using refresh token

### Token Management

- `setTokens(accessToken, refreshToken)`: Store tokens securely
- `getAccessToken()`: Retrieve stored access token
- `getRefreshToken()`: Retrieve stored refresh token
- `clearTokens()`: Remove all stored tokens
- `isAuthenticated()`: Check if user is currently authenticated

## API Integration

The authentication service integrates with your Flask backend:

### Endpoints Used

- `POST /login` - User authentication
- `POST /register` - User registration
- `POST /logout` - User logout
- `GET /profile` - Get user profile
- `POST /refresh` - Refresh access token

### Configuration

Update the `API_BASE_URL` in `src/services/Auth/index.ts` to match your backend URL:

```typescript
const API_BASE_URL = "http://your-backend-url:5000";
```

## Usage Examples

### Login Flow

```typescript
import authService from "../services/Auth";

const handleLogin = async () => {
  const response = await authService.login({
    username: "user123",
    password: "password123",
  });

  if (response.data) {
    // Store tokens and navigate to main app
    await authService.setTokens(
      response.data.access_token,
      response.data.refresh_token
    );
    // Navigate to main app
  }
};
```

### Registration Flow

```typescript
const handleRegister = async () => {
  const response = await authService.register({
    username: "newuser",
    email: "user@example.com",
    password: "securePassword123!",
    role: "observer",
  });

  if (response.data) {
    // Account created successfully
    // Automatically logged in with tokens
  }
};
```

### Check Authentication Status

```typescript
const checkAuth = async () => {
  const isAuthenticated = await authService.isAuthenticated();
  if (isAuthenticated) {
    // User is logged in, show main app
  } else {
    // User needs to login, show login screen
  }
};
```

## Form Validation

### Login Validation

- Username and password are required
- Username is trimmed and validated

### Registration Validation

- Username: minimum 3 characters
- Email: valid email format
- Password: meets security requirements
- Password confirmation: matches password

### Password Requirements

- Minimum 8 characters
- At least one uppercase letter
- At least one lowercase letter
- At least one digit
- At least one special character

## Error Handling

The authentication system includes comprehensive error handling:

- Network errors
- API errors with user-friendly messages
- Form validation errors
- Token expiration handling
- Automatic retry mechanisms

## Security Features

- Secure token storage using AsyncStorage
- Password strength validation
- JWT token management
- Automatic token refresh
- Secure logout with token cleanup

## Styling and Theming

The authentication screens use a consistent design system:

- **Colors**: Defined in `src/constants/colors.js`
- **Scaling**: Responsive design using `src/utils/scaleUtils.js`
- **Components**: React Native Elements for consistent UI
- **Animations**: Lottie animations for enhanced UX

## Getting Started

1. **Install Dependencies**: Make sure all required packages are installed
2. **Configure Backend URL**: Update `API_BASE_URL` in the auth service
3. **Start Backend**: Ensure your Flask backend is running
4. **Run the App**: Start the React Native app

## Testing the Authentication Flow

1. **Registration**: Create a new account using the registration screen
2. **Login**: Test login with the created credentials
3. **Profile**: Verify user profile information is displayed correctly
4. **Logout**: Test the logout functionality
5. **Token Persistence**: Restart the app to verify tokens are persisted

## Customization

### Adding New Fields

To add new fields to registration:

1. Update the `RegisterRequest` interface in the auth service
2. Add the field to the registration form
3. Update the backend registration endpoint
4. Add validation for the new field

### Styling Changes

To customize the appearance:

1. Modify colors in `src/constants/colors.js`
2. Update styles in individual screen components
3. Adjust scaling values in `src/utils/scaleUtils.js`

### Adding New Screens

To add new authentication-related screens:

1. Create the screen component
2. Add it to the navigation in `App.tsx`
3. Export it from `src/screens/auth/index.ts`

## Troubleshooting

### Common Issues

1. **Network Errors**: Check if backend is running and URL is correct
2. **Token Issues**: Verify token storage and refresh logic
3. **Validation Errors**: Check form validation rules
4. **Styling Issues**: Verify color constants and scaling utilities

### Debug Tips

- Check console logs for API responses
- Verify AsyncStorage token persistence
- Test with different network conditions
- Validate backend API endpoints

## Future Enhancements

Potential improvements for the authentication system:

- Biometric authentication
- Social login integration
- Two-factor authentication
- Password change functionality
- Account deletion
- Email verification
- Session management
- Offline authentication support
