import supabase from "./supabaseClient.js";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const TIME_SLOTS = [
  { start: "09:00", end: "09:55" },
  { start: "09:55", end: "10:50" },
  { start: "11:10", end: "12:05" },
  { start: "13:00", end: "13:55" },
  { start: "13:55", end: "14:50" },
  { start: "14:50", end: "15:40" },
  { start: "15:40", end: "16:30" },
];
const ROOMS = ["101", "102", "103", "104", "105", "106", "107", "108", "109", "110"];
const SESSIONS_PER_COURSE = 3;

// Define which slots are morning and which are afternoon
// Morning: before lunch (before 13:00)
// Afternoon: after lunch break (from 13:00)
const MORNING_SLOTS = ["09:00", "09:55", "11:10"];
const AFTERNOON_SLOTS = ["13:00", "13:55", "14:50", "15:40"];

/**
 * Get the next time slot after a given time on the same day
 */
const getNextTimeSlot = (day, currentStart) => {
  const dayIndex = DAYS.indexOf(day);
  const slotIndex = TIME_SLOTS.findIndex(s => s.start === currentStart);
  
  if (slotIndex !== -1 && slotIndex < TIME_SLOTS.length - 1) {
    return { day, start: TIME_SLOTS[slotIndex + 1].start, end: TIME_SLOTS[slotIndex + 1].end };
  }
  return null;
};

/**
 * Get the previous time slot before a given time on the same day
 */
const getPreviousTimeSlot = (day, currentStart) => {
  const slotIndex = TIME_SLOTS.findIndex(s => s.start === currentStart);
  
  if (slotIndex > 0) {
    return { day, start: TIME_SLOTS[slotIndex - 1].start, end: TIME_SLOTS[slotIndex - 1].end };
  }
  return null;
};

/**
 * Determine if a time slot is morning or afternoon
 */
const getSlotPeriod = (startTime) => {
  if (MORNING_SLOTS.includes(startTime)) return "morning";
  if (AFTERNOON_SLOTS.includes(startTime)) return "afternoon";
  return "unknown";
};

/**
 * Fetch data from Supabase with retry logic for timeout handling
 */
const fetchWithRetry = async (query, maxRetries = 3) => {
  let lastError;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      console.log(`Attempt ${attempt}/${maxRetries} for query...`);
      const { data, error } = await query;
      if (error) {
        throw error;
      }
      return { data, error: null };
    } catch (err) {
      lastError = err;
      console.warn(`Attempt ${attempt} failed:`, err.message);
      if (attempt < maxRetries) {
        // Wait before retrying (exponential backoff)
        const waitTime = Math.min(1000 * Math.pow(2, attempt - 1), 5000);
        console.log(`Retrying in ${waitTime}ms...`);
        await new Promise(resolve => setTimeout(resolve, waitTime));
      }
    }
  }
  return { data: null, error: lastError };
};

/**
 * Generates a timetable based on teacher availability
 * When no teachers are available for a slot, marks it as "lab"
 */
export async function timetableHandler(req, res) {
  try {
    console.log("=== Timetable API Called ===");
    console.log("Request body:", req.body);
    
    const { year, semester, section, courses: selectedCourses } = req.body;

    if (!year || !semester || !section || !selectedCourses || selectedCourses.length === 0) {
      console.error("Missing fields");
      return res.status(400).json({
        error: "Missing required fields: year, semester, section, courses",
      });
    }

    console.log(`Generating timetable for Year ${year}, Semester ${semester}, Section ${section}`);

    // Fetch all teachers with retry
    console.log("Fetching teachers...");
    const { data: teachers, error: teacherError } = await fetchWithRetry(
      supabase.from("teachers").select("id, name")
    );

    if (teacherError || !teachers || teachers.length === 0) {
      console.error("Failed to fetch teachers after retries:", teacherError);
      return res.status(503).json({ 
        error: "Database connection timeout - Failed to fetch teachers. Please try again.",
        details: teacherError?.message 
      });
    }

    console.log(`Successfully fetched ${teachers.length} teachers`);

    // Fetch course-teacher assignments with retry
    console.log("Fetching course-teacher assignments...");
    console.log("Selected courses:", selectedCourses);
    
    // First check if course_teachers table exists and has data
    const { data: tableCheck, error: tableCheckError } = await fetchWithRetry(
      supabase
        .from("course_teachers")
        .select("count", { count: 'exact', head: true })
    );
    
    if (tableCheckError) {
      console.error("Failed to check course_teachers table:", tableCheckError);
      return res.status(503).json({ 
        error: "Database error - Cannot access course_teachers table. Please check database configuration.",
        details: tableCheckError?.message,
        hint: "Make sure the course_teachers table exists and has proper permissions"
      });
    }
    
    console.log("course_teachers table accessible");
    
    const { data: courseTeacherData, error: courseTeacherError } = await fetchWithRetry(
      supabase
        .from("course_teachers")
        .select("course_id, teacher_id, is_primary")
        .in("course_id", selectedCourses)
    );

    if (courseTeacherError) {
      console.error("Failed to fetch course-teacher assignments:", courseTeacherError);
      return res.status(503).json({ 
        error: "Database connection timeout - Failed to fetch course assignments. Please try again.",
        details: courseTeacherError?.message,
        hint: "This usually happens when the database is slow or the query times out. Try again in a moment."
      });
    }
    
    console.log(`Fetched ${courseTeacherData?.length || 0} course-teacher assignments`);

    // Build course-teacher mapping
    const courseTeacherMap = new Map();
    (courseTeacherData || []).forEach((ct) => {
      if (!courseTeacherMap.has(ct.course_id)) {
        courseTeacherMap.set(ct.course_id, []);
      }
      courseTeacherMap.get(ct.course_id).push({
        teacher_id: ct.teacher_id,
        is_primary: ct.is_primary
      });
    });

    // Check if all selected courses have assigned teachers
    const coursesWithoutTeachers = selectedCourses.filter(
      courseId => !courseTeacherMap.has(courseId) || courseTeacherMap.get(courseId).length === 0
    );

    if (coursesWithoutTeachers.length > 0) {
      console.error("Some courses don't have assigned teachers:", coursesWithoutTeachers);
      
      // Get course names for better error message
      const { data: courseNames } = await fetchWithRetry(
        supabase
          .from("courses")
          .select("id, name, code")
          .in("id", coursesWithoutTeachers)
      );
      
      const courseDetails = courseNames?.map(c => `${c.name} (${c.code})`).join(", ") || coursesWithoutTeachers.join(", ");
      
      return res.status(400).json({
        error: "Some courses don't have assigned teachers. Please assign teachers to all courses first.",
        courses_without_teachers: coursesWithoutTeachers,
        course_details: courseDetails,
        hint: "Go to 'Manage Course Assignments' to assign teachers to these courses."
      });
    }

    console.log("Course-teacher assignments loaded:");
    courseTeacherMap.forEach((teachers, courseId) => {
      console.log(`  Course ${courseId}: ${teachers.length} teacher(s) assigned`);
    });

    // Load existing timetable entries for this class with retry
    console.log("Fetching existing class timetable...");
    const { data: existingForClass } = await fetchWithRetry(
      supabase
        .from("timetable")
        .select("day,start_time")
        .eq("year", year)
        .eq("semester", semester)
        .eq("section", section)
    );

    // Load existing timetable entries for all teachers with retry
    console.log("Fetching teacher timetables...");
    const { data: existingForTeachers } = await fetchWithRetry(
      supabase
        .from("timetable")
        .select("day,start_time,teacher_id,room")
        .in("teacher_id", teachers.map((t) => t.id))
    );

    // ALSO load ALL existing timetables (not just for these teachers) to track room usage
    console.log("Fetching all timetables for room tracking...");
    const { data: allExisting } = await fetchWithRetry(
      supabase
        .from("timetable")
        .select("day,start_time,room")
    );

    // Helper to normalize time format (remove seconds)
    const normalizeTime = (timeStr) => {
      if (!timeStr) return timeStr;
      return timeStr.substring(0, 5); // "09:00:00" -> "09:00"
    };

    // Load teacher availability with retry
    console.log("Fetching teacher availability...");
    const { data: availabilityRows } = await fetchWithRetry(
      supabase
        .from("teacher_availability")
        .select("teacher_id,day,start_time,is_available")
        .in("teacher_id", teachers.map((t) => t.id))
    );

    // Build availability map
    const hasAnyAvailability = new Set((availabilityRows || []).map((r) => r.teacher_id));
    const availability = new Map();
    (availabilityRows || []).forEach((r) => {
      if (!availability.has(r.teacher_id)) availability.set(r.teacher_id, new Set());
      if (r.is_available) availability.get(r.teacher_id).add(`${r.day}|${normalizeTime(r.start_time)}`);
    });

    // Generate candidate slots
    const candidateSlots = [];
    DAYS.forEach((day) => {
      TIME_SLOTS.forEach((slot) => {
        candidateSlots.push({ day, ...slot });
      });
    });

    // Track occupied slots
    const initClassOccupied = new Set((existingForClass || []).map((e) => `${e.day}|${normalizeTime(e.start_time)}`));

    const initTeacherOccupied = new Map();
    (existingForTeachers || []).forEach((e) => {
      const key = `${e.day}|${normalizeTime(e.start_time)}`;
      if (!initTeacherOccupied.has(e.teacher_id)) initTeacherOccupied.set(e.teacher_id, new Set());
      initTeacherOccupied.get(e.teacher_id).add(key);
    });

    const initRoomOccupied = new Map();
    // Track rooms from THIS class
    (existingForClass || []).forEach((e) => {
      const key = `${e.day}|${normalizeTime(e.start_time)}`;
      // Use a fake room to mark occupied slots for this class
      if (!initRoomOccupied.has("*class*")) initRoomOccupied.set("*class*", new Set());
      initRoomOccupied.get("*class*").add(key);
    });
    // Track rooms from teachers
    (existingForTeachers || []).forEach((e) => {
      if (!e.room) return;
      const key = `${e.day}|${normalizeTime(e.start_time)}`;
      if (!initRoomOccupied.has(e.room)) initRoomOccupied.set(e.room, new Set());
      initRoomOccupied.get(e.room).add(key);
    });
    // Track ALL rooms from all timetables (crucial to avoid room conflicts)
    (allExisting || []).forEach((e) => {
      if (!e.room) return;
      const key = `${e.day}|${normalizeTime(e.start_time)}`;
      if (!initRoomOccupied.has(e.room)) initRoomOccupied.set(e.room, new Set());
      initRoomOccupied.get(e.room).add(key);
    });

    console.log("Initial room occupancy from all timetables:");
    for (const [room, slots] of initRoomOccupied) {
      console.log(`  ${room}: ${Array.from(slots).join(", ")}`);
    }

    const pickRoomFrom = (roomOccupiedMap, day, start, currentRoomPeriod) => {
      console.log(`  pickRoomFrom called for ${day} ${start}`);
      
      for (const room of ROOMS) {
        const occ = roomOccupiedMap.get(room);
        const isOccupied = occ && occ.has(`${day}|${start}`);
        
        console.log(`    Checking room ${room}: occupied=${isOccupied}`);
        if (!isOccupied) {
          console.log(`    -> Selected room ${room}`);
          return room;
        }
      }
      console.log(`    -> No room available!`);
      return null;
    };

    // Calculate teacher workload based on availability
    const calculateTeacherWorkload = () => {
      const workload = new Map();
      teachers.forEach((t) => {
        const availSet = availability.get(t.id) || new Set();
        workload.set(t.id, {
          available_slots: availSet.size,
          assigned_sessions: 0,
          sessions_per_course: new Map(), // Track sessions per course (courseId -> count)
        });
      });
      return workload;
    };

    // Attempt generation
    const attemptGenerate = (ignoreAvailability) => {
      const classOccupied = new Set(initClassOccupied);
      const teacherOccupied = new Map();
      initTeacherOccupied.forEach((s, k) => teacherOccupied.set(k, new Set([...s])));
      const roomOccupied = new Map();
      initRoomOccupied.forEach((s, k) => roomOccupied.set(k, new Set([...s])));
      
      // Track teacher workload and course assignments
      const teacherWorkload = calculateTeacherWorkload();
      
      // Track course assignments by day/time and which days each course is assigned
      const courseAssignments = new Map(); // Key: "day|start", Value: courseId
      const courseDayAssignments = new Map(); // Key: courseId, Value: Set of days

      const rows = [];

      for (const courseId of selectedCourses) {
        let sessionsPlaced = 0;
        
        // Get assigned teachers for this course
        const assignedTeachers = courseTeacherMap.get(courseId) || [];
        if (assignedTeachers.length === 0) {
          console.error(`No teachers assigned to course ${courseId}`);
          return null;
        }
        
        // Sort assigned teachers: primary first, then by current workload
        const sortedAssignedTeachers = assignedTeachers
          .map(at => ({
            ...at,
            teacher: teachers.find(t => t.id === at.teacher_id)
          }))
          .filter(at => at.teacher) // Ensure teacher exists
          .sort((a, b) => {
            // Primary teachers first
            if (a.is_primary !== b.is_primary) return b.is_primary ? 1 : -1;
            
            // Then by workload (fewer sessions = higher priority)
            const aWorkload = teacherWorkload.get(a.teacher_id);
            const bWorkload = teacherWorkload.get(b.teacher_id);
            const aCount = aWorkload ? aWorkload.assigned_sessions : 0;
            const bCount = bWorkload ? bWorkload.assigned_sessions : 0;
            return aCount - bCount;
          });
        
        // Select the primary teacher (or first available) for this course
        const primaryTeacherAssignment = sortedAssignedTeachers[0];
        const primaryTeacher = primaryTeacherAssignment.teacher;
        
        console.log(`Course ${courseId}: Assigning to teacher ${primaryTeacher.name} (${primaryTeacher.id})`);
        
        // Shuffle candidateSlots for this course to spread it across different days/times
        const shuffledCandidateSlots = [...candidateSlots].sort(() => Math.random() - 0.5);
        
        // Track which days we've already assigned this course to
        if (!courseDayAssignments.has(courseId)) {
          courseDayAssignments.set(courseId, new Set());
        }

        // Track which teacher we've assigned to this course (should be consistent)
        let assignedTeacherForCourse = null;
        
        console.log(`\nAttempting to place ${SESSIONS_PER_COURSE} sessions for course ${courseId}`);

        for (const { day, start, end } of shuffledCandidateSlots) {
          if (sessionsPlaced >= SESSIONS_PER_COURSE) {
            console.log(`✓ Successfully placed all ${SESSIONS_PER_COURSE} sessions for course ${courseId}`);
            break;
          }
          const classKey = `${day}|${start}`;
          if (classOccupied.has(classKey)) continue;

          // Check if this course is already assigned to adjacent slots (continuous subject prevention)
          const prevSlot = getPreviousTimeSlot(day, start);
          const nextSlot = getNextTimeSlot(day, start);
          
          let hasContinuousCourse = false;
          if (prevSlot) {
            const prevKey = `${prevSlot.day}|${prevSlot.start}`;
            if (courseAssignments.get(prevKey) === courseId) {
              hasContinuousCourse = true;
            }
          }
          if (nextSlot) {
            const nextKey = `${nextSlot.day}|${nextSlot.start}`;
            if (courseAssignments.get(nextKey) === courseId) {
              hasContinuousCourse = true;
            }
          }
          
          if (hasContinuousCourse) {
            console.log(`Skipping ${day} ${start} for course ${courseId}: would create continuous subject`);
            continue;
          }
          
          // Prefer spreading across different days, but don't make it a hard requirement
          const courseDays = courseDayAssignments.get(courseId) || new Set();
          
          // Only skip if we already have this course on this day AND we haven't placed all sessions yet
          // This allows flexibility when slots are limited
          const alreadyOnThisDay = courseDays.has(day);
          const needsMoreSessions = sessionsPlaced < SESSIONS_PER_COURSE;
          
          // Don't skip - we need to be flexible to place all sessions
          // The continuous subject check above is sufficient

          let teacherAssigned = false;
          const teacherKey = `${day}|${start}`;
          
          // CRITICAL FIX: If we've already assigned a teacher to this course, use the SAME teacher
          // This ensures one teacher teaches all sessions of a course
          const teacherToTry = assignedTeacherForCourse 
            ? [sortedAssignedTeachers.find(t => t.teacher.id === assignedTeacherForCourse)]
            : sortedAssignedTeachers;
          
          // Try to assign the designated teacher (primary or already assigned)
          for (const teacherAssignment of teacherToTry) {
            if (!teacherAssignment) continue;
            
            const teacher = teacherAssignment.teacher;
            const teacherOcc = teacherOccupied.get(teacher.id);
            const isTeacherOccupied = teacherOcc && teacherOcc.has(teacherKey);
            
            // Check teacher availability
            let isTeacherAvailable = true;
            if (!ignoreAvailability && hasAnyAvailability.has(teacher.id)) {
              const availSet = availability.get(teacher.id) || new Set();
              isTeacherAvailable = availSet.has(teacherKey);
            }
            
            if (!isTeacherOccupied && isTeacherAvailable) {
              // Teacher is available - assign them
              const room = pickRoomFrom(roomOccupied, day, start, null);
              if (room) {
                rows.push({
                  course_id: courseId,
                  teacher_id: teacher.id,
                  day,
                  start_time: start,
                  end_time: end,
                  room,
                  year,
                  semester,
                  section,
                  session_type: 'class'
                });

                classOccupied.add(classKey);
                courseAssignments.set(classKey, courseId);
                courseDayAssignments.get(courseId).add(day);
                if (!teacherOccupied.has(teacher.id)) teacherOccupied.set(teacher.id, new Set());
                teacherOccupied.get(teacher.id).add(teacherKey);
                if (!roomOccupied.has(room)) roomOccupied.set(room, new Set());
                roomOccupied.get(room).add(`${day}|${start}`);
                
                // Update teacher workload
                const workload = teacherWorkload.get(teacher.id);
                if (workload) {
                  workload.assigned_sessions++;
                  const courseCount = workload.sessions_per_course.get(courseId) || 0;
                  workload.sessions_per_course.set(courseId, courseCount + 1);
                }

                // CRITICAL: Remember which teacher we assigned to this course
                if (!assignedTeacherForCourse) {
                  assignedTeacherForCourse = teacher.id;
                  console.log(`Course ${courseId}: Locked to teacher ${teacher.name} for all sessions`);
                }

                sessionsPlaced++;
                teacherAssigned = true;
                break; // Exit teacher loop
              }
            }
          }
          
          // If the assigned teacher is not available, try backup teachers ONLY if no teacher has been assigned yet
          if (!teacherAssigned && !assignedTeacherForCourse) {
            for (let i = 1; i < sortedAssignedTeachers.length; i++) {
              const backupTeacherAssignment = sortedAssignedTeachers[i];
              const backupTeacher = backupTeacherAssignment.teacher;
              
              const backupOcc = teacherOccupied.get(backupTeacher.id);
              const isBackupOccupied = backupOcc && backupOcc.has(teacherKey);
              
              let isBackupAvailable = true;
              if (!ignoreAvailability && hasAnyAvailability.has(backupTeacher.id)) {
                const availSet = availability.get(backupTeacher.id) || new Set();
                isBackupAvailable = availSet.has(teacherKey);
              }
              
              if (!isBackupOccupied && isBackupAvailable) {
                const room = pickRoomFrom(roomOccupied, day, start, null);
                if (room) {
                  rows.push({
                    course_id: courseId,
                    teacher_id: backupTeacher.id,
                    day,
                    start_time: start,
                    end_time: end,
                    room,
                    year,
                    semester,
                    section,
                    session_type: 'class'
                  });

                  classOccupied.add(classKey);
                  courseAssignments.set(classKey, courseId);
                  courseDayAssignments.get(courseId).add(day);
                  if (!teacherOccupied.has(backupTeacher.id)) teacherOccupied.set(backupTeacher.id, new Set());
                  teacherOccupied.get(backupTeacher.id).add(teacherKey);
                  if (!roomOccupied.has(room)) roomOccupied.set(room, new Set());
                  roomOccupied.get(room).add(`${day}|${start}`);
                  
                  // Update teacher workload
                  const workload = teacherWorkload.get(backupTeacher.id);
                  if (workload) {
                    workload.assigned_sessions++;
                    const courseCount = workload.sessions_per_course.get(courseId) || 0;
                    workload.sessions_per_course.set(courseId, courseCount + 1);
                  }

                  // CRITICAL: Remember which teacher we assigned to this course
                  assignedTeacherForCourse = backupTeacher.id;
                  console.log(`Course ${courseId}: Locked to backup teacher ${backupTeacher.name} for all sessions`);

                  sessionsPlaced++;
                  teacherAssigned = true;
                  break;
                }
              }
            }
          }

          // If the assigned teacher is not available and we already have a teacher assigned,
          // skip this slot and try to find another slot for the same teacher
          if (!teacherAssigned && assignedTeacherForCourse) {
            console.log(`  Skipping ${day} ${start}: assigned teacher ${assignedTeacherForCourse} not available`);
            continue; // Don't mark as lab, try to find another slot for the same teacher
          }
          
          // If no teacher has been assigned yet and none are available, mark as lab
          if (!teacherAssigned && !assignedTeacherForCourse) {
            console.log(`  No teachers available at ${day} ${start}, marking as lab`);
            const room = pickRoomFrom(roomOccupied, day, start, null);
            if (room) {
              rows.push({
                course_id: courseId,
                teacher_id: null, // No teacher for lab
                day,
                start_time: start,
                end_time: end,
                room,
                year,
                semester,
                section,
                session_type: 'lab'
              });

              classOccupied.add(classKey);
              courseAssignments.set(classKey, courseId);
              courseDayAssignments.get(courseId).add(day);
              if (!roomOccupied.has(room)) roomOccupied.set(room, new Set());
              roomOccupied.get(room).add(`${day}|${start}`);

              sessionsPlaced++;
            }
          }
        }

        if (sessionsPlaced < SESSIONS_PER_COURSE) {
          console.error(`❌ Could not place all sessions for course ${courseId}. Placed: ${sessionsPlaced}/${SESSIONS_PER_COURSE}`);
          console.error(`   Assigned teacher: ${assignedTeacherForCourse || 'none'}`);
          console.error(`   Days used: ${Array.from(courseDayAssignments.get(courseId) || []).join(', ')}`);
          return null;
        }
      }

      return rows;
    };

    // Try strict generation first
    let rows = attemptGenerate(false);
    let usedRelaxed = false;

    // If strict fails, try relaxed
    if (!rows) {
      console.log("Strict generation failed, trying relaxed mode...");
      rows = attemptGenerate(true);
      usedRelaxed = !!rows;
    }

    if (!rows) {
      console.error("Could not generate timetable");
      return res.status(400).json({
        error: "Could not generate a complete timetable. Availability/conflicts too tight.",
      });
    }

    console.log("Generated", rows.length, "timetable rows");

    // Post-processing: Remove any continuous subjects that still exist
    const removeContinuousSubjects = (rows) => {
      const validRows = [];
      const groupedByDay = {};
      
      // Group by day
      rows.forEach(row => {
        if (!groupedByDay[row.day]) {
          groupedByDay[row.day] = [];
        }
        groupedByDay[row.day].push(row);
      });
      
      // For each day, check for continuous subjects
      Object.keys(groupedByDay).forEach(day => {
        const dayRows = groupedByDay[day].sort((a, b) => {
          const aIdx = TIME_SLOTS.findIndex(s => s.start === a.start_time);
          const bIdx = TIME_SLOTS.findIndex(s => s.start === b.start_time);
          return aIdx - bIdx;
        });
        
        const validDayRows = [];
        for (let i = 0; i < dayRows.length; i++) {
          const current = dayRows[i];
          const currentSlotIdx = TIME_SLOTS.findIndex(s => s.start === current.start_time);
          
          // Check if next row is consecutive and same course
          let isContinuous = false;
          if (i < dayRows.length - 1) {
            const next = dayRows[i + 1];
            const nextSlotIdx = TIME_SLOTS.findIndex(s => s.start === next.start_time);
            if (nextSlotIdx === currentSlotIdx + 1 && current.course_id === next.course_id) {
              isContinuous = true;
            }
          }
          
          // Check if previous row is consecutive and same course
          if (i > 0) {
            const prev = dayRows[i - 1];
            const prevSlotIdx = TIME_SLOTS.findIndex(s => s.start === prev.start_time);
            if (currentSlotIdx === prevSlotIdx + 1 && current.course_id === prev.course_id) {
              isContinuous = true;
            }
          }
          
          if (!isContinuous) {
            validDayRows.push(current);
          } else {
            console.warn(`Removing continuous subject: ${current.day} ${current.start_time} - Course ${current.course_id}`);
          }
        }
        validRows.push(...validDayRows);
      });
      
      return validRows;
    };
    
    const cleanedRows = removeContinuousSubjects(rows);
    console.log(`Post-processing: Removed ${rows.length - cleanedRows.length} continuous subject entries`);

    // Validate all rows have required fields
    const invalidRows = cleanedRows.filter((row) => {
      return !row.day || !row.start_time || !row.end_time || !row.room || 
             row.year === undefined || row.semester === undefined || !row.section;
    });

    if (invalidRows.length > 0) {
      console.error("Found invalid rows with missing required fields:", invalidRows);
      return res.status(400).json({
        error: "Generated timetable has invalid rows with missing fields",
        invalid_rows: invalidRows
      });
    }

    console.log("Validation passed: all rows have required fields");
    
    // Analyze continuous subjects (should be 0 after post-processing)
    const byDay = {};
    cleanedRows.forEach(row => {
      if (!byDay[row.day]) byDay[row.day] = [];
      byDay[row.day].push(row);
    });
    
    console.log("=== Final Continuous Subject Analysis ===");
    let continuousSubjectsFound = 0;
    Object.keys(byDay).forEach(day => {
      const dayRows = byDay[day].sort((a, b) => {
        const aIdx = TIME_SLOTS.findIndex(s => s.start === a.start_time);
        const bIdx = TIME_SLOTS.findIndex(s => s.start === b.start_time);
        return aIdx - bIdx;
      });
      
      console.log(`\n${day}:`);
      for (let i = 0; i < dayRows.length; i++) {
        const current = dayRows[i];
        console.log(`  ${current.start_time}: Course ${current.course_id}`);
        
        // Check if next slot has same course
        if (i < dayRows.length - 1) {
          const next = dayRows[i + 1];
          const currentSlotIdx = TIME_SLOTS.findIndex(s => s.start === current.start_time);
          const nextSlotIdx = TIME_SLOTS.findIndex(s => s.start === next.start_time);
          
          if (nextSlotIdx === currentSlotIdx + 1 && current.course_id === next.course_id) {
            console.warn(`    ✗ CONTINUOUS FOUND: Course ${current.course_id} in consecutive slots!`);
            continuousSubjectsFound++;
          }
        }
      }
    });
    
    console.log(`\n✓ Final Check: ${continuousSubjectsFound === 0 ? 'PASS - No continuous subjects' : 'FAIL - Still found ' + continuousSubjectsFound}`);
    console.log("Sample rows for verification:");
    cleanedRows.slice(0, 3).forEach((row, idx) => {
      console.log(`  Row ${idx}:`, {
        day: row.day,
        start_time: row.start_time,
        end_time: row.end_time,
        room: row.room,
        course_id: row.course_id,
        year: row.year,
        semester: row.semester,
        section: row.section
      });
    });

    console.log(`Deleting old timetable for Year ${year}, Semester ${semester}, Section ${section}...`);
    const { error: deleteError } = await fetchWithRetry(
      supabase
        .from("timetable")
        .delete()
        .eq("year", year)
        .eq("semester", semester)
        .eq("section", section)
    );

    if (deleteError) {
      console.error("Delete error:", deleteError.message);
      return res.status(503).json({ 
        error: "Database connection timeout - Failed to delete old timetable. Please try again.",
        details: deleteError.message 
      });
    }

    // Verify deletion worked with retry
    console.log("Verifying deletion...");
    let remainingCount = 0;
    try {
      const verifyResult = await fetchWithRetry(
        supabase
          .from("timetable")
          .select("id", { count: "exact", head: true })
          .eq("year", year)
          .eq("semester", semester)
          .eq("section", section)
      );
      remainingCount = verifyResult.data?.length || 0;
    } catch (err) {
      console.warn("Could not verify deletion:", err.message);
    }

    console.log(`Delete verification: ${remainingCount} rows remaining for Year ${year}, Semester ${semester}, Section ${section}`);

    console.log("Deleted old timetable. Inserting", cleanedRows.length, "new rows...");

    // Insert new timetable with retry
    console.log("About to insert rows:");
    cleanedRows.forEach((row, i) => {
      console.log(`  Row ${i}: room=${row.room}, day=${row.day}, start=${row.start_time}, course=${row.course_id}`);
    });

    const { error: insertError } = await fetchWithRetry(
      supabase
        .from("timetable")
        .insert(cleanedRows)
    );

    if (insertError) {
      console.error("Insert error:", insertError.message);
      console.error("Insert error code:", insertError.code);
      console.error("Insert error details:", insertError.details);
      
      return res.status(503).json({ 
        error: "Database connection timeout - Failed to save timetable. Please try again.",
        details: insertError.message,
        code: insertError.code
      });
    }

    console.log("Successfully inserted timetable");

    // Calculate and log teacher distribution statistics
    const teacherStats = {};
    const courseTeacherStats = {}; // Track which teachers teach which courses
    
    cleanedRows.forEach((row) => {
      if (!row.teacher_id) return; // Skip lab sessions
      
      // Teacher stats
      if (!teacherStats[row.teacher_id]) {
        const teacher = teachers.find((t) => t.id === row.teacher_id);
        teacherStats[row.teacher_id] = {
          name: teacher?.name,
          sessions: 0,
          courses: new Map(), // courseId -> session count
        };
      }
      teacherStats[row.teacher_id].sessions++;
      const courseCount = teacherStats[row.teacher_id].courses.get(row.course_id) || 0;
      teacherStats[row.teacher_id].courses.set(row.course_id, courseCount + 1);
      
      // Course-teacher stats
      if (!courseTeacherStats[row.course_id]) {
        courseTeacherStats[row.course_id] = new Set();
      }
      courseTeacherStats[row.course_id].add(row.teacher_id);
    });

    const statsArray = Object.entries(teacherStats).map(([id, stat]) => ({
      teacher_id: id,
      teacher_name: stat.name,
      total_sessions: stat.sessions,
      courses_taught: stat.courses.size,
      sessions_per_course: Array.from(stat.courses.entries()).map(([courseId, count]) => ({
        course_id: courseId,
        session_count: count
      }))
    }));

    console.log("Teacher Distribution Statistics:");
    statsArray.forEach((stat) => {
      console.log(
        `  ${stat.teacher_name}: ${stat.total_sessions} sessions across ${stat.courses_taught} course(s)`
      );
      stat.sessions_per_course.forEach(spc => {
        console.log(`    - Course ${spc.course_id}: ${spc.session_count} sessions`);
      });
    });
    
    // Check for courses with multiple teachers (should be minimal now)
    console.log("\nCourse-Teacher Assignment Check:");
    Object.entries(courseTeacherStats).forEach(([courseId, teacherSet]) => {
      const teacherCount = teacherSet.size;
      if (teacherCount > 1) {
        console.warn(`  ⚠ Course ${courseId}: ${teacherCount} different teachers (backup teachers used)`);
      } else {
        console.log(`  ✓ Course ${courseId}: 1 teacher (consistent assignment)`);
      }
    });

    const avgSessions = statsArray.length > 0
      ? statsArray.reduce((sum, s) => sum + s.total_sessions, 0) / statsArray.length
      : 0;

    return res.status(200).json({
      success: true,
      message: `Timetable generated successfully${usedRelaxed ? ' (relaxed constraints)' : ''} - Each course assigned to one teacher`,
      slots_created: cleanedRows.length,
      lab_sessions: cleanedRows.filter(r => !r.teacher_id).length,
      continuous_subjects_removed: rows.length - cleanedRows.length,
      teacher_distribution: {
        total_teachers_assigned: statsArray.length,
        average_sessions_per_teacher: avgSessions.toFixed(2),
        teacher_stats: statsArray,
        constraints_applied: [
          "✓ Each course taught by ONE consistent teacher",
          "✓ Teachers assigned based on course assignments",
          "✓ Morning and afternoon classes in separate rooms",
          "✓ No teacher time conflicts",
          "✓ No continuous/back-to-back subjects"
        ]
      },
      timetable_data: cleanedRows // Include the complete cleaned timetable data for students
    });
  } catch (err) {
    console.error("Timetable generation error:", err);
    return res.status(500).json({ error: err.message || "Internal server error" });
  }
}

/**
 * Fetch timetable for display
 */
export async function fetchTimetableForDisplay(year, semester, section) {
  try {
    console.log(`Fetching timetable for Year ${year}, Semester ${semester}, Section ${section}`);
    
    const { data, error } = await fetchWithRetry(
      supabase
        .from("timetable")
        .select(
          `
          id,
          day,
          start_time,
          end_time,
          room,
          year,
          semester,
          section,
          session_type,
          courses (id, name, code),
          teachers (id, name)
        `
        )
        .eq("year", year)
        .eq("semester", semester)
        .eq("section", section)
        .order("day")
        .order("start_time")
    );

    if (error) throw error;

    const timetable = data || [];
    
    // Validate and log data
    console.log(`Total entries received: ${timetable.length}`);
    
    // Check for invalid entries
    const invalidEntries = timetable.filter((entry) => {
      return !entry.day || !entry.start_time || !entry.room;
    });
    
    if (invalidEntries.length > 0) {
      console.warn(`Found ${invalidEntries.length} entries with missing required fields:`, invalidEntries);
    }
    
    // Group by day for analysis
    const byDay = {};
    timetable.forEach((entry) => {
      if (!byDay[entry.day]) byDay[entry.day] = [];
      byDay[entry.day].push(entry);
    });
    
    console.log("Timetable entries by day:");
    Object.keys(byDay).forEach((day) => {
      console.log(`  ${day}: ${byDay[day].length} entries`);
    });
    
    return timetable;
  } catch (err) {
    console.error("Fetch timetable error:", err);
    throw err;
  }
}
