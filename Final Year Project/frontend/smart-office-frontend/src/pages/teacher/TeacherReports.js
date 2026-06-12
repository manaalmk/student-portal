import React, { useState, useEffect } from "react";
import {
  Box,
  Typography,
  Paper,
  Grid,
  Card,
  CardContent,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  CircularProgress,
  Chip,
  IconButton,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
  Alert,
} from "@mui/material";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../supabaseClient";
import AssessmentIcon from "@mui/icons-material/Assessment";
import PeopleIcon from "@mui/icons-material/People";
import AssignmentIcon from "@mui/icons-material/Assignment";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import DownloadIcon from "@mui/icons-material/Download";
import BarChartIcon from "@mui/icons-material/BarChart";

const TeacherReports = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({});
  const [courses, setCourses] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState("");
  const [attendanceData, setAttendanceData] = useState([]);
  const [assignmentData, setAssignmentData] = useState([]);
  const [resultsData, setResultsData] = useState([]);

  useEffect(() => {
    fetchCourses();
  }, []);

  useEffect(() => {
    if (courses.length > 0) {
      setSelectedCourse(courses[0].id);
    }
  }, [courses]);

  useEffect(() => {
    if (selectedCourse) {
      fetchReportData();
    }
  }, [selectedCourse]);

  const fetchCourses = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate("/");
        return;
      }

      // Try to get teacher ID with multiple fallback approaches
      let teacherId = null;

      // Attempt 1: via users table
      try {
        const { data: userRow } = await supabase
          .from("users")
          .select("id")
          .eq("auth_id", user.id)
          .maybeSingle();

        if (userRow) {
          const { data: teacherRow } = await supabase
            .from("teachers")
            .select("id")
            .eq("user_id", userRow.id)
            .maybeSingle();

          if (teacherRow) teacherId = teacherRow.id;
        }
      } catch (err) {
        console.warn("Attempt 1 failed, trying fallback...", err);
      }

      // Attempt 2: Direct auth_id lookup
      if (!teacherId) {
        try {
          const { data: teacherRowDirect } = await supabase
            .from("teachers")
            .select("id")
            .eq("user_id", user.id)
            .maybeSingle();

          if (teacherRowDirect) teacherId = teacherRowDirect.id;
        } catch (err) {
          console.warn("Attempt 2 failed, trying fallback...", err);
        }
      }

      // Attempt 3: Use auth user ID as teacher ID (legacy)
      if (!teacherId) {
        teacherId = user.id;
      }

      if (teacherId) {
        const { data: timetableData } = await supabase
          .from("timetable")
          .select(`
            courses (
              id,
              name,
              code
            )
          `)
          .eq("teacher_id", teacherId);

        if (timetableData) {
          const uniqueCourses = Array.from(
            new Map(
              timetableData
                .map(t => t.courses)
                .filter(course => course)
                .map(course => [course.id, course])
            ).values()
          );
          setCourses(uniqueCourses);
        }
      }

      setLoading(false);
    } catch (error) {
      console.error("Error fetching courses:", error);
      setLoading(false);
    }
  };

  const fetchReportData = async () => {
    try {
      setLoading(true);

      // Fetch attendance data
      const { data: attendanceRecords } = await supabase
        .from("attendance")
        .select(`
          *,
          students (
            name,
            register_number
          )
        `)
        .eq("course_id", selectedCourse)
        .order("date", { ascending: false });

      // Fetch assignment data
      const { data: assignments } = await supabase
        .from("assignments")
        .select(`
          *,
          students (
            name,
            register_number
          )
        `)
        .eq("course_id", selectedCourse)
        .order("created_at", { ascending: false });

      // Fetch results data
      const { data: results } = await supabase
        .from("results")
        .select(`
          *,
          students (
            name,
            register_number
          )
        `)
        .eq("course_id", selectedCourse)
        .order("created_at", { ascending: false });

      // Calculate statistics
      const totalStudents = new Set(attendanceRecords?.map(a => a.student_id) || []).size;
      const totalClasses = new Set(attendanceRecords?.map(a => a.date) || []).size;
      const presentCount = attendanceRecords?.filter(a => a.status === 'present').length || 0;
      const totalAttendanceRecords = attendanceRecords?.length || 0;
      const attendanceRate = totalAttendanceRecords > 0 ? ((presentCount / totalAttendanceRecords) * 100).toFixed(1) : 0;

      const totalAssignments = assignments?.length || 0;
      const submittedAssignments = assignments?.filter(a => a.status === 'submitted').length || 0;
      const assignmentSubmissionRate = totalAssignments > 0 ? ((submittedAssignments / totalAssignments) * 100).toFixed(1) : 0;

      const totalResults = results?.length || 0;
      const passedResults = results?.filter(r => r.grade !== 'F').length || 0;
      const passRate = totalResults > 0 ? ((passedResults / totalResults) * 100).toFixed(1) : 0;
      const avgMarks = totalResults > 0 ? results.reduce((sum, r) => sum + (r.total_marks || 0), 0) / totalResults : 0;

      setStats({
        totalStudents,
        totalClasses,
        attendanceRate,
        totalAssignments,
        assignmentSubmissionRate,
        totalResults,
        passRate,
        avgMarks: avgMarks.toFixed(1),
      });

      setAttendanceData(attendanceRecords || []);
      setAssignmentData(assignments || []);
      setResultsData(results || []);

      setLoading(false);
    } catch (error) {
      console.error("Error fetching report data:", error);
      setLoading(false);
    }
  };

  const exportToCSV = (data, filename) => {
    if (!data || data.length === 0) {
      alert("No data to export");
      return;
    }

    const headers = Object.keys(data[0]).filter(key => typeof data[0][key] !== 'object');
    const csvContent = [
      headers.join(','),
      ...data.map(row =>
        headers.map(header => {
          const value = row[header];
          return typeof value === 'string' && value.includes(',') ? `"${value}"` : value;
        }).join(',')
      )
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getGradeDistribution = () => {
    const grades = { 'S': 0, 'A+': 0, 'A': 0, 'B+': 0, 'B': 0, 'C': 0, 'P': 0, 'F': 0 };
    resultsData.forEach(result => {
      if (result.grade && grades.hasOwnProperty(result.grade)) {
        grades[result.grade]++;
      }
    });
    return grades;
  };

  const gradeDistribution = getGradeDistribution();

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
          📊 Reports & Analytics
        </Typography>
        <Box display="flex" gap={1}>
          <Button
            variant="outlined"
            startIcon={<DownloadIcon />}
            onClick={() => exportToCSV(attendanceData, 'attendance_report.csv')}
            size="small"
            disabled={attendanceData.length === 0}
          >
            Export Attendance
          </Button>
          <Button
            variant="outlined"
            startIcon={<DownloadIcon />}
            onClick={() => exportToCSV(resultsData, 'results_report.csv')}
            size="small"
            disabled={resultsData.length === 0}
          >
            Export Results
          </Button>
        </Box>
      </Box>

      {/* No courses message */}
      {!loading && courses.length === 0 && (
        <Alert severity="info" sx={{ mb: 3 }}>
          No courses found. Make sure you are assigned to courses in the timetable.
        </Alert>
      )}

      {/* Course Selection */}
      {courses.length > 0 && (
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
      )}

      {loading ? (
        <Box display="flex" justifyContent="center" p={4}>
          <CircularProgress />
        </Box>
      ) : (
        <>
          {/* Stats Cards */}
          <Grid container spacing={2} mb={4}>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <Card>
                <CardContent sx={{ textAlign: "center" }}>
                  <PeopleIcon sx={{ fontSize: 40, color: "primary.main", mb: 1 }} />
                  <Typography color="textSecondary" gutterBottom>
                    Total Students
                  </Typography>
                  <Typography variant="h5" sx={{ fontWeight: "bold", color: "#1976d2" }}>
                    {stats.totalStudents}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <Card>
                <CardContent sx={{ textAlign: "center" }}>
                  <AssessmentIcon sx={{ fontSize: 40, color: "success.main", mb: 1 }} />
                  <Typography color="textSecondary" gutterBottom>
                    Attendance Rate
                  </Typography>
                  <Typography variant="h5" sx={{ fontWeight: "bold", color: "#4caf50" }}>
                    {stats.attendanceRate}%
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <Card>
                <CardContent sx={{ textAlign: "center" }}>
                  <AssignmentIcon sx={{ fontSize: 40, color: "warning.main", mb: 1 }} />
                  <Typography color="textSecondary" gutterBottom>
                    Assignment Submission
                  </Typography>
                  <Typography variant="h5" sx={{ fontWeight: "bold", color: "#ff9800" }}>
                    {stats.assignmentSubmissionRate}%
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <Card>
                <CardContent sx={{ textAlign: "center" }}>
                  <TrendingUpIcon sx={{ fontSize: 40, color: "info.main", mb: 1 }} />
                  <Typography color="textSecondary" gutterBottom>
                    Average Marks
                  </Typography>
                  <Typography variant="h5" sx={{ fontWeight: "bold", color: "#2196f3" }}>
                    {stats.avgMarks}%
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          </Grid>

          {/* Grade Distribution */}
          <Paper sx={{ p: 3, mb: 4 }}>
            <Typography variant="h6" mb={2}>
              📈 Grade Distribution
            </Typography>
            <Grid container spacing={1}>
              {Object.entries(gradeDistribution).map(([grade, count]) => (
                <Grid item xs={6} sm={3} key={grade}>
                  <Box textAlign="center">
                    <Chip
                      label={`${grade}: ${count}`}
                      color={count > 0 ? "primary" : "default"}
                      variant={count > 0 ? "filled" : "outlined"}
                    />
                  </Box>
                </Grid>
              ))}
            </Grid>
          </Paper>

          {/* Recent Attendance */}
          <Paper sx={{ p: 3, mb: 4 }}>
            <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
              <Typography variant="h6">
                📅 Recent Attendance ({stats.totalClasses} classes)
              </Typography>
              <Chip
                label={`Pass Rate: ${stats.passRate}%`}
                color={parseFloat(stats.passRate) >= 75 ? "success" : "warning"}
              />
            </Box>
            {attendanceData.length === 0 ? (
              <Typography color="textSecondary">No attendance data available</Typography>
            ) : (
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell><strong>Student</strong></TableCell>
                      <TableCell><strong>Date</strong></TableCell>
                      <TableCell><strong>Status</strong></TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {attendanceData.slice(0, 10).map((record) => (
                      <TableRow key={`${record.student_id}-${record.date}`}>
                        <TableCell>
                          {record.students?.name}
                          <br />
                          <Typography variant="caption" color="textSecondary">
                            {record.students?.register_number}
                          </Typography>
                        </TableCell>
                        <TableCell>{new Date(record.date).toLocaleDateString()}</TableCell>
                        <TableCell>
                          <Chip
                            label={record.status}
                            color={record.status === 'present' ? 'success' : 'error'}
                            size="small"
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </Paper>

          {/* Assignment Summary */}
          <Paper sx={{ p: 3, mb: 4 }}>
            <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
              <Typography variant="h6">
                📝 Assignment Summary ({stats.totalAssignments} assignments)
              </Typography>
              <Chip
                label={`Submission Rate: ${stats.assignmentSubmissionRate}%`}
                color={parseFloat(stats.assignmentSubmissionRate) >= 80 ? "success" : "warning"}
              />
            </Box>
            {assignmentData.length === 0 ? (
              <Typography color="textSecondary">No assignments data available</Typography>
            ) : (
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell><strong>Title</strong></TableCell>
                      <TableCell><strong>Student</strong></TableCell>
                      <TableCell><strong>Due Date</strong></TableCell>
                      <TableCell><strong>Status</strong></TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {assignmentData.slice(0, 10).map((assignment) => (
                      <TableRow key={assignment.id}>
                        <TableCell>{assignment.title}</TableCell>
                        <TableCell>
                          {assignment.students?.name}
                          <br />
                          <Typography variant="caption" color="textSecondary">
                            {assignment.students?.register_number}
                          </Typography>
                        </TableCell>
                        <TableCell>{new Date(assignment.due_date).toLocaleDateString()}</TableCell>
                        <TableCell>
                          <Chip
                            label={assignment.status || 'pending'}
                            color={
                              assignment.status === 'submitted' ? 'success' :
                              assignment.status === 'late' ? 'warning' : 'default'
                            }
                            size="small"
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </Paper>

          {/* Results Summary */}
          <Paper sx={{ p: 3 }}>
            <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
              <Typography variant="h6">
                🏆 Results Summary ({stats.totalResults} results)
              </Typography>
              <Chip
                label={`Pass Rate: ${stats.passRate}%`}
                color={parseFloat(stats.passRate) >= 75 ? "success" : "warning"}
              />
            </Box>
            {resultsData.length === 0 ? (
              <Typography color="textSecondary">No results data available</Typography>
            ) : (
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell><strong>Student</strong></TableCell>
                      <TableCell><strong>Semester</strong></TableCell>
                      <TableCell><strong>Internal</strong></TableCell>
                      <TableCell><strong>External</strong></TableCell>
                      <TableCell><strong>Total</strong></TableCell>
                      <TableCell><strong>Grade</strong></TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {resultsData.slice(0, 10).map((result) => (
                      <TableRow key={result.id}>
                        <TableCell>
                          {result.students?.name}
                          <br />
                          <Typography variant="caption" color="textSecondary">
                            {result.students?.register_number}
                          </Typography>
                        </TableCell>
                        <TableCell>{result.semester}</TableCell>
                        <TableCell>{result.internal_marks || '-'}</TableCell>
                        <TableCell>{result.external_marks || '-'}</TableCell>
                        <TableCell>
                          <Typography variant="body2" fontWeight="bold">
                            {result.total_marks || '-'}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Chip
                            label={result.grade}
                            color={
                              result.grade === 'F' ? 'error' :
                              ['S', 'A+', 'A'].includes(result.grade) ? 'success' : 'primary'
                            }
                            size="small"
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </Paper>
        </>
      )}
    </Box>
  );
};

export default TeacherReports;