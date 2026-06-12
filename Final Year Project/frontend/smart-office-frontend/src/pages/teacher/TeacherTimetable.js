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
  Chip,
} from "@mui/material";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../supabaseClient";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const TIME_SLOTS = [
  { start: "09:00", end: "09:55", label: "Period 1" },
  { start: "09:55", end: "10:50", label: "Period 2" },
  { start: "10:50", end: "11:10", label: "Break", isBreak: true },
  { start: "11:10", end: "12:05", label: "Period 3" },
  { start: "12:05", end: "13:00", label: "Lunch", isBreak: true },
  { start: "13:00", end: "13:55", label: "Period 4" },
  { start: "13:55", end: "14:50", label: "Period 5" },
  { start: "14:50", end: "15:40", label: "Period 6" },
  { start: "15:40", end: "16:30", label: "Period 7" },
];

export default function TeacherTimetable() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [teacherName, setTeacherName] = useState("");
  const [timetable, setTimetable] = useState([]);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setErrorMsg("");

      try {
        // Get current user
        const { data: { user }, error: userError } = await supabase.auth.getUser();
        if (userError || !user) {
          navigate("/");
          return;
        }

        // Get teacher record
        const { data: userRow } = await supabase
          .from("users")
          .select("id")
          .eq("auth_id", user.id)
          .maybeSingle();

        const resolveTeacherRow = async (user, userRow) => {
          let teacherRow = null;

          const { data: teacherByAuthId } = await supabase
            .from("teachers")
            .select("id, name")
            .eq("user_id", user.id)
            .maybeSingle();
          teacherRow = teacherByAuthId;

          if (!teacherRow && userRow?.id) {
            const { data: teacherByUserId } = await supabase
              .from("teachers")
              .select("id, name")
              .eq("user_id", userRow.id)
              .maybeSingle();
            teacherRow = teacherByUserId;
          }

          if (!teacherRow) {
            const { data: teacherByLegacyId } = await supabase
              .from("teachers")
              .select("id, name")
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
              .select("id, name")
              .eq("user_id", user.id)
              .maybeSingle();
            teacherRow = teacherByAuthIdAfterLink || teacherRow;
          }

          return teacherRow;
        };

        const teacherRow = await resolveTeacherRow(user, userRow);

        if (!teacherRow) {
          setErrorMsg("Teacher record not found");
          setLoading(false);
          return;
        }

        setTeacherName(teacherRow.name || "Teacher");

        // Fetch timetable for this teacher
        const { data: ttData, error: ttError } = await supabase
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
            course_id,
            courses (id, name, code)
          `
          )
          .eq("teacher_id", teacherRow.id)
          .order("day")
          .order("start_time");

        if (ttError) {
          console.error("Timetable load error:", ttError);
          setErrorMsg(`Failed to load timetable: ${ttError.message}`);
        } else {
          console.log("Teacher timetable loaded:", ttData);
          const normalized = (ttData || []).map((entry) => ({
            ...entry,
            courses: Array.isArray(entry.courses) ? entry.courses[0] : entry.courses,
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

    // Subscribe to realtime changes
    const channel = supabase
      .channel("public:timetable")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "timetable" },
        () => {
          console.log("Timetable updated, reloading...");
          load();
        }
      )
      .subscribe();

    return () => {
      if (channel) supabase.removeChannel(channel);
    };
  }, [navigate]);

  // Build grid
  const grid = {};
  DAYS.forEach((d) => {
    grid[d] = {};
    TIME_SLOTS.forEach((s) => (grid[d][s.start] = null));
  });
  const normalizeTime = (t) => (t && t.length >= 5 ? t.substring(0,5) : t);
  timetable.forEach((entry) => {
    const start = normalizeTime(entry.start_time);
    if (grid[entry.day] && start in grid[entry.day]) {
      grid[entry.day][start] = entry;
    }
  });

  return (
    <Box sx={{ p: 3 }}>
      <Button onClick={() => navigate("/teacher")} sx={{ mb: 2 }}>
        ← Back
      </Button>

      <Typography variant="h4" mb={1}>
        My Timetable
      </Typography>

      <Typography variant="body2" color="text.secondary" mb={2}>
        {teacherName}
      </Typography>

      {loading ? (
        <Box display="flex" justifyContent="center" p={4}>
          <CircularProgress />
        </Box>
      ) : errorMsg ? (
        <Alert severity="warning">{errorMsg}</Alert>
      ) : timetable.length === 0 ? (
        <Alert severity="info">No timetable assigned yet.</Alert>
      ) : (
        <Paper sx={{ mt: 2, overflowX: "auto" }}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Time</TableCell>
                {DAYS.map((d) => (
                  <TableCell key={d}>{d}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {TIME_SLOTS.map((slot) => (
                <TableRow key={slot.start}>
                  <TableCell sx={{ fontWeight: "bold" }}>
                    {slot.start} - {slot.end}
                  </TableCell>
                  {DAYS.map((day) => {
                    const entry = grid[day][slot.start];
                    return (
                      <TableCell key={day}>
                        {entry && (
                          <Box sx={{ p: 1, bgcolor: "#e3f2fd", borderRadius: 1 }}>
                              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <Typography variant="subtitle2" sx={{ fontWeight: "bold" }}>
                                  {entry.courses?.name || "Course"}
                                </Typography>
                                <Chip label={entry.session_type === 'lab' ? 'LAB' : 'CLASS'} size="small" color={entry.session_type === 'lab' ? 'warning' : 'success'} />
                              </Box>
                            <Typography variant="caption">
                              Code: {entry.courses?.code}
                            </Typography>
                            <br />
                            <Typography variant="caption">
                              Year {entry.year}, Sem {entry.semester}, Sec {entry.section}
                            </Typography>
                            <br />
                            <Typography variant="caption" sx={{ color: "green" }}>
                              📍 {entry.room}
                            </Typography>
                          </Box>
                        )}
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Paper>
      )}
    </Box>
  );
}
