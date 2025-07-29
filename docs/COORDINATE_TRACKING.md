# Coordinate Tracking Feature

## Overview

The coordinate tracking feature automatically stores user location coordinates in the database every 2 minutes for active activities, particularly for walking activities.

## Backend Changes

### ActivityLog Model Updates

1. **Added coordinates field**: Each activity log now stores an array of coordinate objects
2. **Coordinate structure**:
   ```json
   {
     "latitude": 37.78825,
     "longitude": -122.4324,
     "timestamp": "2024-01-15T10:30:00.000Z"
   }
   ```

### New API Endpoint

**POST** `/activity-logs/update-coordinates`

**Request Body**:

```json
{
  "activity_type": "walking",
  "latitude": 37.78825,
  "longitude": -122.4324
}
```

**Response**:

```json
{
  "success": true,
  "data": {
    "activity_log": {
      "id": "...",
      "coordinates": [
        {
          "latitude": 37.78825,
          "longitude": -122.4324,
          "timestamp": "2024-01-15T10:30:00.000Z"
        }
      ]
    }
  }
}
```

## Frontend Changes

### TrackingScreen Updates

1. **Automatic coordinate updates**: Coordinates are sent every 2 minutes (120,000 ms)
2. **Integration with activity tracking**: Coordinates are only sent for active walking activities
3. **Error handling**: Failed coordinate updates are logged but don't stop tracking

### ActivityLogs Service

Added `updateCoordinates()` method to send coordinates to the backend.

## Database Schema

### Activity Logs Collection

```javascript
{
  "_id": ObjectId,
  "user_id": "user_id",
  "activity_type": "walking",
  "start_time": ISODate,
  "end_time": ISODate,
  "duration": 3600,
  "date": ISODate,
  "daily_work_log_id": "daily_work_log_id",
  "coordinates": [
    {
      "latitude": 37.78825,
      "longitude": -122.4324,
      "timestamp": "2024-01-15T10:30:00.000Z"
    }
  ],
  "created_at": ISODate,
  "updated_at": ISODate
}
```

## Usage Flow

1. **User starts walking activity** in MainAppScreen
2. **Automatic navigation** to TrackingScreen
3. **Location tracking begins** with GPS
4. **Every 2 minutes**: Coordinates are sent to backend
5. **Coordinates stored** in activity log
6. **Route visualization** on map
7. **User stops activity**: Coordinate updates stop

## Testing

### Backend Testing

```bash
# Test coordinate update endpoint
curl -X POST http://localhost:5000/activity-logs/update-coordinates \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "activity_type": "walking",
    "latitude": 37.78825,
    "longitude": -122.4324
  }'
```

### Frontend Testing

1. Start work day
2. Start walking activity
3. Navigate to tracking screen
4. Wait 2 minutes
5. Check backend logs for coordinate updates

## Security Considerations

- Coordinates are only stored for active activities
- User must be authenticated
- Coordinates are tied to specific user and activity
- Timestamps are stored for audit trail

## Performance Considerations

- Coordinates are sent every 2 minutes to reduce API calls
- Failed updates don't stop tracking functionality
- Coordinate arrays can grow large for long activities
- Consider cleanup/archiving for old coordinate data
