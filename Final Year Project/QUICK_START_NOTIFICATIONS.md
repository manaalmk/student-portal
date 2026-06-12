# 🚀 Notifications - Quick Start

## 1️⃣ Create Table (Copy & Paste into Supabase)

```sql
CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  type VARCHAR(20) DEFAULT 'info' CHECK (type IN ('info', 'success', 'warning', 'error')),
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_notifications_user_id ON notifications(user_id);
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own notifications"
  ON notifications FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can update their own notifications"
  ON notifications FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Allow service role to insert notifications"
  ON notifications FOR INSERT WITH CHECK (true);

GRANT ALL ON notifications TO authenticated, service_role;
```

---

## 2️⃣ Test It (Get Your User ID First)

```sql
-- Get user ID
SELECT id FROM auth.users WHERE email = 'your@email.com';

-- Create test notification (replace YOUR_USER_ID)
INSERT INTO notifications (user_id, title, message, type)
VALUES ('YOUR_USER_ID'::uuid, 'Test 🎉', 'It works!', 'success');
```

---

## 3️⃣ View in App

1. Login to app
2. Click Notifications icon (bottom nav)
3. See your test notification!

---

## ✅ Done!

**Backend:** ✅ Running on port 5000  
**Frontend:** ✅ NotificationPanel ready  
**Database:** ✅ Create table above  
**Status:** ✅ Ready to use!  

---

## 📝 Create Notifications Anywhere

```javascript
// In any component
await supabase.from("notifications").insert({
  user_id: userId,
  title: "Your Title",
  message: "Your message here",
  type: "info" // info, success, warning, error
});
```

**That's it!** 🎊
