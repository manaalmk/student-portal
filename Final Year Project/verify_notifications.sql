-- Verify Notifications Table Setup
-- Run this in Supabase SQL Editor to check everything is ready

-- 1. Check if table exists and view structure
SELECT 
    column_name, 
    data_type, 
    is_nullable,
    column_default
FROM information_schema.columns
WHERE table_name = 'notifications'
ORDER BY ordinal_position;

-- 2. Check indexes
SELECT 
    indexname,
    indexdef
FROM pg_indexes
WHERE tablename = 'notifications';

-- 3. Check RLS policies
SELECT 
    policyname,
    cmd,
    qual,
    with_check
FROM pg_policies
WHERE tablename = 'notifications';

-- 4. Check if RLS is enabled
SELECT 
    tablename,
    rowsecurity as rls_enabled
FROM pg_tables
WHERE tablename = 'notifications';

-- 5. Count existing notifications
SELECT COUNT(*) as total_notifications FROM notifications;

-- 6. View sample notifications (if any)
SELECT 
    id,
    user_id,
    title,
    type,
    is_read,
    created_at
FROM notifications
ORDER BY created_at DESC
LIMIT 5;

-- 7. Get users who have notifications
SELECT 
    user_id,
    COUNT(*) as notification_count,
    COUNT(*) FILTER (WHERE is_read = FALSE) as unread_count
FROM notifications
GROUP BY user_id;

-- If everything looks good, you're ready to use notifications! ✅
