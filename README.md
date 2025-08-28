# TimeTracker Mobile App

A React Native mobile application built with Expo for time tracking and productivity management.

## 📱 Project Overview

TimeTracker is a cross-platform mobile application designed to help users track their time, manage tasks, and improve productivity. The app features a modern UI with authentication, real-time tracking, and comprehensive session management.

## 🚀 Features

- **User Authentication**: Secure login/register with token-based authentication
- **Time Tracking**: Real-time session tracking with start/stop functionality
- **GPS Tracking**: Foreground-only GPS location tracking with SQLite storage
- **Session History**: View and manage past tracking sessions
- **Profile Management**: User profile customization and settings
- **Cross-Platform**: Works on iOS, Android, and Web
- **Modern UI**: Clean, responsive design with custom theming
- **Offline Support**: AsyncStorage for local data persistence
- **Map Integration**: Real-time map with OSM tiles and GPS route visualization

## 🛠 Tech Stack

### Core Technologies

- **React Native**: 0.79.4
- **Expo**: ~53.0.13
- **TypeScript**: ~5.8.3
- **React**: 19.0.0

### State Management

- **Redux Toolkit**: ^2.8.2
- **React Redux**: ^9.2.0

### Navigation

- **React Navigation**: ^7.1.14
- **Bottom Tabs**: ^7.4.2
- **Stack Navigator**: ^7.4.2

### UI Components

- **React Native Elements**: ^4.0.0-rc.8
- **React Native Gesture Handler**: ^2.26.0
- **React Native Safe Area Context**: ^5.5.0
- **React Native Screens**: ^4.11.1

### Networking & Storage

- **Axios**: ^1.10.0
- **AsyncStorage**: ^2.2.0
- **expo-sqlite**: ^15.2.14

### Location & Maps

- **expo-location**: ^18.1.6
- **react-native-maps**: 1.20.1

### Development Tools

- **Babel**: ^7.25.2
- **Module Resolver**: ^5.0.2

## 📁 Project Structure

```
TimeTracker/
├── src/
│   ├── assets/
│   │   ├── fonts/          # Custom Raleway font family
│   │   └── images/         # App images and icons
│   ├── components/         # Reusable UI components
│   ├── constants/          # App constants and configurations
│   ├── context/           # React Context providers
│   ├── services/
│   │   ├── GPSService/     # GPS tracking service
│   │   ├── GPSSyncService/ # GPS sync service
│   │   └── SQLiteStorage/  # SQLite database service
│   ├── navigation/        # Navigation configuration
│   ├── providers/         # App-wide providers
│   ├── screens/          # Screen components
│   │   ├── auth/         # Authentication screens
│   │   └── ...           # Other app screens
│   ├── services/         # API services and business logic
│   ├── store/           # Redux store and slices
│   └── utils/           # Utility functions and helpers
├── docs/                # Project documentation
├── assets/              # Expo assets
└── ...                  # Configuration files
```

## 🎨 Design System

### Color Palette

- **Primary Orange**: #F7931A
- **Dark Gray**: #444444
- **Medium Gray**: #888888
- **Light Gray**: #F7F7F7
- **White**: #FFFFFF
- **Black**: #000000

### Typography

- **Font Family**: Raleway (Complete font family with all weights)
- **Responsive Scaling**: Custom scale utilities for consistent sizing

## 🔧 Installation & Setup

### Prerequisites

- Node.js (v18 or higher)
- Yarn package manager
- Expo CLI
- iOS Simulator (for iOS development)
- Android Studio (for Android development)

### GPS Tracking Setup

The app includes foreground-only GPS tracking with the following features:

#### Permissions Required:
- **iOS**: Location When In Use (`NSLocationWhenInUseUsageDescription`)
- **Android**: `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION`

#### How GPS Tracking Works:
1. **Foreground Only**: GPS tracking only works when the app is open and active
2. **10-Second Intervals**: GPS points are collected every 10 seconds
3. **SQLite Storage**: Points are stored locally in SQLite database
4. **Offline Support**: Works without internet connection
5. **Automatic Sync**: Points are synced to backend when online (100 points per batch)
6. **Idempotent**: Each point has a unique UUID to prevent duplicates

#### Testing GPS Tracking:
1. Start the app and log in
2. Start a workday
3. Tap the "📍 GPS Tracking" button on the main screen
4. Grant location permissions when prompted
5. Tap "Start Tracking" to begin GPS collection
6. Move around to see GPS points being collected
7. Check the map to see your route
8. Monitor sync status (queued vs synced points)

#### Offline/Online Sync:
- **Offline**: GPS points are stored locally in SQLite
- **Online**: Points are automatically synced every 30 seconds
- **Manual Sync**: Tap "Sync Now" to force immediate sync
- **Batch Size**: 100 points per sync batch

#### Map Features:
- **OSM Tiles**: Uses OpenStreetMap tiles instead of Google Maps
- **Current Location**: Shows your current position with accuracy circle
- **Route Visualization**: Displays your GPS track as a polyline
- **Real-time Updates**: Map updates as new points are collected

### 1. Clone the Repository

```bash
git clone <repository-url>
cd TimeTracker
```

### 2. Install Dependencies

```bash
yarn install
```

### 3. Install Expo CLI (if not already installed)

```bash
npm install -g @expo/cli
```

### 4. Start the Development Server

```bash
# Start Expo development server
yarn start
```

### 5. Run on Different Platforms

```bash
# iOS Simulator
yarn ios

# Android Emulator
yarn android

# Web Browser
yarn web
```

## 📱 Available Scripts

- `yarn start` - Start Expo development server
- `yarn android` - Run on Android emulator
- `yarn ios` - Run on iOS simulator
- `yarn web` - Run in web browser

## 🔐 Authentication Flow

The app implements a secure authentication system with the following features:

### Authentication State Management

- Token-based authentication using AsyncStorage
- Automatic session restoration on app launch
- Secure logout with token cleanup

### User Data Structure

```typescript
interface UserData {
  id: string;
  username: string;
  email: string;
  role: string;
  is_active: boolean;
  created_at: string;
  last_login: string | null;
  first_name?: string | null;
  last_name?: string | null;
  contact_number?: string | null;
  gender?: string | null;
  preferred_language?: string;
  profile_picture?: string | null;
}
```

## 🧭 Navigation Structure

### Root Navigator

- **Loading Screen**: Initial app loading with logo
- **Auth Navigator**: Authentication flow (Login, Register, Forgot Password)
- **Main Navigator**: Main app screens with bottom tabs

### Screen Names

- `Login` - User login screen
- `Register` - User registration screen
- `ForgotPassword` - Password recovery screen
- `Profile` - User profile management

## 📊 State Management

### Redux Store Structure

- **Auth Slice**: User authentication state
- **Future Slices**: Session tracking, user preferences, etc.

### Key Actions

- `checkAuthStatus` - Verify authentication on app launch
- `logout` - Secure user logout
- `setUser` - Update user data
- `setLoading` - Control loading states
- `setError` - Handle error states

## 🔧 Configuration

### Path Aliases

The project uses TypeScript path aliases for clean imports:

```typescript
"@/*": ["./src/*"]
"@colors": ["src/constants/colors"]
"@assets": ["src/assets/*"]
"@components": ["src/components/*"]
"@screens": ["src/screens/*"]
"@services": ["src/services/*"]
"@utils": ["src/utils/*"]
"@navigation": ["src/navigation/*"]
"@context": ["src/context/*"]
```

### Expo Configuration

- **Platform Support**: iOS, Android, Web
- **Orientation**: Portrait mode
- **Architecture**: New architecture enabled
- **Plugins**: Expo Font for custom typography

## 📚 Documentation

Additional documentation is available in the `docs/` directory:

- `AUTHENTICATION_README.md` - Authentication implementation details
- `FRONTEND_RESPONSE_HANDLER_README.md` - API response handling
- `NAVIGATION_README.md` - Navigation structure and patterns
- `PATH_ALIASES_README.md` - TypeScript path configuration
- `REDUX_AXIOS_MIGRATION.md` - State management migration guide

## 🚀 Deployment

### Building for Production

#### Android

```bash
expo build:android
```

#### iOS

```bash
expo build:ios
```

### Publishing Updates

```bash
expo publish
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📝 Development Guidelines

### Code Style

- Use TypeScript for type safety
- Follow React Native best practices
- Use functional components with hooks
- Implement proper error handling
- Write clean, readable code with comments

### File Naming

- Use PascalCase for components: `CustomHeader.tsx`
- Use camelCase for utilities: `scaleUtils.js`
- Use kebab-case for assets: `app-logo.png`

### Import Organization

- Group imports by type (React, third-party, local)
- Use path aliases for clean imports
- Sort imports alphabetically

## 🐛 Troubleshooting

### Common Issues

#### Metro Bundler Issues

```bash
# Clear Metro cache
npx expo start --clear
```

#### iOS Build Issues

```bash
# Clean iOS build
cd ios && rm -rf build && cd ..
```

#### Android Build Issues

```bash
# Clean Android build
cd android && ./gradlew clean && cd ..
```

### Development Environment

- Ensure all dependencies are properly installed
- Check Node.js version compatibility
- Verify Expo CLI installation
- Ensure proper simulator/emulator setup

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 👥 Team

- **Frontend Developer**: [Your Name]
- **UI/UX Designer**: [Designer Name]
- **Backend Developer**: [Backend Developer Name]

## 📞 Support

For support and questions:

- Create an issue in the repository
- Contact the development team
- Check the documentation in the `docs/` directory

---

**Built with ❤️ using React Native and Expo**
