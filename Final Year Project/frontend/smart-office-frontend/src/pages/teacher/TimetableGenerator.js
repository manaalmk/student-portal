import React, { useEffect, useState, useRef, useCallback } from "react";
import {
  Box,
  Typography,
  Paper,
  Button,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Alert,
  Snackbar,
  CircularProgress,
  Checkbox,
} from "@mui/material";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../supabaseClient";

/* ==========================
   CONSTANTS
========================== */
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

// Teaching slots only (excluding breaks and lunch)
const TEACHING_SLOTS = TIME_SLOTS.filter(slot => !slot.isBreak);

const TimetableGenerator = () => {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [courses, setCourses] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [timetable, setTimetable] = useState([]);
  const [selectedCourses, setSelectedCourses] = useState([]);

  const [filters] = useState({
    year: 4,
    semester: 8,
    section: "A",
  });

  const [openGenerator, setOpenGenerator] = useState(false);
  const [uploadFile, setUploadFile] = useState(null);
  const [loading, setLoading] = useState(false);

  const [openAvailability, setOpenAvailability] = useState(false);
  const [availabilityTeacherId, setAvailabilityTeacherId] = useState("");
  const [teacherGrids, setTeacherGrids] = useState({}); // Store each teacher's grid separately
  const [availabilityGrid, setAvailabilityGrid] = useState(() => {
    const g = {};
    DAYS.forEach((d) => {
      g[d] = {};
      TIME_SLOTS.forEach((s) => (g[d][s.start] = true)); // default: available
    });
    return g;
  });

  const [snackbar, setSnackbar] = useState({
    open: false,
    message: "",
    severity: "info",
  });

  // Define fetch functions first
  const fetchTimetable = async ({ year, semester, section }) => {
    const { data, error } = await supabase
      .from("timetable")
      .select(
        `
        *,
        courses (name),
        teachers (name)
      `
      )
      .eq("year", year)
      .eq("semester", semester)
      .eq("section", section)
      .order("day")
      .order("start_time");

    console.log("Teacher fetchTimetable raw:", { year, semester, section, data, error });
    if (!error) setTimetable(data || []);
  };

  const fetchInitialData = useCallback(async () => {
    try {
      console.log("Fetching initial data...");
      const { data: courseData, error: courseError } = await supabase.from("courses").select("*");
      console.log("Courses loaded:", courseData?.length || 0, courseData);
      
      const { data: teacherData, error: teacherError } = await supabase.from("teachers").select("*");
      console.log("Teachers loaded:", teacherData?.length || 0, teacherData);

      setCourses(courseData || []);
      setTeachers(teacherData || []);
      
      if (courseError) console.error("Course error:", courseError);
      if (teacherError) console.error("Teacher error:", teacherError);
      
      // Load existing timetable for current filters
      await fetchTimetable(filters);
    } catch (err) {
      console.error("Fetch initial data error:", err);
      setSnackbar({ open: true, message: `Error loading data: ${err.message}`, severity: "error" });
    }
  }, [filters]);

  /* ==========================
     INITIAL LOAD
  ========================== */
  useEffect(() => {
    fetchInitialData();
  }, [fetchInitialData]);

  /* ==========================
     FETCH DATA
  ========================== */

  /* ==========================
     GENERATE TIMETABLE
  ========================== */
  const generateTimetable = async () => {
    if (selectedCourses.length === 0) {
      setSnackbar({
        open: true,
        message: "Please select at least one course",
        severity: "warning",
      });
      return;
    }

    setLoading(true);

    try {
      // Call backend API to generate timetable
      // Using direct URL as fallback if proxy isn't working
      const apiUrl = process.env.REACT_APP_API_URL || "http://localhost:5000";
      const response = await fetch(`${apiUrl}/api/generate-timetable`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          year: filters.year,
          semester: filters.semester,
          section: filters.section,
          courses: selectedCourses,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        // Enhanced error handling with more specific messages
        let errorMessage = result.error || "Failed to generate timetable";
        
        if (result.hint) {
          errorMessage += `\n\n${result.hint}`;
        }
        
        if (result.course_details) {
          errorMessage += `\n\nCourses without teachers: ${result.course_details}`;
        }
        
        throw new Error(errorMessage);
      }

      setLoading(false);
      setOpenGenerator(false);
      setSelectedCourses([]);
      await fetchTimetable(filters);

      setSnackbar({
        open: true,
        message: result.message || "Timetable generated successfully!",
        severity: "success",
      });
    } catch (err) {
      console.error("Timetable generation error:", err);
      setLoading(false);
      setSnackbar({
        open: true,
        message: err.message,
        severity: "error",
      });
    }
  };

  /* ==========================
     TEACHER AVAILABILITY
  ========================== */
  const blankAvailabilityGrid = () => {
    const g = {};
    DAYS.forEach((d) => {
      g[d] = {};
      TEACHING_SLOTS.forEach((s) => (g[d][s.start] = true)); // Only teaching slots
    });
    return g;
  };

  const openAvailabilityDialog = async () => {
    setOpenAvailability(true);
    // If a teacher is selected and their grid is already loaded, use it
    if (availabilityTeacherId && teacherGrids[availabilityTeacherId]) {
      console.log("Using cached grid for teacher:", availabilityTeacherId);
      setAvailabilityGrid(teacherGrids[availabilityTeacherId]);
    }
  };

  const loadAvailability = async (teacherId) => {
    if (!teacherId) return;
    console.log("Loading availability for teacher:", teacherId);
    // Ensure user is authenticated (RLS may require authenticated for writes/reads)
    const { data: authData } = await supabase.auth.getUser();
    if (!authData?.user) {
      setSnackbar({ open: true, message: "Please log in to view availability", severity: "warning" });
      return;
    }

    const { data, error } = await supabase
      .from("teacher_availability")
      .select("day,start_time,is_available")
      .eq("teacher_id", teacherId);

    if (error) {
      console.error("Load availability error:", error);
      setSnackbar({ open: true, message: `Failed to load availability: ${error.message || error.details || 'Unknown'}`, severity: "error" });
      return;
    }

    console.log("Loaded availability records:", data);
    const g = blankAvailabilityGrid();
    (data || []).forEach((r) => {
      console.log(`Setting ${r.day} ${r.start_time} to ${r.is_available}`);
      if (g[r.day] && Object.prototype.hasOwnProperty.call(g[r.day], r.start_time)) {
        g[r.day][r.start_time] = !!r.is_available;
      }
    });
    console.log("Final availability grid:", g);
    // Cache this teacher's grid
    setTeacherGrids(prev => ({
      ...prev,
      [teacherId]: g
    }));
    setAvailabilityGrid(g);
  };

  const saveAvailability = async () => {
    if (!availabilityTeacherId) {
      setSnackbar({
        open: true,
        message: "Select a teacher first",
        severity: "warning",
      });
      return;
    }
    // require authentication (RLS policies allow only authenticated inserts/deletes)
    const { data: authData } = await supabase.auth.getUser();
    if (!authData?.user) {
      setSnackbar({ open: true, message: "Please log in to save availability", severity: "warning" });
      return;
    }

    setLoading(true);
    try {
      // First delete existing records for this teacher to ensure clean save
      await supabase
        .from("teacher_availability")
        .delete()
        .eq("teacher_id", availabilityTeacherId);

      const rows = [];
      DAYS.forEach((day) => {
        TEACHING_SLOTS.forEach((slot) => { // Only teaching slots
          rows.push({
            teacher_id: availabilityTeacherId,
            day,
            start_time: slot.start,
            end_time: slot.end,
            is_available: !!availabilityGrid[day][slot.start],
          });
        });
      });

      // Insert fresh records
      const { error, data } = await supabase
        .from("teacher_availability")
        .insert(rows)
        .select();

      setLoading(false);

      if (error) {
        console.error("Availability save error:", error);
        setSnackbar({ open: true, message: `Failed to save availability: ${error.message || error.details || "Unknown error"}`, severity: "error" });
      } else {
        console.log("Availability saved successfully:", data);
        console.log("Rows saved for teacher:", availabilityTeacherId, data);
        setSnackbar({ open: true, message: "Availability saved successfully", severity: "success" });
        // Cache this teacher's current grid
        setTeacherGrids(prev => ({
          ...prev,
          [availabilityTeacherId]: availabilityGrid
        }));
        // Refresh timetable view to show updated availability
        await fetchTimetable(filters);
        // IMPORTANT: Do NOT reset teacher ID - keep it so user can close and reopen without losing state
        setOpenAvailability(false);
      }
    } catch (err) {
      setLoading(false);
      console.error("Unexpected error:", err);
      setSnackbar({ open: true, message: `Error: ${err.message || "Failed to save availability"}`, severity: "error" });
    }
  };

  /* ==========================
     CSV UPLOAD
  ========================== */
  const uploadCSV = async () => {
    if (!uploadFile) return;

    setLoading(true);
    const text = await uploadFile.text();
    const lines = text.split("\n").slice(1);

    const rows = lines
      .map((line) => {
        const [day, start, end, course_code, teacher_name, room] =
          line.split(",");

        const course = courses.find((c) => c.code === course_code);
        const teacher = teachers.find((t) => t.name === teacher_name);

        if (!course || !teacher) return null;

        return {
          day,
          start_time: start,
          end_time: end,
          course_id: course.id,
          teacher_id: teacher.id,
          room,
          year: filters.year,
          semester: filters.semester,
          section: filters.section,
        };
      })
      .filter(Boolean);

    await supabase.from("timetable").insert(rows);
    setUploadFile(null);
    await fetchTimetable(filters);

    setLoading(false);
    setSnackbar({
      open: true,
      message: "Timetable uploaded successfully",
      severity: "success",
    });
  };

  /* ==========================
     GRID MAPPING
  ========================== */
  const grid = {};
  DAYS.forEach((d) => {
    grid[d] = {};
    TIME_SLOTS.forEach((s) => (grid[d][s.start] = null));
  });

  timetable.forEach((entry) => {
    if (grid[entry.day]) {
      grid[entry.day][entry.start_time] = entry;
    }
  });

  /* ==========================
     UI
  ========================== */
  return (
    <Box sx={{ p: 3 }}>
      <Button onClick={() => navigate("/teacher")} sx={{ mb: 2 }}>
        ← Back
      </Button>

      <Typography variant="h4" mb={2}>
        Timetable Management
      </Typography>

      <Alert severity="info" sx={{ mb: 3 }}>
        <Typography variant="body2" fontWeight="600" mb={1}>
          Timetable Constraints:
        </Typography>
        <Typography variant="body2" component="div">
          • <strong>Saturday:</strong> Holiday - No classes scheduled<br />
          • <strong>Break:</strong> 10:50 AM - 11:10 AM (20 minutes)<br />
          • <strong>Lunch:</strong> 12:05 PM - 1:00 PM (55 minutes)<br />
          • Classes will only be scheduled during teaching periods (7 periods per day)
        </Typography>
      </Alert>

      <Box display="flex" gap={2} mb={3}>
        <Button variant="contained" onClick={() => setOpenGenerator(true)}>
          Generate New Timetable
        </Button>

        <Button 
          variant="contained" 
          color="secondary"
          onClick={() => navigate("/teacher/course-assignments")}
        >
          Manage Course Assignments
        </Button>

        <Button variant="outlined" onClick={openAvailabilityDialog}>
          Set Teacher Availability
        </Button>

        <Button variant="outlined" onClick={() => fileInputRef.current.click()}>
          Upload Timetable (CSV)
        </Button>

        <input
          type="file"
          ref={fileInputRef}
          hidden
          accept=".csv"
          onChange={(e) => setUploadFile(e.target.files[0])}
        />
      </Box>

      {uploadFile && (
        <Button variant="contained" onClick={uploadCSV}>
          Confirm Upload
        </Button>
      )}

      {/* ===== TABLE ===== */}
      <Paper sx={{ mt: 3 }}>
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
              <TableRow 
                key={slot.start}
                sx={{
                  bgcolor: slot.isBreak ? '#fff3e0' : 'inherit',
                }}
              >
                <TableCell sx={{ fontWeight: slot.isBreak ? 700 : 400 }}>
                  {slot.start} - {slot.end}
                  {slot.isBreak && (
                    <Typography variant="caption" display="block" color="warning.main">
                      {slot.label}
                    </Typography>
                  )}
                </TableCell>

                {DAYS.map((day) => {
                  if (slot.isBreak) {
                    return (
                      <TableCell 
                        key={day} 
                        align="center"
                        sx={{ 
                          bgcolor: '#fff3e0',
                          fontStyle: 'italic',
                          color: 'text.secondary',
                        }}
                      >
                        {slot.label}
                      </TableCell>
                    );
                  }
                  
                  const entry = grid[day][slot.start];
                  return (
                    <TableCell key={day}>
                      {entry && (
                        <>
                          <b>{entry.courses?.name}</b>
                          <br />
                          <small>{entry.teachers?.name}</small>
                          <br />
                          <small>{entry.room}</small>
                        </>
                      )}
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
            
            {/* Saturday Row */}
            <TableRow sx={{ bgcolor: '#e3f2fd' }}>
              <TableCell sx={{ fontWeight: 700 }}>
                Saturday
                <Typography variant="caption" display="block" color="info.main">
                  Holiday
                </Typography>
              </TableCell>
              {DAYS.map((day) => (
                <TableCell 
                  key={day} 
                  align="center"
                  sx={{ 
                    bgcolor: '#e3f2fd',
                    fontStyle: 'italic',
                    color: 'text.secondary',
                  }}
                >
                  No Classes
                </TableCell>
              ))}
            </TableRow>
          </TableBody>
        </Table>
      </Paper>

      {/* ===== GENERATOR DIALOG ===== */}
      <Dialog open={openGenerator} onClose={() => setOpenGenerator(false)} fullWidth>
        <DialogTitle>Select Courses</DialogTitle>
        <DialogContent>
          {courses.length === 0 && (
            <Alert severity="warning">No courses found in database</Alert>
          )}

          {courses.map((course) => (
            <Button
              key={course.id}
              fullWidth
              sx={{ my: 1 }}
              variant={
                selectedCourses.includes(course.id)
                  ? "contained"
                  : "outlined"
              }
              onClick={() =>
                setSelectedCourses((prev) =>
                  prev.includes(course.id)
                    ? prev.filter((id) => id !== course.id)
                    : [...prev, course.id]
                )
              }
            >
              {course.name} ({course.code})
            </Button>
          ))}
        </DialogContent>

        <DialogActions>
          <Button onClick={() => setOpenGenerator(false)}>Cancel</Button>
          <Button onClick={generateTimetable} disabled={loading}>
            {loading ? <CircularProgress size={20} /> : "Generate"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* ===== AVAILABILITY DIALOG ===== */}
      <Dialog
        open={openAvailability}
        onClose={() => {
          // Keep teacher selected and grid cached - don't reset
          setOpenAvailability(false);
        }}
        fullWidth
        maxWidth="md"
      >
        <DialogTitle>Teacher Availability</DialogTitle>
        <DialogContent>
          <FormControl fullWidth sx={{ mt: 1, mb: 2 }}>
            <InputLabel>Select Teacher</InputLabel>
            <Select
              value={availabilityTeacherId}
              label="Select Teacher"
              onChange={async (e) => {
                const teacherId = e.target.value;
                console.log("Teacher selected from dropdown:", teacherId);
                setAvailabilityTeacherId(teacherId);
                // If we have cached data for this teacher, use it directly
                if (teacherId && teacherGrids[teacherId]) {
                  console.log("Using cached grid for teacher:", teacherId);
                  setAvailabilityGrid(teacherGrids[teacherId]);
                } else if (teacherId) {
                  // Otherwise load from database
                  await loadAvailability(teacherId);
                }
              }}
            >
              {teachers.map((t) => (
                <MenuItem key={t.id} value={t.id}>
                  {t.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <Paper variant="outlined" sx={{ overflowX: "auto" }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Time</TableCell>
                  {DAYS.map((d) => (
                    <TableCell key={d} align="center">
                      {d}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {TEACHING_SLOTS.map((slot) => (
                  <TableRow key={slot.start}>
                    <TableCell>
                      {slot.start} - {slot.end}
                      <Typography variant="caption" display="block" color="text.secondary">
                        {slot.label}
                      </Typography>
                    </TableCell>
                    {DAYS.map((day) => (
                      <TableCell key={day} align="center">
                        <Checkbox
                          checked={!!availabilityGrid?.[day]?.[slot.start]}
                          onChange={(e) =>
                            setAvailabilityGrid((prev) => ({
                              ...prev,
                              [day]: {
                                ...prev[day],
                                [slot.start]: e.target.checked,
                              },
                            }))
                          }
                          disabled={!availabilityTeacherId}
                        />
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Paper>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            Checked = available. Unchecked = not available.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenAvailability(false)}>Cancel</Button>
          <Button onClick={saveAvailability} disabled={loading}>
            Save
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
      >
        <Alert severity={snackbar.severity}>{snackbar.message}</Alert>
      </Snackbar>
    </Box>
  );
};

export default TimetableGenerator;