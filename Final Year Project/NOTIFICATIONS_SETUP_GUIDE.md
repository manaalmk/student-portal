# 🔔 Notifications System - Setup Guide

## ✅ What's Been Done

### 1. Backend API Created ✅
- Created `backend/notifications_api.js` with all CRUD operations
- Added notification routes to `server.js`
- Backend running on http://localhost:5000

### 2. Frontend Component Ready ✅
- `NotificationPanel.js` component already exists and is properly implemented
- Integrated in TeacherDashboard and StudentDashboard
- Real-time updates using Supabase subscriptions

### 3. SQL Schema Ready ✅
- Created `create_notifications_table.sql` with complete schema
- Includes indexes for performance
- RLS policies configured

---

## 🚀 Setup Steps

### Step 1: Create Notifications Table in Database

1. **Open Supabase Dashboard**
   - Go to https://supabase.com/dashboard
   - Select your project

2. **Run SQL Script**
   - Click "SQL Editor" in the left sidebar
   - Click "New Query"
   - Copy the contents of `create_notifications_table.sql`
   - Paste and click "Run"

**Or run this SQL directly:**

```sql
-- Create notifications table
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  type VARCHAR(20) DEFAULT 'info' CHECK (type IN ('info', 'success', 'warning', 'error')),
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_is_read ON notifications(is_read);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON notifications(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON notifications(user_id, is_read) WHERE is_read = FALSE;

-- Enable RLS
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view their own notifications"
  ON notifications FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update their own notifications"
  ON notifications FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own notifications"
  ON notifications FOR DELETE
  USING (auth.uid() = user_id);

CREATE POLICY "Allow service role to insert notifications"
  ON notifications FOR INSERT
  WITH CHECK (true);

-- Grant permissions
GRANT ALL ON notifications TO authenticated;
GRANT ALL ON notifications TO service_role;
```

3. **Verify Table Created**
   - Go to "Table Editor" in Supabase
   - You should see `notifications` table

---

## 📝 API Endpoints

### Base URL: `http://localhost:5000`

### 1. Get Notifications
```
GET /api/notifications?user_id={user_id}&limit=50
```
**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "user_id": "uuid",
      "title": "New Message",
      "message": "You have a new message from teacher",
      "type": "info",
      "is_read": false,
      "created_at": "2026-06-10T..."
    }
  ]
}
```

### 2. Get Unread Count
```
GET /api/notifications/unread-count?user_id={user_id}
```
**Response:**
```json
{
  "success": true,
  "count": 5
}
```

### 3. Mark as Read
```
PUT /api/notifications/{notification_id}/read
```
**Response:**
```json
{
  "success": true,
  "message": "Notification marked as read"
}
```

### 4. Mark All as Read
```
POST /api/notifications/mark-all-read
Content-Type: application/json

{
  "user_id": "uuid"
}
```
**Response:**
```json
{
  "success": true,
  "message": "All notifications marked as read"
}
```

### 5. Create Notification
```
POST /api/notifications
Content-Type: application/json

{
  "user_id": "uuid",
  "title": "Test Notification",
  "message": "This is a test notification",
  "type": "info"
}
```
**Types:** `info`, `success`, `warning`, `error`

**Response:**
```json
{
  "success": true,
  "message": "Notification created",
  "data": { ... }
}
```

### 6. Delete Notification
```
DELETE /api/notifications/{notification_id}
```
**Response:**
```json
{
  "success": true,
  "message": "Notification deleted"
}
```

---

## 🧪 Testing the Notification System

### Test 1: Create a Test Notification

**Using Supabase SQL Editor:**
```sql
-- Get your user ID first
SELECT id FROM auth.users WHERE email = 'your-email@example.com';

-- Insert a test notification (replace 'your-user-id' with actual ID)
INSERT INTO notifications (user_id, title, message, type)
VALUES (
  'your-user-id'::uuid,
  'Welcome to Smart Campus!',
  'This is your first notification. Click to mark as read.',
  'success'
);
```

**Using API (via curl or Postman):**
```bash
curl -X POST http://localhost:5000/api/notifications \
  -H "Content-Type: application/json" \
  -d '{
    "user_id": "your-user-id",
    "title": "Test Notification",
    "message": "This is a test message",
    "type": "info"
  }'
```

### Test 2: View Notifications in Frontend

1. Open your application (http://localhost:3000)
2. Login as teacher or student
3. Click the "Notifications" icon in bottom navigation
4. You should see the test notification
5. Click on it to mark as read
6. Click "Mark All as Read" button

### Test 3: Test Real-time Updates

1. Open notification panel in browser
2. In another tab, run SQL to insert notification:
```sql
INSERT INTO notifications (user_id, title, message)
VALUES ('your-user-id'::uuid, 'Real-time Test', 'This should appear instantly!', 'info');
```
3. Notification should appear in the panel without refresh! ✨

---

## 🔄 How Notifications Are Created

### Automatic Notifications

The system already creates notifications automatically for:

1. **New Messages** (TeacherMessages.js)
   ```javascript
   const notification = {
     user_id: message.recipient_id,
     title: "New Message from Teacher",
     message: `${message.subject}: ${message.message.substring(0, 100)}...`,
     type: "info"
   };
   await supabase.from("notifications").insert(notification);
   ```

2. **New Assignments** (TeacherAssignments.js)
   ```javascript
   const notifications = students.map(student => ({
     user_id: student.user_id,
     title: "New Assignment Assigned",
     message: `${assignment.title} - Due: ${assignment.due_date}`,
     type: "warning"
   }));
   await supabase.from("notifications").insert(notifications);
   ```

3. **New Study Materials** (TeacherMaterials.js)
   ```javascript
   const notifications = students.map(student => ({
     user_id: student.user_id,
     title: "New Study Material Available",
     message: `${material.title} for ${courseName}`,
     type: "success"
   }));
   await supabase.from("notifications").insert(notifications);
   ```

4. **New Results** (TeacherResults.js)
   ```javascript
   const notification = {
     user_id: student.user_id,
     title: "New Result Available",
     message: `Result for ${courseName} published`,
     type: "info"
   };
   await supabase.from("notifications").insert(notification);
   ```

---

## 🎨 Notification Types and Colors

| Type | Color | Use Case |
|------|-------|----------|
| `info` | Blue (#2196f3) | General information, messages |
| `success` | Green (#4caf50) | Results published, attendance marked |
| `warning` | Orange (#ff9800) | Assignments due soon, deadlines |
| `error` | Red (#f44336) | Errors, urgent alerts |

---

## 🔧 Customization

### Add Custom Notification Trigger

Example: Send notification when attendance is marked

```javascript
// In Attendance.js or backend attendance endpoint
const createAttendanceNotification = async (studentId, courseName, status) => {
  const notification = {
    user_id: studentId,
    title: "Attendance Marked",
    message: `Your attendance for ${courseName} has been marked as ${status}`,
    type: status === "Present" ? "success" : "warning"
  };
  
  await supabase.from("notifications").insert(notification);
};
```

### Custom Notification Component

```javascript
import { useNotifications } from './hooks/useNotifications';

function MyComponent() {
  const { notifications, unreadCount, markAsRead } = useNotifications(userId);
  
  return (
    <Badge badgeContent={unreadCount} color="error">
      <NotificationsIcon />
    </Badge>
  );
}
```

---

## 🐛 Troubleshooting

### Issue: Notifications don't appear

**Check:**
1. ✅ Notifications table created in Supabase
2. ✅ Backend server running (http://localhost:5000)
3. ✅ User is logged in and userId is correct
4. ✅ RLS policies are enabled

**Solution:**
```sql
-- Check if table exists
SELECT * FROM notifications LIMIT 1;

-- Check RLS is enabled
SELECT tablename, rowsecurity 
FROM pg_tables 
WHERE tablename = 'notifications';

-- Should return: rowsecurity = true
```

### Issue: 406 Not Acceptable errors

This is the Supabase header issue we fixed before. Make sure your `supabaseClient.js` has headers:

```javascript
const supabase = createClient(
  process.env.REACT_APP_SUPABASE_URL,
  process.env.REACT_APP_SUPABASE_ANON_KEY,
  {
    global: {
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json'
      }
    }
  }
);
```

### Issue: Real-time updates not working

**Check:**
1. Notification panel is open (subscriptions only active when open)
2. Internet connection is stable
3. Supabase Realtime is enabled in project settings

**Solution:**
```javascript
// Enable realtime in Supabase Dashboard:
// Settings > API > Realtime > Enable
```

---

## 📊 Database Queries

### Get all unread notifications for a user
```sql
SELECT * FROM notifications 
WHERE user_id = 'your-user-id' 
  AND is_read = FALSE 
ORDER BY created_at DESC;
```

### Mark all as read for a user
```sql
UPDATE notifications 
SET is_read = TRUE 
WHERE user_id = 'your-user-id' 
  AND is_read = FALSE;
```

### Delete old notifications (older than 30 days)
```sql
DELETE FROM notifications 
WHERE created_at < NOW() - INTERVAL '30 days';
```

### Get notification statistics
```sql
SELECT 
  user_id,
  COUNT(*) as total,
  COUNT(*) FILTER (WHERE is_read = FALSE) as unread,
  COUNT(*) FILTER (WHERE type = 'success') as success_count,
  COUNT(*) FILTER (WHERE type = 'warning') as warning_count
FROM notifications 
GROUP BY user_id;
```

---

## ✅ Verification Checklist

- [ ] Notifications table created in Supabase
- [ ] Backend server running with notification routes
- [ ] Frontend NotificationPanel component visible
- [ ] Test notification created and visible
- [ ] Click notification marks it as read
- [ ] "Mark All as Read" button works
- [ ] Real-time updates work (new notifications appear instantly)
- [ ] Unread count badge displays correctly
- [ ] Automatic notifications created (messages, assignments, etc.)

---

## 🎉 Summary

**Status:** ✅ Notifications system is ready!

**What you need to do:**
1. **Run the SQL script** in Supabase to create the notifications table
2. **Test** by creating a sample notification
3. **Verify** it appears in the frontend

**That's it!** The notification system will then work automatically for:
- Messages
- Assignments
- Study materials
- Results
- And any custom notifications you add

---

## 📝 Next Steps

1. **Create the table:** Run `create_notifications_table.sql` in Supabase
2. **Test it:** Create a test notification
3. **Customize:** Add notifications for other events (attendance, exam schedules, etc.)
4. **Monitor:** Check notification usage and clean up old ones periodically

**Need help?** Check the troubleshooting section above or review the API endpoints.
