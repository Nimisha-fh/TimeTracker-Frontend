# Backend Requirements for Indoor Navigation - SIMPLE VERSION

## 🔴 Problem
Frontend is sending position data but backend returns **422 Unprocessable Entity** error.

---

## ✅ What Backend Needs to Do

### 1. Create Endpoint: `POST /indoor-navigation/position`

### 2. Accept This Request Format:

```json
{
  "map_id": "map_507f1f77bcf86cd799439011",
  "workday_id": "workday_507f1f77bcf86cd799439012",
  "beacon_readings": [
    {
      "beacon_id": "010",
      "uuid": "B9407F30-F5F8-466E-AFF9-25557B621B60",
      "major": 12345,
      "minor": 1,
      "rssi": -65,
      "timestamp": 1705320000000
    }
    // Can be empty array [] if no beacons detected
  ],
  "wifi_readings": [
    {
      "ssid": "LogiLab-WiFi-1",
      "bssid": "00:11:22:33:44:55",
      "rssi": -45,
      "frequency": 2412,
      "timestamp": 1705320000000
    }
    // Can be empty array [] if no WiFi detected
  ],
  "positioning_method": "beacon",  // or "wifi" or "hybrid"
  "timestamp": 1705320000000
}
```

### 3. Return This Response:

```json
{
  "success": true,
  "data": {
    "position": {
      "x": 5.2,
      "y": 3.1,
      "accuracy": 1.5,
      "timestamp": 1705320000000
    },
    "zone": {
      "zone_id": "zone_2",
      "zone_name": "Robot/AGV Area"
    },
    "positioning_method": "beacon"
  }
}
```

---

## 🔧 Backend Implementation (Python/FastAPI Example)

```python
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from typing import List, Optional

router = APIRouter()

# Request model
class BeaconReading(BaseModel):
    beacon_id: str
    uuid: str
    major: int
    minor: int
    rssi: int
    distance: Optional[float] = None
    timestamp: int

class WiFiReading(BaseModel):
    ssid: str
    bssid: str
    rssi: int
    frequency: int
    timestamp: int

class PositionRequest(BaseModel):
    map_id: str
    workday_id: str
    beacon_readings: List[BeaconReading] = []  # ✅ Can be empty
    wifi_readings: List[WiFiReading] = []      # ✅ Can be empty
    positioning_method: str  # "beacon", "wifi", or "hybrid"
    timestamp: int

@router.post("/indoor-navigation/position")
async def record_position(
    request: PositionRequest,
    current_user: User = Depends(get_current_user)
):
    # 1. Validate map_id exists
    map_data = await get_map(request.map_id, current_user.id)
    if not map_data:
        raise HTTPException(status_code=404, detail="Map not found")
    
    # 2. Validate workday_id exists
    workday = await get_workday(request.workday_id, current_user.id)
    if not workday:
        raise HTTPException(status_code=404, detail="Workday not found")
    
    # 3. Check if we have any positioning data
    if len(request.beacon_readings) == 0 and len(request.wifi_readings) == 0:
        raise HTTPException(
            status_code=400, 
            detail="No positioning data available. Need at least beacon or WiFi readings."
        )
    
    # 4. Calculate position based on available data
    position = None
    accuracy = None
    method_used = None
    
    # Priority: Beacons → WiFi → Hybrid
    if len(request.beacon_readings) >= 3:
        # Use beacons (trilateration)
        position = calculate_position_from_beacons(request.beacon_readings, map_data)
        accuracy = 2.0
        method_used = "beacon"
        
        # If WiFi also available, use hybrid
        if len(request.wifi_readings) >= 2:
            wifi_position = calculate_position_from_wifi(request.wifi_readings, map_data)
            position = {
                "x": position["x"] * 0.7 + wifi_position["x"] * 0.3,
                "y": position["y"] * 0.7 + wifi_position["y"] * 0.3
            }
            accuracy = 1.5
            method_used = "hybrid"
            
    elif len(request.wifi_readings) >= 3:
        # Fallback: Use WiFi fingerprinting
        position = calculate_position_from_wifi(request.wifi_readings, map_data)
        accuracy = 3.0
        method_used = "wifi"
        
    elif len(request.beacon_readings) >= 2 and len(request.wifi_readings) >= 2:
        # Hybrid: Both available but individually insufficient
        beacon_pos = calculate_position_from_beacons(request.beacon_readings, map_data)
        wifi_pos = calculate_position_from_wifi(request.wifi_readings, map_data)
        position = {
            "x": beacon_pos["x"] * 0.5 + wifi_pos["x"] * 0.5,
            "y": beacon_pos["y"] * 0.5 + wifi_pos["y"] * 0.5
        }
        accuracy = 3.5
        method_used = "hybrid"
        
    elif len(request.wifi_readings) >= 1:
        # Try WiFi even with fewer signals
        position = calculate_position_from_wifi(request.wifi_readings, map_data)
        accuracy = 4.0
        method_used = "wifi"
        
    else:
        raise HTTPException(
            status_code=400,
            detail="Insufficient data for positioning"
        )
    
    # 5. Detect zone
    zone = detect_zone(position, map_data)
    
    # 6. Save position to database
    await save_position(
        user_id=current_user.id,
        map_id=request.map_id,
        workday_id=request.workday_id,
        position=position,
        accuracy=accuracy,
        positioning_method=method_used,
        beacon_readings=request.beacon_readings,
        wifi_readings=request.wifi_readings,
        timestamp=request.timestamp
    )
    
    # 7. Return response
    return {
        "success": True,
        "data": {
            "position": {
                "x": position["x"],
                "y": position["y"],
                "accuracy": accuracy,
                "timestamp": request.timestamp
            },
            "zone": {
                "zone_id": zone["id"] if zone else None,
                "zone_name": zone["name"] if zone else None
            },
            "positioning_method": method_used
        }
    }
```

---

## ⚠️ Important Rules

1. **Accept Empty Arrays**
   - ✅ `beacon_readings: []` is OK
   - ✅ `wifi_readings: []` is OK
   - ❌ Don't return 422 for empty arrays

2. **Error Codes**
   - ✅ 422: Only for validation errors (missing required fields, wrong types)
   - ✅ 400: For insufficient data (both arrays empty, not enough signals)
   - ✅ 404: For map_id or workday_id not found

3. **Positioning Logic**
   - ✅ Try beacons first (if 3+ beacons)
   - ✅ Fallback to WiFi fingerprinting (if beacons insufficient)
   - ✅ Use hybrid if both available

---

## 🧪 Quick Test Endpoint (Temporary)

If you want to test quickly, use this simple endpoint:

```python
@router.post("/indoor-navigation/position")
async def record_position(request: PositionRequest):
    # Just accept and return success (for testing)
    print(f"Received: map_id={request.map_id}, workday_id={request.workday_id}")
    print(f"Beacons: {len(request.beacon_readings)}, WiFi: {len(request.wifi_readings)}")
    
    return {
        "success": True,
        "data": {
            "position": {
                "x": 5.0,
                "y": 5.0,
                "accuracy": 2.0,
                "timestamp": request.timestamp
            },
            "zone": None,
            "positioning_method": request.positioning_method
        }
    }
```

This will help you see if the request format is correct.

---

## 📋 Checklist for Backend Team

- [ ] Endpoint `POST /indoor-navigation/position` exists
- [ ] Accepts `map_id` (string, required)
- [ ] Accepts `workday_id` (string, required)
- [ ] Accepts `beacon_readings` (array, can be empty)
- [ ] Accepts `wifi_readings` (array, can be empty)
- [ ] Accepts `positioning_method` ("beacon", "wifi", or "hybrid")
- [ ] Accepts `timestamp` (number, required)
- [ ] Validates `map_id` exists in database
- [ ] Validates `workday_id` exists in database
- [ ] Returns 400 (not 422) if both arrays empty
- [ ] Returns 404 if map_id or workday_id not found
- [ ] Implements WiFi fingerprinting as fallback
- [ ] Returns position in response

---

## 🚀 Summary

**Backend needs to:**
1. ✅ Accept the request format shown above
2. ✅ Accept empty arrays (don't reject them)
3. ✅ Validate map_id and workday_id exist
4. ✅ Calculate position from beacons or WiFi
5. ✅ Return position in response

**The 422 error will stop once backend:**
- Accepts empty arrays
- Validates correctly
- Returns proper response format



