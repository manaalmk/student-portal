import React, { useState, useEffect } from "react";
import {
  Box,
  Typography,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Grid,
  Chip,
  Alert,
  CircularProgress,
  Button,
  Card,
  CardContent,
  LinearProgress,
} from "@mui/material";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../supabaseClient";
import RefreshIcon from "@mui/icons-material/Refresh";
import AssessmentIcon from "@mui/icons-material/Assessment";
import PeopleIcon from "@mui/icons-material/People";
import SchoolIcon from "@mui/icons-material/School";

const TeacherAllAttendance = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [summaryData, setSummaryData] = useState([]);
  const [studentSummaryData, setStudentSummaryData] = useState([]);
  const [teacherRecords, setTeacherRecords] = useState([]);
  const [courses, setCourses] = useState([]);
  const [fetchError, setFetchError] = useState("");
  const [filters, setFilters] = useState({
    date_from: "",
    date_to: "",
    course_id: "",
    person_type: ""
  });

  useEffect(() => {
    fetchCourses();
    fetchData();
  }, []);

  useEffect(() => {
    fetchData();
  }, [filters]);

  const fetchCourses = async () => {
    try {
      const response = await fetch(`${process.env.REACT_APP_BACKEND_URL || 'http://localhost:5000'}/api/courses`);
      const data = await response.json();
      setCourses(data.courses || []);
    } catch (error) {
      console.error("Error fetching courses:", error);
    }
  };

  const fetchData = async () => {
    if (filters.person_type === "student") {
      await fetchStudentSubjectSummary();
    } else if (filters.person_type === "teacher") {
      await fetchTeacherRecords();
    } else {
      await fetchSubjectSummary();
    }
  };

  const fetchTeacherRecords = async () => {
    try {
      setLoading(true);
      setFetchError("");
      const queryParams = new URLSearchParams();

      // Remove person_type from query params for the dedicated teacher endpoint
      const { person_type, ...teacherFilters } = filters;
      Object.entries(teacherFilters).forEach(([key, value]) => {
        if (value) queryParams.append(key, value);
      });

      const url = `${process.env.REACT_APP_BACKEND_URL || 'http://localhost:5000'}/api/attendance/teacher-records?${queryParams}`;
      const response = await fetch(url);
      if (!response.ok) {
        const errText = await response.text();
        throw new Error(errText || "Failed to fetch teacher attendance records");
      }
      const data = await response.json();
      setTeacherRecords(data.records || []);
      setSummaryData([]);
      setStudentSummaryData([]);
    } catch (error) {
      console.error("Error fetching teacher attendance records:", error);
      setTeacherRecords([]);
      setSummaryData([]);
      setStudentSummaryData([]);
      setFetchError(error.message || "Error fetching teacher attendance records");
    } finally {
      setLoading(false);
    }
  };

  const fetchSubjectSummary = async () => {
    try {
      setLoading(true);
      const queryParams = new URLSearchParams();

      Object.entries(filters).forEach(([key, value]) => {
        if (value) queryParams.append(key, value);
      });

      const response = await fetch(
        `${process.env.REACT_APP_BACKEND_URL || 'http://localhost:5000'}/api/attendance/subject-summary?${queryParams}`
      );

      const data = await response.json();
      setSummaryData(data.summary || []);
      setStudentSummaryData([]); // Clear student data
    } catch (error) {
      console.error("Error fetching subject summary:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchStudentSubjectSummary = async () => {
    try {
      setLoading(true);
      const queryParams = new URLSearchParams();

      // Remove person_type from query params for student endpoint
      const { person_type, ...studentFilters } = filters;
      Object.entries(studentFilters).forEach(([key, value]) => {
        if (value) queryParams.append(key, value);
      });

      const response = await fetch(
        `${process.env.REACT_APP_BACKEND_URL || 'http://localhost:5000'}/api/attendance/student-subject-summary?${queryParams}`
      );

      const data = await response.json();
      setStudentSummaryData(data.student_summaries || []);
      setSummaryData([]); // Clear subject data
    } catch (error) {
      console.error("Error fetching student subject summary:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (field, value) => {
    setFilters(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const clearFilters = () => {
    setFilters({
      date_from: "",
      date_to: "",
      course_id: "",
      person_type: ""
    });
  };

  const getAttendanceColor = (percentage) => {
    if (percentage >= 80) return "success";
    if (percentage >= 60) return "warning";
    return "error";
  };

  const getAttendanceProgress = (percentage) => {
    return Math.min(percentage, 100);
  };

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "#f5f5f5", p: 3 }}>
      {/* Header */}
      <Box
        sx={{
          bgcolor: "green",
          color: "white",
          p: 3,
          borderRadius: 3,
          mb: 3,
          display: "flex",
          alignItems: "center",
          gap: 2
        }}
      >
        <AssessmentIcon fontSize="large" />
        <Box>
          <Typography variant="h4" fontWeight="bold">
            {filters.person_type === "teacher" ? "Teacher Attendance Records" : "Subject-wise Attendance Summary"}
          </Typography>
          <Typography variant="subtitle1">
            {filters.person_type === "teacher"
              ? "View all teacher attendance records and status."
              : "Overall attendance statistics for each subject."}
          </Typography>
        </Box>
      </Box>

      {/* Summary Cards */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        {filters.person_type === "student" ? (
          // Student Summary Cards
          <>
            <Grid size={{ xs: 12, md: 3 }}>
              <Card>
                <CardContent>
                  <Box display="flex" alignItems="center" gap={1}>
                    <PeopleIcon color="primary" />
                    <Typography variant="h6">Total Students</Typography>
                  </Box>
                  <Typography variant="h3" color="primary" fontWeight="bold">
                    {studentSummaryData.length}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid size={{ xs: 12, md: 3 }}>
              <Card>
                <CardContent>
                  <Box display="flex" alignItems="center" gap={1}>
                    <SchoolIcon color="secondary" />
                    <Typography variant="h6">Total Classes</Typography>
                  </Box>
                  <Typography variant="h3" color="secondary" fontWeight="bold">
                    {studentSummaryData.reduce((sum, student) => sum + student.total_classes, 0)}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid size={{ xs: 12, md: 3 }}>
              <Card>
                <CardContent>
                  <Box display="flex" alignItems="center" gap={1}>
                    <PeopleIcon color="success" />
                    <Typography variant="h6">Avg Attendance</Typography>
                  </Box>
                  <Typography variant="h3" color="success.main" fontWeight="bold">
                    {studentSummaryData.length > 0
                      ? (studentSummaryData.reduce((sum, student) => sum + student.overall_percentage, 0) / studentSummaryData.length).toFixed(1)
                      : 0
                    }%
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid size={{ xs: 12, md: 3 }}>
              <Card>
                <CardContent>
                  <Box display="flex" alignItems="center" gap={1}>
                    <RefreshIcon color="info" />
                    <Typography variant="h6">Present Records</Typography>
                  </Box>
                  <Typography variant="h3" color="info.main" fontWeight="bold">
                    {studentSummaryData.reduce((sum, student) => sum + student.total_present, 0)}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          </>
        ) : filters.person_type === "teacher" ? (
          // Teacher Summary Cards
          <>
            <Grid size={{ xs: 12, md: 3 }}>
              <Card>
                <CardContent>
                  <Box display="flex" alignItems="center" gap={1}>
                    <PeopleIcon color="primary" />
                    <Typography variant="h6">Total Records</Typography>
                  </Box>
                  <Typography variant="h3" color="primary" fontWeight="bold">
                    {teacherRecords.length}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid size={{ xs: 12, md: 3 }}>
              <Card>
                <CardContent>
                  <Box display="flex" alignItems="center" gap={1}>
                    <SchoolIcon color="secondary" />
                    <Typography variant="h6">Assigned Classes</Typography>
                  </Box>
                  <Typography variant="h3" color="secondary" fontWeight="bold">
                    {Array.from(new Set(teacherRecords.map(record => record.period))).length}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid size={{ xs: 12, md: 3 }}>
              <Card>
                <CardContent>
                  <Box display="flex" alignItems="center" gap={1}>
                    <PeopleIcon color="success" />
                    <Typography variant="h6">Present Records</Typography>
                  </Box>
                  <Typography variant="h3" color="success.main" fontWeight="bold">
                    {teacherRecords.filter(record => String(record.status || "").toLowerCase() === "present").length}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid size={{ xs: 12, md: 3 }}>
              <Card>
                <CardContent>
                  <Box display="flex" alignItems="center" gap={1}>
                    <RefreshIcon color="info" />
                    <Typography variant="h6">Manual Records</Typography>
                  </Box>
                  <Typography variant="h3" color="info.main" fontWeight="bold">
                    {teacherRecords.filter(record => String(record.mode || "").toLowerCase() === "manual").length}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          </>
        ) : (
          // Subject Summary Cards
          <>
            <Grid size={{ xs: 12, md: 3 }}>
              <Card>
                <CardContent>
                  <Box display="flex" alignItems="center" gap={1}>
                    <SchoolIcon color="primary" />
                    <Typography variant="h6">Total Subjects</Typography>
                  </Box>
                  <Typography variant="h3" color="primary" fontWeight="bold">
                    {summaryData.length}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid size={{ xs: 12, md: 3 }}>
              <Card>
                <CardContent>
                  <Box display="flex" alignItems="center" gap={1}>
                    <PeopleIcon color="secondary" />
                    <Typography variant="h6">Total Classes</Typography>
                  </Box>
                  <Typography variant="h3" color="secondary" fontWeight="bold">
                    {summaryData.reduce((sum, subject) => sum + subject.total_classes, 0)}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid size={{ xs: 12, md: 3 }}>
              <Card>
                <CardContent>
                  <Box display="flex" alignItems="center" gap={1}>
                    <PeopleIcon color="success" />
                    <Typography variant="h6">Avg Attendance</Typography>
                  </Box>
                  <Typography variant="h3" color="success.main" fontWeight="bold">
                    {summaryData.length > 0
                      ? (summaryData.reduce((sum, subject) => sum + subject.attendance_percentage, 0) / summaryData.length).toFixed(1)
                      : 0
                    }%
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid size={{ xs: 12, md: 3 }}>
              <Card>
                <CardContent>
                  <Box display="flex" alignItems="center" gap={1}>
                    <RefreshIcon color="info" />
                    <Typography variant="h6">Present Records</Typography>
                  </Box>
                  <Typography variant="h3" color="info.main" fontWeight="bold">
                    {summaryData.reduce((sum, subject) => sum + subject.present_count, 0)}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          </>
        )}
      </Grid>

      {/* Filters */}
      <Paper sx={{ p: 3, mb: 3 }}>
        <Typography variant="h6" gutterBottom>
          Filters
        </Typography>
        <Grid container spacing={2} alignItems="center">
          <Grid size={{ xs: 12, md: 2 }}>
            <TextField
              fullWidth
              label="From Date"
              type="date"
              value={filters.date_from}
              onChange={(e) => handleFilterChange("date_from", e.target.value)}
              InputLabelProps={{ shrink: true }}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 2 }}>
            <TextField
              fullWidth
              label="To Date"
              type="date"
              value={filters.date_to}
              onChange={(e) => handleFilterChange("date_to", e.target.value)}
              InputLabelProps={{ shrink: true }}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 3 }}>
            <FormControl fullWidth>
              <InputLabel>Course</InputLabel>
              <Select
                value={filters.course_id}
                onChange={(e) => handleFilterChange("course_id", e.target.value)}
                label="Course"
              >
                <MenuItem value="">All Courses</MenuItem>
                {courses.map(course => (
                  <MenuItem key={course.id} value={course.id}>
                    {course.name} ({course.code})
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid size={{ xs: 12, md: 2 }}>
            <FormControl fullWidth>
              <InputLabel>Person Type</InputLabel>
              <Select
                value={filters.person_type}
                onChange={(e) => handleFilterChange("person_type", e.target.value)}
                label="Person Type"
              >
                <MenuItem value="">All</MenuItem>
                <MenuItem value="student">Students</MenuItem>
                <MenuItem value="teacher">Teachers</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid size={{ xs: 12, md: 3 }}>
            <Box display="flex" gap={1}>
              <Button
                variant="outlined"
                onClick={clearFilters}
                fullWidth
              >
                Clear Filters
              </Button>
              <Button
                variant="contained"
                onClick={fetchData}
                startIcon={<RefreshIcon />}
                fullWidth
              >
                Refresh
              </Button>
            </Box>
          </Grid>
        </Grid>
      </Paper>

      {/* Main Content */}
      <Paper sx={{ p: 3 }}>
        {fetchError && (
          <Box mb={2}>
            <Alert severity="error">{fetchError}</Alert>
          </Box>
        )}
        {filters.person_type === "student" ? (
          // Student-wise Summary Table
          <>
            <Typography variant="h6" gutterBottom>
              Student-wise Attendance Summary
            </Typography>

            {loading ? (
              <Box display="flex" justifyContent="center" p={3}>
                <CircularProgress />
              </Box>
            ) : studentSummaryData.length === 0 ? (
              <Alert severity="info">No student attendance data found for the selected filters.</Alert>
            ) : (
              <TableContainer>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell><strong>Student</strong></TableCell>
                      <TableCell><strong>Roll No</strong></TableCell>
                      <TableCell align="center"><strong>Total Classes</strong></TableCell>
                      <TableCell align="center"><strong>Present</strong></TableCell>
                      <TableCell align="center"><strong>Absent</strong></TableCell>
                      <TableCell align="center"><strong>Late</strong></TableCell>
                      <TableCell align="center"><strong>Overall %</strong></TableCell>
                      <TableCell><strong>Subject Details</strong></TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {studentSummaryData.map((student, index) => (
                      <TableRow key={index} hover>
                        <TableCell>
                          <Typography variant="body2" fontWeight="medium">
                            {student.student_name}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Chip
                            label={student.roll_no}
                            size="small"
                            variant="outlined"
                          />
                        </TableCell>
                        <TableCell align="center">
                          <Chip
                            label={student.total_classes}
                            size="small"
                            variant="outlined"
                          />
                        </TableCell>
                        <TableCell align="center">
                          <Chip
                            label={student.total_present}
                            size="small"
                            color="success"
                          />
                        </TableCell>
                        <TableCell align="center">
                          <Chip
                            label={student.total_absent}
                            size="small"
                            color="error"
                          />
                        </TableCell>
                        <TableCell align="center">
                          <Chip
                            label={student.total_late}
                            size="small"
                            color="warning"
                          />
                        </TableCell>
                        <TableCell align="center">
                          <Box display="flex" alignItems="center" gap={1}>
                            <LinearProgress
                              variant="determinate"
                              value={Math.min(student.overall_percentage, 100)}
                              color={student.overall_percentage >= 80 ? "success" : student.overall_percentage >= 60 ? "warning" : "error"}
                              sx={{ width: 60, height: 8, borderRadius: 4 }}
                            />
                            <Typography variant="body2" fontWeight="bold">
                              {student.overall_percentage}%
                            </Typography>
                          </Box>
                        </TableCell>
                        <TableCell>
                          <Box>
                            {student.subjects.slice(0, 3).map((subject, subjIndex) => (
                              <Box key={subjIndex} sx={{ mb: 1 }}>
                                <Typography variant="caption" fontWeight="medium">
                                  {subject.subject}: {subject.attendance_percentage}%
                                </Typography>
                                <LinearProgress
                                  variant="determinate"
                                  value={Math.min(subject.attendance_percentage, 100)}
                                  color={subject.attendance_percentage >= 80 ? "success" : subject.attendance_percentage >= 60 ? "warning" : "error"}
                                  sx={{ height: 4, borderRadius: 2, mt: 0.5 }}
                                />
                              </Box>
                            ))}
                            {student.subjects.length > 3 && (
                              <Typography variant="caption" color="text.secondary">
                                +{student.subjects.length - 3} more subjects
                              </Typography>
                            )}
                          </Box>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </>
        ) : filters.person_type === "teacher" ? (
          // Teacher Attendance Records Table
          <>
            <Typography variant="h6" gutterBottom>
              Teacher Attendance Records
            </Typography>

            {loading ? (
              <Box display="flex" justifyContent="center" p={3}>
                <CircularProgress />
              </Box>
            ) : teacherRecords.length === 0 ? (
              <Alert severity="info">No teacher attendance data found for the selected filters.</Alert>
            ) : (
              <TableContainer>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell><strong>Teacher</strong></TableCell>
                      <TableCell><strong>Subject</strong></TableCell>
                      <TableCell><strong>Course</strong></TableCell>
                      <TableCell align="center"><strong>Period</strong></TableCell>
                      <TableCell align="center"><strong>Date</strong></TableCell>
                      <TableCell align="center"><strong>Status</strong></TableCell>
                      <TableCell align="center"><strong>Mode</strong></TableCell>
                      <TableCell><strong>Remarks</strong></TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {teacherRecords.map((record, index) => (
                      <TableRow key={index} hover>
                        <TableCell>{record.person_name || record.teacher_name || "Unknown"}</TableCell>
                        <TableCell>{record.subject || record.course_code || "N/A"}</TableCell>
                        <TableCell>{record.courses?.name || "N/A"}</TableCell>
                        <TableCell align="center">{record.period}</TableCell>
                        <TableCell align="center">{record.date}</TableCell>
                        <TableCell align="center">
                          <Chip
                            label={record.status}
                            color={getAttendanceColor(record.status === "Present" ? 100 : record.status === "Absent" ? 0 : 50)}
                            size="small"
                          />
                        </TableCell>
                        <TableCell align="center">
                          <Chip
                            label={record.mode}
                            size="small"
                          />
                        </TableCell>
                        <TableCell>{record.remarks || "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </>
        ) : (
          // Subject-wise Summary Table
          <>
            <Typography variant="h6" gutterBottom>
              Subject-wise Attendance Details
            </Typography>

            {loading ? (
              <Box display="flex" justifyContent="center" p={3}>
                <CircularProgress />
              </Box>
            ) : summaryData.length === 0 ? (
              <Alert severity="info">No attendance data found for the selected filters.</Alert>
            ) : (
              <TableContainer>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell><strong>Subject</strong></TableCell>
                      <TableCell><strong>Course</strong></TableCell>
                      <TableCell align="center"><strong>Total Classes</strong></TableCell>
                      <TableCell align="center"><strong>Present</strong></TableCell>
                      <TableCell align="center"><strong>Absent</strong></TableCell>
                      <TableCell align="center"><strong>Late</strong></TableCell>
                      <TableCell align="center"><strong>Attendance %</strong></TableCell>
                      <TableCell align="center"><strong>AI Records</strong></TableCell>
                      <TableCell align="center"><strong>Manual Records</strong></TableCell>
                      <TableCell align="center"><strong>{filters.person_type === "teacher" ? "Unique Teachers" : "Unique Students"}</strong></TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {summaryData.map((subject, index) => (
                      <TableRow key={index} hover>
                        <TableCell>
                          <Typography variant="body2" fontWeight="medium">
                            {subject.subject}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2">
                            {subject.course_name}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {subject.course_code} (Y{subject.course_year} S{subject.course_semester})
                          </Typography>
                        </TableCell>
                        <TableCell align="center">
                          <Chip
                            label={subject.total_classes}
                            size="small"
                            variant="outlined"
                          />
                        </TableCell>
                        <TableCell align="center">
                          <Chip
                            label={subject.present_count}
                            size="small"
                            color="success"
                          />
                        </TableCell>
                        <TableCell align="center">
                          <Chip
                            label={subject.absent_count}
                            size="small"
                            color="error"
                          />
                        </TableCell>
                        <TableCell align="center">
                          <Chip
                            label={subject.late_count}
                            size="small"
                            color="warning"
                          />
                        </TableCell>
                        <TableCell align="center">
                          <Box display="flex" alignItems="center" gap={1}>
                            <LinearProgress
                              variant="determinate"
                              value={getAttendanceProgress(subject.attendance_percentage)}
                              color={getAttendanceColor(subject.attendance_percentage)}
                              sx={{ width: 60, height: 8, borderRadius: 4 }}
                            />
                            <Typography variant="body2" fontWeight="bold">
                              {subject.attendance_percentage}%
                            </Typography>
                          </Box>
                        </TableCell>
                        <TableCell align="center">
                          <Chip
                            label={subject.ai_count}
                            size="small"
                            color="info"
                          />
                        </TableCell>
                        <TableCell align="center">
                          <Chip
                            label={subject.manual_count}
                            size="small"
                            color="secondary"
                          />
                        </TableCell>
                        <TableCell align="center">
                          <Chip
                            label={filters.person_type === "teacher" ? subject.unique_teachers_count ?? 0 : subject.unique_students_count}
                            size="small"
                            variant="outlined"
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </>
        )}
      </Paper>
    </Box>
  );
};

export default TeacherAllAttendance;