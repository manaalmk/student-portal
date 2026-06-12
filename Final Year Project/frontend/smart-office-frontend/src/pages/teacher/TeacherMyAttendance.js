import React, { useState, useEffect } from "react";
import {
  Box,
  Typography,
  Paper,
  Button,
  Grid,
  Card,
  CardContent,
  Alert,
  CircularProgress,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
} from "@mui/material";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../supabaseClient";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import RadioButtonUncheckedIcon from "@mui/icons-material/RadioButtonUnchecked";

const TeacherMyAttendance = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [teacher, setTeacher] = useState(null);
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [todayAttendance, setTodayAttendance] = useState(null);
  const [markDialogOpen, setMarkDialogOpen] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState("Present");
  const [remarks, setRemarks] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [todaySchedule, setTodaySchedule] = useState([]);
  const [todayScheduleLoaded, setTodayScheduleLoaded] = useState(false);

  useEffect(() => {
    fetchTeacherData();
  }, []);

  const resolveTeacherRow = async (user, userRow) => {
    let teacherRow = null;

    const { data: teacherByAuthId } = await supabase
      .from("teachers")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();
    teacherRow = teacherByAuthId;

    if (!teacherRow && userRow?.id) {
      const { data: teacherByUserId } = await supabase
        .from("teachers")
        .select("*")
        .eq("user_id", userRow.id)
        .maybeSingle();
      teacherRow = teacherByUserId;
    }

    if (!teacherRow) {
      const { data: teacherByLegacyId } = await supabase
        .from("teachers")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();
      teacherRow = teacherByLegacyId;
    }

    if (!teacherRow && user.email) {
      const { error: rpcError } = await supabase.rpc("link_teacher_to_user", {
        user_email: user.email,
        auth_user_id: user.id,
      });
      if (rpcError) {
        console.warn("Teacher auto-link RPC failed:", rpcError);
      }

      const { data: teacherByAuthIdAfterLink } = await supabase
        .from("teachers")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();
      teacherRow = teacherByAuthIdAfterLink || teacherRow;
    }

    return teacherRow;
  };

  const fetchTeacherData = async () => {
    try {
      setLoading(true);

      // Get current user
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) {
        alert("Please log in first!");
        navigate("/");
        return;
      }

      // Get application user row for legacy mapping if necessary
      const { data: userRow } = await supabase
        .from("users")
        .select("id")
        .eq("auth_id", user.id)
        .maybeSingle();

      const teacherData = await resolveTeacherRow(user, userRow);

      if (!teacherData) {
        alert("Teacher record not found!");
        return;
      }

      setTeacher(teacherData);

      // Fetch attendance records for this teacher
      await fetchAttendanceRecords(teacherData.id);

    } catch (error) {
      console.error("Error fetching teacher data:", error);
      alert("Error loading data");
    } finally {
      setLoading(false);
    }
  };

  const fetchAttendanceRecords = async (teacherId) => {
    try {
      const response = await fetch(
        `${process.env.REACT_APP_BACKEND_URL || 'http://localhost:5000'}/api/attendance/all-records?person_type=teacher&limit=50`
      );
      const data = await response.json();

      if (data.records) {
        // Filter records for this teacher
        const teacherRecords = data.records.filter(record => record.teacher_id === teacherId);
        setAttendanceRecords(teacherRecords);

        // Check today's attendance
        const today = new Date().toISOString().split('T')[0];
        const todayRecord = teacherRecords.find(record => record.date === today);
        setTodayAttendance(todayRecord);

        await fetchTodaySchedule(teacherId, teacherRecords);
      }
    } catch (error) {
      console.error("Error fetching attendance records:", error);
    }
  };

  const fetchTodaySchedule = async (teacherId, attendanceRecordsForTeacher = []) => {
    try {
      setTodayScheduleLoaded(false);
      const dayOfWeek = new Date().toLocaleDateString("en-US", { weekday: "long" });
      const today = new Date().toISOString().split("T")[0];

      const { data: scheduleData, error: timetableError } = await supabase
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
          course_id,
          courses (id, name, code)
        `)
        .eq("teacher_id", teacherId)
        .eq("day", dayOfWeek)
        .order("start_time");

      if (timetableError) {
        console.error("Error fetching today's schedule:", timetableError);
        setTodaySchedule([]);
        return;
      }

      const normalizedSchedule = (scheduleData || []).map((entry) => ({
        ...entry,
        courses: Array.isArray(entry.courses) ? entry.courses[0] : entry.courses,
      }));

      const scheduleWithStatus = normalizedSchedule.map((entry) => {
        const matchedAttendance = attendanceRecordsForTeacher.find((record) => {
          if (record.date !== today) {
            return false;
          }

          if (record.course_id && entry.course_id && record.course_id === entry.course_id) {
            return true;
          }

          const entrySubject = entry.courses?.name || entry.courses?.code || "";
          const recordSubject = (record.subject || "").toLowerCase();
          return entrySubject && recordSubject === entrySubject.toLowerCase();
        });

        return {
          ...entry,
          taken: Boolean(matchedAttendance),
          attendance_status: matchedAttendance?.status || "Not Taken",
          attendance_mode: matchedAttendance?.mode || "",
        };
      });

      setTodaySchedule(scheduleWithStatus);
    } catch (error) {
      console.error("Error fetching today's schedule:", error);
      setTodaySchedule([]);
    } finally {
      setTodayScheduleLoaded(true);
    }
  };

  const handleMarkAttendance = async () => {
    if (!teacher) return;

    setSubmitting(true);
    try {
      const response = await fetch(
        `${process.env.REACT_APP_BACKEND_URL || 'http://localhost:5000'}/api/teacher-attendance`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            teacher_id: teacher.id,
            status: selectedStatus,
            remarks: remarks,
            date: new Date().toISOString().split('T')[0]
          })
        }
      );

      const result = await response.json();

      if (result.success) {
        alert("Attendance marked successfully!");
        setMarkDialogOpen(false);
        setRemarks("");
        // Refresh data
        await fetchAttendanceRecords(teacher.id);
      } else {
        alert(`Error: ${result.error}`);
      }
    } catch (error) {
      console.error("Error marking attendance:", error);
      alert("Error marking attendance");
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusColor = (status) => {
    switch (status?.toLowerCase()) {
      case "present": return "success";
      case "absent": return "error";
      case "late": return "warning";
      default: return "default";
    }
  };

  const getAttendanceStats = () => {
    const total = attendanceRecords.length;
    const present = attendanceRecords.filter(r => r.status?.toLowerCase() === "present").length;
    const absent = attendanceRecords.filter(r => r.status?.toLowerCase() === "absent").length;
    const late = attendanceRecords.filter(r => r.status?.toLowerCase() === "late").length;

    return { total, present, absent, late, percentage: total > 0 ? ((present / total) * 100).toFixed(1) : 0 };
  };

  const stats = getAttendanceStats();

  if (loading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", mt: 4 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "#f5f5f5", p: 3 }}>
      {/* Header */}
      <Box sx={{ mb: 3 }}>
        <Button variant="outlined" onClick={() => navigate("/teacher")} sx={{ mb: 2 }}>
          ← Back to Dashboard
        </Button>
        <Typography variant="h4" fontWeight="bold" gutterBottom>
          My Attendance
        </Typography>
        <Typography variant="subtitle1" color="text.secondary">
          Welcome, {teacher?.name}
        </Typography>
      </Box>

      {/* Today's Attendance Card */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, md: 6 }}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Today's Attendance
              </Typography>
              {todayAttendance ? (
                <Box>
                  <Chip
                    label={todayAttendance.status}
                    color={getStatusColor(todayAttendance.status)}
                    sx={{ mb: 1 }}
                  />
                  <Typography variant="body2" color="text.secondary">
                    Marked at: {new Date(todayAttendance.time).toLocaleTimeString()}
                  </Typography>
                  {todayAttendance.remarks && (
                    <Typography variant="body2" sx={{ mt: 1 }}>
                      Remarks: {todayAttendance.remarks}
                    </Typography>
                  )}
                </Box>
              ) : (
                <Box>
                  <Typography variant="body1" color="text.secondary" sx={{ mb: 2 }}>
                    Not marked yet
                  </Typography>
                  <Button
                    variant="contained"
                    startIcon={<CheckCircleIcon />}
                    onClick={() => setMarkDialogOpen(true)}
                  >
                    Mark Attendance
                  </Button>
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Stats Card */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Attendance Summary
              </Typography>
              <Grid container spacing={2}>
                <Grid item xs={6}>
                  <Typography variant="h4" color="primary">{stats.total}</Typography>
                  <Typography variant="body2" color="text.secondary">Total Days</Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="h4" color="success.main">{stats.percentage}%</Typography>
                  <Typography variant="body2" color="text.secondary">Present</Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="h4" color="success.main">{stats.present}</Typography>
                  <Typography variant="body2" color="text.secondary">Present Days</Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="h4" color="error.main">{stats.absent}</Typography>
                  <Typography variant="body2" color="text.secondary">Absent Days</Typography>
                </Grid>
              </Grid>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Today's Assigned Classes */}
      <Paper sx={{ p: 3, mb: 3 }}>
        <Typography variant="h6" gutterBottom>
          Today's Assigned Classes
        </Typography>

        {!todayScheduleLoaded ? (
          <Box display="flex" justifyContent="center" p={3}>
            <CircularProgress />
          </Box>
        ) : todaySchedule.length === 0 ? (
          <Alert severity="info">No classes assigned for today.</Alert>
        ) : (
          <>
            <Box mb={2} display="flex" justifyContent="space-between" alignItems="center">
              <Typography variant="body2" color="text.secondary">
                {todaySchedule.filter(item => item.taken).length} of {todaySchedule.length} assigned class{todaySchedule.length === 1 ? '' : 'es'} taken
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {new Date().toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}
              </Typography>
            </Box>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Time</TableCell>
                  <TableCell>Course</TableCell>
                  <TableCell>Section</TableCell>
                  <TableCell>Room</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Attendance</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {todaySchedule.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell>{entry.start_time} - {entry.end_time}</TableCell>
                    <TableCell>{entry.courses?.name || entry.courses?.code || "Unknown"}</TableCell>
                    <TableCell>{entry.section || "-"}</TableCell>
                    <TableCell>{entry.room || "-"}</TableCell>
                    <TableCell>
                      <Chip
                        label={entry.taken ? "Taken" : "Pending"}
                        color={entry.taken ? "success" : "warning"}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>
                      {entry.taken ? `${entry.attendance_status}${entry.attendance_mode ? ` (${entry.attendance_mode})` : ""}` : "Not recorded"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </>
        )}
      </Paper>

      {/* Recent Records */}
      <Paper sx={{ p: 3 }}>
        <Typography variant="h6" gutterBottom>
          Recent Attendance Records
        </Typography>
        {attendanceRecords.length === 0 ? (
          <Alert severity="info">No attendance records found</Alert>
        ) : (
          <Grid container spacing={2}>
            {attendanceRecords.slice(0, 10).map((record, index) => (
              <Grid item xs={12} sm={6} md={4} key={index}>
                <Card variant="outlined">
                  <CardContent>
                    <Box display="flex" justifyContent="space-between" alignItems="center" mb={1}>
                      <Typography variant="subtitle2">
                        {new Date(record.date).toLocaleDateString()}
                      </Typography>
                      <Chip
                        label={record.status}
                        color={getStatusColor(record.status)}
                        size="small"
                      />
                    </Box>
                    <Typography variant="body2" color="text.secondary">
                      {record.subject || "Staff Attendance"}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {new Date(record.time).toLocaleTimeString()}
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
        )}
      </Paper>

      {/* Mark Attendance Dialog */}
      <Dialog open={markDialogOpen} onClose={() => setMarkDialogOpen(false)}>
        <DialogTitle>Mark Today's Attendance</DialogTitle>
        <DialogContent>
          <Box sx={{ pt: 2 }}>
            <Typography variant="body1" gutterBottom>
              Select your attendance status for today:
            </Typography>
            <Box sx={{ display: "flex", gap: 2, my: 2 }}>
              {["Present", "Absent", "Late"].map((status) => (
                <Button
                  key={status}
                  variant={selectedStatus === status ? "contained" : "outlined"}
                  onClick={() => setSelectedStatus(status)}
                  startIcon={selectedStatus === status ? <CheckCircleIcon /> : <RadioButtonUncheckedIcon />}
                >
                  {status}
                </Button>
              ))}
            </Box>
            <TextField
              fullWidth
              label="Remarks (Optional)"
              multiline
              rows={2}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              sx={{ mt: 2 }}
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setMarkDialogOpen(false)}>Cancel</Button>
          <Button
            onClick={handleMarkAttendance}
            variant="contained"
            disabled={submitting}
          >
            {submitting ? <CircularProgress size={20} /> : "Mark Attendance"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default TeacherMyAttendance;