import React, { useEffect, useState } from "react";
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
  Chip,
  IconButton,
  Tooltip,
  Card,
  CardContent,
  Grid,
} from "@mui/material";
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  Star as StarIcon,
  StarBorder as StarBorderIcon,
  Warning as WarningIcon,
  CheckCircle as CheckCircleIcon,
} from "@mui/icons-material";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../supabaseClient";

const CourseTeacherAssignment = () => {
  const navigate = useNavigate();

  const [courses, setCourses] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(false);

  const [openDialog, setOpenDialog] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState("");
  const [selectedTeacher, setSelectedTeacher] = useState("");
  const [isPrimary, setIsPrimary] = useState(true);

  const [snackbar, setSnackbar] = useState({
    open: false,
    message: "",
    severity: "info",
  });

  // Fetch data
  const fetchData = async () => {
    setLoading(true);
    try {
      // Use backend API instead of direct Supabase calls to bypass RLS
      const apiUrl = process.env.REACT_APP_API_URL || "http://localhost:5000";
      
      // Fetch courses
      const coursesResponse = await fetch(`${apiUrl}/api/courses`);
      const coursesResult = await coursesResponse.json();
      if (!coursesResult.success) throw new Error(coursesResult.error);
      setCourses(coursesResult.data || []);

      // Fetch teachers
      const teachersResponse = await fetch(`${apiUrl}/api/teachers`);
      const teachersResult = await teachersResponse.json();
      if (!teachersResult.success) throw new Error(teachersResult.error);
      setTeachers(teachersResult.data || []);

      // Fetch course-teacher assignments
      const assignmentsResponse = await fetch(`${apiUrl}/api/course-teachers`);
      const assignmentsResult = await assignmentsResponse.json();
      if (!assignmentsResult.success) throw new Error(assignmentsResult.error);
      
      // Flatten assignment data
      const flattenedAssignments = (assignmentsResult.data || []).map(a => ({
        id: a.id,
        course_id: a.course_id,
        teacher_id: a.teacher_id,
        is_primary: a.is_primary,
        course_code: a.courses?.code,
        course_name: a.courses?.name,
        course_department: a.courses?.department,
        teacher_name: a.teachers?.name || "Unknown",
        teacher_employee_id: a.teachers?.employee_id
      }));
      setAssignments(flattenedAssignments);

    } catch (err) {
      console.error("Fetch error:", err);
      setSnackbar({
        open: true,
        message: `Error loading data: ${err.message}`,
        severity: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Add assignment
  const handleAddAssignment = async () => {
    if (!selectedCourse || !selectedTeacher) {
      setSnackbar({
        open: true,
        message: "Please select both course and teacher",
        severity: "warning",
      });
      return;
    }

    setLoading(true);
    try {
      const apiUrl = process.env.REACT_APP_API_URL || "http://localhost:5000";
      
      const response = await fetch(`${apiUrl}/api/course-teachers`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          course_id: selectedCourse,
          teacher_id: selectedTeacher,
          is_primary: isPrimary,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Failed to assign teacher");
      }

      setSnackbar({
        open: true,
        message: result.message || "Teacher assigned successfully",
        severity: "success",
      });

      setOpenDialog(false);
      setSelectedCourse("");
      setSelectedTeacher("");
      setIsPrimary(true);
      await fetchData();
    } catch (err) {
      console.error("Add assignment error:", err);
      setSnackbar({
        open: true,
        message: `Error: ${err.message}`,
        severity: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  // Delete assignment
  const handleDeleteAssignment = async (assignmentId) => {
    if (!window.confirm("Are you sure you want to remove this assignment?")) {
      return;
    }

    setLoading(true);
    try {
      const apiUrl = process.env.REACT_APP_API_URL || "http://localhost:5000";
      
      const response = await fetch(`${apiUrl}/api/course-teachers/${assignmentId}`, {
        method: "DELETE",
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Failed to delete assignment");
      }

      setSnackbar({
        open: true,
        message: result.message || "Assignment removed successfully",
        severity: "success",
      });

      await fetchData();
    } catch (err) {
      console.error("Delete error:", err);
      setSnackbar({
        open: true,
        message: `Error: ${err.message}`,
        severity: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  // Toggle primary status
  const handleTogglePrimary = async (assignment) => {
    setLoading(true);
    try {
      const apiUrl = process.env.REACT_APP_API_URL || "http://localhost:5000";
      
      const response = await fetch(`${apiUrl}/api/course-teachers/${assignment.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          is_primary: !assignment.is_primary,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Failed to update assignment");
      }

      setSnackbar({
        open: true,
        message: result.message || "Primary status updated",
        severity: "success",
      });

      await fetchData();
    } catch (err) {
      console.error("Toggle primary error:", err);
      setSnackbar({
        open: true,
        message: `Error: ${err.message}`,
        severity: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  // Group assignments by course
  const assignmentsByCourse = {};
  assignments.forEach(a => {
    if (!assignmentsByCourse[a.course_id]) {
      assignmentsByCourse[a.course_id] = {
        course_code: a.course_code,
        course_name: a.course_name,
        course_department: a.course_department,
        teachers: []
      };
    }
    assignmentsByCourse[a.course_id].teachers.push(a);
  });

  // Find courses without teachers
  const coursesWithoutTeachers = courses.filter(
    c => !assignmentsByCourse[c.id]
  );

  return (
    <Box sx={{ p: 3 }}>
      <Button onClick={() => navigate("/teacher/timetable-generator")} sx={{ mb: 2 }}>
        ← Back to Timetable Generator
      </Button>

      <Typography variant="h4" mb={2}>
        Course-Teacher Assignments
      </Typography>

      <Typography variant="body2" color="text.secondary" mb={3}>
        Assign teachers to courses before generating timetables. Each course must have at least one teacher assigned.
        The primary teacher will be preferred during timetable generation.
      </Typography>

      {/* Summary Cards */}
      <Grid container spacing={2} mb={3}>
        <Grid item xs={12} md={4}>
          <Card>
            <CardContent>
              <Typography variant="h6" color="primary">
                {courses.length}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Total Courses
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} md={4}>
          <Card>
            <CardContent>
              <Typography variant="h6" color="success.main">
                {Object.keys(assignmentsByCourse).length}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Courses with Teachers
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} md={4}>
          <Card>
            <CardContent>
              <Typography variant="h6" color="error.main">
                {coursesWithoutTeachers.length}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Courses Without Teachers
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Warning for courses without teachers */}
      {coursesWithoutTeachers.length > 0 && (
        <Alert severity="warning" sx={{ mb: 3 }} icon={<WarningIcon />}>
          <Typography variant="body2" fontWeight="600" mb={1}>
            {coursesWithoutTeachers.length} course(s) don't have assigned teachers:
          </Typography>
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
            {coursesWithoutTeachers.slice(0, 5).map(c => (
              <Chip key={c.id} label={`${c.code} - ${c.name}`} size="small" />
            ))}
            {coursesWithoutTeachers.length > 5 && (
              <Chip label={`+${coursesWithoutTeachers.length - 5} more`} size="small" />
            )}
          </Box>
        </Alert>
      )}

      <Button
        variant="contained"
        startIcon={<AddIcon />}
        onClick={() => setOpenDialog(true)}
        sx={{ mb: 3 }}
      >
        Assign Teacher to Course
      </Button>

      {/* Assignments Table */}
      <Paper>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Course Code</TableCell>
              <TableCell>Course Name</TableCell>
              <TableCell>Department</TableCell>
              <TableCell>Assigned Teachers</TableCell>
              <TableCell align="center">Status</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {loading && courses.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} align="center">
                  <CircularProgress size={24} />
                </TableCell>
              </TableRow>
            ) : courses.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} align="center">
                  No courses found
                </TableCell>
              </TableRow>
            ) : (
              courses.map(course => {
                const courseAssignments = assignmentsByCourse[course.id];
                const hasTeachers = !!courseAssignments;
                const primaryTeacher = courseAssignments?.teachers.find(t => t.is_primary);

                return (
                  <TableRow key={course.id}>
                    <TableCell>
                      <Typography variant="body2" fontWeight="600">
                        {course.code}
                      </Typography>
                    </TableCell>
                    <TableCell>{course.name}</TableCell>
                    <TableCell>{course.department || "-"}</TableCell>
                    <TableCell>
                      {hasTeachers ? (
                        <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
                          {courseAssignments.teachers.map(teacher => (
                            <Box
                              key={teacher.id}
                              sx={{
                                display: "flex",
                                alignItems: "center",
                                gap: 1,
                              }}
                            >
                              <Tooltip title={teacher.is_primary ? "Primary Teacher" : "Backup Teacher"}>
                                <IconButton
                                  size="small"
                                  onClick={() => handleTogglePrimary(teacher)}
                                  disabled={loading}
                                >
                                  {teacher.is_primary ? (
                                    <StarIcon fontSize="small" color="primary" />
                                  ) : (
                                    <StarBorderIcon fontSize="small" />
                                  )}
                                </IconButton>
                              </Tooltip>
                              <Typography variant="body2">
                                {teacher.teacher_name}
                                {teacher.is_primary && (
                                  <Chip
                                    label="Primary"
                                    size="small"
                                    color="primary"
                                    sx={{ ml: 1, height: 20 }}
                                  />
                                )}
                              </Typography>
                              <IconButton
                                size="small"
                                color="error"
                                onClick={() => handleDeleteAssignment(teacher.id)}
                                disabled={loading}
                              >
                                <DeleteIcon fontSize="small" />
                              </IconButton>
                            </Box>
                          ))}
                        </Box>
                      ) : (
                        <Typography variant="body2" color="text.secondary" fontStyle="italic">
                          No teachers assigned
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell align="center">
                      {hasTeachers ? (
                        <Chip
                          icon={<CheckCircleIcon />}
                          label="Ready"
                          color="success"
                          size="small"
                        />
                      ) : (
                        <Chip
                          icon={<WarningIcon />}
                          label="Not Ready"
                          color="error"
                          size="small"
                        />
                      )}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </Paper>

      {/* Add Assignment Dialog */}
      <Dialog open={openDialog} onClose={() => setOpenDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Assign Teacher to Course</DialogTitle>
        <DialogContent>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2, mt: 2 }}>
            <FormControl fullWidth>
              <InputLabel>Select Course</InputLabel>
              <Select
                value={selectedCourse}
                label="Select Course"
                onChange={(e) => setSelectedCourse(e.target.value)}
              >
                {courses.map(course => (
                  <MenuItem key={course.id} value={course.id}>
                    {course.code} - {course.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <FormControl fullWidth>
              <InputLabel>Select Teacher</InputLabel>
              <Select
                value={selectedTeacher}
                label="Select Teacher"
                onChange={(e) => setSelectedTeacher(e.target.value)}
              >
                {teachers.map(teacher => (
                  <MenuItem key={teacher.id} value={teacher.id}>
                    {teacher.name} ({teacher.employee_id})
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <FormControl fullWidth>
              <InputLabel>Teacher Type</InputLabel>
              <Select
                value={isPrimary}
                label="Teacher Type"
                onChange={(e) => setIsPrimary(e.target.value)}
              >
                <MenuItem value={true}>Primary Teacher (Preferred)</MenuItem>
                <MenuItem value={false}>Backup Teacher</MenuItem>
              </Select>
            </FormControl>

            <Alert severity="info">
              <Typography variant="body2">
                <strong>Primary Teacher:</strong> Will be assigned to all sessions of this course during timetable generation.
                <br />
                <strong>Backup Teacher:</strong> Will be used only if the primary teacher is unavailable.
              </Typography>
            </Alert>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenDialog(false)}>Cancel</Button>
          <Button
            onClick={handleAddAssignment}
            variant="contained"
            disabled={loading || !selectedCourse || !selectedTeacher}
          >
            {loading ? <CircularProgress size={20} /> : "Assign"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Snackbar */}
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

export default CourseTeacherAssignment;
