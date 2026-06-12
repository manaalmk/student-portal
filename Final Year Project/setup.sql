-- Complete database setup for Smart Office Attendance System

-- Create courses table
CREATE TABLE IF NOT EXISTS courses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(20) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    department VARCHAR(50),
    credits INTEGER DEFAULT 3,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create teachers table
CREATE TABLE IF NOT EXISTS teachers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    employee_id VARCHAR(20) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    department VARCHAR(50),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create timetable table with session_type
CREATE TABLE IF NOT EXISTS timetable (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    teacher_id UUID REFERENCES teachers(id) ON DELETE CASCADE,
    day VARCHAR(20) NOT NULL CHECK (day IN ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday')),
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    room VARCHAR(50) NOT NULL,
    semester INTEGER NOT NULL,
    year INTEGER NOT NULL,
    section VARCHAR(10) NOT NULL,
    session_type VARCHAR(20) DEFAULT 'class' CHECK (session_type IN ('class', 'lab')),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert courses (restricted to 8 AIML/CS courses as requested)
INSERT INTO courses (code, name, department) VALUES
('AIML401', 'Machine Learning', 'AIML'),
('AIML402', 'Deep Learning', 'AIML'),
('AIML403', 'Computer Vision', 'AIML'),
('AIML404', 'Natural Language Processing', 'AIML'),
('CS101', 'Data Structures', 'CS'),
('CS102', 'Algorithms', 'CS'),
('CS103', 'Database Systems', 'CS'),
('CS104', 'Operating Systems', 'CS')
ON CONFLICT (code) DO NOTHING;

-- Insert teachers
INSERT INTO teachers (employee_id, name, email, department) VALUES
('T001', 'John Doe', 'john.doe@university.edu', 'AIML'),
('T002', 'Jane Smith', 'jane.smith@university.edu', 'CS'),
('T003', 'Bob Johnson', 'bob.johnson@university.edu', 'AIML')
ON CONFLICT (employee_id) DO NOTHING;

-- Insert sample timetable data
INSERT INTO timetable (course_id, teacher_id, day, start_time, end_time, room, semester, year, section, session_type) VALUES
-- Monday classes
((SELECT id FROM courses WHERE code = 'AIML401'), (SELECT id FROM teachers WHERE employee_id = 'T001'), 'Monday', '09:00:00', '10:00:00', 'Room 101', 2, 1, 'A', 'class'),
((SELECT id FROM courses WHERE code = 'AIML402'), (SELECT id FROM teachers WHERE employee_id = 'T001'), 'Monday', '10:00:00', '11:00:00', 'Room 102', 2, 1, 'A', 'class'),
((SELECT id FROM courses WHERE code = 'AIML403'), (SELECT id FROM teachers WHERE employee_id = 'T001'), 'Monday', '11:00:00', '12:00:00', 'Lab 101', 2, 1, 'A', 'lab'),

-- Tuesday classes
((SELECT id FROM courses WHERE code = 'CS101'), (SELECT id FROM teachers WHERE employee_id = 'T002'), 'Tuesday', '09:00:00', '10:00:00', 'Room 103', 2, 1, 'A', 'class'),
((SELECT id FROM courses WHERE code = 'CS102'), (SELECT id FROM teachers WHERE employee_id = 'T002'), 'Tuesday', '10:00:00', '11:00:00', 'Room 104', 2, 1, 'A', 'class'),
((SELECT id FROM courses WHERE code = 'CS103'), (SELECT id FROM teachers WHERE employee_id = 'T002'), 'Tuesday', '11:00:00', '12:00:00', 'Lab 102', 2, 1, 'A', 'lab'),

-- Wednesday classes
((SELECT id FROM courses WHERE code = 'AIML404'), (SELECT id FROM teachers WHERE employee_id = 'T003'), 'Wednesday', '09:00:00', '10:00:00', 'Room 105', 2, 1, 'A', 'class'),
((SELECT id FROM courses WHERE code = 'CS104'), (SELECT id FROM teachers WHERE employee_id = 'T002'), 'Wednesday', '10:00:00', '11:00:00', 'Room 106', 2, 1, 'A', 'class')
ON CONFLICT DO NOTHING;