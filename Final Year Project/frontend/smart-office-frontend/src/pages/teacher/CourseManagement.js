import React, { useState, useEffect } from "react";
import {
  Box,
  Typography,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  MenuItem,
  IconButton,
  Chip,
  Alert,
  CircularProgress,
  Grid,
  Card,
  CardContent,
} from "@mui/material";
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  School as SchoolIcon,
  FilterList as FilterIcon,
} from "@mui/icons-material";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../supabaseClient";

const CourseManagement = () => {
  const navigate = useNavigate();
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [message, setMessage] = useState({ type: "", text: "" });
  const [saving, setSaving] = useState(false);

  // Filters
  const [filters, setFilters] = useState({
    department: "",
    year: "",
    semester: "",
  });

  // Form state
  const [formData, setFormData] = useState({
    code: "",
    name: "",
    department: "",
    semester: "",
    year: "",
    credits: 3,
    description: "",
  });

  const departments = [
    { value: "Computer Science", label: "Computer Science" },
    { value: "Information Technology", label: "Information Technology" },
    { value: "Electronics", label: "Electronics" },
    { value: "Mechanical", label: "Mechanical" },
    { value: "Civil", label: "Civil" },
    { value: "Electrical", label: "Electrical" },
    { value: "aiml", label: "AI/ML" }, // Store as "aiml" to match student profile
  ];

  useEffect(() => {
    fetchCourses();
  }, []);

  const fetchCourses = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from("courses")
        .select("*")
        .order("year", { ascending: true })
        .order("semester", { ascending: true })
        .order("name", { ascending: true });

      if (error) throw error;
      setCourses(data || []);
    } catch (error) {
      console.error("Error fetching courses:", error);
      setMessage({ type: "error", text: "Failed to load courses" });
    } finally {
      setLoading(false);
    }
  };

  const handleOpenDialog = (course = null) => {
    if (course) {
      setEditMode(true);
      setSelectedCourse(course);
      setFormData({
        code: course.code,
        name: course.name,
        department: course.department || "",
        semester: course.semester || "",
        year: course.year || "",
        credits: course.credits || 3,
        description: course.description || "",
      });
    } else {
      setEditMode(false);
      setSelectedCourse(null);
      setFormData({
        code: "",
        name: "",
        department: "",
        semester: "",
        year: "",
        credits: 3,
        description: "",
      });
    }
    setDialogOpen(true);
    setMessage({ type: "", text: "" });
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
    setEditMode(false);
    setSelectedCourse(null);
    setFormData({
      code: "",
      name: "",
      department: "",
      semester: "",
      year: "",
      credits: 3,
      description: "",
    });
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const validateForm = () => {
    if (!formData.code.trim()) {
      setMessage({ type: "error", text: "Course code is required" });
      return false;
    }
    if (!formData.name.trim()) {
      setMessage({ type: "error", text: "Course name is required" });
      return false;
    }
    if (!formData.department) {
      setMessage({ type: "error", text: "Department is required" });
      return false;
    }
    if (!formData.year) {
      setMessage({ type: "error", text: "Year is required" });
      return false;
    }
    if (!formData.semester) {
      setMessage({ type: "error", text: "Semester is required" });
      return false;
    }
    if (formData.credits < 1 || formData.credits > 10) {
      setMessage({ type: "error", text: "Credits must be between 1 and 10" });
      return false;
    }
    return true;
  };

  const handleSaveCourse = async () => {
    if (!validateForm()) return;

    setSaving(true);
    setMessage({ type: "", text: "" });

    try {
      const courseData = {
        code: formData.code.trim().toUpperCase(),
        name: formData.name.trim(),
        department: formData.department,
        semester: parseInt(formData.semester),
        year: parseInt(formData.year),
        credits: parseInt(formData.credits),
      };

      // Only add description if it exists and has content
      if (formData.description && formData.description.trim()) {
        courseData.description = formData.description.trim();
      }

      if (editMode && selectedCourse) {
        // Update existing course
        const { error } = await supabase
          .from("courses")
          .update(courseData)
          .eq("id", selectedCourse.id);

        if (error) throw error;
        setMessage({ type: "success", text: "Course updated successfully!" });
      } else {
        // Create new course
        const { error } = await supabase.from("courses").insert([courseData]);

        if (error) {
          if (error.code === "23505") {
            setMessage({
              type: "error",
              text: "Course code already exists. Please use a different code.",
            });
            setSaving(false);
            return;
          }
          throw error;
        }
        setMessage({ type: "success", text: "Course added successfully!" });
      }

      await fetchCourses();
      setTimeout(() => {
        handleCloseDialog();
      }, 1500);
    } catch (error) {
      console.error("Error saving course:", error);
      setMessage({
        type: "error",
        text: error.message || "Failed to save course",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteClick = (course) => {
    setSelectedCourse(course);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!selectedCourse) return;

    try {
      // Check if any students are enrolled
      const { data: enrollments, error: enrollError } = await supabase
        .from("enrollments")
        .select("id")
        .eq("course_id", selectedCourse.id)
        .limit(1);

      if (enrollError) throw enrollError;

      if (enrollments && enrollments.length > 0) {
        setMessage({
          type: "error",
          text: "Cannot delete course. Students are enrolled in this course.",
        });
        setDeleteDialogOpen(false);
        return;
      }

      // Delete the course
      const { error } = await supabase
        .from("courses")
        .delete()
        .eq("id", selectedCourse.id);

      if (error) throw error;

      setMessage({ type: "success", text: "Course deleted successfully!" });
      await fetchCourses();
      setDeleteDialogOpen(false);
      setSelectedCourse(null);
    } catch (error) {
      console.error("Error deleting course:", error);
      setMessage({
        type: "error",
        text: error.message || "Failed to delete course",
      });
      setDeleteDialogOpen(false);
    }
  };

  const filteredCourses = courses.filter((course) => {
    if (filters.department && course.department !== filters.department)
      return false;
    if (filters.year && course.year !== parseInt(filters.year)) return false;
    if (filters.semester && course.semester !== parseInt(filters.semester))
      return false;
    return true;
  });

  const getStats = () => {
    return {
      total: courses.length,
      departments: [...new Set(courses.map((c) => c.department))].length,
      years: [...new Set(courses.map((c) => c.year))].length,
    };
  };

  const stats = getStats();

  if (loading) {
    return (
      <Box
        display="flex"
        justifyContent="center"
        alignItems="center"
        minHeight="80vh"
      >
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ p: 3, bgcolor: "#f5f5f5", minHeight: "100vh" }}>
      <Button
        variant="outlined"
        onClick={() => navigate("/teacher")}
        sx={{ mb: 2 }}
      >
        ← Back to Dashboard
      </Button>

      <Box
        display="flex"
        justifyContent="space-between"
        alignItems="center"
        mb={3}
      >
        <Typography variant="h4" fontWeight="bold">
          📚 Course Management
        </Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => handleOpenDialog()}
          sx={{ bgcolor: "#1a237e" }}
        >
          Add Course
        </Button>
      </Box>

      {message.text && (
        <Alert severity={message.type} sx={{ mb: 3 }} onClose={() => setMessage({ type: "", text: "" })}>
          {message.text}
        </Alert>
      )}

      {/* Stats Cards */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={4}>
          <Card>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>
                Total Courses
              </Typography>
              <Typography variant="h4" fontWeight="bold">
                {stats.total}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={4}>
          <Card>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>
                Departments
              </Typography>
              <Typography variant="h4" fontWeight="bold">
                {stats.departments}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={4}>
          <Card>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>
                Academic Years
              </Typography>
              <Typography variant="h4" fontWeight="bold">
                {stats.years}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Filters */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Box display="flex" alignItems="center" gap={2} flexWrap="wrap">
          <FilterIcon />
          <Typography variant="h6">Filters:</Typography>
          <TextField
            select
            size="small"
            label="Department"
            value={filters.department}
            onChange={(e) =>
              setFilters({ ...filters, department: e.target.value })
            }
            sx={{ minWidth: 200 }}
          >
            <MenuItem value="">All Departments</MenuItem>
            {departments.map((dept) => (
              <MenuItem key={dept.value} value={dept.value}>
                {dept.label}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label="Year"
            value={filters.year}
            onChange={(e) => setFilters({ ...filters, year: e.target.value })}
            sx={{ minWidth: 120 }}
          >
            <MenuItem value="">All Years</MenuItem>
            {[1, 2, 3, 4].map((year) => (
              <MenuItem key={year} value={year}>
                Year {year}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label="Semester"
            value={filters.semester}
            onChange={(e) =>
              setFilters({ ...filters, semester: e.target.value })
            }
            sx={{ minWidth: 140 }}
          >
            <MenuItem value="">All Semesters</MenuItem>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
              <MenuItem key={sem} value={sem}>
                Semester {sem}
              </MenuItem>
            ))}
          </TextField>
          {(filters.department || filters.year || filters.semester) && (
            <Button
              size="small"
              onClick={() =>
                setFilters({ department: "", year: "", semester: "" })
              }
            >
              Clear Filters
            </Button>
          )}
        </Box>
      </Paper>

      {/* Courses Table */}
      <Paper sx={{ p: 3 }}>
        <Typography variant="h6" gutterBottom sx={{ display: "flex", alignItems: "center" }}>
          <SchoolIcon sx={{ mr: 1, color: "primary.main" }} />
          All Courses ({filteredCourses.length})
        </Typography>

        {filteredCourses.length === 0 ? (
          <Box textAlign="center" py={4}>
            <Typography color="textSecondary">
              {courses.length === 0
                ? "No courses added yet. Click 'Add Course' to get started."
                : "No courses match the selected filters."}
            </Typography>
          </Box>
        ) : (
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow sx={{ bgcolor: "#f5f5f5" }}>
                  <TableCell>
                    <strong>Code</strong>
                  </TableCell>
                  <TableCell>
                    <strong>Course Name</strong>
                  </TableCell>
                  <TableCell>
                    <strong>Department</strong>
                  </TableCell>
                  <TableCell>
                    <strong>Year</strong>
                  </TableCell>
                  <TableCell>
                    <strong>Semester</strong>
                  </TableCell>
                  <TableCell>
                    <strong>Credits</strong>
                  </TableCell>
                  <TableCell>
                    <strong>Actions</strong>
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredCourses.map((course) => (
                  <TableRow key={course.id} hover>
                    <TableCell>
                      <Chip
                        label={course.code}
                        color="primary"
                        size="small"
                        sx={{ fontWeight: "bold" }}
                      />
                    </TableCell>
                    <TableCell>{course.name}</TableCell>
                    <TableCell>{course.department}</TableCell>
                    <TableCell>Year {course.year}</TableCell>
                    <TableCell>Sem {course.semester}</TableCell>
                    <TableCell>{course.credits}</TableCell>
                    <TableCell>
                      <IconButton
                        size="small"
                        color="primary"
                        onClick={() => handleOpenDialog(course)}
                      >
                        <EditIcon />
                      </IconButton>
                      <IconButton
                        size="small"
                        color="error"
                        onClick={() => handleDeleteClick(course)}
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
      </Paper>

      {/* Add/Edit Course Dialog */}
      <Dialog
        open={dialogOpen}
        onClose={handleCloseDialog}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          {editMode ? "Edit Course" : "Add New Course"}
        </DialogTitle>
        <DialogContent>
          {message.text && (
            <Alert severity={message.type} sx={{ mb: 2 }}>
              {message.text}
            </Alert>
          )}
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Course Code"
                name="code"
                value={formData.code}
                onChange={handleInputChange}
                placeholder="e.g., CS401"
                required
                disabled={editMode}
                helperText={editMode ? "Course code cannot be changed" : ""}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Credits"
                name="credits"
                type="number"
                value={formData.credits}
                onChange={handleInputChange}
                required
                inputProps={{ min: 1, max: 10 }}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Course Name"
                name="name"
                value={formData.name}
                onChange={handleInputChange}
                placeholder="e.g., Machine Learning"
                required
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                fullWidth
                select
                label="Department"
                name="department"
                value={formData.department}
                onChange={handleInputChange}
                required
              >
                {departments.map((dept) => (
                  <MenuItem key={dept.value} value={dept.value}>
                    {dept.label}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                fullWidth
                select
                label="Year"
                name="year"
                value={formData.year}
                onChange={handleInputChange}
                required
              >
                {[1, 2, 3, 4].map((year) => (
                  <MenuItem key={year} value={year}>
                    Year {year}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                fullWidth
                select
                label="Semester"
                name="semester"
                value={formData.semester}
                onChange={handleInputChange}
                required
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                  <MenuItem key={sem} value={sem}>
                    Semester {sem}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Description"
                name="description"
                value={formData.description}
                onChange={handleInputChange}
                multiline
                rows={3}
                placeholder="Optional course description"
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog} disabled={saving}>
            Cancel
          </Button>
          <Button
            onClick={handleSaveCourse}
            variant="contained"
            disabled={saving}
          >
            {saving ? "Saving..." : editMode ? "Update" : "Add Course"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onClose={() => setDeleteDialogOpen(false)}>
        <DialogTitle>Confirm Delete</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to delete the course{" "}
            <strong>{selectedCourse?.name}</strong> ({selectedCourse?.code})?
          </Typography>
          <Typography color="error" sx={{ mt: 2 }}>
            This action cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteDialogOpen(false)}>Cancel</Button>
          <Button onClick={handleDeleteConfirm} color="error" variant="contained">
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default CourseManagement;
