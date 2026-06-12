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
  LinearProgress,
  Tabs,
  Tab,
  Chip,
  Alert,
  AlertTitle,
} from "@mui/material";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../supabaseClient";
import RefreshIcon from "@mui/icons-material/Refresh";

const StudentAttendance = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(false);
  const [attendance, setAttendance] = useState([]);
  const [statistics, setStatistics] = useState({
    totalMarked: 0,
    present: 0,
    absent: 0,
    late: 0,
    overallPercentage: 0,
  });
  const [tabValue, setTabValue] = useState(0);
  const [error, setError] = useState(null);

  const fetchAttendance = useCallback(async () => {
    try {
      setError(null);
      // Get current user
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate("/");
        return;
      }

      // Fetch from SECURE backend API with auth token
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      console.log("API URL:", process.env.REACT_APP_API_URL);
      const apiUrl = process.env.REACT_APP_API_URL;

console.log("API URL =", apiUrl);

const url = `${apiUrl}/api/my-attendance`;

console.log("Calling:", url);

const response = await fetch(url, {
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  },
});

console.log("Status:", response.status);
      const text = await response.text();

      let data;
      try {
        data = JSON.parse(text);
      } catch (e) {
        console.error("Backend returned HTML instead of JSON:", text);
        throw new Error("Backend returned invalid response.");

}
      console.log('my-attendance response', response.status, data);

      if (response.ok && data.success) {
        const name = data.studentName || user.user_metadata?.full_name || user.email?.split('@')[0] || 'Student';
        setAttendance(data.records || []);
        setStatistics(data.stats || {});
      } else {
        console.error('my-attendance fetch failed', response.status, data);

        // Fallback to direct Supabase if API not available
        const { data: userProfile, error: profileError } = await supabase
          .from("students")
          .select("*")
          .eq("user_id", user.id)
          .single();

        if (profileError) {
          console.error("Student profile lookup error:", profileError);
        }

        const studentId = userProfile?.id;
        const name = userProfile?.name || user.user_metadata?.full_name || user.email?.split('@')[0] || 'Student';

        const query = supabase
          .from("attendance")
          .select("*")
          .order("date", { ascending: false });

        let attendanceData = null;
        if (studentId) {
          const { data } = await query.eq("student_id", studentId);
          attendanceData = data;
        } else {
          const { data } = await query.eq("student_name", name);
          attendanceData = data;
        }

        if (attendanceData) {
          setAttendance(attendanceData);

          // Calculate statistics
          const total = attendanceData.length;
          const present = attendanceData.filter(a => {
            const status = String(a.status || "").toLowerCase();
            return status === "present" || status === "marked";
          }).length;
          const absent = attendanceData.filter(a => String(a.status || "").toLowerCase() === "absent").length;
          const late = attendanceData.filter(a => String(a.status || "").toLowerCase() === "late").length;
          const percentage = total > 0 ? ((present / total) * 100).toFixed(2) : 0;

          setStatistics({
            totalMarked: total,
            present,
            absent,
            late,
            overallPercentage: percentage,
          });
        }
      }

      setLoading(false);
    } catch (error) {
      console.error("Error fetching attendance:", error);
      setError("Failed to fetch attendance records. Please try again.");
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    fetchAttendance();
    // Auto-refresh every 10 seconds
    const interval = setInterval(fetchAttendance, 10000);
    return () => clearInterval(interval);
  }, [fetchAttendance]);

  const getStatusColor = (status) => {
    const normalized = String(status || "").toLowerCase();
    switch (normalized) {
      case "present":
        return "#4caf50";
      case "absent":
        return "#f44336";
      case "late":
        return "#ff9800";
      default:
        return "#9e9e9e";
    }
  };

  const getStatusBgColor = (status) => {
    switch (status) {
      case "present":
        return "#e8f5e9";
      case "absent":
        return "#ffebee";
      case "late":
        return "#fff3e0";
      default:
        return "#f5f5f5";
    }
  };

  const handleRefresh = () => {
    setRefresh(true);
    fetchAttendance().finally(() => setRefresh(false));
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="80vh">
        <CircularProgress />
      </Box>
    );
  }

  const bySubjectRecords = {};
  attendance.forEach(record => {
    if (!bySubjectRecords[record.subject]) {
      bySubjectRecords[record.subject] = [];
    }
    bySubjectRecords[record.subject].push(record);
  });

  return (
    <Box sx={{ p: 3, bgcolor: "#f5f5f5", minHeight: "100vh" }}>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
        <Button 
          variant="outlined" 
          onClick={() => navigate("/student/dashboard")}
        >
          ← Back to Dashboard
        </Button>
        <Button
          variant="outlined"
          startIcon={<RefreshIcon />}
          onClick={handleRefresh}
          disabled={refresh}
        >
          Refresh
        </Button>
      </Box>

      <Typography variant="h4" fontWeight="bold" mb={3}>
        📊 My Attendance
      </Typography>

      {/* Error Alert */}
      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          <AlertTitle>Error</AlertTitle>
          {error}
        </Alert>
      )}

      {/* Overall Statistics Cards */}
      <Grid container spacing={2} mb={4}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Card sx={{ height: "100%", bgcolor: "#fff8e1" }}>
            <CardContent>
              <Typography variant="h6" color="textSecondary" gutterBottom>
                Total Classes
              </Typography>
              <Typography variant="h3" fontWeight="bold" sx={{ color: "#f57f17" }}>
                {statistics.totalMarked}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Card sx={{ height: "100%", bgcolor: "#e8f5e9" }}>
            <CardContent>
              <Typography variant="h6" color="textSecondary" gutterBottom>
                Present ✓
              </Typography>
              <Typography variant="h3" fontWeight="bold" sx={{ color: "#4caf50" }}>
                {statistics.present}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Card sx={{ height: "100%", bgcolor: "#ffebee" }}>
            <CardContent>
              <Typography variant="h6" color="textSecondary" gutterBottom>
                Absent ✗
              </Typography>
              <Typography variant="h3" fontWeight="bold" sx={{ color: "#f44336" }}>
                {statistics.absent}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Card sx={{ height: "100%", bgcolor: "#e3f2fd" }}>
            <CardContent>
              <Typography variant="h6" color="textSecondary" gutterBottom>
                Attendance Rate
              </Typography>
              <Typography variant="h3" fontWeight="bold" sx={{ color: "#1976d2" }}>
                {statistics.overallPercentage}%
              </Typography>
              <LinearProgress
                variant="determinate"
                value={Math.min(statistics.overallPercentage, 100)}
                sx={{
                  mt: 1,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: "#e0e0e0",
                  "& .MuiLinearProgress-bar": {
                    backgroundColor: statistics.overallPercentage >= 75 ? "#4caf50" : "#ff9800",
                  },
                }}
              />
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Attendance Alerts */}
      {statistics.overallPercentage < 75 && statistics.totalMarked > 0 && (
        <Alert severity="warning" sx={{ mb: 3 }}>
          <AlertTitle>⚠️ Attendance Shortage</AlertTitle>
          Your attendance is below 75%. You should attend {Math.ceil(statistics.totalMarked * 0.75) - statistics.present} more classes to meet the required attendance percentage.
        </Alert>
      )}

      {statistics.overallPercentage >= 75 && statistics.totalMarked > 0 && (
        <Alert severity="success" sx={{ mb: 3 }}>
          <AlertTitle>✓ Good Attendance</AlertTitle>
          Great job! Your attendance is above the required 75%. Keep up the excellent work!
        </Alert>
      )}

      {statistics.totalMarked === 0 && (
        <Alert severity="info" sx={{ mb: 3 }}>
          <AlertTitle>ℹ️ No Records</AlertTitle>
          No attendance records found yet. Records will appear once you're marked as present in a class.
        </Alert>
      )}

      {/* Tabs for Overall and Per-Subject */}
      <Paper sx={{ mb: 3 }}>
        <Tabs value={tabValue} onChange={(e, newValue) => setTabValue(newValue)}>
          <Tab label={`Overall Attendance (${attendance.length})`} />
          <Tab label={`By Subject (${Object.keys(bySubjectRecords).length})`} />
        </Tabs>
      </Paper>

      {/* Tab 0: All Attendance Records */}
      {tabValue === 0 && (
        <TableContainer component={Paper}>
          <Table>
            <TableHead>
              <TableRow sx={{ bgcolor: "#f5f5f5" }}>
                <TableCell><strong>Date</strong></TableCell>
                <TableCell><strong>Time</strong></TableCell>
                <TableCell><strong>Subject</strong></TableCell>
                <TableCell><strong>Period</strong></TableCell>
<TableCell><strong>Status</strong></TableCell>
<TableCell><strong>Mode</strong></TableCell>
                <TableCell><strong>Confidence</strong></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {attendance.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} align="center">
                    <Typography variant="body1" color="textSecondary" py={4}>
                      No attendance records found.
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                attendance.map((record) => (
                  <TableRow key={record.id} sx={{ bgcolor: getStatusBgColor(record.status) }}>
                    <TableCell>{new Date(record.date).toLocaleDateString()}</TableCell>
                    <TableCell>{record.time || "N/A"}</TableCell>
                    <TableCell>{record.subject || "N/A"}</TableCell>
                    <TableCell>{record.period || "N/A"}</TableCell>
                    <TableCell>
                        <Chip
                          label={record.status?.toUpperCase()}
                          sx={{
                            backgroundColor: getStatusColor(record.status),
                            color: "white",
                            fontWeight: "bold",
                          }}
                        />
                        <Chip 
                          label={record.mode || 'AI'} 
                          size="small"
                          sx={{ ml: 1, fontSize: '0.7rem', bgcolor: record.mode === 'AI' ? '#e3f2fd' : '#fff3e0', color: record.mode === 'AI' ? '#1976d2' : '#ff9800' }}
                        />

                    </TableCell>
                    <TableCell>
                      {record.marked_by_ai && record.confidence_score ? (
                        <Typography variant="body2">
                          {(record.confidence_score * 100).toFixed(1)}%
                        </Typography>
                      ) : (
                        <Typography variant="body2" color="textSecondary">
                          Manual
                        </Typography>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* Tab 1: Subject-wise Breakdown */}
      {tabValue === 1 && (
        <Grid container spacing={2}>
          {Object.keys(bySubjectRecords).length === 0 ? (
            <Grid size={{ xs: 12 }}>
              <Paper sx={{ p: 3, textAlign: "center" }}>
                <Typography color="textSecondary">No subject data available</Typography>
              </Paper>
            </Grid>
          ) : (
            Object.entries(bySubjectRecords).map(([subject, records]) => {
              const presentCount = records.filter(r => String(r.status || "").toLowerCase() === "present").length;
              const percentage = ((presentCount / records.length) * 100).toFixed(2);
              const statusBreakdown = {
                present: records.filter(r => String(r.status || "").toLowerCase() === "present").length,
                absent: records.filter(r => String(r.status || "").toLowerCase() === "absent").length,
                late: records.filter(r => String(r.status || "").toLowerCase() === "late").length,
              };

              return (
                <Grid item xs={12} md={6} key={subject}>
                  <Card>
                    <CardContent>
                      <Typography variant="h6" fontWeight="bold" mb={2}>
                        {subject}
                      </Typography>
                      <Box mb={2}>
                        <Box display="flex" justifyContent="space-between" mb={1}>
                          <Typography variant="body2">Attendance Rate</Typography>
                          <Typography variant="body2" fontWeight="bold">{percentage}%</Typography>
                        </Box>
                        <LinearProgress
                          variant="determinate"
                          value={Math.min(percentage, 100)}
                          sx={{
                            height: 10,
                            borderRadius: 5,
                            backgroundColor: "#e0e0e0",
                            "& .MuiLinearProgress-bar": {
                              backgroundColor: percentage >= 75 ? "#4caf50" : "#ff9800",
                            },
                          }}
                        />
                      </Box>
                      <Grid container spacing={1}>
                        <Grid size={{ xs: 4 }}>
                          <Box sx={{ p: 1, bgcolor: "#e8f5e9", borderRadius: 1, textAlign: "center" }}>
                            <Typography variant="h6" sx={{ color: "#4caf50" }}>
                              {statusBreakdown.present}
                            </Typography>
                            <Typography variant="caption">Present</Typography>
                          </Box>
                        </Grid>
                        <Grid size={{ xs: 4 }}>
                          <Box sx={{ p: 1, bgcolor: "#ffebee", borderRadius: 1, textAlign: "center" }}>
                            <Typography variant="h6" sx={{ color: "#f44336" }}>
                              {statusBreakdown.absent}
                            </Typography>
                            <Typography variant="caption">Absent</Typography>
                          </Box>
                        </Grid>
                        <Grid size={{ xs: 4 }}>
                          <Box sx={{ p: 1, bgcolor: "#fff3e0", borderRadius: 1, textAlign: "center" }}>
                            <Typography variant="h6" sx={{ color: "#ff9800" }}>
                              {statusBreakdown.late}
                            </Typography>
                            <Typography variant="caption">Late</Typography>
                          </Box>
                        </Grid>
                      </Grid>
                      <Typography variant="caption" color="textSecondary" sx={{ mt: 2, display: "block" }}>
                        Total: {records.length} classes
                      </Typography>
                    </CardContent>
                  </Card>
                </Grid>
              );
            })
          )}
        </Grid>
      )}
    </Box>
  );
};

export default StudentAttendance;
