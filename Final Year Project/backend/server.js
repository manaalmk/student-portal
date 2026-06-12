import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { Readable } from "stream";

// Global error handlers registered first
process.on("unhandledRejection", (reason, promise) => {
  console.error("[FATAL] Unhandled Rejection:", reason);
  process.exit(1);
});

process.on("uncaughtException", (error) => {
  console.error("[FATAL] Uncaught Exception:", error);
  process.exit(1);
});

import {
  faceAttendanceHandler,
  startAttendanceSession,
  endAttendanceSession,
  getSessionStatus,
  getSessionAttendance,
  processCCTVFrame,
  updateAttendanceRecord,
  getAIAttendance,
  registerFace
} from "./services/faceAttendance.js";

import { sendMessage, getMessages, markAsRead } from "./services/messages.js";



console.log("[1] Importing dotenv");
dotenv.config();
console.log("[2] dotenv loaded");

console.log("[3] Importing chat handler");
import { chatHandler } from "./chat.js";
console.log("[4] Chat handler imported");

console.log("[5] Importing timetable handler");
import { timetableHandler, fetchTimetableForDisplay } from "./timetable.js";
console.log("[6] Timetable handler imported");

console.log("[6.5] Importing course-teacher API handlers");
import {
  getCourseTeacherAssignments,
  getCourses,
  getTeachers,
  createCourseTeacherAssignment,
  updateCourseTeacherAssignment,
  deleteCourseTeacherAssignment
} from "./course_teacher_api.js";
console.log("[6.6] Course-teacher API handlers imported");

console.log("[6.7] Importing notification API handlers");
import {
  getNotifications,
  getUnreadCount,
  markAsRead as markNotificationAsRead,
  markAllAsRead,
  createNotification,
  deleteNotification
} from "./notifications_api.js";
console.log("[6.8] Notification API handlers imported");

console.log("[7] Creating Express app");
const app = express();
console.log("[8] Express app created");

console.log("[9] Setting up CORS");
app.use(cors({
  origin: ["http://localhost:3000", "http://localhost:3001", "http://localhost:3002", "http://localhost:3003"]
}));
console.log("[10] CORS set up");

console.log("[11] Adding JSON parser with increased payload limit");
app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ extended: true, limit: '20mb' }));
console.log("[12] JSON parser added");

console.log("[13] Registering routes");
app.get("/ping", (req, res) => res.send("OK"));
app.get("/health", (req, res) => res.json({ status: "ok" }));

// Test Supabase connection
app.get("/test-db", async (req, res) => {
  try {
    const supabaseModule = await import("./supabaseClient.js"); const supabase = supabaseModule.default;
    const { data, error } = await supabase.from('users').select('count').limit(1);
    if (error) {
      res.status(500).json({ error: error.message, code: error.code });
    } else {
      res.json({ success: true, message: "Database connection OK" });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/chat", chatHandler);
app.post("/api/generate-timetable", timetableHandler);
app.post("/api/face-attendance", faceAttendanceHandler);

// Course-Teacher Assignment API
app.get("/api/course-teachers", getCourseTeacherAssignments);
app.get("/api/courses", getCourses);
app.get("/api/teachers", getTeachers);
app.post("/api/course-teachers", createCourseTeacherAssignment);
app.put("/api/course-teachers/:id", updateCourseTeacherAssignment);
app.delete("/api/course-teachers/:id", deleteCourseTeacherAssignment);

// Notification API
app.get("/api/notifications", getNotifications);
app.get("/api/notifications/unread-count", getUnreadCount);
app.put("/api/notifications/:id/read", markNotificationAsRead);
app.post("/api/notifications/mark-all-read", markAllAsRead);
app.post("/api/notifications", createNotification);
app.delete("/api/notifications/:id", deleteNotification);

// CCTV AI Attendance Routes
app.post("/api/cctv-attendance/start-session", startAttendanceSession);
app.post("/api/cctv-attendance/end-session", endAttendanceSession);
app.get("/api/cctv-attendance/session-status", getSessionStatus);
app.post("/api/cctv-attendance/process-frame", processCCTVFrame);
app.get("/api/cctv-attendance/ai-records", getAIAttendance);
app.put("/api/attendance/:id", updateAttendanceRecord);
app.delete("/api/attendance/:id", async (req, res) => {
  try {
    const { id } = req.params;
    
    if (!id) {
      return res.status(400).json({ error: "Missing attendance record ID" });
    }

    const supabaseModule = await import("./supabaseClient.js"); const supabase = supabaseModule.default;

    const { error } = await supabase
      .from("attendance")
      .delete()
      .eq("id", id);

    if (error) {
      return res.status(400).json({ error: error.message });
    }

    res.json({ success: true, message: "Attendance record deleted successfully" });
  } catch (err) {
    console.error("Delete attendance error:", err.message);
    res.status(500).json({ error: err.message });
  }
});
app.post("/api/register-face", registerFace);

// Teachers API - Get all student profiles
app.get("/api/teacher/students", async (req, res) => {
  try {
    // Verify teacher authentication
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: "No authorization token" });
    }

    const token = authHeader.substring(7);
    const supabaseModule = await import("./supabaseClient.js"); const supabase = supabaseModule.default;

    // Verify the token and get user
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return res.status(401).json({ error: "Invalid token" });
    }

    // Check if user is a teacher
    const { data: userRow, error: userError } = await supabase
      .from("users")
      .select("role")
      .eq("auth_id", user.id)
      .single();

    if (userError || !userRow || userRow.role !== 'teacher') {
      return res.status(403).json({ error: "Access denied. Teachers only." });
    }

    // Auto-link teacher if not already linked
    const { data: existingTeacher } = await supabase
      .from("teachers")
      .select("id")
      .eq("user_id", user.id)
      .single();

    if (!existingTeacher) {
      console.log("Teacher not linked, attempting auto-link for:", user.email);

      // Call the database function to link teacher by email
      const { data: linkResult, error: linkError } = await supabase.rpc(
        'link_teacher_to_user',
        {
          user_email: user.email,
          auth_user_id: user.id
        }
      );

      if (linkError) {
        console.error("Auto-link failed:", linkError);
      } else if (linkResult) {
        console.log("Teacher auto-linked successfully in backend");
      }
    }

    // Get all student profiles
    const { data: students, error: studentsError } = await supabase
      .from("student_profiles")
      .select("*")
      .order("name");

    if (studentsError) {
      return res.status(500).json({ error: studentsError.message });
    }

    res.json({ success: true, students: students || [] });
  } catch (err) {
    console.error("Error fetching students:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Messages API
app.post("/api/messages/send", sendMessage);
app.get("/api/messages", getMessages);
app.put("/api/messages/:messageId/read", markAsRead);

// Manual Attendance API
app.post("/api/manual-attendance", async (req, res) => {
  try {
    const { student_id, student_name, subject, period, status, teacher_id, remarks } = req.body;
    
    if (!student_name || !subject || !period || !status) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const supabaseModule = await import("./supabaseClient.js"); const supabase = supabaseModule.default;

    const today = new Date().toISOString().split("T")[0];
    const time = new Date().toTimeString().slice(0, 8);

    // Check duplicate
    const { data: existing } = await supabase
      .from("attendance")
      .select("id, mode")
      .eq("student_name", student_name)
      .eq("subject", subject)
      .eq("period", period)
      .eq("date", today)
      .single();

    if (existing) {
      if (existing.mode === "MANUAL") {
        return res.status(409).json({ error: "Manual attendance already exists" });
      }
      // Override AI (lookup course_id if needed, but preserve existing)
      const { error: updateError } = await supabase
        .from("attendance")
        .update({
          status,
          mode: "MANUAL",
          teacher_id,
          remarks,
          time  // Update time for manual override
        })
        .eq("id", existing.id);

      if (updateError) {
        return res.status(500).json({ error: updateError.message });
      }

      return res.json({ success: true, message: "Manual override successful", overridden: true });
    }

    // Lookup course_id from subject (courses.code -> id)
    const { data: course } = await supabase
      .from('courses')
      .select('id')
      .eq('code', subject)
      .single();

    if (!course) {
      return res.status(400).json({ error: `Course not found for subject/code: ${subject}` });
    }
    const course_id = course.id;

    // Insert new with course_id
    const { error: insertError } = await supabase.from("attendance").insert({
      student_name,
      student_id,
      subject,
      period,
      date: today,
      time,
      status,
      mode: "MANUAL",
      teacher_id,
      remarks,
      course_id
    });

    if (insertError) {
      return res.status(500).json({ error: insertError.message });
    }

    res.json({ success: true, message: "Manual attendance marked" });
  } catch (err) {
    console.error("Manual attendance error:", err);
    res.status(500).json({ error: err.message });
  }
});

// Get unmarked students for period/subject
app.get("/api/students/unmarked", async (req, res) => {
  try {
    const { period, subject, year, semester, section } = req.query;
    
    if (!period || !subject) {
      return res.status(400).json({ error: "Missing period/subject" });
    }

    const supabaseModule = await import("./supabaseClient.js"); const supabase = supabaseModule.default;

    const today = new Date().toISOString().split("T")[0];

    // Get all students for class (via enrollments or timetable)
    const { data: students, error } = await supabase
      .rpc("get_unmarked_students_for_period", {
        p_period: period,
        p_subject: subject,
        p_date: today,
        p_year: year,
        p_semester: semester,
        p_section: section
      });

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    res.json({ 
      success: true, 
      unmarked_students: students || [],
      period,
      subject,
      date: today 
    });
  } catch (err) {
    console.error("Unmarked students error:", err);
    res.status(500).json({ error: err.message });
  }
});

// Bulk manual
app.post("/api/manual-attendance/bulk", async (req, res) => {
  try {
    const { students, subject, period, status, teacher_id } = req.body;
    
    if (!students || !Array.isArray(students) || students.length === 0) {
      return res.status(400).json({ error: "Missing students array" });
    }

    const supabaseModule = await import("./supabaseClient.js"); const supabase = supabaseModule.default;

    const today = new Date().toISOString().split("T")[0];
    const time = new Date().toTimeString().slice(0, 8);

    const results = [];
    for (const student of students) {
      const student_name = student.student_name || student.name;
      if (!student_name) continue;

      // Check existing (same logic as single)
      const { data: existing } = await supabase
        .from("attendance")
        .select("id, mode")
        .eq("student_name", student_name)
        .eq("subject", subject)
        .eq("period", period)
        .eq("date", today)
        .single();

      if (existing && existing.mode === "MANUAL") {
        results.push({ student_name, error: "Already marked manually" });
        continue;
      }

      if (existing) {
        // Override
        await supabase
          .from("attendance")
          .update({ status, mode: "MANUAL", teacher_id, time })
          .eq("id", existing.id);
        results.push({ student_name, overridden: true });
      } else {
        // Lookup course_id for bulk insert
        const { data: courseBulk } = await supabase
          .from('courses')
          .select('id')
          .eq('code', subject)
          .single();

        if (!courseBulk) {
          results.push({ student_name, error: `Course ${subject} not found` });
          continue;
        }
        const course_id_bulk = courseBulk.id;

        // Insert with course_id
        await supabase.from("attendance").insert({
          student_name,
          subject,
          period,
          date: today,
          time,
          status,
          mode: "MANUAL",
          teacher_id,
          course_id: course_id_bulk
        });
        results.push({ student_name, success: true });
      }
    }

    res.json({ success: true, results, total_marked: results.filter(r => r.success || r.overridden).length });
  } catch (err) {
    console.error("Bulk manual error:", err);
    res.status(500).json({ error: err.message });
  }
});

// Teacher Attendance Marking Endpoint
app.post("/api/teacher-attendance", async (req, res) => {
  try {
    const { teacher_id, status, remarks, date } = req.body;
    
    console.log("[DEBUG] Teacher attendance POST received:", { teacher_id, status, remarks, date });
    
    if (!teacher_id || !status) {
      return res.status(400).json({ error: "Missing required fields: teacher_id, status" });
    }

    // Validate status
    const validStatuses = ["Present", "Absent", "Late"];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: `Invalid status. Must be one of: ${validStatuses.join(", ")}` });
    }

    const supabaseModule = await import("./supabaseClient.js"); const supabase = supabaseModule.default;

    const attendanceDate = date || new Date().toISOString().split("T")[0];
    const time = new Date().toTimeString().slice(0, 8);

    // Get teacher name and email
    console.log("[DEBUG] Looking up teacher with ID:", teacher_id);
    const { data: teacherList, error: teacherError } = await supabase
      .from("teachers")
      .select("id, name, email")
      .eq("id", teacher_id);

    if (teacherError) {
      console.error("[DEBUG] Teacher query error:", teacherError);
      return res.status(500).json({ error: `Database error: ${teacherError.message}` });
    }

    const teacher = teacherList && teacherList.length > 0 ? teacherList[0] : null;

    if (!teacher) {
      console.log("[DEBUG] Teacher not found with ID:", teacher_id);
      return res.status(404).json({ error: "Teacher not found" });
    }

    console.log("[DEBUG] Found teacher:", teacher.name);

    // Check if attendance already exists for this teacher on this date
    console.log("[DEBUG] Checking for existing attendance record...");
    const { data: existingList, error: existingError } = await supabase
      .from("attendance")
      .select("id, status")
      .eq("teacher_id", teacher_id)
      .eq("date", attendanceDate)
      .is("student_id", null);

    if (existingError) {
      console.error("[DEBUG] Existing check error:", existingError);
      return res.status(500).json({ error: `Database error: ${existingError.message}` });
    }

    const existing = existingList && existingList.length > 0 ? existingList[0] : null;

    if (existing) {
      console.log("[DEBUG] Updating existing attendance record:", existing.id);
      // Update existing record
      const { error: updateError } = await supabase
        .from("attendance")
        .update({
          status,
          remarks: remarks || null,
          time,
          mode: "MANUAL",
          marked_at: new Date().toISOString(),
          marked_by: teacher_id,
          student_name: teacher.name,
          subject: "Teacher Attendance",
          period: "Daily"
        })
        .eq("id", existing.id);

      if (updateError) {
        console.error("[DEBUG] Update error:", updateError);
        return res.status(500).json({ error: `Update failed: ${updateError.message}` });
      }

      return res.json({ 
        success: true, 
        message: "Teacher attendance updated", 
        updated: true,
        record: { teacher_name: teacher.name, status, date: attendanceDate }
      });
    }

    // Insert new teacher attendance record
    console.log("[DEBUG] Inserting new attendance record...");
    const insertData = {
      teacher_id,
      student_name: teacher.name,
      marked_by: teacher.id,
      date: attendanceDate,
      time,
      status,
      mode: "MANUAL",
      remarks: remarks || null,
      marked_at: new Date().toISOString(),
      subject: "Teacher Attendance",  // Required field for teacher attendance
      period: "Daily"  // Required field for teacher attendance
    };

    console.log("[DEBUG] Insert data:", insertData);

    const { data: insertedRecord, error: insertError } = await supabase
      .from("attendance")
      .insert(insertData)
      .select();

    if (insertError) {
      console.error("[DEBUG] Insert error:", insertError);
      return res.status(500).json({ error: `Insert failed: ${insertError.message}`, details: insertError });
    }

    console.log("[DEBUG] Attendance record created successfully:", insertedRecord);

    res.json({ 
      success: true, 
      message: "Teacher attendance marked",
      record: { teacher_name: teacher.name, status, date: attendanceDate }
    });
  } catch (err) {
    console.error("[ERROR] Teacher attendance exception:", err);
    res.status(500).json({ error: err.message, stack: err.stack });
  }
});

// SECURE Student My Attendance API (auth verified)
app.get("/api/my-attendance", async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: "Unauthorized - missing auth token" });
    }

    const token = authHeader.substring(7);
    
    // Decode token to get user_id (Supabase JWT)
    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString());
    const userId = payload.sub;
    
    if (!userId) {
      return res.status(401).json({ error: "Invalid token - no user_id" });
    }

    const supabaseModule = await import("./supabaseClient.js"); const supabase = supabaseModule.default;

    // Map auth user to app user row, then to student profile
    const { data: userRow, error: userRowError } = await supabase
      .from("users")
      .select("id, name")
      .eq("auth_id", userId)
      .single();

    if (userRowError) {
      console.error("Could not find users row for auth_id:", userId, userRowError);
    }

    const accountUserId = userRow?.id || userId;

    const { data: studentRow, error: studentRowError } = await supabase
      .from("students")
      .select("id, name")
      .eq("user_id", accountUserId)
      .single();

    if (studentRowError) {
      console.error("Could not find student row for user_id:", accountUserId, studentRowError);
    }

    const { data: profileRow, error: profileRowError } = await supabase
      .from("student_profiles")
      .select("name")
      .eq("user_id", userId)
      .maybeSingle();

    const studentId = studentRow?.id;
    const studentName = profileRow?.name || studentRow?.name || userRow?.name || payload.email?.split('@')[0] || 'Unknown Student';
    if (!studentId) {
      console.error("Cannot determine student profile from auth user id:", userId);
      return res.status(500).json({ error: "Cannot determine student id from profile" });
    }
    console.log(`Student attendance lookup for: ${studentName} (${studentId})`);

    // Fetch attendance by student_id first (service_role bypasses RLS)
    let { data, error } = await supabase
      .from("attendance")
      .select(`*`)
      .eq("student_id", studentId)
      .order("date", { ascending: false });

    if (error) {
      return res.status(400).json({ error: error.message });
    }

    // If no records found by student_id, try legacy lookup by student_name
    if ((!data || data.length === 0) && studentName) {
      const { data: dataByName, error: errorByName } = await supabase
        .from("attendance")
        .select(`*`)
        .ilike("student_name", `%${studentName}%`)
        .order("date", { ascending: false });

      if (errorByName) {
        return res.status(400).json({ error: errorByName.message });
      }

      if (dataByName && dataByName.length > 0) {
        data = dataByName;
        console.log(`Found ${dataByName.length} legacy attendance records by student_name for ${studentName}`);
      }
    }

    // Calculate statistics (same logic)
    const total = data.length;
    const present = data.filter(a => {
      const status = String(a.status || "").toLowerCase();
      return status === "present" || status === "marked";
    }).length;
    const absent = data.filter(a => String(a.status || "").toLowerCase() === "absent").length;
    const late = data.filter(a => String(a.status || "").toLowerCase() === "late").length;
    const percentage = total > 0 ? ((present / total) * 100).toFixed(2) : 0;

    // Group by subject
    const bySubject = {};
    data.forEach(record => {
      const subject = record.subject || "Unknown";
      if (!bySubject[subject]) {
        bySubject[subject] = [];
      }
      bySubject[subject].push(record);
    });

    const subjectStats = {};
    Object.keys(bySubject).forEach(subject => {
      const records = bySubject[subject];
      const presentCount = records.filter(r => r.status === "present" || r.status === "marked").length;
      subjectStats[subject] = {
        total: records.length,
        present: presentCount,
        percentage: records.length > 0 ? ((presentCount / records.length) * 100).toFixed(2) : 0
      };
    });

    return res.json({
      success: true,
      studentName,
      records: data,
      stats: {
        totalMarked: total,
        present,
        absent,
        late,
        overallPercentage: percentage,
        bySubject: subjectStats
      }
    });
  } catch (err) {
    console.error("My attendance error:", err);
    return res.status(500).json({ error: err.message });
  }
});

// Legacy /api/student/attendance/:studentName (deprecated, keep for compat)
app.get("/api/student/attendance/:studentName", async (req, res) => {
  res.redirect(301, '/api/my-attendance'); // Redirect to secure endpoint
});


// Server-side timetable fetch (uses service role, bypasses RLS)
app.get("/api/timetable", async (req, res) => {
  try {
    const year = Number(req.query.year);
    const semester = Number(req.query.semester);
    const section = req.query.section;
    if (!year || !semester || !section) {
      return res.status(400).json({ error: "Missing year/semester/section query params" });
    }

    const rows = await fetchTimetableForDisplay(year, semester, section);
    return res.status(200).json({ data: rows });
  } catch (err) {
    console.error("/api/timetable error:", err);
    return res.status(500).json({ error: err.message || "Internal error" });
  }
});

// Current period endpoint - determines active class based on current time
app.get("/current-period", async (req, res) => {
  try {
    const now = new Date();
    const currentDay = now.toLocaleDateString('en-US', { weekday: 'long' });
    const currentTime = now.toTimeString().slice(0, 8); // HH:MM:SS format
    const { teacher_id } = req.query;

    console.log(`Checking current period for ${currentDay} at ${currentTime}${teacher_id ? ` (teacher: ${teacher_id})` : ''}`);

    // Import supabase
    const supabaseModule = await import("./supabaseClient.js"); const supabase = supabaseModule.default;

    // Build query based on whether teacher_id is provided
    let query = supabase
      .from("timetable")
      .select(`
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
      `)
      .eq("day", currentDay);

    if (teacher_id) {
      query = query.eq("teacher_id", teacher_id);
    } else {
      // Default fallback for backward compatibility
      query = query.eq("year", 1).eq("semester", 2).eq("section", "A");
    }

    const { data: timetable, error } = await query;

    if (error) {
      console.error("Error fetching timetable:", error);
      return res.status(500).json({ error: error.message });
    }

    if (!timetable || timetable.length === 0) {
      console.log(`No classes scheduled for ${currentDay}${teacher_id ? ` for teacher ${teacher_id}` : ''}`);
      return res.json({
        success: false,
        message: "No classes scheduled for today"
      });
    }

    // Find current active period
    let currentPeriod = null;
    for (const period of timetable) {
      if (currentTime >= period.start_time && currentTime <= period.end_time) {
        currentPeriod = {
          id: period.id,
          subject: period.courses?.name || "Unknown Course",
          course_code: period.courses?.code || "N/A",
          course_id: period.courses?.id,
          period: period.start_time.slice(0, 5), // HH:MM format
          start_time: period.start_time,
          end_time: period.end_time,
          room: period.room,
          teacher: period.teachers?.name || "Unknown Teacher",
          teacher_id: period.teacher_id,
          session_type: period.session_type,
          day: period.day,
          year: period.year,
          semester: period.semester,
          section: period.section
        };
        break;
      }
    }

    if (currentPeriod) {
      console.log(`Active period found: ${currentPeriod.subject} (${currentPeriod.start_time} - ${currentPeriod.end_time})`);
      res.json({
        success: true,
        ...currentPeriod
      });
    } else {
      console.log(`No active period at ${currentTime} on ${currentDay}${teacher_id ? ` for teacher ${teacher_id}` : ''}`);
      res.json({
        success: false,
        message: "No active class period at current time"
      });
    }

  } catch (err) {
    console.error("Current period error:", err);
    res.status(500).json({ error: err.message });
  }
});

// Legacy attendance endpoints for frontend compatibility
app.post("/start-attendance", async (req, res) => {
  try {
    const {
      course_id: requestedCourseId,
      courseId: requestedCourseIdAlt,
      teacher_id: requestedTeacherId,
      teacherId: requestedTeacherIdAlt
    } = req.body || {};
    const courseId = requestedCourseId || requestedCourseIdAlt || null;
    const teacherId = requestedTeacherId || requestedTeacherIdAlt || null;
    console.log("/start-attendance request body:", { courseId, teacherId, body: req.body });

    // If no course_id was provided, attempt to determine the current active period.
    let periodData = {};
    if (!courseId) {
      const periodResponse = await fetch(`${req.protocol}://${req.get('host')}/current-period${teacherId ? `?teacher_id=${teacherId}` : ''}`);
      periodData = await periodResponse.json();

      if (periodData.success && periodData.course_id) {
        courseId = periodData.course_id;
        teacherId = teacherId || periodData.teacher_id || null;
      }
    }

    if (courseId && !teacherId) {
      console.log("Looking up teacher_id for course_id:", courseId);
      const supabaseModule = await import("./supabaseClient.js"); const supabase = supabaseModule.default;

      const { data: courseTeacher, error: courseTeacherError } = await supabase
        .from("course_teachers")
        .select("teacher_id")
        .eq("course_id", courseId)
        .limit(1)
        .single();

      if (!courseTeacherError && courseTeacher?.teacher_id) {
        teacherId = courseTeacher.teacher_id;
        console.log("Found teacher_id from course_teachers:", teacherId);
      } else {
        const { data: timetableTeacher, error: timetableTeacherError } = await supabase
          .from("timetable")
          .select("teacher_id")
          .eq("course_id", courseId)
          .limit(1)
          .single();

        if (!timetableTeacherError && timetableTeacher?.teacher_id) {
          teacherId = timetableTeacher.teacher_id;
          console.log("Found teacher_id from timetable fallback:", teacherId);
        } else {
          console.warn("Could not determine teacher_id for course_id", courseId, courseTeacherError || timetableTeacherError);
        }
      }
    }

    if (!courseId && teacherId) {
      console.warn("No active class period found; using teacher timetable fallback.");
      const supabaseModule = await import("./supabaseClient.js"); const supabase = supabaseModule.default;
      const { data: fallback, error: fallbackError } = await supabase
        .from("timetable")
        .select("course_id, teacher_id")
        .eq("teacher_id", teacherId)
        .limit(1)
        .single();

      if (fallbackError) {
        console.warn("Teacher fallback timetable lookup failed", fallbackError);
      } else if (fallback) {
        courseId = fallback.course_id;
        teacherId = teacherId || fallback.teacher_id || null;
      }
    }

    if (!courseId) {
      console.warn("No available course_id for attendance session; falling back to default timetable entry.");
      const supabaseModule = await import("./supabaseClient.js"); const supabase = supabaseModule.default;
      const { data: fallback, error: fallbackError } = await supabase
        .from("timetable")
        .select("course_id, teacher_id")
        .eq("year", 1)
        .eq("semester", 2)
        .eq("section", "A")
        .limit(1)
        .single();

      if (fallbackError) {
        console.warn("Fallback timetable lookup failed", fallbackError);
      } else if (fallback) {
        courseId = fallback.course_id;
        teacherId = teacherId || fallback.teacher_id || null;
      }
    }

    if (!courseId) {
      return res.status(400).json({ error: "No available course_id for attendance session" });
    }

    // Start attendance session with period data or fallback
    const sessionResponse = await fetch(`${req.protocol}://${req.get('host')}/api/cctv-attendance/start-session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        course_id: courseId,
        teacher_id: teacherId,
        subject: periodData.subject || null,
        period: periodData.period || null
      })
    });

    const sessionData = await sessionResponse.json();

    if (!sessionResponse.ok) {
      return res.status(sessionResponse.status).json(sessionData);
    }

    res.json({ success: true, message: "Attendance streaming started" });
  } catch (err) {
    console.error("Start attendance error:", err);
    res.status(500).json({ error: err.message });
  }
});

app.post("/stop-attendance", async (req, res) => {
  try {
    const response = await fetch(`${req.protocol}://${req.get('host')}/api/cctv-attendance/end-session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });

    const data = await response.json();
    res.json(data);
  } catch (err) {
    console.error("Stop attendance error:", err);
    res.status(500).json({ error: err.message });
  }
});

// Health check endpoint
app.get("/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// Flask service health check
app.get("/flask-health", async (req, res) => {
  try {
    const response = await fetch('http://localhost:8000/detections', {
      signal: AbortSignal.timeout(3000)
    });
    
    if (response.ok) {
      res.json({ status: "ok", service: "flask", timestamp: new Date().toISOString() });
    } else {
      res.status(503).json({ status: "error", service: "flask", code: response.status });
    }
  } catch (err) {
    console.error("Flask health check failed:", err.message);
    res.status(503).json({ 
      status: "error", 
      service: "flask", 
      message: err.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Video feed endpoint (proxy from Flask AI service)
app.get("/video_feed", async (req, res) => {
  try {
    // Proxy the video feed from the Flask AI service with timeout
    const abortController = new AbortController();
    const timeoutId = setTimeout(() => abortController.abort(), 10000); // 10 second timeout
    
    const flaskResponse = await fetch('http://localhost:8000/video_feed', {
      signal: abortController.signal,
      headers: {
        'Connection': 'keep-alive',
      }
    });
    
    clearTimeout(timeoutId);
    
    if (!flaskResponse.ok) {
      return res.status(flaskResponse.status).json({ error: "Video feed unavailable" });
    }

    // Set appropriate headers for video streaming
    res.setHeader('Content-Type', 'multipart/x-mixed-replace; boundary=frame');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('X-Accel-Buffering', 'no');

    // Convert fetch Response stream to Node stream and pipe to client
    Readable.from(flaskResponse.body).pipe(res);
    
    // Handle stream errors
    res.on('error', (err) => {
      console.error("Video stream error:", err);
      flaskResponse.body?.cancel?.();
    });
    
  } catch (err) {
    console.error("Video feed proxy error:", err);
    if (err.name === 'AbortError') {
      res.status(504).json({ error: "Video feed service timeout" });
    } else {
      res.status(500).json({ error: "Video feed service unavailable" });
    }
  }
});

// Attendance records endpoint
app.get("/attendance", async (req, res) => {
  try {
    const supabaseModule = await import("./supabaseClient.js"); const supabase = supabaseModule.default;

    const { data, error } = await supabase
      .from("attendance")
      .select("*")
      .order("date", { ascending: false })
      .order("time", { ascending: false })
      .limit(50);

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    res.json({ records: data || [] });
  } catch (err) {
    console.error("Attendance fetch error:", err);
    res.status(500).json({ error: err.message });
  }
});

// Dedicated teacher attendance endpoint for assigned-class teacher records
app.get("/api/attendance/teacher-records", async (req, res) => {
  try {
    const supabaseModule = await import("./supabaseClient.js"); const supabase = supabaseModule.default;

    const { date, date_from, date_to, course_id, limit = 100, offset = 0 } = req.query;

    console.log("Teacher records query params:", { date, date_from, date_to, course_id, limit, offset });

    const { data: timetableRows, error: timetableError } = await supabase
      .from("timetable")
      .select("teacher_id, course_id");

    if (timetableError) {
      return res.status(500).json({ error: timetableError.message });
    }

    const teacherIds = [...new Set((timetableRows || []).map((row) => row.teacher_id).filter((id) => id != null))];
    const courseIds = [...new Set((timetableRows || []).map((row) => row.course_id).filter((id) => id != null))];

    if (teacherIds.length === 0) {
      return res.json({ records: [], total: 0, limit: parseInt(limit), offset: parseInt(offset) });
    }

    let query = supabase
      .from("attendance")
      .select(`
        *,
        courses (
          id,
          name,
          code,
          year,
          semester
        )
      `)
      .order("date", { ascending: false })
      .order("time", { ascending: false })
      .range(offset, offset + parseInt(limit) - 1)
      .not("teacher_id", "is", null)
      .is("student_id", null)
      .in("teacher_id", teacherIds);

    if (date) {
      query = query.eq("date", date);
    }
    if (date_from) {
      query = query.gte("date", date_from);
    }
    if (date_to) {
      query = query.lte("date", date_to);
    }
    if (course_id) {
      query = query.eq("course_id", course_id);
    }

    const { data: attendanceData, error: attendanceError } = await query;

    if (attendanceError) {
      return res.status(500).json({ error: attendanceError.message });
    }

    const enrichedRecords = await Promise.all(
      (attendanceData || []).map(async (record) => {
        let personName = "Unknown";
        let personDetails = {};

        try {
          if (record.teacher_id) {
            const { data: teacher } = await supabase
              .from("teachers")
              .select("name")
              .eq("id", record.teacher_id)
              .maybeSingle();

            if (teacher?.name) {
              personName = teacher.name;
              personDetails = { type: "teacher" };
            }
          }
        } catch (err) {
          console.error("Error enriching teacher attendance record:", err);
        }

        return {
          ...record,
          person_name: personName,
          person_details: personDetails,
          course_name: record.courses?.name || "Unknown Course",
          course_code: record.courses?.code || "",
          course_year: record.courses?.year || "",
          course_semester: record.courses?.semester || ""
        };
      })
    );

    let countQuery = supabase
      .from("attendance")
      .select("*", { count: "exact", head: true })
      .not("teacher_id", "is", null)
      .is("student_id", null)
      .in("teacher_id", teacherIds);

    if (date) countQuery = countQuery.eq("date", date);
    if (date_from) countQuery = countQuery.gte("date", date_from);
    if (date_to) countQuery = countQuery.lte("date", date_to);
    if (course_id) countQuery = countQuery.eq("course_id", course_id);

    const { count, error: countError } = await countQuery;
    if (countError) {
      console.error("Error getting teacher attendance count:", countError);
    }

    return res.json({
      records: enrichedRecords,
      total: count || enrichedRecords.length,
      limit: parseInt(limit),
      offset: parseInt(offset)
    });
  } catch (err) {
    console.error("Teacher attendance records fetch error:", err);
    res.status(500).json({ error: err.message });
  }
});

// Log that teacher-records endpoint is registered
console.log("[17] Teacher records endpoint registered: /api/attendance/teacher-records");

// Duplicate teacher attendance handler removed.
// The primary teacher attendance endpoint is registered earlier in this file.

// All attendance records endpoint for teachers (enriched with student/teacher names)
app.get("/api/attendance/all-records", async (req, res) => {
  try {
    const supabaseModule = await import("./supabaseClient.js"); const supabase = supabaseModule.default;

    // Get query parameters for filtering
    const { date, date_from, date_to, course_id, person_type, limit = 100, offset = 0 } = req.query;

    console.log("All records query params:", { date, date_from, date_to, course_id, person_type, limit, offset });

    let query = supabase
      .from("attendance")
      .select(`
        *,
        courses (
          id,
          name,
          code,
          year,
          semester
        )
      `)
      .order("date", { ascending: false })
      .order("time", { ascending: false })
      .range(offset, offset + parseInt(limit) - 1);

    // Apply filters
    if (date) {
      query = query.eq("date", date);
    }
    if (date_from) {
      query = query.gte("date", date_from);
    }
    if (date_to) {
      query = query.lte("date", date_to);
    }
    if (course_id) {
      query = query.eq("course_id", course_id);
    }
    if (person_type === "student") {
      query = query.not("student_id", "is", null);
    } else if (person_type === "teacher") {
      // For teachers, only show attendance records for teachers who have assigned classes
      // First get teacher IDs that have timetable entries
      const { data: teacherIds } = await supabase
        .from("timetable")
        .select("teacher_id");
      
      const uniqueTeacherIds = [...new Set(teacherIds?.map(t => t.teacher_id).filter(id => id !== null) || [])];
      
      query = query
        .not("teacher_id", "is", null)
        .is("student_id", null)
        .in("teacher_id", uniqueTeacherIds);
    }

    const { data: attendanceData, error: attendanceError } = await query;

    if (attendanceError) {
      return res.status(500).json({ error: attendanceError.message });
    }

    if (!attendanceData || attendanceData.length === 0) {
      return res.json({
        records: [],
        total: 0,
        limit: parseInt(limit),
        offset: parseInt(offset)
      });
    }

    // Enrich attendance records with student/teacher names
    const enrichedRecords = await Promise.all(
      attendanceData.map(async (record) => {
        let personName = "Unknown";
        let personDetails = {};

        try {
          if (record.student_id) {
            // Resolve student profile via student record then student_profiles
            const { data: student } = await supabase
              .from("students")
              .select("user_id, name, roll_no")
              .eq("id", record.student_id)
              .maybeSingle();

            let studentAuthId = student?.user_id;
            if (student?.user_id) {
              const { data: userRow } = await supabase
                .from("users")
                .select("auth_id")
                .eq("id", student.user_id)
                .maybeSingle();

              if (userRow?.auth_id) {
                studentAuthId = userRow.auth_id;
              }
            }

            if (studentAuthId) {
              const { data: studentProfile } = await supabase
                .from("student_profiles")
                .select("name, roll_no")
                .eq("user_id", studentAuthId)
                .maybeSingle();

              if (studentProfile?.name) {
                personName = studentProfile.name;
                personDetails = {
                  roll_no: studentProfile.roll_no || student.roll_no,
                  type: "student"
                };
              }
            }

            if ((!personName || personName === "Unknown") && student?.name) {
              personName = student.name;
              personDetails = {
                roll_no: student.roll_no,
                type: "student"
              };
            }
          } else if (record.teacher_id) {
            // Get teacher name from teachers table
            const { data: teacher } = await supabase
              .from("teachers")
              .select("name")
              .eq("id", record.teacher_id)
              .maybeSingle();

            if (teacher?.name) {
              personName = teacher.name;
              personDetails = {
                type: "teacher"
              };
            }
          } else if (record.student_name) {
            // Legacy records with student_name field
            personName = record.student_name;
            personDetails = {
              type: "student",
              legacy: true
            };
          }
        } catch (err) {
          console.error("Error enriching attendance record:", err);
        }

        return {
          ...record,
          person_name: personName,
          person_details: personDetails,
          course_name: record.courses?.name || "Unknown Course",
          course_code: record.courses?.code || "",
          course_year: record.courses?.year || "",
          course_semester: record.courses?.semester || ""
        };
      })
    );

    // Get total count for pagination
    let countQuery = supabase
      .from("attendance")
      .select("*", { count: "exact", head: true });

    if (date) countQuery = countQuery.eq("date", date);
    if (date_from) countQuery = countQuery.gte("date", date_from);
    if (date_to) countQuery = countQuery.lte("date", date_to);
    if (course_id) countQuery = countQuery.eq("course_id", course_id);
    if (person_type === "student") {
      countQuery = countQuery.not("student_id", "is", null);
    } else if (person_type === "teacher") {
      // For teachers, only count attendance records for teachers who have assigned classes
      // First get teacher IDs that have timetable entries
      const { data: teacherIds } = await supabase
        .from("timetable")
        .select("teacher_id");
      
      const uniqueTeacherIds = [...new Set(teacherIds?.map(t => t.teacher_id).filter(id => id !== null) || [])];
      
      countQuery = countQuery
        .not("teacher_id", "is", null)
        .is("student_id", null)
        .in("teacher_id", uniqueTeacherIds);
    }

    const { count, error: countError } = await countQuery;

    if (countError) {
      console.error("Error getting attendance count:", countError);
    }

    res.json({
      records: enrichedRecords,
      total: count || enrichedRecords.length,
      limit: parseInt(limit),
      offset: parseInt(offset)
    });

  } catch (err) {
    console.error("All attendance records fetch error:", err);
    res.status(500).json({ error: err.message });
  }
});

// Overall attendance by subject endpoint for teachers
app.get("/api/attendance/by-subject", async (req, res) => {
  try {
    const supabaseModule = await import("./supabaseClient.js"); const supabase = supabaseModule.default;

    // Get query parameters for filtering
    const { date_from, date_to, course_id, teacher_id, year, semester } = req.query;

    // Build base query
    let query = supabase
      .from("attendance")
      .select(`
        *,
        courses (
          id,
          name,
          code,
          year,
          semester
        )
      `);

    // Apply filters
    if (date_from) {
      query = query.gte("date", date_from);
    }
    if (date_to) {
      query = query.lte("date", date_to);
    }
    if (course_id) {
      query = query.eq("course_id", course_id);
    }
    if (teacher_id) {
      query = query.eq("teacher_id", teacher_id);
    }
    if (year) {
      query = query.eq("courses.year", year);
    }
    if (semester) {
      query = query.eq("courses.semester", semester);
    }

    const { data: attendanceData, error: attendanceError } = await query;

    if (attendanceError) {
      return res.status(500).json({ error: attendanceError.message });
    }

    if (!attendanceData || attendanceData.length === 0) {
      return res.json({
        subjects: [],
        summary: {
          total_subjects: 0,
          total_classes: 0,
          total_present: 0,
          total_absent: 0,
          overall_percentage: 0
        }
      });
    }

    // Group by subject/course
    const subjectStats = {};

    attendanceData.forEach(record => {
      const courseId = record.course_id || record.courses?.id;
      const courseName = record.courses?.name || record.subject || "Unknown Course";
      const courseCode = record.courses?.code || record.subject || "N/A";

      if (!subjectStats[courseId]) {
        subjectStats[courseId] = {
          course_id: courseId,
          course_name: courseName,
          course_code: courseCode,
          year: record.courses?.year || null,
          semester: record.courses?.semester || null,
          total_classes: 0,
          present_count: 0,
          absent_count: 0,
          late_count: 0,
          students: new Set(),
          teachers: new Set(),
          dates: new Set()
        };
      }

      const stats = subjectStats[courseId];
      stats.total_classes += 1;

      // Count by status
      const status = String(record.status || "").toLowerCase();
      if (status === "present" || status === "marked") {
        stats.present_count += 1;
      } else if (status === "absent") {
        stats.absent_count += 1;
      } else if (status === "late") {
        stats.late_count += 1;
      }

      // Track unique students and teachers
      if (record.student_id) {
        stats.students.add(record.student_id);
      }
      if (record.teacher_id) {
        stats.teachers.add(record.teacher_id);
      }

      // Track unique dates
      if (record.date) {
        stats.dates.add(record.date);
      }
    });

    // Convert to array and calculate percentages
    const subjectsArray = Object.values(subjectStats).map(subject => {
      const totalMarked = subject.present_count + subject.absent_count + subject.late_count;
      const attendancePercentage = totalMarked > 0 ? ((subject.present_count / totalMarked) * 100).toFixed(2) : 0;

      return {
        ...subject,
        students: Array.from(subject.students),
        teachers: Array.from(subject.teachers),
        dates: Array.from(subject.dates).sort(),
        total_students: subject.students.size,
        total_teachers: subject.teachers.size,
        total_dates: subject.dates.size,
        attendance_percentage: parseFloat(attendancePercentage),
        present_percentage: totalMarked > 0 ? ((subject.present_count / totalMarked) * 100).toFixed(2) : 0,
        absent_percentage: totalMarked > 0 ? ((subject.absent_count / totalMarked) * 100).toFixed(2) : 0,
        late_percentage: totalMarked > 0 ? ((subject.late_count / totalMarked) * 100).toFixed(2) : 0
      };
    });

    // Sort by course name
    subjectsArray.sort((a, b) => a.course_name.localeCompare(b.course_name));

    // Calculate overall summary
    const totalSubjects = subjectsArray.length;
    const totalClasses = subjectsArray.reduce((sum, subj) => sum + subj.total_classes, 0);
    const totalPresent = subjectsArray.reduce((sum, subj) => sum + subj.present_count, 0);
    const totalAbsent = subjectsArray.reduce((sum, subj) => sum + subj.absent_count, 0);
    const overallPercentage = totalClasses > 0 ? ((totalPresent / totalClasses) * 100).toFixed(2) : 0;

    res.json({
      subjects: subjectsArray,
      summary: {
        total_subjects: totalSubjects,
        total_classes: totalClasses,
        total_present: totalPresent,
        total_absent: totalAbsent,
        overall_percentage: parseFloat(overallPercentage)
      }
    });

  } catch (err) {
    console.error("Attendance by subject fetch error:", err);
    res.status(500).json({ error: err.message });
  }
});

// Subject-wise attendance summary endpoint for teachers
app.get("/api/attendance/subject-summary", async (req, res) => {
  try {
    const supabaseModule = await import("./supabaseClient.js"); const supabase = supabaseModule.default;

    // Get query parameters for filtering
    const { date_from, date_to, course_id, person_type } = req.query;

    console.log("Subject summary query params:", { date_from, date_to, course_id, person_type });

    let query = supabase
      .from("attendance")
      .select(`
        *,
        courses (
          id,
          name,
          code,
          year,
          semester
        )
      `);

    // Apply filters
    if (date_from) {
      query = query.gte("date", date_from);
    }
    if (date_to) {
      query = query.lte("date", date_to);
    }
    if (course_id) {
      query = query.eq("course_id", course_id);
    }
    if (person_type === "student") {
      query = query.not("student_id", "is", null);
    } else if (person_type === "teacher") {
      query = query.not("teacher_id", "is", null).is("student_id", null);
    }

    const { data: attendanceData, error: attendanceError } = await query;

    if (attendanceError) {
      console.error("Attendance query error:", attendanceError);
      return res.status(500).json({ error: attendanceError.message, details: attendanceError });
    }

    console.log(`Found ${attendanceData?.length || 0} attendance records for subject summary`);

    if (!attendanceData || attendanceData.length === 0) {
      return res.json({
        summary: [],
        total_subjects: 0,
        total_records: 0
      });
    }

    // Group by subject and calculate summary
    const subjectSummary = {};

    try {
      attendanceData.forEach(record => {
        const subjectKey = record.subject || record.courses?.code || "Unknown Subject";
        const courseName = record.courses?.name || "Unknown Course";
        const courseCode = record.courses?.code || "N/A";
        const courseYear = record.courses?.year || "";
        const courseSemester = record.courses?.semester || "";

        if (!subjectSummary[subjectKey]) {
          subjectSummary[subjectKey] = {
            subject: subjectKey,
            course_name: courseName,
            course_code: courseCode,
            course_year: courseYear,
            course_semester: courseSemester,
            total_classes: 0,
            present_count: 0,
            absent_count: 0,
            late_count: 0,
            ai_count: 0,
            manual_count: 0,
            student_records: 0,
            teacher_records: 0,
            unique_students: new Set(),
            unique_teachers: new Set()
          };
        }

        const summary = subjectSummary[subjectKey];
        summary.total_classes += 1;

        // Count by status
        const status = String(record.status || "").toLowerCase();
        if (status === "present" || status === "marked") {
          summary.present_count += 1;
        } else if (status === "absent") {
          summary.absent_count += 1;
        } else if (status === "late") {
          summary.late_count += 1;
        }

        // Count by mode
        const mode = String(record.mode || "").toLowerCase();
        if (mode === "ai") {
          summary.ai_count += 1;
        } else if (mode === "manual") {
          summary.manual_count += 1;
        }

        // Count by person type
        if (record.student_id) {
          summary.student_records += 1;
          summary.unique_students.add(record.student_id);
        }
        if (record.teacher_id) {
          summary.teacher_records += 1;
          summary.unique_teachers.add(record.teacher_id);
        }
      });
    } catch (processingError) {
      console.error("Data processing error:", processingError);
      return res.status(500).json({ error: "Data processing failed", details: processingError.message });
    }

    // Convert to array and calculate percentages
    const summaryArray = Object.values(subjectSummary).map(summary => {
      const totalMarked = summary.present_count + summary.absent_count + summary.late_count;
      const attendancePercentage = totalMarked > 0 ? ((summary.present_count / totalMarked) * 100).toFixed(2) : 0;

      return {
        ...summary,
        total_marked: totalMarked,
        attendance_percentage: parseFloat(attendancePercentage),
        unique_students_count: summary.unique_students.size,
        unique_teachers_count: summary.unique_teachers.size,
        // Remove Sets as they're not serializable
        unique_students: undefined,
        unique_teachers: undefined
      };
    });

    // Sort by attendance percentage (lowest first to highlight issues)
    summaryArray.sort((a, b) => a.attendance_percentage - b.attendance_percentage);

    res.json({
      summary: summaryArray,
      total_subjects: summaryArray.length,
      total_records: attendanceData.length,
      filters_applied: {
        date_from,
        date_to,
        course_id,
        person_type
      }
    });

  } catch (err) {
    console.error("Subject attendance summary error:", err);
    res.status(500).json({ error: err.message });
  }
});

// Student-wise attendance summary per subject endpoint for teachers
app.get("/api/attendance/student-subject-summary", async (req, res) => {
  try {
    const supabaseModule = await import("./supabaseClient.js"); const supabase = supabaseModule.default;

    // Get query parameters for filtering
    const { date_from, date_to, course_id } = req.query;

    let query = supabase
      .from("attendance")
      .select(`
        *,
        courses (
          id,
          name,
          code,
          year,
          semester
        )
      `)
      .not("student_id", "is", null); // Only student records

    // Apply filters
    if (date_from) {
      query = query.gte("date", date_from);
    }
    if (date_to) {
      query = query.lte("date", date_to);
    }
    if (course_id) {
      query = query.eq("course_id", course_id);
    }

    const { data: attendanceData, error: attendanceError } = await query;

    if (attendanceError) {
      return res.status(500).json({ error: attendanceError.message });
    }

    if (!attendanceData || attendanceData.length === 0) {
      return res.json({
        student_summaries: [],
        total_students: 0,
        total_records: 0
      });
    }

    // Group by student and then by subject
    const studentSummary = {};

    // First, enrich attendance data with student names
    const enrichedData = await Promise.all(
      attendanceData.map(async (record) => {
        let studentName = record.student_name || "Unknown Student";
        let rollNo = "N/A";

        try {
          if (record.student_id) {
            const { data: student } = await supabase
              .from("students")
              .select("user_id, name, roll_no")
              .eq("id", record.student_id)
              .maybeSingle();

            let studentAuthId = student?.user_id;
            if (student?.user_id) {
              const { data: userRow } = await supabase
                .from("users")
                .select("auth_id")
                .eq("id", student.user_id)
                .maybeSingle();

              if (userRow?.auth_id) {
                studentAuthId = userRow.auth_id;
              }
            }

            if (studentAuthId) {
              const { data: studentProfile } = await supabase
                .from("student_profiles")
                .select("name, roll_no")
                .eq("user_id", studentAuthId)
                .maybeSingle();

              if (studentProfile?.name) {
                studentName = studentProfile.name;
                rollNo = studentProfile.roll_no || student.roll_no || "N/A";
              }
            }

            if (!studentName || studentName === "Unknown Student") {
              if (student?.name) {
                studentName = student.name;
                rollNo = student.roll_no || "N/A";
              }
            }
          }
        } catch (err) {
          console.error("Error enriching attendance record:", err);
        }

        return {
          ...record,
          student_name: studentName,
          roll_no: rollNo
        };
      })
    );

    // Now group by student and subject
    enrichedData.forEach(record => {
      const studentId = record.student_id;
      const studentName = record.student_name;
      const rollNo = record.roll_no;

      // Get subject info
      const subjectKey = record.subject || record.courses?.code || "Unknown Subject";
      const courseName = record.courses?.name || "Unknown Course";
      const courseCode = record.courses?.code || "N/A";

      if (!studentSummary[studentId]) {
        studentSummary[studentId] = {
          student_id: studentId,
          student_name: studentName,
          roll_no: rollNo,
          subjects: {},
          total_classes: 0,
          total_present: 0,
          total_absent: 0,
          total_late: 0,
          overall_percentage: 0
        };
      }

      const student = studentSummary[studentId];

      if (!student.subjects[subjectKey]) {
        student.subjects[subjectKey] = {
          subject: subjectKey,
          course_name: courseName,
          course_code: courseCode,
          total_classes: 0,
          present_count: 0,
          absent_count: 0,
          late_count: 0,
          ai_count: 0,
          manual_count: 0,
          attendance_percentage: 0
        };
      }

      const subject = student.subjects[subjectKey];
      subject.total_classes += 1;
      student.total_classes += 1;

      // Count by status
      const status = String(record.status || "").toLowerCase();
      if (status === "present" || status === "marked") {
        subject.present_count += 1;
        student.total_present += 1;
      } else if (status === "absent") {
        subject.absent_count += 1;
        student.total_absent += 1;
      } else if (status === "late") {
        subject.late_count += 1;
        student.total_late += 1;
      }

      // Count by mode
      const mode = String(record.mode || "").toLowerCase();
      if (mode === "ai") {
        subject.ai_count += 1;
      } else if (mode === "manual") {
        subject.manual_count += 1;
      }
    });

    // Convert to array and calculate percentages
    const studentArray = Object.values(studentSummary).map(student => {
      // Calculate subject percentages
      const subjectsArray = Object.values(student.subjects).map(subject => {
        const totalMarked = subject.present_count + subject.absent_count + subject.late_count;
        const attendancePercentage = totalMarked > 0 ? ((subject.present_count / totalMarked) * 100).toFixed(2) : 0;

        return {
          ...subject,
          total_marked: totalMarked,
          attendance_percentage: parseFloat(attendancePercentage)
        };
      });

      // Calculate overall student percentage
      const totalMarked = student.total_present + student.total_absent + student.total_late;
      const overallPercentage = totalMarked > 0 ? ((student.total_present / totalMarked) * 100).toFixed(2) : 0;

      return {
        ...student,
        subjects: subjectsArray,
        total_marked: totalMarked,
        overall_percentage: parseFloat(overallPercentage)
      };
    });

    // Sort by student name
    studentArray.sort((a, b) => a.student_name.localeCompare(b.student_name));

    res.json({
      student_summaries: studentArray,
      total_students: studentArray.length,
      total_records: attendanceData.length,
      filters_applied: {
        date_from,
        date_to,
        course_id
      }
    });

  } catch (err) {
    console.error("Student subject attendance summary error:", err);
    res.status(500).json({ error: err.message });
  }
});

// Courses endpoint for dropdowns and filtering
app.get("/api/courses", async (req, res) => {
  try {
    const supabaseModule = await import("./supabaseClient.js"); const supabase = supabaseModule.default;

    const { data, error } = await supabase
      .from("courses")
      .select("id, name, code, year, semester")
      .order("name", { ascending: true });

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    res.json({ courses: data || [] });
  } catch (err) {
    console.error("Courses fetch error:", err);
    res.status(500).json({ error: err.message });
  }
});

app.get("/attendance/session", getSessionAttendance);

// Detections endpoint (placeholder for face detection data)
app.get("/detections", async (req, res) => {
  try {
    // For now, return mock data or empty array
    // In a real implementation, this would return current face detection results
    res.json({
      detections: [],
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    console.error("Detections fetch error:", err);
    res.status(500).json({ error: err.message });
  }
});

// Debug endpoint to diagnose timetable data issues
app.get("/api/timetable-debug", async (req, res) => {
  try {
    const year = Number(req.query.year);
    const semester = Number(req.query.semester);
    const section = req.query.section;
    
    if (!year || !semester || !section) {
      return res.status(400).json({ error: "Missing year/semester/section query params" });
    }

    // Import supabase
    import("./supabaseClient.js").then(async ({ supabase }) => {
      const { data, error } = await supabase
        .from("timetable")
        .select("*")
        .eq("year", year)
        .eq("semester", semester)
        .eq("section", section);

      if (error) {
        return res.status(500).json({ error: error.message });
      }

      const entries = data || [];
      
      // Analyze the data
      const analysis = {
        total_entries: entries.length,
        entries_with_missing_day: entries.filter(e => !e.day).length,
        entries_with_missing_start_time: entries.filter(e => !e.start_time).length,
        entries_with_missing_room: entries.filter(e => !e.room).length,
        entries_with_missing_course_id: entries.filter(e => !e.course_id).length,
        days_covered: [...new Set(entries.map(e => e.day))],
        unique_times: [...new Set(entries.map(e => e.start_time))],
        unique_rooms: [...new Set(entries.map(e => e.room))],
        by_day: {}
      };

      // Group by day
      entries.forEach(entry => {
        if (!analysis.by_day[entry.day]) {
          analysis.by_day[entry.day] = { count: 0, times: [] };
        }
        analysis.by_day[entry.day].count++;
        if (!analysis.by_day[entry.day].times.includes(entry.start_time)) {
          analysis.by_day[entry.day].times.push(entry.start_time);
        }
      });

      // Sample invalid entries
      const invalidEntries = entries.filter(e => !e.day || !e.start_time || !e.room);

      return res.status(200).json({
        success: true,
        query: { year, semester, section },
        analysis,
        sample_valid_entries: entries.filter(e => e.day && e.start_time && e.room).slice(0, 3),
        sample_invalid_entries: invalidEntries.slice(0, 3),
        total_invalid_entries: invalidEntries.length
      });
    });
  } catch (err) {
    console.error("/api/timetable-debug error:", err);
    return res.status(500).json({ error: err.message || "Internal error" });
  }
});
console.log("[14] Routes registered");

const DEFAULT_PORT = 5000;
const PORT_ENV = process.env.PORT ? Number(process.env.PORT) : NaN;
const BASE_PORT = Number.isFinite(PORT_ENV) ? PORT_ENV : DEFAULT_PORT;

function isEaddrInUseError(err) {
  return err && (err.code === 'EADDRINUSE' || /EADDRINUSE/i.test(err.message));
}

function startServerOnPort(port) {
  console.log(`[15] Starting server on port ${port}...`);
  const server = app.listen(port, '0.0.0.0');
  console.log('[16] listen() returned');

  server.on('listening', () => {
    console.log(`[SUCCESS] Server listening on http://127.0.0.1:${port}`);
  });

  server.on('error', (err) => {
    if (isEaddrInUseError(err)) {
      const nextPort = port + 1;
      console.warn(`[WARN] Port ${port} is busy (EADDRINUSE). Retrying on ${nextPort}...`);
      // Retry on the next port
      startServerOnPort(nextPort);
      return;
    }

    console.error('[ERROR]', err.message);
    process.exit(1);
  });
}

startServerOnPort(BASE_PORT);


