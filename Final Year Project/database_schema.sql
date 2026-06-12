-- Smart AI Campus Partner Database Schema
-- Run these SQL commands in Supabase SQL Editor

-- 0. USERS TABLE (Links auth.users to our custom user data)
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_id UUID REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
  name VARCHAR(200) NOT NULL,
  email VARCHAR(200) UNIQUE,
  role VARCHAR(20) CHECK (role IN ('student', 'teacher', 'admin')) NOT NULL,
  last_active TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 0. STUDENTS TABLE (Base table for students)
CREATE TABLE IF NOT EXISTS students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  enrollment_number VARCHAR(50) UNIQUE,
  year INTEGER CHECK (year BETWEEN 1 AND 4),
  semester INTEGER CHECK (semester BETWEEN 1 AND 8),
  section VARCHAR(10),
  phone VARCHAR(20),
  address TEXT,
  department VARCHAR(100),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 0a. TEACHERS TABLE (Base table for teachers)
CREATE TABLE IF NOT EXISTS teachers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  employee_id VARCHAR(50) UNIQUE,
  qualification VARCHAR(200),
  experience INTEGER,
  phone VARCHAR(20),
  address TEXT,
  department VARCHAR(100),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 1. COURSES TABLE
CREATE TABLE IF NOT EXISTS courses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(20) UNIQUE NOT NULL,
  name VARCHAR(200) NOT NULL,
  department VARCHAR(100),
  semester INT CHECK (semester BETWEEN 1 AND 8),
  year INT CHECK (year BETWEEN 1 AND 4),
  credits INT DEFAULT 3,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);


-- 2. ATTENDANCE TABLE
CREATE TABLE IF NOT EXISTS attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  status VARCHAR(20) CHECK (status IN ('present', 'absent', 'late')) DEFAULT 'absent',
  marked_by UUID REFERENCES teachers(id),
  marked_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add unique constraint separately to avoid dependency issues
CREATE UNIQUE INDEX IF NOT EXISTS uniq_attendance_student_course_date 
  ON attendance(student_id, course_id, date);

-- 3. TIMETABLE TABLE
CREATE TABLE IF NOT EXISTS timetable (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  teacher_id UUID REFERENCES teachers(id) ON DELETE CASCADE, -- Made nullable for lab sessions
  day VARCHAR(20) NOT NULL CHECK (day IN ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday')),
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  room VARCHAR(50) NOT NULL,
  semester INTEGER NOT NULL,
  year INTEGER NOT NULL,
  section VARCHAR(10) NOT NULL,
  session_type VARCHAR(20) DEFAULT 'class' CHECK (session_type IN ('class', 'lab')), -- Type of session
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3a. TEACHER AVAILABILITY (for automatic timetable generation)
-- Stores availability per teacher per slot. If a teacher has NO rows here, the app treats them as "available all slots" by default.
CREATE TABLE IF NOT EXISTS teacher_availability (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
  day VARCHAR(20) NOT NULL CHECK (day IN ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday')),
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add unique constraint for teacher_availability
CREATE UNIQUE INDEX IF NOT EXISTS uniq_teacher_availability_teacher_day_time
  ON teacher_availability(teacher_id, day, start_time);

-- Strong conflict prevention (1-hour slots assumed)
-- One class group (year/semester/section) can only have one subject per slot:
CREATE UNIQUE INDEX IF NOT EXISTS uniq_timetable_class_slot
  ON timetable (year, semester, section, day, start_time);

-- A teacher can only teach one class per slot:
CREATE UNIQUE INDEX IF NOT EXISTS uniq_timetable_teacher_slot
  ON timetable (teacher_id, day, start_time);

-- A room can only host one class per slot (room is now NOT NULL):
CREATE UNIQUE INDEX IF NOT EXISTS uniq_timetable_room_slot
  ON timetable (room, day, start_time);

-- 4. ASSIGNMENTS TABLE
CREATE TABLE IF NOT EXISTS assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  teacher_id UUID NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
  title VARCHAR(200) NOT NULL,
  description TEXT,
  due_date TIMESTAMPTZ,
  max_marks INTEGER DEFAULT 100,
  file_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. SUBMISSIONS TABLE
CREATE TABLE IF NOT EXISTS submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id UUID NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  file_url TEXT,
  submission_text TEXT,
  submitted_at TIMESTAMPTZ DEFAULT NOW(),
  marks INTEGER,
  feedback TEXT,
  graded_by UUID REFERENCES teachers(id),
  graded_at TIMESTAMPTZ
);

-- Add unique constraint separately
CREATE UNIQUE INDEX IF NOT EXISTS uniq_submission_assignment_student 
  ON submissions(assignment_id, student_id);

-- 6. RESULTS TABLE
CREATE TABLE IF NOT EXISTS results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  semester INTEGER CHECK (semester BETWEEN 1 AND 8),
  internal_marks INTEGER,
  external_marks INTEGER,
  total_marks INTEGER,
  grade VARCHAR(5),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add unique constraint separately
CREATE UNIQUE INDEX IF NOT EXISTS uniq_results_student_course_semester 
  ON results(student_id, course_id, semester);

-- 7. STUDY MATERIALS TABLE
CREATE TABLE IF NOT EXISTS study_materials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  teacher_id UUID NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
  title VARCHAR(200) NOT NULL,
  description TEXT,
  file_url TEXT NOT NULL,
  file_type VARCHAR(50),
  uploaded_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. ANNOUNCEMENTS TABLE
CREATE TABLE IF NOT EXISTS announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by UUID NOT NULL, -- Can be teacher or admin
  title VARCHAR(200) NOT NULL,
  content TEXT NOT NULL,
  target_audience VARCHAR(20) CHECK (target_audience IN ('all', 'students', 'teachers', 'specific')),
  year INTEGER,
  semester INTEGER,
  section VARCHAR(10),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8a. MESSAGES TABLE (Direct messages from teachers to students)
CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipient_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. STUDENT ENROLLMENTS (Link students to courses)
CREATE TABLE IF NOT EXISTS enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID REFERENCES students(id) ON DELETE CASCADE,
  course_id UUID REFERENCES courses(id) ON DELETE CASCADE,
  semester INTEGER,
  enrolled_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add unique constraint separately
CREATE UNIQUE INDEX IF NOT EXISTS uniq_enrollment_student_course_semester 
  ON enrollments(student_id, course_id, semester);

-- 10. EXAM SCHEDULE TABLE
CREATE TABLE IF NOT EXISTS exam_schedule (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  exam_type VARCHAR(50) CHECK (exam_type IN ('mid-term', 'end-term', 'internal', 'practical')),
  exam_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  room VARCHAR(50),
  semester INTEGER,
  year INTEGER,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 11. DOCUMENTS TABLE (Student documents like ID card, certificates)
CREATE TABLE IF NOT EXISTS documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  document_type VARCHAR(50),
  document_name VARCHAR(200) NOT NULL,
  file_url TEXT NOT NULL,
  uploaded_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add indexes for better performance
CREATE INDEX IF NOT EXISTS idx_students_user_id ON students(user_id);
CREATE INDEX IF NOT EXISTS idx_teachers_user_id ON teachers(user_id);
CREATE INDEX IF NOT EXISTS idx_attendance_student ON attendance(student_id);
CREATE INDEX IF NOT EXISTS idx_attendance_course ON attendance(course_id);
CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance(date);
CREATE INDEX IF NOT EXISTS idx_timetable_teacher ON timetable(teacher_id);
CREATE INDEX IF NOT EXISTS idx_timetable_course ON timetable(course_id);
CREATE INDEX IF NOT EXISTS idx_assignments_course ON assignments(course_id);
CREATE INDEX IF NOT EXISTS idx_submissions_assignment ON submissions(assignment_id);
CREATE INDEX IF NOT EXISTS idx_submissions_student ON submissions(student_id);
CREATE INDEX IF NOT EXISTS idx_results_student ON results(student_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_student ON enrollments(student_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_course ON enrollments(course_id);
CREATE INDEX IF NOT EXISTS idx_messages_sender ON messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_messages_recipient ON messages(recipient_id);
CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at);

-- Profile image support (if you use these profile tables in the frontend)
CREATE TABLE IF NOT EXISTS student_profiles (
  user_id UUID PRIMARY KEY,
  name TEXT,
  email TEXT,
  department TEXT,
  phone TEXT,
  address TEXT,
  year INTEGER,
  semester INTEGER,
  image_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS teacher_profiles (
  user_id UUID PRIMARY KEY,
  name TEXT,
  email TEXT,
  department TEXT,
  phone TEXT,
  address TEXT,
  qualification TEXT,
  experience INTEGER,
  image_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS and set up policies later in supabase_rls_policies.sql
