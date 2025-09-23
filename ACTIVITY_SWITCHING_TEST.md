# 🧪 ACTIVITY SWITCHING TEST SCENARIO

## 📋 Test Scenario: Activity Switching Flow

### **Setup:**
1. User has started a workday
2. Admin has created 3 activities: "Assembly Work", "Quality Check", "Maintenance"
3. User starts "Assembly Work" first
4. User then switches to "Quality Check"
5. User then switches to "Maintenance"

### **Expected Flow:**

#### **Step 1: Start First Activity (Assembly Work)**
```
✅ User clicks "Assembly Work"
✅ Activity starts successfully
✅ Time tracking begins
✅ UI shows "Assembly Work" as active
✅ Toast: "Assembly Work activity started"
```

#### **Step 2: Switch to Second Activity (Quality Check)**
```
✅ User clicks "Quality Check" while "Assembly Work" is active
✅ "Assembly Work" is ended first (POST /activities/end)
✅ 500ms delay to ensure backend is ready
✅ "Quality Check" starts (POST /activities/start)
✅ Time tracking switches to "Quality Check"
✅ UI shows "Quality Check" as active
✅ Toast: "Assembly Work ended" then "Quality Check activity started"
```

#### **Step 3: Switch to Third Activity (Maintenance)**
```
✅ User clicks "Maintenance" while "Quality Check" is active
✅ "Quality Check" is ended first (POST /activities/end)
✅ 500ms delay to ensure backend is ready
✅ "Maintenance" starts (POST /activities/start)
✅ Time tracking switches to "Maintenance"
✅ UI shows "Maintenance" as active
✅ Toast: "Quality Check ended" then "Maintenance activity started"
```

### **Debug Logs Expected:**
```
🔍 [DEV] Starting activity: Assembly Work, type: assembly_work, workdayId: workday_123
🔍 [DEV] Start activity response: {success: true, data: {activity: {id: "act_1", start_ts: 1703123456789}}}
🔍 [DEV] Ending current activity: Assembly Work before starting: Quality Check
🔍 [DEV] Ending activity: Assembly Work, id: act_1, endTime: 1703123456790
🔍 [DEV] End activity response: {success: true, data: {activity: {id: "act_1", end_ts: 1703123456790}}}
🔍 [DEV] Previous activity ended, ready to start: Quality Check
🔍 [DEV] Starting activity: Quality Check, type: quality_check, workdayId: workday_123
🔍 [DEV] Start activity response: {success: true, data: {activity: {id: "act_2", start_ts: 1703123456795}}}
```

### **Backend API Calls Expected:**

#### **Start Assembly Work:**
```bash
POST /activities/start
{
  "workday_id": "workday_123",
  "activity_type": "assembly_work",
  "start_ts": 1703123456789,
  "reason": null,
  "photo_url": null
}
```

#### **End Assembly Work:**
```bash
POST /activities/end
{
  "activity_id": "act_1",
  "end_ts": 1703123456790,
  "reason": null,
  "photo_url": null
}
```

#### **Start Quality Check:**
```bash
POST /activities/start
{
  "workday_id": "workday_123",
  "activity_type": "quality_check",
  "start_ts": 1703123456795,
  "reason": null,
  "photo_url": null
}
```

### **Potential Issues to Check:**

#### **❌ If Backend Issues:**
1. **"Failed to start activity: Another activity is already active"**
   - Backend not properly clearing previous activity state
   - Solution: Backend needs to ensure only one active activity per workday

2. **"Failed to start activity: Invalid activity type"**
   - Backend doesn't recognize the activity type
   - Solution: Backend needs to accept the activity types we're sending

3. **"Failed to start activity: Workday not found"**
   - Backend can't find the workday
   - Solution: Backend needs to properly validate workday existence

4. **"Failed to start activity: Database constraint violation"**
   - Backend database has constraints preventing activity start
   - Solution: Backend needs to handle database constraints properly

#### **✅ If Frontend Issues:**
1. **Activity type mapping returns undefined**
   - Fixed: Added fallback `activity.toLowerCase().replace(/\s+/g, '_')`

2. **Race condition between end/start**
   - Fixed: Added 500ms delay between operations

3. **Missing error handling**
   - Fixed: Added comprehensive error logging and user feedback

### **Test Commands:**

#### **Manual Testing:**
1. Start the app
2. Login as user
3. Start workday
4. Click "Assembly Work" → Should start successfully
5. Click "Quality Check" → Should end Assembly Work and start Quality Check
6. Click "Maintenance" → Should end Quality Check and start Maintenance

#### **Console Monitoring:**
Watch for these debug logs:
- Activity start/end logs
- API response logs
- Error logs (if any)

### **Success Criteria:**
- ✅ All activities can be started
- ✅ Previous activity is always ended before starting new one
- ✅ Time tracking works for all activities
- ✅ No "Failed to start activity" errors
- ✅ Smooth transitions between activities
- ✅ Proper toast notifications

### **Backend Developer Checklist:**
- [ ] Verify `POST /activities/end` properly clears activity state
- [ ] Check if there's a delay needed between end/start operations
- [ ] Validate activity type mapping matches backend expectations
- [ ] Ensure workday state is properly maintained
- [ ] Check database constraints and foreign key relationships
- [ ] Verify error messages are descriptive and helpful
- [ ] Test the complete end/start sequence manually

## 🎯 **EXPECTED RESULT:**
All activity switching should work smoothly with proper time tracking and no errors!
