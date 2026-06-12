-- Fix Database Schema - Add Missing Columns
-- Run this in Supabase SQL Editor

-- 1. Add missing columns to students table (if they don't exist)
DO $$ 
BEGIN
    -- Add register_number if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'students' AND column_name = 'register_number'
    ) THEN
        ALTER TABLE students ADD COLUMN register_number VARCHAR(50);
        RAISE NOTICE 'Added register_number column to students table';
    END IF;

    -- Add name column if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'students' AND column_name = 'name'
    ) THEN
        ALTER TABLE students ADD COLUMN name VARCHAR(200);
        RAISE NOTICE 'Added name column to students table';
    END IF;

    -- Add designation column to teachers if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'teachers' AND column_name = 'designation'
    ) THEN
        ALTER TABLE teachers ADD COLUMN designation VARCHAR(100);
        RAISE NOTICE 'Added designation column to teachers table';
    END IF;

    -- Add name column to teachers if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'teachers' AND column_name = 'name'
    ) THEN
        ALTER TABLE teachers ADD COLUMN name VARCHAR(200);
        RAISE NOTICE 'Added name column to teachers table';
    END IF;

    -- Add image_url to teachers if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'teachers' AND column_name = 'image_url'
    ) THEN
        ALTER TABLE teachers ADD COLUMN image_url TEXT;
        RAISE NOTICE 'Added image_url column to teachers table';
    END IF;
END $$;

-- 2. Populate register_number from enrollment_number if empty
UPDATE students 
SET register_number = enrollment_number 
WHERE register_number IS NULL AND enrollment_number IS NOT NULL;

-- 3. Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_students_register_number ON students(register_number);
CREATE INDEX IF NOT EXISTS idx_teachers_name ON teachers(name);
CREATE INDEX IF NOT EXISTS idx_teachers_designation ON teachers(designation);

-- 4. Verify the changes
SELECT 
    'students' as table_name,
    column_name,
    data_type,
    is_nullable
FROM information_schema.columns
WHERE table_name = 'students'
AND column_name IN ('name', 'register_number', 'enrollment_number')
ORDER BY column_name;

SELECT 
    'teachers' as table_name,
    column_name,
    data_type,
    is_nullable
FROM information_schema.columns
WHERE table_name = 'teachers'
AND column_name IN ('name', 'designation', 'image_url')
ORDER BY column_name;

-- 5. Check student_profiles table structure
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'student_profiles'
ORDER BY ordinal_position;

-- Success message
SELECT 'Schema fix completed successfully! ✅' as status;
