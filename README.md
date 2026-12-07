# TimeTracker Mobile App

React Native (Expo) app for tracking workdays and activities, with photo capture, analytics, PDF reports and indoor positioning. It talks to the TimeTracker backend (FastAPI and MongoDB).

## Features
**Users**
- Register and log in; tokens are kept in secure storage
- Start and end workdays and activities, with timers and photos
- GPS position shown on a map
- Analytics screen with PDF export
- Indoor navigation with Bluetooth beacons and floor map creation

**Admins**
- Separate admin login
- Manage activity types and users
- Picture gallery, notices and PDF reports

## Tech stack
React Native 0.81, Expo 54, React 19, TypeScript, Redux Toolkit, React Navigation, Axios, expo-location, expo-print, react-native-webview, react-native-beacons-manager (patched with patch-package)

## Run
    yarn install
    yarn start

1. Set the backend address in `backend-config.ts`. A non-empty `NGROK_URL` takes priority over the local addresses.
2. Beacon scanning needs a development build (see `eas.json`) on a real device; it does not work in Expo Go.

Other scripts: `yarn android`, `yarn ios`, `yarn web`.

## Project structure
    App.tsx             entry component
    src/screens/        screens (auth, user and admin)
    src/navigation/     navigators
    src/services/       API, location, beacon and storage services
    src/store/          Redux Toolkit store and slices
    src/components/     shared UI components
    scripts/            development helpers (Windows scripts in scripts/windows/)
    docs/notes/         development notes

## Known limitations
- Beacon and Wi-Fi services include mock modes for development.
- Offline GPS storage and sync services (SQLite) exist in `src/services/` but are not connected to the screens.
- The forgot-password screen has no matching backend endpoint.
- There is no automated test suite.
