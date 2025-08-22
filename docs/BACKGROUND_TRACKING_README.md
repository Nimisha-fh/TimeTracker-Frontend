# Background Location Tracking

## Overview

The TimeTracker app now supports continuous, whole-day location tracking that runs in the background. This feature automatically starts when a workday begins and stops when the workday ends or the user logs out.

## Features

### Automatic Start/Stop
- **Auto-start**: Background tracking begins automatically when a workday is started
- **Auto-stop**: Background tracking stops when a workday ends or user logs out
- **Resume**: If the app is restarted while a workday is active, background tracking resumes automatically

### Continuous Tracking
- **Balanced accuracy**: Uses `Location.Accuracy.Balanced` for optimal battery life
- **Smart intervals**: 10-second time interval OR 10-meter distance interval (whichever comes first)
- **Background operation**: Continues tracking even when the app is backgrounded

### Local Queue Management
- **Persistent storage**: Location points are stored locally using AsyncStorage
- **Queue limits**: Maximum 5,000 points stored locally to prevent memory issues
- **Automatic upload**: Points are uploaded when:
  - Queue reaches 20 points, OR
  - 60 seconds have passed since last upload, OR
  - App comes to foreground

### Upload Strategy
- **Batch uploads**: Points are uploaded in batches to `/locations/batch`
- **Workday association**: Points are optionally associated with the current workday ID
- **Resilient**: Failed uploads are retried automatically
- **Manual sync**: Users can force upload remaining points via the Sync button

## Technical Implementation

### Background Task
- **Task name**: `TRACK_LOCATION`
- **Registration**: Single task registered once at app startup
- **Location updates**: Handled by `expo-location` with `TaskManager`

### Permissions
- **Foreground**: `ACCESS_FINE_LOCATION` and `ACCESS_COARSE_LOCATION`
- **Background**: `ACCESS_BACKGROUND_LOCATION` (Android), `NSLocationAlwaysUsageDescription` (iOS)
- **Service**: `FOREGROUND_SERVICE` and `WAKE_LOCK` (Android)

### Data Flow
1. **Capture**: Location updates captured by background task
2. **Queue**: Points added to local AsyncStorage queue
3. **Upload**: Automatic upload based on thresholds
4. **Clear**: Queue cleared after successful upload
5. **Display**: Points shown on TrackingScreen map

## User Interface

### TrackingScreen Updates
- **Status display**: Shows background tracking status (ON/OFF)
- **Queue count**: Displays number of points in local queue
- **Last upload**: Shows timestamp of last successful upload
- **Manual controls**: Start/Stop buttons for background tracking
- **Sync button**: Force upload remaining points

### Dev Banner (Development Only)
- **Background status**: ON/OFF indicator
- **Queue length**: Current number of queued points
- **Permission status**: OK/DENIED indicator

## Configuration

### App.json Settings
```json
{
  "expo": {
    "plugins": [
      [
        "expo-location",
        {
          "locationAlwaysAndWhenInUsePermission": "Allow TimeTracker to use your location for activity tracking.",
          "locationAlwaysPermission": "Allow TimeTracker to use your location in the background for continuous activity tracking."
        }
      ]
    ],
    "ios": {
      "infoPlist": {
        "UIBackgroundModes": ["location", "background-processing"],
        "NSLocationAlwaysAndWhenInUseUsageDescription": "TimeTracker needs location access to track your workday activities continuously.",
        "NSLocationAlwaysUsageDescription": "TimeTracker needs background location access to track your workday activities even when the app is not active."
      }
    },
    "android": {
      "permissions": [
        "ACCESS_FINE_LOCATION",
        "ACCESS_COARSE_LOCATION",
        "ACCESS_BACKGROUND_LOCATION",
        "FOREGROUND_SERVICE",
        "WAKE_LOCK"
      ]
    }
  }
}
```

### Service Configuration
- **Upload batch size**: 20 points
- **Upload time interval**: 60 seconds
- **Max queue size**: 5,000 points
- **Location accuracy**: Balanced
- **Time interval**: 10 seconds
- **Distance interval**: 10 meters

## API Integration

### Upload Endpoint
```
POST /locations/batch
{
  "workday_id": "optional_workday_id",
  "date": "YYYY-MM-DD",
  "tz": "Europe/Berlin",
  "points": [
    {
      "lat": 52.5206,
      "lon": 13.4098,
      "ts": 1640995200000,
      "accuracy": 12,
      "speed": 5.2,
      "bearing": 90
    }
  ]
}
```

### Response
```json
{
  "success": true,
  "data": {
    "stored": 20,
    "duplicates": 0
  }
}
```

## Error Handling

### Permission Denial
- **Graceful degradation**: App continues to work without background tracking
- **User feedback**: Clear messages about permission requirements
- **Manual override**: Users can still manually start/stop tracking

### Network Failures
- **Queue persistence**: Points remain in local queue until network is available
- **Automatic retry**: Upload attempts continue when network is restored
- **Queue limits**: Prevents unlimited growth with max 5,000 point limit

### Background Task Failures
- **Task registration**: Single task prevents duplicates
- **Error logging**: Comprehensive error logging for debugging
- **State recovery**: App can recover tracking state on restart

## Testing

### Development Testing
1. **Start workday**: Verify background tracking starts automatically
2. **Background app**: Put app in background and verify tracking continues
3. **Kill app**: Force close app and restart, verify tracking resumes
4. **End workday**: Verify tracking stops automatically
5. **Manual sync**: Test manual upload of queued points

### Production Considerations
- **Battery optimization**: Monitor battery usage impact
- **Data usage**: Track upload frequency and data consumption
- **User feedback**: Monitor permission grant rates
- **Error rates**: Track upload success/failure rates

## Troubleshooting

### Common Issues
1. **Background tracking not starting**: Check permissions and workday status
2. **Points not uploading**: Check network connectivity and API endpoint
3. **High battery usage**: Verify location accuracy settings
4. **Permission denied**: Guide user through settings to enable permissions

### Debug Information
- **Dev banner**: Shows real-time tracking status
- **Console logs**: Comprehensive logging for debugging
- **Queue inspection**: Check AsyncStorage for queued points
- **Task status**: Verify background task registration

## Future Enhancements

### Planned Features
- **Geofencing**: Track entry/exit from work locations
- **Activity detection**: Automatically detect activity types based on movement
- **Battery optimization**: Adaptive tracking intervals based on battery level
- **Offline mode**: Enhanced offline capabilities with larger local storage
- **Privacy controls**: User-configurable tracking preferences


