import React, { useState, useEffect, useCallback } from "react";
import {
  Box,
  Typography,
  Paper,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  TextField,
  Grid,
  Chip,
  Alert,
  CircularProgress,
  Tabs,
  Tab,
  IconButton,
  Tooltip,
} from "@mui/material";
import EditIcon from "@mui/icons-material/Edit";
import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";
import DeleteIcon from "@mui/icons-material/Delete";
import SmartToyIcon from "@mui/icons-material/SmartToy";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../supabaseClient";
import CCTVAttendanceNew from "../../components/CCTVAttendanceNew";

const TeacherAttendance = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [teacherId, setTeacherId] = useState(null);
  const [courses, setCourses] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState("");
  const [students, setStudents] = useState([]);
  const [attendance, setAttendance] = useState({});
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [activeTab, setActiveTab] = useState(0); // 0: Manual, 1: AI Camera, 2: Review
  const [aiAttendanceRecords, setAiAttendanceRecords] = useState([]);
  const [editingRecord, setEditingRecord] = useState(null);
  const [editStatus, setEditStatus] = useState("");

  const fetchTeacherCourses = useCallback(async () => {
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) {
        navigate("/");
        return;
      }

      const { data: userRow } = await supabase
        .from("users")
        .select("id, auth_id")
        .eq("auth_id", user.id)
        .maybeSingle();

      const resolveTeacherRecord = async () => {
        // First try the auth uid mapping used by current teacher records
        const { data: teacherByAuthId } = await supabase
          .from("teachers")
          .select("id")
          .eq("user_id", user.id)
          .maybeSingle();

        if (teacherByAuthId) return teacherByAuthId;

        // Fallback: some legacy records may still store the app users row id
        if (userRow?.id) {
          const { data: teacherByUserId } = await supabase
            .from("teachers")
            .select("id")
            .eq("user_id", userRow.id)
            .maybeSingle();
          if (teacherByUserId) return teacherByUserId;
        }

        // Final fallback: attempt direct id lookup if auth user id was stored on the teacher record
        const { data: teacherByLegacyId } = await supabase
          .from("teachers")
          .select("id")
          .eq("id", user.id)
          .maybeSingle();

        return teacherByLegacyId;
      };

      const teacherProfile = await resolveTeacherRecord();

      if (!teacherProfile) {
        console.warn("No teacher record found for auth user", user.id);
        return;
      }

      setTeacherId(teacherProfile.id);

      // Fetch courses assigned to this teacher
      const { data: timetableData, error: timetableError } = await supabase
        .from("timetable")
        .select(`
          courses (
            id,
            name,
            code,
            year,
            semester
          )
        `)
        .eq("teacher_id", teacherProfile.id);

      if (timetableError) {
        console.error("Timetable load error:", timetableError);
        setCourses([]);
        return;
      }

      if (timetableData && timetableData.length > 0) {
        const courseMap = new Map();
        timetableData.forEach(t => {
          const course = Array.isArray(t.courses) ? t.courses[0] : t.courses;
          if (course?.id) {
            courseMap.set(course.id, course);
          }
        });
        const uniqueCourses = Array.from(courseMap.values());
        setCourses(uniqueCourses);
        if (!selectedCourse && uniqueCourses.length > 0) {
          setSelectedCourse(uniqueCourses[0].id);
        }
      } else {
        setCourses([]);
      }
    } catch (error) {
      console.error("Error fetching teacher courses:", error);
    }
  }, [navigate]);

  const fetchStudents = useCallback(async () => {
    try {
      setLoading(true);
      const course = courses.find(c => c.id === selectedCourse);
      if (!course) {
        setLoading(false);
        return;
      }

      // Fetch students enrolled in this course
      const { data: enrollments } = await supabase
        .from("enrollments")
        .select(`
          students (
            id,
            name,
            roll_no,
            user_id
          )
        `)
        .eq("course_id", selectedCourse);

      if (enrollments) {
        // Enrich student data with real names from student_profiles
        const enrichedStudents = await Promise.all(
          enrollments.map(async (e) => {
            const student = e.students;
            try {
              // Get the auth ID from users table
              const { data: userRow } = await supabase
                .from("users")
                .select("auth_id")
                .eq("id", student.user_id)
                .maybeSingle();

              if (userRow?.auth_id) {
                // Get the profile name from student_profiles
                const { data: profileRow } = await supabase
                  .from("student_profiles")
                  .select("name")
                  .eq("user_id", userRow.auth_id)
                  .maybeSingle();

                if (profileRow?.name && !profileRow.name.includes("@")) {
                  return { ...student, profile_name: profileRow.name };
                }
              }
            } catch (err) {
              console.error("Error fetching student profile name:", err);
            }
            // Fallback to current stored name if profile fetch fails
            return { ...student, profile_name: student.name };
          })
        );
        
        setStudents(enrichedStudents);

        // Fetch existing attendance for today
        const { data: existingAttendance } = await supabase
          .from("attendance")
          .select("*")
          .eq("course_id", selectedCourse)
          .eq("date", date);

        // Initialize attendance state
        const attendanceMap = {};
        enrichedStudents.forEach(student => {
          const existing = existingAttendance?.find(a => a.student_id === student.id);
          attendanceMap[student.id] = String(existing?.status || "absent").toLowerCase();
        });
        setAttendance(attendanceMap);
      }

      setLoading(false);
    } catch (error) {
      console.error("Error fetching students:", error);
      setLoading(false);
    }
  }, [selectedCourse, courses, date]);

  const fetchAIAttendance = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from("attendance")
        .select(`
          *,
          students (
            id,
            name,
            roll_no,
            user_id
          )
        `)
        .eq("course_id", selectedCourse)
        .eq("date", date)
        .order("marked_at", { ascending: false });

      if (error) throw error;
      
      // Enrich records with profile names
      const enrichedRecords = await Promise.all(
        (data || []).map(async (record) => {
          try {
            const { data: userRow } = await supabase
              .from("users")
              .select("auth_id")
              .eq("id", record.students?.user_id)
              .maybeSingle();

            if (userRow?.auth_id) {
              const { data: profileRow } = await supabase
                .from("student_profiles")
                .select("name")
                .eq("user_id", userRow.auth_id)
                .maybeSingle();

              if (profileRow?.name && !profileRow.name.includes("@")) {
                return {
                  ...record,
                  students: {
                    ...record.students,
                    profile_name: profileRow.name
                  }
                };
              }
            }
          } catch (err) {
            console.error("Error fetching student profile name:", err);
          }
          return record;
        })
      );
      
      setAiAttendanceRecords(enrichedRecords);
    } catch (error) {
      console.error("Error fetching AI attendance:", error);
    }
  }, [selectedCourse, date]);

  useEffect(() => {
    fetchTeacherCourses();
  }, [fetchTeacherCourses]);

  useEffect(() => {
    if (selectedCourse) {
      fetchStudents();
      if (activeTab === 2) {
        fetchAIAttendance();
      }
    }
  }, [selectedCourse, date, activeTab, fetchStudents, fetchAIAttendance]);

  const handleAttendanceChange = (studentId, status) => {
    setAttendance(prev => ({
      ...prev,
      [studentId]: String(status || "").toLowerCase(),
    }));
  };

  const saveAttendance = async () => {
    try {
      setLoading(true);

      const course = courses.find(c => c.id === selectedCourse);
      if (!course) {
        alert("Selected course not found");
        setLoading(false);
        return;
      }

      const attendanceRecords = students.map(student => ({
        student_id: student.id,
        student_name: student.profile_name || student.name,
        subject: course.code,
        period: 'manual',
        time: new Date().toTimeString().split(' ')[0],
        status: String(attendance[student.id] || "absent").toLowerCase() === "present" ? "Present" : "Absent",
        mode: 'MANUAL',
        teacher_id: teacherId,
        remarks: '',
        course_id: selectedCourse,
        date: date,
        marked_by: teacherId,
        marked_by_ai: false,
      }));

      // Upsert attendance records
      const { error } = await supabase
        .from("attendance")
        .upsert(attendanceRecords, {
          onConflict: "student_id,course_id,date",
        });

      if (error) throw error;

      alert("Attendance saved successfully!");
      setLoading(false);
    } catch (error) {
      console.error("Error saving attendance:", error);
      alert("Error saving attendance: " + error.message);
      setLoading(false);
    }
  };

  // Update attendance record (teacher override)
  const updateAttendanceStatus = async (recordId, newStatus) => {
    try {
      // Normalize status to capitalized format: "Present" or "Absent"
      const normalizedStatus = String(newStatus || "").toLowerCase() === "present" ? "Present" : "Absent";
      const { error } = await supabase
        .from("attendance")
        .update({
          status: normalizedStatus,
          marked_by_ai: false,
          marked_at: new Date().toISOString()
        })
        .eq("id", recordId);

      if (error) throw error;

      // Refresh the list
      fetchAIAttendance();
      setEditingRecord(null);
      setEditStatus("");
    } catch (error) {
      console.error("Error updating attendance:", error);
      alert("Error updating attendance: " + error.message);
    }
  };

  // Delete attendance record
  const deleteAttendanceRecord = async (recordId) => {
    if (!window.confirm("Are you sure you want to delete this attendance record?")) {
      return;
    }

    try {
      const response = await fetch(`http://localhost:5000/api/attendance/${recordId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Failed to delete attendance record");
      }

      // Refresh the list
      fetchAIAttendance();
      alert("Attendance record deleted successfully");
    } catch (error) {
      console.error("Error deleting attendance:", error);
      alert("Error deleting attendance: " + error.message);
    }
  };

  // Handle AI attendance session completion
  const handleAIAttendanceComplete = (markedStudents) => {
    console.log("AI Attendance completed:", markedStudents);
    // Refresh the student list and attendance
    fetchStudents();
    if (activeTab === 2) {
      fetchAIAttendance();
    }
  };

  const getStatusColor = (status) => {
    const normalizedStatus = String(status || "").toLowerCase();
    switch (normalizedStatus) {
      case "present":
        return "success";
      case "absent":
        return "error";
      case "late":
        return "warning";
      default:
        return "default";
    }
  };

  return (
    <Box sx={{ p: 3, bgcolor: "#f5f5f5", minHeight: "100vh" }}>
      <Button variant="outlined" onClick={() => navigate("/teacher")} sx={{ mb: 2 }}>
        ← Back to Dashboard
      </Button>

      <Typography variant="h4" fontWeight="bold" mb={3}>
        Mark Attendance
      </Typography>

      {/* Selection Controls */}
      <Paper sx={{ p: 3, mb: 3 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid size={{ xs: 12, md: 6 }}>
            <FormControl fullWidth>
              <InputLabel>Select Course</InputLabel>
              <Select
                value={selectedCourse}
                onChange={(e) => setSelectedCourse(e.target.value)}
                label="Select Course"
              >
                <MenuItem value="">Select a course</MenuItem>
                {courses.map(course => (
                  <MenuItem key={course.id} value={course.id}>
                    {course.name} ({course.code})
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <FormControl fullWidth>
              <TextField
                type="date"
                label="Date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                InputLabelProps={{ shrink: true }}
              />
            </FormControl>
          </Grid>
        </Grid>
      </Paper>

      {/* Tabs for Manual / AI Camera / Review */}
      <Paper sx={{ mb: 3 }}>
        <Tabs
          value={activeTab}
          onChange={(e, newValue) => setActiveTab(newValue)}
          variant="fullWidth"
          indicatorColor="primary"
          textColor="primary"
        >
          <Tab label="📝 Manual Attendance" />
          <Tab label="📹 AI Camera" icon={<SmartToyIcon />} iconPosition="start" />
          <Tab label="🔍 Review & Edit" />
        </Tabs>
      </Paper>

      {/* Tab 0: Manual Attendance */}
      {activeTab === 0 && (
        <>
          {selectedCourse && (
            <Alert severity="info" sx={{ mb: 3 }}>
              Mark attendance manually by clicking Present/Absent/Late for each student.
            </Alert>
          )}

          {loading ? (
            <Box display="flex" justifyContent="center" p={4}>
              <CircularProgress />
            </Box>
          ) : students.length === 0 ? (
            <Paper sx={{ p: 4, textAlign: "center" }}>
              <Typography variant="h6" color="textSecondary">
                {selectedCourse ? "No students enrolled in this course." : "Please select a course to mark attendance."}
              </Typography>
            </Paper>
          ) : (
            <>
              <Paper>
                <TableContainer>
                  <Table>
                    <TableHead>
                      <TableRow sx={{ bgcolor: "#f5f5f5" }}>
                        <TableCell><strong>Roll No</strong></TableCell>
                        <TableCell><strong>Student Name</strong></TableCell>
                        <TableCell><strong>Status</strong></TableCell>
                        <TableCell><strong>Actions</strong></TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {students.map((student) => (
                        <TableRow key={student.id}>
                          <TableCell>{student.roll_no || "N/A"}</TableCell>
                          <TableCell>{student.profile_name || student.name}</TableCell>
                          <TableCell>
                            <Chip
                              label={attendance[student.id]
                                ? attendance[student.id].charAt(0).toUpperCase() + attendance[student.id].slice(1)
                                : "Absent"}
                              color={getStatusColor(attendance[student.id])}
                              size="small"
                              sx={{ textTransform: "capitalize" }}
                            />
                          </TableCell>
                          <TableCell>
                            <Box display="flex" gap={1}>
                              <Button
                                size="small"
                                variant={attendance[student.id] === "present" ? "contained" : "outlined"}
                                color="success"
                                onClick={() => handleAttendanceChange(student.id, "present")}
                              >
                                Present
                              </Button>
                              <Button
                                size="small"
                                variant={attendance[student.id] === "absent" ? "contained" : "outlined"}
                                color="error"
                                onClick={() => handleAttendanceChange(student.id, "absent")}
                              >
                                Absent
                              </Button>
                              <Button
                                size="small"
                                variant={attendance[student.id] === "late" ? "contained" : "outlined"}
                                color="warning"
                                onClick={() => handleAttendanceChange(student.id, "late")}
                              >
                                Late
                              </Button>
                            </Box>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Paper>

              <Box display="flex" justifyContent="center" mt={3}>
                <Button
                  variant="contained"
                  color="primary"
                  size="large"
                  onClick={saveAttendance}
                  disabled={loading}
                >
                  {loading ? <CircularProgress size={24} /> : "Save Attendance"}
                </Button>
              </Box>
            </>
          )}
        </>
      )}

      {/* Tab 1: AI Camera Attendance */}
      {activeTab === 1 && (
        <>
          {!selectedCourse ? (
            <Paper sx={{ p: 4, textAlign: "center" }}>
              <Typography variant="h6" color="textSecondary">
                Please select a course to use AI attendance.
              </Typography>
            </Paper>
          ) : (
            <CCTVAttendanceNew
              courseId={selectedCourse}
              teacherId={teacherId}
              onAttendanceMarked={handleAIAttendanceComplete}
            />
          )}
        </>
      )}

      {/* Tab 2: Review & Edit AI Attendance */}
      {activeTab === 2 && (
        <>
          {!selectedCourse ? (
            <Paper sx={{ p: 4, textAlign: "center" }}>
              <Typography variant="h6" color="textSecondary">
                Please select a course to review attendance.
              </Typography>
            </Paper>
          ) : (
            <>
              <Alert severity="info" sx={{ mb: 3 }}>
                Review and edit attendance records. AI-marked records show a 🤖 icon. Click edit to change status.
              </Alert>

              <Paper>
                <TableContainer>
                  <Table>
                    <TableHead>
                      <TableRow sx={{ bgcolor: "#f5f5f5" }}>
                        <TableCell><strong>Roll No</strong></TableCell>
                        <TableCell><strong>Student Name</strong></TableCell>
                        <TableCell><strong>Status</strong></TableCell>
                        <TableCell><strong>Source</strong></TableCell>
                        <TableCell><strong>Confidence</strong></TableCell>
                        <TableCell><strong>Time</strong></TableCell>
                        <TableCell><strong>Actions</strong></TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {aiAttendanceRecords.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={7} align="center">
                            <Typography variant="body1" color="textSecondary" py={4}>
                              No attendance records for this date.
                            </Typography>
                          </TableCell>
                        </TableRow>
                      ) : (
                        aiAttendanceRecords.map((record) => (
                          <TableRow key={record.id}>
                            <TableCell>{record.students?.roll_no || "N/A"}</TableCell>
                            <TableCell>{record.students?.profile_name || record.students?.name || "Unknown"}</TableCell>
                            <TableCell>
                              {editingRecord === record.id ? (
                                <Select
                                  size="small"
                                  value={editStatus}
                                  onChange={(e) => setEditStatus(e.target.value)}
                                  sx={{ minWidth: 100 }}
                                >
                                  <MenuItem value="present">Present</MenuItem>
                                  <MenuItem value="absent">Absent</MenuItem>
                                  <MenuItem value="late">Late</MenuItem>
                                </Select>
                              ) : (
                                <Chip
                                  label={record.status
                                    ? record.status.charAt(0).toUpperCase() + record.status.slice(1)
                                    : "Unknown"}
                                  color={getStatusColor(record.status)}
                                  size="small"
                                  sx={{ textTransform: "capitalize" }}
                                />
                              )}
                            </TableCell>
                            <TableCell>
                              {record.marked_by_ai ? (
                                <Chip
                                  icon={<SmartToyIcon />}
                                  label="AI"
                                  size="small"
                                  color="primary"
                                  variant="outlined"
                                />
                              ) : (
                                <Chip
                                  label="Manual"
                                  size="small"
                                  variant="outlined"
                                />
                              )}
                            </TableCell>
                            <TableCell>
                              {record.confidence_score ? (
                                <Chip
                                  label={`${(record.confidence_score * 100).toFixed(1)}%`}
                                  size="small"
                                  color={record.confidence_score > 0.7 ? "success" : "warning"}
                                />
                              ) : (
                                "-"
                              )}
                            </TableCell>
                            <TableCell>
                              {record.marked_at
                                ? new Date(record.marked_at).toLocaleTimeString()
                                : "-"}
                            </TableCell>
                            <TableCell>
                              {editingRecord === record.id ? (
                                <Box display="flex" gap={1}>
                                  <Tooltip title="Save">
                                    <IconButton
                                      size="small"
                                      color="success"
                                      onClick={() => updateAttendanceStatus(record.id, editStatus)}
                                    >
                                      <CheckIcon />
                                    </IconButton>
                                  </Tooltip>
                                  <Tooltip title="Cancel">
                                    <IconButton
                                      size="small"
                                      color="error"
                                      onClick={() => {
                                        setEditingRecord(null);
                                        setEditStatus("");
                                      }}
                                    >
                                      <CloseIcon />
                                    </IconButton>
                                  </Tooltip>
                                </Box>
                              ) : (
                                <Box display="flex" gap={1}>
                                  <Tooltip title="Edit Status">
                                    <IconButton
                                      size="small"
                                      onClick={() => {
                                        setEditingRecord(record.id);
                                        setEditStatus(String(record.status || "").toLowerCase());
                                      }}
                                    >
                                      <EditIcon />
                                    </IconButton>
                                  </Tooltip>
                                  <Tooltip title="Delete Record">
                                    <IconButton
                                      size="small"
                                      color="error"
                                      onClick={() => deleteAttendanceRecord(record.id)}
                                    >
                                      <DeleteIcon />
                                    </IconButton>
                                  </Tooltip>
                                </Box>
                              )}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Paper>

              <Box display="flex" justifyContent="center" mt={3}>
                <Button
                  variant="outlined"
                  onClick={fetchAIAttendance}
                >
                  Refresh Records
                </Button>
              </Box>
            </>
          )}
        </>
      )}
    </Box>
  );
};

export default TeacherAttendance;
