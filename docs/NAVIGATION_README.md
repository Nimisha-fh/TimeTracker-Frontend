# Navigation Structure

This document describes the complete navigation structure implemented for the TimeTracker mobile app.

## Overview

The navigation system uses React Navigation with a hierarchical structure:

- **Root Navigator**: Manages authentication state and switches between auth and main flows
- **Auth Navigator**: Handles authentication screens (Login, Register, Forgot Password)
- **Main Navigator**: Wraps the bottom tab navigator for the main app
- **Bottom Tab Navigator**: Provides tab-based navigation for the main app features

## Navigation Architecture

```
App.tsx
├── AuthProvider (Context)
└── RootNavigator
    ├── Auth Navigator (when not authenticated)
    │   ├── Login Screen
    │   ├── Register Screen
    │   └── Forgot Password Screen
    └── Main Navigator (when authenticated)
        └── Bottom Tab Navigator
            ├── Home (Dashboard)
            ├── Tracking
            ├── History
            └── Profile
```

## File Structure

```
src/
├── navigation/
│   ├── types.ts                    # Navigation type definitions
│   ├── RootNavigator.tsx           # Root navigation container
│   ├── AuthNavigator.tsx           # Authentication stack
│   ├── MainNavigator.tsx           # Main app stack
│   ├── BottomTabNavigator.tsx      # Bottom tab navigation
│   └── index.ts                    # Navigation exports
├── context/
│   └── AuthContext.tsx             # Authentication context
└── screens/
    ├── auth/
    │   ├── LoginScreen.tsx
    │   ├── RegisterScreen.tsx
    │   ├── ForgotPasswordScreen.tsx
    │   └── index.ts
    ├── MainAppScreen.tsx           # Dashboard
    ├── TrackingScreen.tsx          # Time tracking
    ├── HistoryScreen.tsx           # History view
    └── ProfileScreen.tsx           # User profile
```

## Navigation Types

### Root Stack

- `Auth`: Authentication flow
- `Main`: Main application flow

### Auth Stack

- `Login`: User login screen
- `Register`: User registration screen
- `ForgotPassword`: Password reset screen

### Main Stack

- `Dashboard`: Main dashboard (wraps bottom tabs)
- `Profile`: User profile screen
- `Settings`: App settings
- `Tracking`: Time tracking functionality
- `History`: Tracking history

### Bottom Tab

- `Home`: Dashboard/home screen
- `Tracking`: Time tracking
- `History`: History and reports
- `Profile`: User profile

## Authentication Flow

### State Management

The authentication state is managed through React Context (`AuthContext`) which provides:

- `isAuthenticated`: Boolean indicating if user is logged in
- `user`: Current user data
- `login()`: Login function
- `register()`: Registration function
- `logout()`: Logout function
- `loading`: Loading state

### Flow Description

1. **App Launch**: RootNavigator checks authentication status
2. **Not Authenticated**: Shows AuthNavigator with Login screen
3. **Login/Register**: User authenticates through AuthContext
4. **Authenticated**: Automatically switches to MainNavigator
5. **Logout**: Clears tokens and returns to AuthNavigator

## Screen Navigation

### Authentication Screens

- **LoginScreen**: Username/password authentication
- **RegisterScreen**: New user registration with validation
- **ForgotPasswordScreen**: Password reset functionality

### Main App Screens

- **MainAppScreen**: Dashboard with user info and quick actions
- **TrackingScreen**: Time tracking interface (placeholder)
- **HistoryScreen**: Tracking history and reports (placeholder)
- **ProfileScreen**: User profile and settings

## Navigation Features

### Type Safety

All navigation is fully typed with TypeScript:

```typescript
import { StackNavigationProp } from "@react-navigation/stack";
import { AuthStackParamList } from "../navigation/types";

type LoginScreenNavigationProp = StackNavigationProp<
  AuthStackParamList,
  "Login"
>;
```

### Consistent Styling

- Header styling with brand colors
- Tab bar with custom icons
- Consistent navigation patterns

### Authentication Integration

- Automatic navigation based on auth state
- Protected routes
- Seamless login/logout transitions

## Usage Examples

### Navigation in Screens

```typescript
// In a screen component
const LoginScreen: React.FC<LoginScreenProps> = ({ navigation }) => {
  const { login } = useAuth();

  const handleLogin = async () => {
    const success = await login(username, password);
    if (success) {
      // Automatically navigates to main app
    }
  };

  return (
    // Screen content
  );
};
```

### Using Auth Context

```typescript
// In any component
const { user, logout, isAuthenticated } = useAuth();

const handleLogout = async () => {
  await logout();
  // Automatically navigates to login
};
```

### Navigation Between Auth Screens

```typescript
// Navigate to register
navigation.navigate("Register");

// Navigate to forgot password
navigation.navigate("ForgotPassword");

// Go back to login
navigation.navigate("Login");
```

## Tab Navigation

### Bottom Tab Structure

The bottom tab navigator provides easy access to main app features:

1. **Home (Dashboard)**: Main overview and quick actions
2. **Tracking**: Time tracking functionality
3. **History**: View tracking history and reports
4. **Profile**: User settings and profile management

### Tab Icons

- Home: `home` / `home-outline`
- Tracking: `timer` / `timer-outline`
- History: `list` / `list-outline`
- Profile: `person` / `person-outline`

## Customization

### Adding New Screens

1. Create the screen component
2. Add to appropriate navigator
3. Update navigation types
4. Add navigation logic

### Modifying Navigation Flow

1. Update navigation types in `types.ts`
2. Modify navigator components
3. Update screen components as needed

### Styling Changes

- Modify header styles in navigator components
- Update tab bar styling in BottomTabNavigator
- Adjust screen-specific navigation options

## Best Practices

### Navigation Patterns

- Use typed navigation props
- Leverage AuthContext for state management
- Keep navigation logic in navigator components
- Use consistent screen naming

### Performance

- Lazy load screens when possible
- Minimize navigation state updates
- Use appropriate navigation patterns for the use case

### User Experience

- Provide clear navigation feedback
- Use consistent icons and labels
- Maintain navigation state appropriately
- Handle edge cases (network errors, etc.)

## Troubleshooting

### Common Issues

1. **Type Errors**: Ensure navigation types are properly imported
2. **Navigation Not Working**: Check if AuthContext is properly set up
3. **Screen Not Found**: Verify screen is registered in navigator
4. **Authentication Issues**: Check AuthContext implementation

### Debug Tips

- Use React Navigation DevTools
- Check console for navigation errors
- Verify AuthContext state
- Test navigation flow step by step

## Future Enhancements

Potential improvements for the navigation system:

- **Deep Linking**: Support for deep links and URL handling
- **Analytics**: Navigation analytics and user flow tracking
- **Animations**: Custom transition animations
- **Accessibility**: Enhanced accessibility features
- **Offline Support**: Navigation state persistence
- **Biometric Auth**: Integration with device biometrics
