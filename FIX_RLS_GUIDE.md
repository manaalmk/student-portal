# Fix Row Level Security (RLS) Issue

## Problem
**Error:** "new row violates row-level security policy for table 'course_teachers'"

This happens because Supabase has Row Level Security (RLS) enabled on the `course_teachers` table, but no policies are configured to allow inserts.

---

## Solution: Run SQL Script

### Step 1: Open Supabase Dashboard
1. Go to https://supabase.com/dashboard
2. Select your project
3. Click **SQL Editor** in the left sidebar

### Step 2: Run the Fix Script
1. Click **New Query**
2. Copy the entire contents of `FIX_RLS_POLICIES.sql`
3. Paste into the SQL Editor
4. Click **Run** (or press Ctrl+Enter)

### Step 3: Verify Success
You should see a table showing the created policies:

```
tablename         | policyname
------------------+------------------------------------------
course_teachers   | Allow authenticated users to read...
course_teachers   | Allow teachers to insert...
course_teachers   | Allow teachers to update...
course_teachers   | Allow teachers to delete...
course_teachers   | Allow service role full access...
```

---

## Alternative: Quick Fix (Disable RLS Temporarily)

If you want to test quickly without setting up policies:

```sql
-- WARNING: This disables security - only for testing!
ALTER TABLE course_teachers DISABLE ROW LEVEL SECURITY;
ALTER TABLE teacher_availability DISABLE ROW LEVEL SECURITY;
ALTER TABLE timetable DISABLE ROW LEVEL SECURITY;
```

**Note:** This is NOT recommended for production. Use the proper policies instead.

---

## What the Fix Does

The SQL script creates policies that allow:

1. ✅ **Read Access:** Any authenticated user can view course-teacher assignments
2. ✅ **Insert Access:** Authenticated users can assign teachers to courses
3. ✅ **Update Access:** Authenticated users can modify assignments
4. ✅ **Delete Access:** Authenticated users can remove assignments
5. ✅ **Backend Access:** Service role (your backend) has full access

---

## After Running the Script

1. **Refresh your browser page**
2. **Try assigning a teacher again**
3. **It should work without errors**

---

## Troubleshooting

### Still getting RLS error?
- Make sure you're logged in to the frontend
- Check that your auth token is valid
- Try logging out and logging back in

### Can't run SQL script?
- Make sure you have admin access to Supabase
- Check that you're in the correct project
- Try using the Supabase CLI: `supabase db push`

### Need to check current policies?
```sql
SELECT tablename, policyname, cmd 
FROM pg_policies 
WHERE tablename = 'course_teachers';
```

---

## For Production

For a production environment, you may want more restrictive policies:

```sql
-- Example: Only allow users with role='teacher' to modify
CREATE POLICY "Only teachers can manage course_teachers"
ON course_teachers
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM users 
    WHERE users.auth_id = auth.uid() 
    AND users.role = 'teacher'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM users 
    WHERE users.auth_id = auth.uid() 
    AND users.role = 'teacher'
  )
);
```

But for now, the simpler policies in `FIX_RLS_POLICIES.sql` will work fine.
