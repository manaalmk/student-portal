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
  MenuItem,
} from "@mui/material";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../supabaseClient";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";

const TeacherAssignments = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [assignments, setAssignments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState(null);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    course_id: "",
    due_date: "",
    max_marks: "",
  });

  const fetchAssignments = useCallback(async () => {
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

      const { data: assignmentsData } = await supabase
        .from("assignments")
        .select(`
          *,
          courses (
            name,
            code
          )
        `)
        .eq("teacher_id", teacherRow.id)
        .order("created_at", { ascending: false });

      if (assignmentsData) {
        setAssignments(assignmentsData.map(item => ({
          ...item,
          courses: Array.isArray(item.courses) ? item.courses[0] : item.courses,
        })));
      }

      setLoading(false);
    } catch (error) {
      console.error("Error fetching assignments:", error);
      setLoading(false);
    }
  }, [navigate]);

  const fetchCourses = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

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

      if (teacherRow) {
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
        }
      }
    } catch (error) {
      console.error("Error fetching courses:", error);
    }
  }, []);

  useEffect(() => {
    fetchAssignments();
    fetchCourses();
  }, [fetchAssignments, fetchCourses]);

  const handleCreateAssignment = () => {
    setEditingAssignment(null);
    setFormData({
      title: "",
      description: "",
      course_id: "",
      due_date: "",
      max_marks: "",
    });
    setDialogOpen(true);
  };

  const handleEditAssignment = (assignment) => {
    setEditingAssignment(assignment);
    setFormData({
      title: assignment.title || "",
      description: assignment.description || "",
      course_id: assignment.course_id || "",
      due_date: assignment.due_date ? assignment.due_date.split("T")[0] : "",
      max_marks: assignment.max_marks || "",
    });
    setDialogOpen(true);
  };

  const handleSaveAssignment = async () => {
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

      const assignmentData = {
        ...formData,
        teacher_id: teacherRow.id,
        max_marks: formData.max_marks ? parseInt(formData.max_marks) : null,
      };

      if (editingAssignment) {
        const { error } = await supabase
          .from("assignments")
          .update(assignmentData)
          .eq("id", editingAssignment.id);

        if (error) throw error;
      } else {
        const { data: newAssignment, error } = await supabase
          .from("assignments")
          .insert(assignmentData)
          .select()
          .single();

        if (error) throw error;

        // Create notifications for all enrolled students
        if (newAssignment) {
          await createAssignmentNotifications(newAssignment);
        }
      }

      setDialogOpen(false);
      fetchAssignments();
    } catch (error) {
      console.error("Error saving assignment:", error);
      alert("Error saving assignment: " + error.message);
    }
  };

  const createAssignmentNotifications = async (assignment) => {
    try {
      // Get all students enrolled in the course
      const { data: enrollments } = await supabase
        .from("enrollments")
        .select("student_id")
        .eq("course_id", assignment.course_id);

      if (enrollments && enrollments.length > 0) {
        // Get student user IDs
        const studentIds = enrollments.map(e => e.student_id);
        const { data: students } = await supabase
          .from("student_profiles")
          .select("user_id")
          .in("id", studentIds);

        if (students && students.length > 0) {
          const notifications = students.map(student => ({
            user_id: student.user_id,
            title: "New Assignment Assigned",
            message: `New assignment "${assignment.title}" has been assigned. Due date: ${new Date(assignment.due_date).toLocaleDateString()}`,
            type: "assignment",
            is_read: false,
          }));

          const { error } = await supabase
            .from("notifications")
            .insert(notifications);

          if (error) {
            console.error("Error creating notifications:", error);
          }
        }
      }
    } catch (error) {
      console.error("Error creating assignment notifications:", error);
    }
  };

  const handleDeleteAssignment = async (assignmentId) => {
    if (!window.confirm("Are you sure you want to delete this assignment?")) {
      return;
    }

    try {
      const { error } = await supabase
        .from("assignments")
        .delete()
        .eq("id", assignmentId);

      if (error) throw error;

      fetchAssignments();
    } catch (error) {
      console.error("Error deleting assignment:", error);
      alert("Error deleting assignment: " + error.message);
    }
  };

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

      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" fontWeight="bold">
          📝 My Assignments
        </Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={handleCreateAssignment}
        >
          Create Assignment
        </Button>
      </Box>

      {/* Stats Cards */}
      <Grid container spacing={2} mb={4}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Card>
            <CardContent sx={{ textAlign: "center" }}>
              <Typography color="textSecondary" gutterBottom>
                Total Assignments
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: "bold", color: "#1976d2" }}>
                {assignments.length}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Card>
            <CardContent sx={{ textAlign: "center" }}>
              <Typography color="textSecondary" gutterBottom>
                Active Assignments
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: "bold", color: "#4caf50" }}>
                {assignments.filter(a => new Date(a.due_date) > new Date()).length}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Card>
            <CardContent sx={{ textAlign: "center" }}>
              <Typography color="textSecondary" gutterBottom>
                Overdue
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: "bold", color: "#f44336" }}>
                {assignments.filter(a => new Date(a.due_date) < new Date()).length}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Card>
            <CardContent sx={{ textAlign: "center" }}>
              <Typography color="textSecondary" gutterBottom>
                Courses
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: "bold", color: "#ff9800" }}>
                {courses.length}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {assignments.length === 0 ? (
        <Paper sx={{ p: 4, textAlign: "center" }}>
          <Typography variant="h6" color="textSecondary">
            No assignments created yet.
          </Typography>
          <Typography variant="body2" color="textSecondary" mt={1}>
            Create your first assignment to get started.
          </Typography>
        </Paper>
      ) : (
        <TableContainer component={Paper}>
          <Table>
            <TableHead>
              <TableRow sx={{ bgcolor: "#f5f5f5" }}>
                <TableCell><strong>Title</strong></TableCell>
                <TableCell><strong>Course</strong></TableCell>
                <TableCell><strong>Due Date</strong></TableCell>
                <TableCell><strong>Marks</strong></TableCell>
                <TableCell><strong>Status</strong></TableCell>
                <TableCell><strong>Actions</strong></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {assignments.map((assignment) => {
                const isOverdue = new Date(assignment.due_date) < new Date();
                const isDueSoon = !isOverdue && new Date(assignment.due_date) < new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

                return (
                  <TableRow key={assignment.id}>
                    <TableCell>
                      <Typography variant="body2" fontWeight="bold">
                        {assignment.title}
                      </Typography>
                      {assignment.description && (
                        <Typography variant="caption" color="textSecondary">
                          {assignment.description.length > 50
                            ? assignment.description.substring(0, 50) + "..."
                            : assignment.description}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      {assignment.courses?.name} ({assignment.courses?.code})
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">
                        {new Date(assignment.due_date).toLocaleDateString()}
                      </Typography>
                      <Typography variant="caption" color="textSecondary">
                        {new Date(assignment.due_date).toLocaleTimeString()}
                      </Typography>
                    </TableCell>
                    <TableCell>{assignment.max_marks || "N/A"}</TableCell>
                    <TableCell>
                      <Chip
                        label={isOverdue ? "Overdue" : isDueSoon ? "Due Soon" : "Active"}
                        color={isOverdue ? "error" : isDueSoon ? "warning" : "success"}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>
                      <Button
                        size="small"
                        startIcon={<EditIcon />}
                        onClick={() => handleEditAssignment(assignment)}
                        sx={{ mr: 1 }}
                      >
                        Edit
                      </Button>
                      <Button
                        size="small"
                        color="error"
                        startIcon={<DeleteIcon />}
                        onClick={() => handleDeleteAssignment(assignment.id)}
                      >
                        Delete
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* Create/Edit Assignment Dialog */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>
          {editingAssignment ? "Edit Assignment" : "Create New Assignment"}
        </DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                label="Assignment Title"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                required
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                label="Description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                multiline
                rows={3}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                select
                fullWidth
                label="Course"
                value={formData.course_id}
                onChange={(e) => setFormData({ ...formData, course_id: e.target.value })}
                required
              >
                {courses.map((course) => (
                  <MenuItem key={course.id} value={course.id}>
                    {course.name} ({course.code})
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                label="Due Date"
                type="datetime-local"
                value={formData.due_date}
                onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
                InputLabelProps={{ shrink: true }}
                required
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                label="Max Marks"
                type="number"
                value={formData.max_marks}
                onChange={(e) => setFormData({ ...formData, max_marks: e.target.value })}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
          <Button
            onClick={handleSaveAssignment}
            variant="contained"
            disabled={!formData.title || !formData.course_id || !formData.due_date}
          >
            {editingAssignment ? "Update" : "Create"} Assignment
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default TeacherAssignments;
