import React, { useState, useEffect, useCallback } from "react";
import {
  Box,
  Typography,
  Paper,
  Button,
  CircularProgress,
  Chip,
  Card,
  CardContent,
  Grid,
  Alert,
} from "@mui/material";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../supabaseClient";
import AssignmentIcon from "@mui/icons-material/Assignment";
import DownloadIcon from "@mui/icons-material/Download";
import ScheduleIcon from "@mui/icons-material/Schedule";

const StudentAssignments = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [assignments, setAssignments] = useState([]);

  const fetchAssignments = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate("/");
        return;
      }

      console.log("Fetching assignments for auth user:", user.id);

      // Simple approach: Query assignments directly, let RLS policy filter
      // The RLS policy will return only assignments the student is enrolled in
      const { data: assignmentsData, error: assignError } = await supabase
        .from("assignments")
        .select(`
          *,
          courses (
            name,
            code
          ),
          teachers (
            name
          )
        `)
        .order("due_date", { ascending: true });

      if (assignError) {
        console.error("Error fetching assignments - RLS might be blocking:", assignError);
        console.error("Error details:", assignError.message, assignError.code);
      } else if (assignmentsData) {
        console.log("Fetched assignments via RLS policy:", assignmentsData.length);
        setAssignments(assignmentsData);
      } else {
        console.log("No assignments returned");
        setAssignments([]);
      }

      setLoading(false);
    } catch (error) {
      console.error("Error in fetchAssignments:", error);
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    fetchAssignments();
  }, [fetchAssignments]);

  const getStatusColor = (dueDate) => {
    const now = new Date();
    const due = new Date(dueDate);
    const diffTime = due - now;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) return "error"; // Overdue
    if (diffDays <= 1) return "warning"; // Due soon
    if (diffDays <= 7) return "info"; // Due this week
    return "success"; // Due later
  };

  const getStatusText = (dueDate) => {
    const now = new Date();
    const due = new Date(dueDate);
    const diffTime = due - now;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) return "Overdue";
    if (diffDays === 0) return "Due Today";
    if (diffDays === 1) return "Due Tomorrow";
    if (diffDays <= 7) return `Due in ${diffDays} days`;
    return `Due in ${Math.ceil(diffDays / 7)} weeks`;
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const isOverdue = (dueDate) => {
    return new Date(dueDate) < new Date();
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
      <Button variant="outlined" onClick={() => navigate("/student/dashboard")} sx={{ mb: 2 }}>
        ← Back to Dashboard
      </Button>

      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" fontWeight="bold">
          📝 My Assignments
        </Typography>
        <Chip
          label={`${assignments.length} Assignment${assignments.length !== 1 ? 's' : ''}`}
          color="primary"
          variant="outlined"
        />
      </Box>

      {assignments.length === 0 ? (
        <Paper sx={{ p: 4, textAlign: "center" }}>
          <AssignmentIcon sx={{ fontSize: 60, color: "text.secondary", mb: 2 }} />
          <Typography variant="h6" color="textSecondary">
            No assignments assigned yet.
          </Typography>
          <Typography variant="body2" color="textSecondary" mt={1}>
            Your teachers will assign assignments here.
          </Typography>
        </Paper>
      ) : (
        <Grid container spacing={3}>
          {assignments.map((assignment) => (
            <Grid item xs={12} md={6} key={assignment.id}>
              <Card
                sx={{
                  height: "100%",
                  border: isOverdue(assignment.due_date) ? "2px solid #f44336" : "1px solid #e0e0e0",
                  position: "relative"
                }}
              >
                {isOverdue(assignment.due_date) && (
                  <Box
                    sx={{
                      position: "absolute",
                      top: 0,
                      right: 0,
                      bgcolor: "#f44336",
                      color: "white",
                      px: 1,
                      py: 0.5,
                      borderBottomLeftRadius: 8,
                      fontSize: "0.75rem",
                      fontWeight: "bold"
                    }}
                  >
                    OVERDUE
                  </Box>
                )}

                <CardContent>
                  <Box display="flex" alignItems="center" mb={2}>
                    <AssignmentIcon sx={{ fontSize: 32, color: "primary.main", mr: 2 }} />
                    <Box flex={1}>
                      <Typography variant="h6" fontWeight="bold">
                        {assignment.title}
                      </Typography>
                      <Typography variant="body2" color="textSecondary">
                        {assignment.courses?.name} ({assignment.courses?.code})
                      </Typography>
                    </Box>
                  </Box>

                  <Typography variant="body2" color="textSecondary" mb={2}>
                    Assigned by: {assignment.teachers?.name || "Unknown"}
                  </Typography>

                  {assignment.description && (
                    <Typography variant="body2" mb={2}>
                      {assignment.description}
                    </Typography>
                  )}

                  <Box display="flex" alignItems="center" mb={1}>
                    <ScheduleIcon sx={{ fontSize: 16, mr: 1, color: "text.secondary" }} />
                    <Typography variant="body2" fontWeight="bold">
                      Due: {formatDate(assignment.due_date)}
                    </Typography>
                  </Box>

                  <Box display="flex" alignItems="center" justifyContent="space-between" mb={2}>
                    <Chip
                      label={getStatusText(assignment.due_date)}
                      color={getStatusColor(assignment.due_date)}
                      size="small"
                    />
                    <Typography variant="body2" color="textSecondary">
                      {assignment.total_marks} marks
                    </Typography>
                  </Box>

                  {assignment.file_url && (
                    <Button
                      variant="outlined"
                      startIcon={<DownloadIcon />}
                      href={assignment.file_url}
                      target="_blank"
                      size="small"
                      fullWidth
                    >
                      Download Assignment File
                    </Button>
                  )}
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}

      {assignments.some(a => isOverdue(a.due_date)) && (
        <Alert severity="error" sx={{ mt: 3 }}>
          <Typography variant="body2">
            <strong>Attention:</strong> You have overdue assignments. Please submit them as soon as possible.
          </Typography>
        </Alert>
      )}
    </Box>
  );
};

export default StudentAssignments;