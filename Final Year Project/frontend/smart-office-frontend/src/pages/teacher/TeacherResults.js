import React, { useState, useEffect } from "react";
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
  Card,
  CardContent,
  Grid,
  CircularProgress,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Alert,
  IconButton,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
} from "@mui/material";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../supabaseClient";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import AssessmentIcon from "@mui/icons-material/Assessment";

const TeacherResults = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [results, setResults] = useState([]);
  const [courses, setCourses] = useState([]);
  const [students, setStudents] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingResult, setEditingResult] = useState(null);
  const [formData, setFormData] = useState({
    student_id: "",
    course_id: "",
    semester: "",
    internal_marks: "",
    external_marks: "",
    total_marks: "",
    grade: "",
  });

  useEffect(() => {
    fetchCourses();
    fetchStudents();
  }, []);

  useEffect(() => {
    if (selectedCourse) {
      fetchResults();
    }
  }, [selectedCourse]);

  const fetchCourses = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate("/");
        return;
      }

      // Get teacher record directly using auth user id
      let { data: teacherRow } = await supabase
        .from("teachers")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();

      // If teacher not found by user_id, try to auto-link by email
      if (!teacherRow) {
        console.log("Teacher not linked to user, attempting auto-link...");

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
          console.log("Teacher auto-linked successfully");

          // Try to get teacher record again after linking
          const { data: linkedTeacherRow } = await supabase
            .from("teachers")
            .select("id")
            .eq("user_id", user.id)
            .maybeSingle();

          if (linkedTeacherRow) {
            teacherRow = linkedTeacherRow;
          }
        }
      }

      if (!teacherRow) {
        alert("Teacher profile not found. Please contact administrator.");
        return;
      }

      const { data: timetableData } = await supabase
        .from("timetable")
        .select(`
          courses (
            id,
            name,
            code
          )
        `)
        .eq("teacher_id", teacherRow.id);

      if (timetableData) {
        const uniqueCourses = Array.from(
          new Map(
            timetableData
              .map(t => Array.isArray(t.courses) ? t.courses[0] : t.courses)
              .filter(course => course)
              .map(course => [course.id, course])
          ).values()
        );
        setCourses(uniqueCourses);
        if (uniqueCourses.length > 0) {
          setSelectedCourse(uniqueCourses[0].id);
        }
      }
    } catch (error) {
      console.error("Error fetching courses:", error);
    }
  };

  const fetchStudents = async () => {
    try {
      const { data: studentsData } = await supabase
        .from("students")
        .select("id, name, register_number")
        .order("name");

      if (studentsData) {
        setStudents(studentsData);
      }
    } catch (error) {
      console.error("Error fetching students:", error);
    }
  };

  const fetchResults = async () => {
    try {
      setLoading(true);
      const { data: resultsData } = await supabase
        .from("results")
        .select(`
          *,
          student_profiles (
            name,
            register_number
          ),
          courses (
            name,
            code,
            credits
          )
        `)
        .eq("course_id", selectedCourse)
        .order("created_at", { ascending: false });

      if (resultsData) {
        setResults(resultsData.map(item => ({
          ...item,
          courses: Array.isArray(item.courses) ? item.courses[0] : item.courses,
          student_profiles: Array.isArray(item.student_profiles) ? item.student_profiles[0] : item.student_profiles,
        })));
      }

      setLoading(false);
    } catch (error) {
      console.error("Error fetching results:", error);
      setLoading(false);
    }
  };

  const calculateGrade = (totalMarks) => {
    const marks = parseFloat(totalMarks);
    if (marks >= 90) return "S";
    if (marks >= 80) return "A+";
    if (marks >= 70) return "A";
    if (marks >= 60) return "B+";
    if (marks >= 55) return "B";
    if (marks >= 50) return "C";
    if (marks >= 45) return "P";
    return "F";
  };

  const handleCreateResult = () => {
    setEditingResult(null);
    setFormData({
      student_id: "",
      course_id: selectedCourse,
      semester: "",
      internal_marks: "",
      external_marks: "",
      total_marks: "",
      grade: "",
    });
    setDialogOpen(true);
  };

  const handleEditResult = (result) => {
    setEditingResult(result);
    setFormData({
      student_id: result.student_id,
      course_id: result.course_id,
      semester: result.semester,
      internal_marks: result.internal_marks || "",
      external_marks: result.external_marks || "",
      total_marks: result.total_marks || "",
      grade: result.grade || "",
    });
    setDialogOpen(true);
  };

  const handleMarksChange = (field, value) => {
    const updatedData = { ...formData, [field]: value };

    // Auto-calculate total marks and grade
    if (field === "internal_marks" || field === "external_marks") {
      const internal = parseFloat(updatedData.internal_marks) || 0;
      const external = parseFloat(updatedData.external_marks) || 0;
      const total = internal + external;

      if (total > 0) {
        updatedData.total_marks = total.toString();
        updatedData.grade = calculateGrade(total);
      }
    }

    setFormData(updatedData);
  };

  const handleSaveResult = async () => {
    if (!formData.student_id || !formData.course_id || !formData.semester) {
      alert("Please fill all required fields");
      return;
    }

    try {
      const resultData = {
        student_id: formData.student_id,
        course_id: formData.course_id,
        semester: parseInt(formData.semester),
        internal_marks: formData.internal_marks ? parseFloat(formData.internal_marks) : null,
        external_marks: formData.external_marks ? parseFloat(formData.external_marks) : null,
        total_marks: formData.total_marks ? parseFloat(formData.total_marks) : null,
        grade: formData.grade,
      };

      if (editingResult) {
        const { error } = await supabase
          .from("results")
          .update(resultData)
          .eq("id", editingResult.id);

        if (error) throw error;
      } else {
        const { data: newResult, error } = await supabase
          .from("results")
          .insert(resultData)
          .select()
          .single();

        if (error) throw error;

        // Create notification for the student
        await createResultNotification(newResult);
      }

      setDialogOpen(false);
      fetchResults();
    } catch (error) {
      console.error("Error saving result:", error);
      alert("Error saving result: " + error.message);
    }
  };

  const createResultNotification = async (result) => {
    try {
      // Get student user ID
      const { data: student } = await supabase
        .from("students")
        .select("user_id")
        .eq("id", result.student_id)
        .single();

      if (student) {
        const notification = {
          user_id: student.user_id,
          title: "New Result Available",
          message: `Your result for semester ${result.semester} has been published. Grade: ${result.grade}`,
          type: "result",
          is_read: false,
        };

        const { error } = await supabase
          .from("notifications")
          .insert(notification);

        if (error) {
          console.error("Error creating notification:", error);
        }
      }
    } catch (error) {
      console.error("Error creating result notification:", error);
    }
  };

  const handleDeleteResult = async (resultId) => {
    if (!window.confirm("Are you sure you want to delete this result?")) {
      return;
    }

    try {
      const { error } = await supabase
        .from("results")
        .delete()
        .eq("id", resultId);

      if (error) throw error;

      fetchResults();
    } catch (error) {
      console.error("Error deleting result:", error);
      alert("Error deleting result: " + error.message);
    }
  };

  const getGradeColor = (grade) => {
    const colorMap = {
      'S': 'success',
      'A+': 'success',
      'A': 'primary',
      'B+': 'info',
      'B': 'info',
      'C': 'warning',
      'P': 'warning',
      'F': 'error',
    };
    return colorMap[grade] || 'default';
  };

  const getStats = () => {
    const total = results.length;
    const passed = results.filter(r => r.grade !== 'F').length;
    const failed = results.filter(r => r.grade === 'F').length;
    const avgMarks = total > 0 ? results.reduce((sum, r) => sum + (r.total_marks || 0), 0) / total : 0;

    return { total, passed, failed, avgMarks: avgMarks.toFixed(2) };
  };

  const stats = getStats();

  if (loading && !selectedCourse) {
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

      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" fontWeight="bold">
          📊 Student Results
        </Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={handleCreateResult}
          disabled={!selectedCourse}
        >
          Add Result
        </Button>
      </Box>

      {/* Course Selection */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <FormControl fullWidth>
          <InputLabel>Select Course</InputLabel>
          <Select
            value={selectedCourse}
            onChange={(e) => setSelectedCourse(e.target.value)}
            label="Select Course"
          >
            {courses.map((course) => (
              <MenuItem key={course.id} value={course.id}>
                {course.name} ({course.code})
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      </Paper>

      {/* Stats Cards */}
      <Grid container spacing={2} mb={4}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Card>
            <CardContent sx={{ textAlign: "center" }}>
              <AssessmentIcon sx={{ fontSize: 40, color: "primary.main", mb: 1 }} />
              <Typography color="textSecondary" gutterBottom>
                Total Results
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: "bold", color: "#1976d2" }}>
                {stats.total}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Card>
            <CardContent sx={{ textAlign: "center" }}>
              <Typography variant="h5" sx={{ color: "#4caf50", mb: 1 }}>✅</Typography>
              <Typography color="textSecondary" gutterBottom>
                Passed
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: "bold", color: "#4caf50" }}>
                {stats.passed}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Card>
            <CardContent sx={{ textAlign: "center" }}>
              <Typography variant="h5" sx={{ color: "#f44336", mb: 1 }}>❌</Typography>
              <Typography color="textSecondary" gutterBottom>
                Failed
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: "bold", color: "#f44336" }}>
                {stats.failed}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Card>
            <CardContent sx={{ textAlign: "center" }}>
              <Typography variant="h5" sx={{ color: "#ff9800", mb: 1 }}>📈</Typography>
              <Typography color="textSecondary" gutterBottom>
                Average Marks
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: "bold", color: "#ff9800" }}>
                {stats.avgMarks}%
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {loading ? (
        <Box display="flex" justifyContent="center" p={4}>
          <CircularProgress />
        </Box>
      ) : results.length === 0 ? (
        <Paper sx={{ p: 4, textAlign: "center" }}>
          <Typography variant="h6" color="textSecondary">
            No results added yet for this course.
          </Typography>
          <Typography variant="body2" color="textSecondary" mt={1}>
            Add student results to track academic performance.
          </Typography>
        </Paper>
      ) : (
        <TableContainer component={Paper}>
          <Table>
            <TableHead>
              <TableRow sx={{ bgcolor: "#f5f5f5" }}>
                <TableCell><strong>Student</strong></TableCell>
                <TableCell><strong>Semester</strong></TableCell>
                <TableCell><strong>Internal</strong></TableCell>
                <TableCell><strong>External</strong></TableCell>
                <TableCell><strong>Total</strong></TableCell>
                <TableCell><strong>Grade</strong></TableCell>
                <TableCell><strong>Actions</strong></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {results.map((result) => (
                <TableRow key={result.id}>
                  <TableCell>
                    <Typography variant="body2" fontWeight="bold">
                      {result.students?.name}
                    </Typography>
                    <Typography variant="caption" color="textSecondary">
                      {result.students?.register_number}
                    </Typography>
                  </TableCell>
                  <TableCell>{result.semester}</TableCell>
                  <TableCell>{result.internal_marks || "-"}</TableCell>
                  <TableCell>{result.external_marks || "-"}</TableCell>
                  <TableCell>
                    <Typography variant="body2" fontWeight="bold">
                      {result.total_marks || "-"}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={result.grade}
                      color={getGradeColor(result.grade)}
                      size="small"
                    />
                  </TableCell>
                  <TableCell>
                    <IconButton
                      size="small"
                      onClick={() => handleEditResult(result)}
                      title="Edit"
                    >
                      <EditIcon />
                    </IconButton>
                    <IconButton
                      size="small"
                      onClick={() => handleDeleteResult(result.id)}
                      color="error"
                      title="Delete"
                    >
                      <DeleteIcon />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* Add/Edit Result Dialog */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>
          {editingResult ? "Edit Result" : "Add Student Result"}
        </DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                select
                fullWidth
                label="Student"
                value={formData.student_id}
                onChange={(e) => setFormData({ ...formData, student_id: e.target.value })}
                required
              >
                {students.map((student) => (
                  <MenuItem key={student.id} value={student.id}>
                    {student.name} ({student.register_number})
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                label="Semester"
                type="number"
                value={formData.semester}
                onChange={(e) => setFormData({ ...formData, semester: e.target.value })}
                required
                inputProps={{ min: 1, max: 8 }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                label="Internal Marks (out of 50)"
                type="number"
                value={formData.internal_marks}
                onChange={(e) => handleMarksChange("internal_marks", e.target.value)}
                inputProps={{ min: 0, max: 50 }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                label="External Marks (out of 50)"
                type="number"
                value={formData.external_marks}
                onChange={(e) => handleMarksChange("external_marks", e.target.value)}
                inputProps={{ min: 0, max: 50 }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                label="Total Marks"
                value={formData.total_marks}
                InputProps={{ readOnly: true }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                label="Grade"
                value={formData.grade}
                InputProps={{ readOnly: true }}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
          <Button
            onClick={handleSaveResult}
            variant="contained"
            disabled={!formData.student_id || !formData.semester}
          >
            {editingResult ? "Update" : "Add"} Result
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default TeacherResults;