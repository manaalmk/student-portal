import React, { useState, useEffect, useCallback } from "react";
import {
  Box,
  Typography,
  Paper,
  Button,
  Card,
  CardContent,
  Grid,
  CircularProgress,
  Chip,
  Alert,
} from "@mui/material";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../supabaseClient";
import ClassIcon from "@mui/icons-material/Class";
import PeopleIcon from "@mui/icons-material/People";

const TeacherClasses = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [classes, setClasses] = useState([]);
  const [stats, setStats] = useState({
    totalClasses: 0,
    totalStudents: 0,
    activeClasses: 0,
  });
  const [errorMessage, setErrorMessage] = useState("");

  const resolveTeacherRow = async (user, userRow) => {
      let teacherRow = null;

      // Try auth UID first (preferred mapping)
      const { data: teacherByAuthId } = await supabase
        .from("teachers")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();
      teacherRow = teacherByAuthId;

      // Try legacy users.id mapping if needed
      if (!teacherRow && userRow?.id) {
        const { data: teacherByUserId } = await supabase
          .from("teachers")
          .select("id")
          .eq("user_id", userRow.id)
          .maybeSingle();
        teacherRow = teacherByUserId;
      }

      // Legacy fallback: teacher row may still use the auth UID as the teacher PK directly
      if (!teacherRow) {
        const { data: teacherByLegacyId } = await supabase
          .from("teachers")
          .select("id")
          .eq("id", user.id)
          .maybeSingle();
        teacherRow = teacherByLegacyId;
      }

      // Optionally auto-link teacher by email if still missing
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
          .select("id")
          .eq("user_id", user.id)
          .maybeSingle();
        teacherRow = teacherByAuthIdAfterLink || teacherRow;
      }

      return teacherRow;
    };

  const fetchClasses = useCallback(async () => {
    try {
      setErrorMessage("");
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate("/");
        return;
      }

      const { data: userRow } = await supabase
        .from("users")
        .select("id")
        .eq("auth_id", user.id)
        .maybeSingle();

      const teacherRow = await resolveTeacherRow(user, userRow);

      if (!teacherRow) {
        setErrorMessage("No linked teacher profile found for this user. Please ask your administrator to link your account to a teacher record.");
        setLoading(false);
        return;
      }

      // Fetch timetable entries for this teacher
      const { data: timetableData } = await supabase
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
            courses (
              id,
              name,
              code,
              department,
              credits
            )
          `)
          .eq("teacher_id", teacherRow.id)
          .order("day")
          .order("start_time");

        if (timetableData) {
          const normalizedTimetable = timetableData.map(entry => ({
            ...entry,
            courses: Array.isArray(entry.courses) ? entry.courses[0] : entry.courses,
          }));

          // Group by course to get unique classes
          const courseGroups = {};
          normalizedTimetable.forEach(entry => {
            const course = Array.isArray(entry.courses) ? entry.courses[0] : entry.courses;
            const courseId = course?.id;
            if (!courseId) return;

            if (!courseGroups[courseId]) {
              courseGroups[courseId] = {
                course,
                sessions: [],
                classInfo: `${entry.year}-${entry.semester}-${entry.section}`,
              };
            }
            courseGroups[courseId].sessions.push(entry);
          });

          // Fetch enrollment counts for each class
          const classesArrayWithCounts = await Promise.all(
            Object.values(courseGroups).map(async (classItem) => {
              const { count } = await supabase
                .from("enrollments")
                .select("*", { count: "exact", head: true })
                .eq("course_id", classItem.course.id);
              
              return {
                ...classItem,
                enrolledCount: count || 0
              };
            })
          );

          setClasses(classesArrayWithCounts);

          // Calculate stats
          const totalClasses = classesArrayWithCounts.length;
          let totalStudents = 0;
          let activeClasses = 0;

          for (const classItem of classesArrayWithCounts) {
            totalStudents += classItem.enrolledCount || 0;

            // Check if class is currently active
            const now = new Date();
            const currentDay = now.toLocaleDateString('en-US', { weekday: 'long' });
            const currentTime = now.toTimeString().slice(0, 8);

            const hasActiveSession = classItem.sessions.some(session => {
              return session.day === currentDay &&
                     currentTime >= session.start_time &&
                     currentTime <= session.end_time;
            });

            if (hasActiveSession) {
              activeClasses++;
            }
          }

          setStats({
            totalClasses,
            totalStudents,
            activeClasses,
          });
        }
        setLoading(false);
      } catch (error) {
      console.error("Error fetching classes:", error);
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    fetchClasses();
  }, [fetchClasses]);

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="80vh">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ p: 3, bgcolor: "#f5f5f5", minHeight: "100vh" }}>
      <Button variant="outlined" onClick={() => navigate("/teacher")} sx={{ mb: 2 }}>
        ← Back to Dashboard
      </Button>

      <Typography variant="h4" fontWeight="bold" mb={3}>
        🧑‍🏫 My Classes
      </Typography>

      {/* Stats Cards */}
      <Grid container spacing={2} mb={4}>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <Card>
            <CardContent sx={{ textAlign: "center" }}>
              <ClassIcon sx={{ fontSize: 40, color: "primary.main", mb: 1 }} />
              <Typography color="textSecondary" gutterBottom>
                Total Classes
              </Typography>
              <Typography variant="h4" sx={{ fontWeight: "bold", color: "#1976d2" }}>
                {stats.totalClasses}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <Card>
            <CardContent sx={{ textAlign: "center" }}>
              <PeopleIcon sx={{ fontSize: 40, color: "success.main", mb: 1 }} />
              <Typography color="textSecondary" gutterBottom>
                Total Students
              </Typography>
              <Typography variant="h4" sx={{ fontWeight: "bold", color: "#4caf50" }}>
                {stats.totalStudents}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <Card>
            <CardContent sx={{ textAlign: "center" }}>
              <Typography variant="h4" sx={{ color: "#ff9800", mb: 1 }}>📚</Typography>
              <Typography color="textSecondary" gutterBottom>
                Active Now
              </Typography>
              <Typography variant="h4" sx={{ fontWeight: "bold", color: "#ff9800" }}>
                {stats.activeClasses}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {errorMessage ? (
        <Alert severity="warning" sx={{ mb: 3 }}>
          {errorMessage}
        </Alert>
      ) : classes.length === 0 ? (
        <Paper sx={{ p: 4, textAlign: "center" }}>
          <Typography variant="h6" color="textSecondary">
            No classes assigned yet.
          </Typography>
          <Typography variant="body2" color="textSecondary" mt={1}>
            Contact your administrator to assign classes to your account.
          </Typography>
        </Paper>
      ) : (
        <Grid container spacing={3}>
          {classes.map((classItem) => {
            const { course, sessions, classInfo } = classItem;

            // Check if this class is currently active
            const now = new Date();
            const currentDay = now.toLocaleDateString('en-US', { weekday: 'long' });
            const currentTime = now.toTimeString().slice(0, 8);

            const isActive = sessions.some(session => {
              return session.day === currentDay &&
                     currentTime >= session.start_time &&
                     currentTime <= session.end_time;
            });

            // Get enrolled students count
            const enrolledStudents = classItem.enrolledCount || 0;

            return (
              <Grid item key={course.id} xs={12} md={6}>
                <Card sx={{
                  height: "100%",
                  border: isActive ? "2px solid #4caf50" : "1px solid #e0e0e0",
                  bgcolor: isActive ? "#f1f8e9" : "white"
                }}>
                  <CardContent>
                    <Box display="flex" justifyContent="space-between" alignItems="flex-start" mb={2}>
                      <Box>
                        <Typography variant="h6" fontWeight="bold">
                          {course.name}
                        </Typography>
                        <Typography variant="body2" color="textSecondary">
                          {course.code} • {course.credits} Credits
                        </Typography>
                      </Box>
                      {isActive && (
                        <Chip label="ACTIVE NOW" color="success" size="small" />
                      )}
                    </Box>

                    <Typography variant="body2" color="textSecondary" mb={2}>
                      Class: {classInfo} • {course.department}
                    </Typography>

                    <Box mb={2}>
                      <Typography variant="body2" fontWeight="bold" mb={1}>
                        Schedule ({sessions.length} sessions):
                      </Typography>
                      {sessions.slice(0, 3).map((session, idx) => (
                        <Box key={idx} display="flex" justifyContent="space-between" mb={0.5}>
                          <Typography variant="caption">
                            {session.day}: {session.start_time} - {session.end_time}
                          </Typography>
                          <Typography variant="caption" color="textSecondary">
                            Room {session.room}
                          </Typography>
                        </Box>
                      ))}
                      {sessions.length > 3 && (
                        <Typography variant="caption" color="textSecondary">
                          +{sessions.length - 3} more sessions
                        </Typography>
                      )}
                    </Box>

                    <Box display="flex" justifyContent="space-between" alignItems="center">
                      <Typography variant="body2">
                        <PeopleIcon sx={{ fontSize: 16, mr: 0.5, verticalAlign: "middle" }} />
                        {enrolledStudents} students enrolled
                      </Typography>
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={() => navigate(`/teacher/attendance?course=${course.id}&class=${classInfo}`)}
                      >
                        Take Attendance
                      </Button>
                    </Box>
                  </CardContent>
                </Card>
              </Grid>
            );
          })}
        </Grid>
      )}

      {stats.activeClasses > 0 && (
        <Alert severity="success" sx={{ mt: 3 }}>
          <Typography variant="body2">
            You have {stats.activeClasses} class(es) currently in session. Don't forget to mark attendance!
          </Typography>
        </Alert>
      )}
    </Box>
  );
};

export default TeacherClasses;