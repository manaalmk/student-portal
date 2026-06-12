import React, { useState, useEffect, useCallback } from "react";
import {
  Box,
  Typography,
  Paper,
  Button,
  Grid,
  Card,
  CardContent,
  CircularProgress,
  Chip,
} from "@mui/material";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../supabaseClient";
import BookIcon from "@mui/icons-material/Book";

const Academic = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [courses, setCourses] = useState([]);
  const [studentInfo, setStudentInfo] = useState(null);

  const fetchCourses = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate("/");
        return;
      }

      const { data: userRow } = await supabase
        .from("users")
        .select("id")
        .eq("auth_id", user.id)
        .single();

      if (!userRow) {
        navigate("/");
        return;
      }

      const { data: studentProfile } = await supabase
        .from("students")
        .select("*")
        .eq("user_id", userRow.id)
        .single();

      if (studentProfile) {
        setStudentInfo(studentProfile);

        // Fetch enrolled courses (for semester 8 only)
        const { data: enrollments } = await supabase
          .from("enrollments")
          .select(`
            *,
            courses (
              *
            )
          `)
          .eq("student_id", studentProfile.id)
          .eq("semester", 8);

        if (enrollments) {
          setCourses(enrollments.map(e => e.courses));
        } else {
          // If no enrollments, fetch all semester 8, year 4 courses
          const { data: allCourses } = await supabase
            .from("courses")
            .select("*")
            .eq("semester", 8)
            .eq("year", 4);

          if (allCourses) {
            setCourses(allCourses);
          }
        }
      }

      setLoading(false);
    } catch (error) {
      console.error("Error fetching courses:", error);
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    fetchCourses();
  }, [fetchCourses]);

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

      <Typography variant="h4" fontWeight="bold" mb={1}>
        Academic Courses
      </Typography>
      {studentInfo && (
        <Typography variant="subtitle1" color="textSecondary" mb={3}>
          Year {studentInfo.year} - Semester {studentInfo.semester}
        </Typography>
      )}

      {courses.length === 0 ? (
        <Paper sx={{ p: 4, textAlign: "center" }}>
          <Typography variant="h6" color="textSecondary">
            No courses available for this semester.
          </Typography>
          <Typography variant="body2" color="textSecondary" mt={1}>
            Please contact your academic advisor or check back later.
          </Typography>
        </Paper>
      ) : (
        <Grid container spacing={3}>
          {courses.map((course) => (
            <Grid item xs={12} md={6} key={course.id}>
              <Card sx={{ height: "100%" }}>
                <CardContent>
                  <Box display="flex" alignItems="center" mb={2}>
                    <BookIcon sx={{ fontSize: 40, color: "primary.main", mr: 2 }} />
                    <Box>
                      <Typography variant="h6" fontWeight="bold">
                        {course.name}
                      </Typography>
                      <Typography variant="body2" color="textSecondary">
                        {course.code}
                      </Typography>
                    </Box>
                  </Box>

                  {course.description && (
                    <Typography variant="body2" color="textSecondary" mb={2}>
                      {course.description}
                    </Typography>
                  )}

                  <Box display="flex" gap={1} flexWrap="wrap">
                    <Chip label={`${course.credits} Credits`} size="small" color="primary" variant="outlined" />
                    {course.department && (
                      <Chip label={course.department} size="small" variant="outlined" />
                    )}
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}
    </Box>
  );
};

export default Academic;
