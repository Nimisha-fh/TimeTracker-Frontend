# Google Maps Setup Guide

## Prerequisites

1. Google Cloud Console account
2. Google Maps API key

## Setup Instructions

### 1. Get Google Maps API Key

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select an existing one
3. Enable the following APIs:
   - Maps SDK for Android
   - Maps SDK for iOS
   - Places API (optional, for future features)
4. Create credentials (API Key)
5. Restrict the API key to your app's bundle ID

### 2. Configure API Key

1. Open `src/constants/config.ts`
2. Replace `YOUR_GOOGLE_MAPS_API_KEY_HERE` with your actual API key:

```typescript
export const GOOGLE_MAPS_API_KEY = "your_actual_api_key_here";
```

### 3. Platform-specific Configuration

#### Android

1. Add the API key to `app.json`:

```json
{
  "expo": {
    "android": {
      "config": {
        "googleMaps": {
          "apiKey": "your_actual_api_key_here"
        }
      }
    }
  }
}
```

#### iOS

1. Add the API key to `app.json`:

```json
{
  "expo": {
    "ios": {
      "config": {
        "googleMapsApiKey": "your_actual_api_key_here"
      }
    }
  }
}
```

### 4. Build and Test

1. Run `yarn start` to start the development server
2. Test the tracking functionality on a physical device
3. Ensure location permissions are granted

## Features

- Real-time location tracking
- Route visualization on map
- Timer functionality
- GPS signal status
- Start/Stop tracking controls

## Troubleshooting

1. **Map not loading**: Check API key configuration
2. **Location not working**: Ensure location permissions are granted
3. **GPS signal issues**: Test on physical device, not simulator

## Security Notes

- Never commit API keys to version control
- Use environment variables for production
- Restrict API keys to specific bundle IDs
