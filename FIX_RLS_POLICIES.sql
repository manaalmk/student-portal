-- ============================================
-- FIX ROW LEVEL SECURITY POLICIES
-- ============================================
-- This script adds RLS policies to allow teachers to manage course assignments

-- 1. Enable RLS on course_teachers table (if not already enabled)
ALTER TABLE course_teachers ENABLE ROW LEVEL SECURITY;

-- 2. Drop existing policies if they exist (to avoid conflicts)
DROP POLICY IF EXISTS "Allow authenticated users to read course_teachers" ON course_teachers;
DROP POLICY IF EXISTS "Allow teachers to insert course_teachers" ON course_teachers;
DROP POLICY IF EXISTS "Allow teachers to update course_teachers" ON course_teachers;
DROP POLICY IF EXISTS "Allow teachers to delete course_teachers" ON course_teachers;
DROP POLICY IF EXISTS "Allow service role full access to course_teachers" ON course_teachers;

-- 3. Create policies for course_teachers table

-- Policy 1: Allow all authenticated users to read course-teacher assignments
CREATE POLICY "Allow authenticated users to read course_teachers"
ON course_teachers
FOR SELECT
TO authenticated
USING (true);

-- Policy 2: Allow authenticated users (teachers) to insert course-teacher assignments
CREATE POLICY "Allow teachers to insert course_teachers"
ON course_teachers
FOR INSERT
TO authenticated
WITH CHECK (true);

-- Policy 3: Allow authenticated users (teachers) to update course-teacher assignments
CREATE POLICY "Allow teachers to update course_teachers"
ON course_teachers
FOR UPDATE
TO authenticated
USING (true)
WITH CHECK (true);

-- Policy 4: Allow authenticated users (teachers) to delete course-teacher assignments
CREATE POLICY "Allow teachers to delete course_teachers"
ON course_teachers
FOR DELETE
TO authenticated
USING (true);

-- Policy 5: Allow service role full access (for backend operations)
CREATE POLICY "Allow service role full access to course_teachers"
ON course_teachers
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

-- 4. Also ensure teacher_availability table has proper policies
ALTER TABLE teacher_availability ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow authenticated users to read teacher_availability" ON teacher_availability;
DROP POLICY IF EXISTS "Allow teachers to manage their availability" ON teacher_availability;
DROP POLICY IF EXISTS "Allow service role full access to teacher_availability" ON teacher_availability;

CREATE POLICY "Allow authenticated users to read teacher_availability"
ON teacher_availability
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Allow teachers to manage their availability"
ON teacher_availability
FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);

CREATE POLICY "Allow service role full access to teacher_availability"
ON teacher_availability
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

-- 5. Ensure timetable table has proper policies
ALTER TABLE timetable ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow authenticated users to read timetable" ON timetable;
DROP POLICY IF EXISTS "Allow teachers to manage timetable" ON timetable;
DROP POLICY IF EXISTS "Allow service role full access to timetable" ON timetable;

CREATE POLICY "Allow authenticated users to read timetable"
ON timetable
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Allow teachers to manage timetable"
ON timetable
FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);

CREATE POLICY "Allow service role full access to timetable"
ON timetable
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

-- 6. Verify policies were created
SELECT 
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd
FROM pg_policies
WHERE tablename IN ('course_teachers', 'teacher_availability', 'timetable')
ORDER BY tablename, policyname;

-- ============================================
-- VERIFICATION
-- ============================================
-- After running this script, you should see policies listed for:
-- - course_teachers (5 policies)
-- - teacher_availability (3 policies)
-- - timetable (3 policies)

-- ============================================
-- NOTES
-- ============================================
-- These policies allow:
-- 1. Any authenticated user to read data
-- 2. Any authenticated user to insert/update/delete (suitable for teacher role)
-- 3. Service role (backend) to have full access
--
-- For production, you may want to restrict policies further based on user roles
-- Example: Only allow teachers with role='teacher' to modify data
