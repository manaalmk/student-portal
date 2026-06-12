-- SIMPLIFIED Fix - Add missing columns only
-- Run this in Supabase SQL Editor

-- Add missing columns to students table
ALTER TABLE students ADD COLUMN IF NOT EXISTS register_number VARCHAR(50);
ALTER TABLE students ADD COLUMN IF NOT EXISTS name VARCHAR(200);
ALTER TABLE students ADD COLUMN IF NOT EXISTS enrollment_number VARCHAR(50);

-- Add missing columns to teachers table
ALTER TABLE teachers ADD COLUMN IF NOT EXISTS name VARCHAR(200);
ALTER TABLE teachers ADD COLUMN IF NOT EXISTS designation VARCHAR(100);
ALTER TABLE teachers ADD COLUMN IF NOT EXISTS image_url TEXT;

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_students_register_number ON students(register_number);
CREATE INDEX IF NOT EXISTS idx_students_name ON students(name);
CREATE INDEX IF NOT EXISTS idx_teachers_name ON teachers(name);
CREATE INDEX IF NOT EXISTS idx_teachers_designation ON teachers(designation);

-- Verify the changes
SELECT '✅ Columns added successfully!' as status;

-- Show what columns now exist
SELECT 'Students table columns:' as info;
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'students'
ORDER BY ordinal_position;

SELECT 'Teachers table columns:' as info;
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'teachers'
ORDER BY ordinal_position;
