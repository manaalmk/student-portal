import React, { useEffect, useState } from "react";
import {
  Box,
  Typography,
  Paper,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  Button,
  CircularProgress,
  Alert,
  Card,
  CardContent,
  Chip,
  TextField,
  Tabs,
  Tab,
} from "@mui/material";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../supabaseClient";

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

export default function AllTeachersTimetable() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [timetable, setTimetable] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [selectedTeacher, setSelectedTeacher] = useState(null);
  const [tabValue, setTabValue] = useState(0);
  const [searchTeacher, setSearchTeacher] = useState("");
  const [searchCourse, setSearchCourse] = useState("");

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setErrorMsg("");

      try {
        const { data: { user }, error: userError } = await supabase.auth.getUser();
        if (userError || !user) {
          navigate("/");
          return;
        }

        const { data: teachersData, error: teachersError } = await supabase
          .from("teachers")
          .select("id, name");

        if (teachersError) {
          console.error("Teachers load error:", teachersError);
          setErrorMsg(`Failed to load teachers: ${teachersError.message}`);
        } else {
          setTeachers(teachersData || []);
          // Try to set selected teacher to the logged-in teacher if possible
          try {
            const { data: userRow } = await supabase
              .from("users")
              .select("id")
              .eq("auth_id", user.id)
              .single();

            if (userRow?.id) {
              const { data: myTeacher } = await supabase
                .from("teachers")
                .select("id")
                .eq("user_id", userRow.id)
                .single();
              if (myTeacher?.id) setSelectedTeacher(myTeacher.id);
              else if (teachersData && teachersData.length > 0) setSelectedTeacher(teachersData[0].id);
            } else if (teachersData && teachersData.length > 0) {
              setSelectedTeacher(teachersData[0].id);
            }
          } catch (e) {
            if (teachersData && teachersData.length > 0) setSelectedTeacher(teachersData[0].id);
          }
        }

        const { data: ttData, error: ttError } = await supabase
          .from("timetable")
          .select(
            `id, day, start_time, end_time, room, year, semester, section,
             session_type, course_id, teacher_id, courses (id, name, code), teachers (id, name)`
          )
          .order("day")
          .order("start_time");

        if (ttError) {
          console.error("Timetable load error:", ttError);
          setErrorMsg(`Failed to load timetable: ${ttError.message}`);
        } else {
          const normalized = (ttData || []).map((entry) => ({
            ...entry,
            courses: Array.isArray(entry.courses) ? entry.courses[0] : entry.courses,
            teachers: Array.isArray(entry.teachers) ? entry.teachers[0] : entry.teachers,
          }));

          const missingCourseIds = Array.from(
            new Set(
              normalized
                .filter((entry) => !entry.courses && entry.course_id)
                .map((entry) => entry.course_id)
            )
          );

          if (missingCourseIds.length > 0) {
            const { data: missingCourses, error: courseError } = await supabase
              .from("courses")
              .select("id, name, code")
              .in("id", missingCourseIds);
            if (!courseError && missingCourses) {
              const courseMap = new Map(missingCourses.map((course) => [course.id, course]));
              normalized.forEach((entry) => {
                if (!entry.courses && entry.course_id) {
                  entry.courses = courseMap.get(entry.course_id) || null;
                }
              });
            }
          }

          setTimetable(normalized);
        }
      } catch (err) {
        console.error("Unexpected error:", err);
        setErrorMsg(`Error: ${err.message}`);
      }

      setLoading(false);
    };

    load();

    const channel = supabase
      .channel("public:timetable")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "timetable" },
        () => load()
      )
      .subscribe();

    return () => {
      if (channel) supabase.removeChannel(channel);
    };
  }, [navigate]);

  const grid = {};
  DAYS.forEach((d) => {
    grid[d] = {};
    TIME_SLOTS.forEach((s) => (grid[d][s.start] = null));
  });
  const normalizeTime = (t) => (t && t.length >= 5 ? t.substring(0,5) : t);

  const selectedTeacherData = teachers.find((t) => t.id === selectedTeacher);
  const filteredTimetable = selectedTeacher
    ? timetable.filter(
        (entry) =>
          entry.teacher_id === selectedTeacher ||
          (entry.session_type === "lab" && entry.teacher_id === null)
      )
    : [];

  filteredTimetable.forEach((entry) => {
    const start = normalizeTime(entry.start_time);
    if (grid[entry.day] && start in grid[entry.day]) {
      grid[entry.day][start] = entry;
    }
  });

  // Filter assignments based on search
  const filteredAssignments = timetable
    .map((entry) => ({
      ...entry,
      teacherName: entry.teachers?.name || "LAB (No Teacher)",
      courseName: entry.courses?.name || "Unknown Course",
      courseCode: entry.courses?.code || "N/A",
      classInfo: `Year ${entry.year}, Sem ${entry.semester}, Section ${entry.section}`,
    }))
    .filter(
      (a) =>
        (!searchTeacher.trim() ||
          a.teacherName.toLowerCase().includes(searchTeacher.toLowerCase())) &&
        (!searchCourse.trim() ||
          a.courseName.toLowerCase().includes(searchCourse.toLowerCase()) ||
          a.courseCode.toLowerCase().includes(searchCourse.toLowerCase()))
    );

  const stats = {
    total: timetable.length,
    labSessions: timetable.filter((a) => a.session_type === "lab").length,
    classSessions: timetable.filter((a) => a.session_type === "class").length,
    uniqueTeachers: new Set(timetable.filter(a => a.teacher_id).map(a => a.teacher_id)).size,
    uniqueClasses: new Set(
      timetable.map((a) => `${a.year}-${a.semester}-${a.section}`)
    ).size,
  };

  return (
    <Box sx={{ p: 3 }}>
      <Button onClick={() => navigate("/teacher")} sx={{ mb: 2 }}>
        ← Back to Dashboard
      </Button>

      <Typography variant="h4" mb={1} sx={{ fontWeight: "bold" }}>
        📅 Complete Timetable & Teacher Assignments
      </Typography>

      <Typography variant="body2" color="text.secondary" mb={3}>
        View all teacher assignments or select a specific teacher to see their complete schedule.
      </Typography>

      {loading ? (
        <Box display="flex" justifyContent="center" p={4}>
          <CircularProgress />
        </Box>
      ) : errorMsg ? (
        <Alert severity="warning">{errorMsg}</Alert>
      ) : timetable.length === 0 ? (
        <Alert severity="info">No timetable entries yet. Generate a timetable first.</Alert>
      ) : (
        <>
          <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 2, mb: 3 }}>
            <Card>
              <CardContent sx={{ textAlign: "center" }}>
                <Typography color="textSecondary" gutterBottom>Total Sessions</Typography>
                <Typography variant="h5" sx={{ fontWeight: "bold", color: "#1976d2" }}>{stats.total}</Typography>
              </CardContent>
            </Card>
            <Card>
              <CardContent sx={{ textAlign: "center" }}>
                <Typography color="textSecondary" gutterBottom>Teachers Assigned</Typography>
                <Typography variant="h5" sx={{ fontWeight: "bold", color: "#4caf50" }}>{stats.uniqueTeachers}</Typography>
              </CardContent>
            </Card>
            <Card>
              <CardContent sx={{ textAlign: "center" }}>
                <Typography color="textSecondary" gutterBottom>Classes Covered</Typography>
                <Typography variant="h5" sx={{ fontWeight: "bold", color: "#ff9800" }}>{stats.uniqueClasses}</Typography>
              </CardContent>
            </Card>
            <Card>
              <CardContent sx={{ textAlign: "center" }}>
                <Typography color="textSecondary" gutterBottom>Lab Sessions</Typography>
                <Typography variant="h5" sx={{ fontWeight: "bold", color: "#f44336" }}>{stats.labSessions}</Typography>
              </CardContent>
            </Card>
          </Box>

          <Paper sx={{ mb: 3 }}>
            <Tabs value={tabValue} onChange={(e, val) => setTabValue(val)}>
              <Tab label="📋 All Assignments" />
              <Tab label="👨‍🏫 Individual Teacher Schedule" />
            </Tabs>
          </Paper>

          {tabValue === 0 && (
            <>
              <Paper sx={{ p: 2, mb: 3, bgcolor: "#f5f5f5" }}>
                <Typography variant="subtitle2" sx={{ mb: 2, fontWeight: "bold" }}>🔍 Filter Results:</Typography>
                <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 2 }}>
                  <TextField
                    label="Search Teacher Name"
                    variant="outlined"
                    size="small"
                    value={searchTeacher}
                    onChange={(e) => setSearchTeacher(e.target.value)}
                  />
                  <TextField
                    label="Search Course"
                    variant="outlined"
                    size="small"
                    value={searchCourse}
                    onChange={(e) => setSearchCourse(e.target.value)}
                  />
                </Box>
              </Paper>

              <Paper sx={{ overflowX: "auto" }}>
                <Table>
                  <TableHead>
                    <TableRow sx={{ bgcolor: "#1976d2" }}>
                      <TableCell sx={{ color: "white", fontWeight: "bold" }}>👨‍🏫 Teacher</TableCell>
                      <TableCell sx={{ color: "white", fontWeight: "bold" }}>📚 Course</TableCell>
                      <TableCell sx={{ color: "white", fontWeight: "bold" }}>👥 Class</TableCell>
                      <TableCell sx={{ color: "white", fontWeight: "bold" }}>📅 Day</TableCell>
                      <TableCell sx={{ color: "white", fontWeight: "bold" }}>⏰ Time</TableCell>
                      <TableCell sx={{ color: "white", fontWeight: "bold" }}>📍 Room</TableCell>
                      <TableCell sx={{ color: "white", fontWeight: "bold" }}>Type</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {filteredAssignments.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} sx={{ textAlign: "center", p: 3 }}>
                          <Typography color="textSecondary">No assignments found.</Typography>
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredAssignments.map((assignment, idx) => (
                        <TableRow
                          key={assignment.id || idx}
                          sx={{
                            bgcolor:
                              assignment.session_type === "lab"
                                ? "#fff3cd"
                                : idx % 2 === 0
                                ? "#f9f9f9"
                                : "white",
                          }}
                        >
                          <TableCell sx={{ fontWeight: "bold" }}>
                            {assignment.session_type === "lab" ? (
                              <Chip label="No Teacher" size="small" color="warning" />
                            ) : (
                              assignment.teacherName
                            )}
                          </TableCell>
                          <TableCell>
                            <Box>
                              <Typography variant="body2" sx={{ fontWeight: "bold" }}>{assignment.courseName}</Typography>
                              <Typography variant="caption" color="textSecondary">{assignment.courseCode}</Typography>
                            </Box>
                          </TableCell>
                          <TableCell>{assignment.classInfo}</TableCell>
                          <TableCell><Chip label={assignment.day} size="small" variant="outlined" /></TableCell>
                          <TableCell sx={{ fontWeight: "bold" }}>{assignment.start_time} - {assignment.end_time}</TableCell>
                          <TableCell><Chip label={`Room ${assignment.room}`} size="small" color="info" variant="outlined" /></TableCell>
                          <TableCell>
                            <Chip
                              label={assignment.session_type === "lab" ? "🔬 Lab" : "📖 Class"}
                              size="small"
                              color={assignment.session_type === "lab" ? "warning" : "success"}
                              variant="filled"
                            />
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </Paper>
            </>
          )}

          {tabValue === 1 && (
            <>
              <Paper sx={{ p: 2, mb: 3, bgcolor: "#f5f5f5" }}>
                <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: "bold" }}>Select Teacher:</Typography>
                <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
                  {teachers.map((teacher) => (
                    <Chip
                      key={teacher.id}
                      label={teacher.name}
                      onClick={() => setSelectedTeacher(teacher.id)}
                      color={selectedTeacher === teacher.id ? "primary" : "default"}
                      variant={selectedTeacher === teacher.id ? "filled" : "outlined"}
                    />
                  ))}
                </Box>
              </Paper>

              {selectedTeacherData && filteredTimetable.length === 0 ? (
                <Alert severity="info">No timetable assigned for {selectedTeacherData.name} yet.</Alert>
              ) : (
                <Paper sx={{ overflowX: "auto" }}>
                  <Table>
                    <TableHead>
                      <TableRow sx={{ bgcolor: "#1976d2" }}>
                        <TableCell sx={{ color: "white", fontWeight: "bold" }}>Time</TableCell>
                        {DAYS.map((d) => (
                          <TableCell key={d} sx={{ color: "white", fontWeight: "bold", textAlign: "center" }}>{d}</TableCell>
                        ))}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {TIME_SLOTS.map((slot) => (
                        <TableRow key={slot.start}>
                          <TableCell sx={{ fontWeight: "bold", bgcolor: "#f5f5f5" }}>
                            {slot.start} - {slot.end}
                          </TableCell>
                          {DAYS.map((day) => {
                            const entry = grid[day][slot.start];
                            return (
                              <TableCell
                                key={day}
                                sx={{
                                  bgcolor: entry?.session_type === "lab" ? "#fff3cd" : "#e3f2fd",
                                  textAlign: "center",
                                  verticalAlign: "top",
                                  p: 1,
                                }}
                              >
                                {entry ? (
                                  <Box>
                                    <Typography variant="subtitle2" sx={{ fontWeight: "bold" }}>{entry.courses?.name}</Typography>
                                    <Typography variant="caption" display="block">{entry.courses?.code}</Typography>
                                    <Chip label={`Room ${entry.room}`} size="small" sx={{ mt: 0.5 }} />
                                  </Box>
                                ) : null}
                              </TableCell>
                            );
                          })}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </Paper>
              )}
            </>
          )}
        </>
      )}
    </Box>
  );
}
