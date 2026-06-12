-- Test Notifications SQL Script
-- Run this in Supabase SQL Editor to test the notification system

-- Step 1: Get your user ID (replace with your actual email)
-- Run this first to find your user_id:
SELECT id, email, raw_user_meta_data->>'name' as name 
FROM auth.users 
WHERE email = 'your-email@example.com';

-- Step 2: Create test notifications
-- Replace 'YOUR_USER_ID_HERE' with the ID from Step 1

-- Test Notification 1: Info type
INSERT INTO notifications (user_id, title, message, type)
VALUES (
  'YOUR_USER_ID_HERE'::uuid,
  'Welcome to Smart Campus! 🎉',
  'Welcome to the Smart AI Campus Partner system. Explore the dashboard to get started with your courses and activities.',
  'info'
);

-- Test Notification 2: Success type
INSERT INTO notifications (user_id, title, message, type)
VALUES (
  'YOUR_USER_ID_HERE'::uuid,
  'Attendance Marked Successfully ✅',
  'Your attendance for Mathematics-I has been marked as Present for today.',
  'success'
);

-- Test Notification 3: Warning type
INSERT INTO notifications (user_id, title, message, type)
VALUES (
  'YOUR_USER_ID_HERE'::uuid,
  'Assignment Due Soon ⚠️',
  'Assignment "Data Structures Project" is due in 2 days. Submit before 11:59 PM on June 12, 2026.',
  'warning'
);

-- Test Notification 4: Error type
INSERT INTO notifications (user_id, title, message, type)
VALUES (
  'YOUR_USER_ID_HERE'::uuid,
  'Low Attendance Alert 🚨',
  'Your attendance percentage is below 75%. Please attend classes regularly to avoid detention.',
  'error'
);

-- Test Notification 5: New Message
INSERT INTO notifications (user_id, title, message, type)
VALUES (
  'YOUR_USER_ID_HERE'::uuid,
  'New Message from Teacher 📧',
  'Dr. John Doe sent you a message: "Please submit your project report by tomorrow."',
  'info'
);

-- Test Notification 6: Result Published
INSERT INTO notifications (user_id, title, message, type)
VALUES (
  'YOUR_USER_ID_HERE'::uuid,
  'Exam Results Published 📊',
  'Your results for Mid-Term Examination have been published. Check the Results section to view your grades.',
  'success'
);

-- Test Notification 7: Study Material
INSERT INTO notifications (user_id, title, message, type)
VALUES (
  'YOUR_USER_ID_HERE'::uuid,
  'New Study Material Available 📚',
  'New study material "Chapter 5 - Algorithms" has been uploaded for Data Structures course.',
  'info'
);

-- Verify notifications were created
SELECT 
  id,
  title,
  message,
  type,
  is_read,
  created_at
FROM notifications 
WHERE user_id = 'YOUR_USER_ID_HERE'::uuid
ORDER BY created_at DESC;

-- Check unread count
SELECT COUNT(*) as unread_count
FROM notifications 
WHERE user_id = 'YOUR_USER_ID_HERE'::uuid 
  AND is_read = FALSE;

-- Optional: Clean up test notifications (run this to delete all test notifications)
-- DELETE FROM notifications WHERE user_id = 'YOUR_USER_ID_HERE'::uuid;
