import axios from "axios";
import supabase from "../supabaseClient.js";

const AI_SERVICE_URL = "http://127.0.0.1:8000";

// Track attendance session state
let activeSession = null;
let markedStudents = new Set(); // Track students already marked in current session
let activeSessionRecords = []; // Current session-only attendance records

// ---- Legacy face attendance handler ----
export const faceAttendanceHandler = async (req, res) => {
  try {
    const { image_path } = req.body;

    const response = await axios.post(`${AI_SERVICE_URL}/match`, {
      image_path,
      database_path: "Database"
    });

    const result = response.data;

    if (!result.matched) {
      return res.json({ message: "No face matched" });
    }

    // Insert into Supabase attendance table (legacy handler - use dummy course_id or skip)
    // Note: Legacy handler lacks course context, skipping course_id to avoid error
    const { error } = await supabase.from("attendance").insert({
      student_name: result.identity,
      date: new Date().toISOString().split('T')[0],
      status: 'Present',
      mode: 'AI_LEGACY'
    });

    if (error) {
      return res.status(400).json({ error });
    }

    res.json({
      message: "Attendance marked",
      student: result.identity
    });

  } catch (err) {
    console.error("Face Attendance Error:", err.message);
    res.status(500).json({ error: err.message });
  }
};

// ---- Start AI attendance session ----
export const startAttendanceSession = async (req, res) => {
  try {
    const { course_id, courseId, teacher_id, teacherId, subject, period } = req.body;
    const resolvedCourseId = course_id || courseId;
    let resolvedTeacherId = teacher_id || teacherId || null;

    if (!resolvedCourseId) {
      return res.status(400).json({ error: "Missing course_id" });
    }

    let activeSubject = subject || null;
    if (!activeSubject && course_id) {
      const { data: courseData, error: courseError } = await supabase
        .from("courses")
        .select("name")
        .eq("id", course_id)
        .single();

      if (!courseError && courseData) {
        activeSubject = courseData.name;
      }
    }

    // Resolve missing teacher_id from the course if available
    if (!resolvedTeacherId && resolvedCourseId) {
      try {
        const { supabase } = await import("../supabaseClient.js");
        const { data: courseTeacher, error: courseTeacherError } = await supabase
          .from("course_teachers")
          .select("teacher_id")
          .eq("course_id", resolvedCourseId)
          .limit(1)
          .single();

        if (!courseTeacherError && courseTeacher?.teacher_id) {
          resolvedTeacherId = courseTeacher.teacher_id;
          console.log("Resolved teacher_id from course_teachers:", resolvedTeacherId);
        }
      } catch (lookupError) {
        console.warn("Unable to resolve teacher_id from course_teachers:", lookupError.message);
      }
    }

    // End any existing session
    if (activeSession) {
      activeSession = null;
      markedStudents.clear();
    }

    activeSession = {
      course_id: resolvedCourseId,
      teacher_id: resolvedTeacherId,
      subject: activeSubject,
      period: period || null,
      started_at: new Date().toISOString(),
      date: new Date().toISOString().split("T")[0]
    };
    markedStudents.clear();
    activeSessionRecords = [];

    // Start the Flask AI service camera recognition with session context
    try {
      console.log("Starting Flask AI service camera recognition...");
      const flaskResponse = await axios.post(`${AI_SERVICE_URL}/start-attendance`, {
        course_id: resolvedCourseId,
        teacher_id: resolvedTeacherId,
        subject: activeSubject,
        period: period || null
      });
      console.log("Flask AI service started:", flaskResponse.data);
    } catch (flaskError) {
      console.error("Failed to start Flask AI service:", flaskError.message);
      // Continue anyway - the session can still be started even if Flask fails
    }

    console.log("AI Attendance session started:", activeSession);

    res.json({
      success: true,
      message: "AI attendance session started",
      session: activeSession
    });

  } catch (err) {
    console.error("Start session error:", err.message);
    res.status(500).json({ error: err.message });
  }
};

// ---- End AI attendance session ----
export const endAttendanceSession = async (req, res) => {
  try {
    if (!activeSession) {
      return res.json({ success: true, message: "No active session" });
    }

    const sessionSummary = {
      ...activeSession,
      ended_at: new Date().toISOString(),
      students_marked: markedStudents.size
    };

    // Stop the Flask AI service camera recognition
    try {
      console.log("Stopping Flask AI service camera recognition...");
      const flaskResponse = await axios.post(`${AI_SERVICE_URL}/stop-attendance`);
      console.log("Flask AI service stopped:", flaskResponse.data);
    } catch (flaskError) {
      console.error("Failed to stop Flask AI service:", flaskError.message);
      // Continue anyway - the session can still be ended
    }

    activeSession = null;
    markedStudents.clear();
    activeSessionRecords = [];

    console.log("AI Attendance session ended:", sessionSummary);

    res.json({
      success: true,
      message: "AI attendance session ended",
      summary: sessionSummary
    });

  } catch (err) {
    console.error("End session error:", err.message);
    res.status(500).json({ error: err.message });
  }
};

// ---- Get current session status ----
export const getSessionStatus = async (req, res) => {
  res.json({
    active: activeSession !== null,
    session: activeSession,
    students_marked: markedStudents.size
  });
};

export const getSessionAttendance = async (req, res) => {
  try {
    if (!activeSession) {
      return res.json({ records: [], activeSession: null, message: "No active attendance session" });
    }

    if (activeSessionRecords.length > 0) {
      return res.json({ records: activeSessionRecords, activeSession });
    }

    const { supabase } = await import("../supabaseClient.js");

    const buildAttendanceQuery = ({ useMarkedAt, useCourseId }) => {
      let query = supabase
        .from("attendance")
        .select("*")
        .eq("date", activeSession.date);

      if (useCourseId && activeSession.course_id) {
        query = query.eq("course_id", activeSession.course_id);
      }

      if (useMarkedAt) {
        query = query
          .gte("marked_at", activeSession.started_at)
          .order("marked_at", { ascending: false });
      } else {
        query = query.order("time", { ascending: false });
      }

      return query;
    };

    const queryAttempts = [
      { useMarkedAt: true, useCourseId: !!activeSession.course_id },
      { useMarkedAt: true, useCourseId: false },
      { useMarkedAt: false, useCourseId: !!activeSession.course_id },
      { useMarkedAt: false, useCourseId: false }
    ];

    let data;
    let error;

    for (const attempt of queryAttempts) {
      const result = await buildAttendanceQuery(attempt);
      data = result.data;
      error = result.error;
      if (!error) {
        break;
      }
      console.warn("Session attendance query failed", attempt, error.message);
    }

    if (error) {
      console.warn("Falling back to a simple attendance date query", error.message);
      const fallbackResult = await supabase
        .from("attendance")
        .select("*")
        .eq("date", activeSession.date);

      data = fallbackResult.data;
      error = fallbackResult.error;
    }

    if (error) {
      console.warn("Final session attendance fallback query failed:", error.message);
      return res.json({
        records: [],
        activeSession,
        warning: "Unable to fetch session attendance",
        error: error.message
      });
    }

    res.json({ records: data || [], activeSession });
  } catch (err) {
    console.error("Session attendance fetch error:", err);
    res.status(500).json({ error: err.message });
  }
};

// ---- Process CCTV/webcam frame ----
export const processCCTVFrame = async (req, res) => {
  try {
    const { frame, course_id } = req.body;

    if (!frame) {
      return res.status(400).json({ error: "Missing frame data" });
    }

    // Use active session course_id if not provided
    const effectiveCourseId = course_id || activeSession?.course_id;

    if (!effectiveCourseId) {
      return res.status(400).json({ error: "No course_id provided and no active session" });
    }

    // Send frame to AI service for face recognition
    const aiResponse = await axios.post(`${AI_SERVICE_URL}/api/cctv-attendance/process-frame`, {
      frame,
      course_id: effectiveCourseId
    });

    const result = aiResponse.data;

    if (!result.success) {
      return res.status(500).json({ error: result.error || "AI processing failed" });
    }

    // Process matches and mark attendance
    const attendanceResults = [];
    const today = new Date().toISOString().split("T")[0];

    for (const match of result.matches || []) {
      const studentId = match.student_id;

      // Skip if already marked in this session
      if (markedStudents.has(studentId)) {
        attendanceResults.push({
          ...match,
          status: "already_marked"
        });
        continue;
      }

      // Check if attendance already exists for today
      const { data: existing } = await supabase
        .from("attendance")
        .select("id")
        .eq("student_name", match.student_name || studentId)
        .eq("subject", effectiveCourseId)
        .eq("date", today)
        .single();

      if (existing) {
        markedStudents.add(studentId);
        attendanceResults.push({
          ...match,
          status: "already_exists"
        });
        continue;
      }

    // Mark attendance
    const periodValue = match.period || "current";
    const studentName = match.student_name || studentId || 'Unknown';

    const attendancePayload = {
      student_name: studentName,
      course_id: effectiveCourseId,
      subject: effectiveCourseId, // Keep for legacy
      period: periodValue,
      date: today,
      mode: "AI",
      status: "Present"
    };

    const timeStampedPayload = {
      ...attendancePayload,
      time: new Date().toTimeString().slice(0, 8)
    };

    let insertResult = await supabase.from("attendance").insert(timeStampedPayload).select("*").single();

    if (insertResult.error && /time/i.test(insertResult.error.message)) {
      console.warn("Attendance insert failed due to missing time column, retrying without time", insertResult.error.message);
      insertResult = await supabase.from("attendance").insert(attendancePayload).select("*").single();
    }

    const { data: insertedData, error } = insertResult;

    if (error) {
      console.error("Error marking attendance:", error);
      attendanceResults.push({
        ...match,
        status: "error",
        error: error.message
      });
    } else {
      markedStudents.add(studentId);
      const insertedRecord = insertedData || {
        student_name: studentName,
        student_id: studentId,
        course_id: effectiveCourseId,
        subject: effectiveCourseId,
        period: periodValue,
        date: today,
        time: timeStampedPayload.time,
        status: "Present",
        mode: "AI",
        marked_at: new Date().toISOString()
      };

        activeSessionRecords.push(insertedRecord);
        attendanceResults.push({
          ...match,
          status: "marked"
        });
        console.log(`Attendance marked for ${match.student_name} (confidence: ${match.confidence})`);
      }
    }

    res.json({
      success: true,
      faces_detected: result.faces_detected,
      matches: attendanceResults,
      session_students_marked: markedStudents.size
    });

  } catch (err) {
    console.error("Process frame error:", err.message);
    res.status(500).json({ error: err.message });
  }
};

// ---- Update attendance record (teacher override) ----
export const updateAttendanceRecord = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!id || !status) {
      return res.status(400).json({ error: "Missing id or status" });
    }

    // For the current schema, we don't have a status column
    // This endpoint may need to be updated based on requirements
    res.json({
      success: true,
      message: "Attendance update not implemented for current schema",
      record: { id, status }
    });

  } catch (err) {
    console.error("Update attendance error:", err.message);
    res.status(500).json({ error: err.message });
  }
};

// ---- Get AI-marked attendance for review ----
export const getAIAttendance = async (req, res) => {
  try {
    const { course_id, date } = req.query;

    if (!course_id) {
      return res.status(400).json({ error: "Missing course_id" });
    }

    const targetDate = date || new Date().toISOString().split("T")[0];

    const { data, error } = await supabase
      .from("attendance")
      .select("*")
      .eq("subject", course_id)
      .eq("date", targetDate)
      .order("time", { ascending: false });

    if (error) {
      return res.status(400).json({ error: error.message });
    }

    res.json({
      success: true,
      date: targetDate,
      records: data || []
    });

  } catch (err) {
    console.error("Get AI attendance error:", err.message);
    res.status(500).json({ error: err.message });
  }
};

// ---- Register face (student or teacher) ----
export const registerFace = async (req, res) => {
  console.log("[registerFace] Starting teacher/student face registration...");
  try {
    const { student_id, teacher_id, image_url, image } = req.body;
    const faceImage = image_url || image;
    const person_type = req.body.person_type || (teacher_id ? 'teacher' : 'student');
    const person_id = teacher_id || student_id;

    // Use legacy student_face_encodings table for BOTH - store teacher_id in student_id column
    const legacy_student_id = person_id; // teacher_id or student_id - both uuids

    console.log("[registerFace] Received request:", {
      person_id,
      person_type,
      has_image: !!faceImage,
      image_length: faceImage ? faceImage.length : 0,
      image_url_received: image_url ? image_url.substring(0, 100) + '...' : 'none',
      image_data_received: image ? 'yes (base64)' : 'none'
    });

    if (!person_id) {
      console.log("[registerFace] Missing person_id");
      return res.status(400).json({ error: "Missing person_id (teacher_id or student_id required)" });
    }

    if (!faceImage) {
      console.log("[registerFace] Missing image");
      return res.status(400).json({ error: "Missing image data" });
    }

    console.log("[registerFace] Calling AI service at:", `${AI_SERVICE_URL}/register-face`);
    console.log("[registerFace] Request payload:", {
      [person_type === 'teacher' ? 'teacher_id' : 'student_id']: person_id,
      person_type,
      image: faceImage ? faceImage.substring(0, 50) + "..." : null
    });

    // Send to AI service for face registration
    let aiResponse;
    try {
    // Use legacy endpoint payload for student_face_encodings table compatibility
    aiResponse = await axios.post(`${AI_SERVICE_URL}/register-face`, {
      student_id: legacy_student_id, // Use for both teacher/student
      person_type, 
      image: faceImage
    }, { 
      timeout: 45000, // Longer timeout for face encoding
      headers: { 'Content-Type': 'application/json' }
    });
    } catch (axiosErr) {
    console.error("[registerFace] AI service connection error:", {
        url: `${AI_SERVICE_URL}/register-face`,
        message: axiosErr.message,
        code: axiosErr.code,
        response: axiosErr.response?.data,
        code: axiosErr.code,
        status: axiosErr.response?.status,
        statusText: axiosErr.response?.statusText,
        data: axiosErr.response?.data,
        config: {
          url: axiosErr.config?.url,
          method: axiosErr.config?.method,
          timeout: axiosErr.config?.timeout
        }
      });

      if (axiosErr.response) {
        const aiError = axiosErr.response.data?.error || axiosErr.response.data?.message || axiosErr.response.statusText || axiosErr.message;
        return res.status(axiosErr.response.status).json({
          error: `AI service error: ${aiError}`
        });
      }

      return res.status(503).json({ 
        error: `AI service error: ${axiosErr.message}. Is the AI service running on ${AI_SERVICE_URL}?` 
      });
    }

    const result = aiResponse.data;

    console.log("[registerFace] AI service response:", result);

    if (!result.success) {
      console.log("[registerFace] AI service failed:", result.error);
      return res.status(400).json({ error: result.error || "Face registration failed" });
    }

    res.json({
      success: true,
      message: "Face registered successfully",
      person_id,
      person_type
    });

  } catch (err) {
    console.error("[registerFace] Unexpected error:", err.message);
    console.error("[registerFace] Full error details:", err);
    res.status(500).json({ error: `Server error: ${err.message}` });
  }
};

