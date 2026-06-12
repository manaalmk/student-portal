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
  Button,
  Grid,
  Card,
  CardContent,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  CircularProgress,
  Chip,
  InputAdornment,
} from "@mui/material";
import {
  Search as SearchIcon,
  Close as CloseIcon,
  Visibility as VisibilityIcon,
  GetApp as DownloadIcon,
} from "@mui/icons-material";
import { supabase } from "../../supabaseClient";
import { useNavigate } from "react-router-dom";

const TeacherStudentsList = () => {
  const navigate = useNavigate();
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterSemester, setFilterSemester] = useState("");
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  // Fetch all students with their details
  useEffect(() => {
    const fetchStudents = async () => {
      try {
        const { data: { user }, error: userError } = await supabase.auth.getUser();
        console.log("🔐 Auth check - User:", user, "Error:", userError);
        
        if (userError || !user) {
          console.log("❌ No user logged in, redirecting to login");
          alert("Please log in first!");
          navigate("/");
          return;
        }

        console.log("✅ User authenticated:", user.id, user.email);

        // Verify teacher access
        const { data: userRow, error: userRowError } = await supabase
          .from("users")
          .select("*")
          .eq("auth_id", user.id)
          .single();

        console.log("👤 User lookup result:", { userRow, userRowError });

        if (userRowError || !userRow) {
          console.log("❌ User not found in users table or not a teacher");
          alert("Access denied. Please log in as a teacher. User not found in system.");
          navigate("/");
          return;
        }

        if (userRow.role !== 'teacher') {
          console.log("❌ User is not a teacher, role:", userRow.role);
          alert("Access denied. Teachers only. Your role: " + userRow.role);
          navigate("/");
          return;
        }

        console.log("✅ Teacher access verified for:", userRow.email);

        // Get all student profiles via backend API
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        console.log("🔑 Session data:", { session, sessionError });
        
        let token = session?.access_token;
        
        // If no session token, try to get from user
        if (!token) {
          const { data: { user }, error: userError } = await supabase.auth.getUser();
          console.log("👤 User data for token:", { user, userError });
          
          // For Supabase, we need to get the JWT token from the session
          // If session doesn't have it, the user might need to refresh
          if (user) {
            // Try refreshing the session
            const { data: refreshData, error: refreshError } = await supabase.auth.refreshSession();
            console.log("🔄 Refresh session result:", { refreshData, refreshError });
            token = refreshData?.session?.access_token;
          }
        }
        
        if (!token) {
          console.log("❌ No access token available after all attempts");
          alert("Authentication error. Please log in again.");
          navigate("/");
          return;
        }

        console.log("✅ Using access token for API call");
        const response = await fetch('http://localhost:5000/api/teacher/students', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        });

        if (!response.ok) {
          const errorData = await response.json();
          console.log("❌ Backend API error:", response.status, errorData);
          alert("Failed to load students: " + (errorData.error || "Unknown error"));
          return;
        }

        const apiData = await response.json();
        console.log("✅ Backend API response:", apiData);

        if (!apiData.success) {
          console.log("❌ API returned success=false:", apiData);
          alert("Failed to load students: " + (apiData.error || "API error"));
          return;
        }

        console.log("✅ Setting students state with", (apiData.students || []).length, "students");
        setStudents(apiData.students || []);
      } catch (err) {
        console.error("Unexpected error:", err);
        alert("Error: " + err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchStudents();
  }, [navigate]);

  // Filter students based on search and filter
  const filteredStudents = students.filter((student) => {
    if (!student) return false;

    // Search term matching - case insensitive
    let matchesSearch = true;
    if (searchTerm && searchTerm.trim() !== "") {
      const searchLower = searchTerm.trim().toLowerCase();
      const name = (student.name || "").toLowerCase();
      const registerNum = (student.register_number || "").toLowerCase();
      const email = (student.email || "").toLowerCase();
      const personalEmail = (student.personal_email || "").toLowerCase();

      matchesSearch =
        name.includes(searchLower) ||
        registerNum.includes(searchLower) ||
        email.includes(searchLower) ||
        personalEmail.includes(searchLower);

      console.log(`🔎 Search "${searchTerm}":`, {
        searching_for: searchLower,
        student_name: name,
        matched: matchesSearch,
        student: { name: student.name, register_number: student.register_number, email: student.email }
      });
    } else {
      console.log("📭 No search term, showing all students");
    }

    // Semester filter
    let matchesSemester = true;
    if (filterSemester && filterSemester !== "") {
      matchesSemester = student.semester?.toString() === filterSemester;
    }

    return matchesSearch && matchesSemester;
  });

  console.log("📊 FILTER RESULT:", {
    total_students: students.length,
    search_term: searchTerm,
    filter_semester: filterSemester,
    filtered_results: filteredStudents.length,
    students_list: students.map(s => ({ name: s.name, register: s.register_number }))
  });

  // Export to CSV
  const handleExportCSV = () => {
    const headers = [
      "Name",
      "USN",
      "Email",
      "Personal Email",
      "Department",
      "Year",
      "Semester",
      "CGPA",
      "Phone",
      "WhatsApp",
      "Current Address",
      "Parents Name",
      "Parents Phone",
    ];

    const rows = filteredStudents.map((s) => [
      s.name || "",
      s.register_number || "",
      s.email || "",
      s.personal_email || "",
      s.department || "",
      s.year || "",
      s.semester || "",
      s.cgpa || "",
      s.phone || "",
      s.whatsapp_number || "",
      s.current_address || "",
      s.parents_name || "",
      s.parents_number || "",
    ]);

    const csvContent = [
      headers.join(","),
      ...rows.map((row) =>
        row.map((cell) => `"${cell?.toString().replace(/"/g, '""') || ""}"`).join(",")
      ),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);

    link.setAttribute("href", url);
    link.setAttribute("download", `students_${new Date().toISOString().split("T")[0]}.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (loading)
    return (
      <Box sx={{ display: "flex", justifyContent: "center", alignItems: "center", height: "100vh" }}>
        <CircularProgress />
      </Box>
    );

  return (
    <Box sx={{ p: 3 }}>
      <Button variant="outlined" onClick={() => navigate("/teacher")} sx={{ mb: 3 }}>
        ← Back to Dashboard
      </Button>

      <Paper sx={{ p: 3 }}>
        {/* Header */}
        <Typography variant="h4" sx={{ mb: 3, fontWeight: "bold" }}>
          📋 Students Directory
        </Typography>

        {/* Stats Cards */}
        <Grid container spacing={2} sx={{ mb: 3 }}>
          <Grid sx={{ width: { xs: "100%", sm: "50%", lg: "25%" } }}>
            <Card>
              <CardContent sx={{ textAlign: "center" }}>
                <Typography color="textSecondary" gutterBottom>
                  Total Students
                </Typography>
                <Typography variant="h5">{students.length}</Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid sx={{ width: { xs: "100%", sm: "50%", lg: "25%" } }}>
            <Card>
              <CardContent sx={{ textAlign: "center" }}>
                <Typography color="textSecondary" gutterBottom>
                  Filtered Results
                </Typography>
                <Typography variant="h5">{filteredStudents.length}</Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid sx={{ width: { xs: "100%", sm: "50%", lg: "25%" } }}>
            <Card>
              <CardContent sx={{ textAlign: "center" }}>
                <Typography color="textSecondary" gutterBottom>
                  Avg CGPA
                </Typography>
                <Typography variant="h5">
                  {students.length > 0
                    ? (
                        students.reduce((sum, s) => sum + (parseFloat(s.cgpa) || 0), 0) /
                        students.length
                      ).toFixed(2)
                    : "N/A"}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid sx={{ width: { xs: "100%", sm: "50%", lg: "25%" } }}>
            <Card>
              <CardContent sx={{ textAlign: "center" }}>
                <Button
                  size="small"
                  startIcon={<DownloadIcon />}
                  onClick={handleExportCSV}
                  variant="contained"
                >
                  Export CSV
                </Button>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        {/* Search and Filter */}
        <Grid container spacing={2} sx={{ mb: 3 }}>
          <Grid size={{ xs: 12, sm: 8 }}>
            <TextField
              fullWidth
              placeholder="Search by name, USN, email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon />
                  </InputAdornment>
                ),
              }}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <TextField
              fullWidth
              label="Filter by Semester"
              type="number"
              value={filterSemester}
              onChange={(e) => setFilterSemester(e.target.value)}
              inputProps={{ min: 1, max: 8 }}
            />
          </Grid>
        </Grid>

        {/* Students Table */}
        <TableContainer sx={{ maxHeight: 600 }}>
          <Table stickyHeader>
            <TableHead>
              <TableRow sx={{ backgroundColor: "#f5f5f5" }}>
                <TableCell sx={{ fontWeight: "bold" }}>Name</TableCell>
                <TableCell sx={{ fontWeight: "bold" }}>Register #</TableCell>
                <TableCell sx={{ fontWeight: "bold" }}>Email</TableCell>
                <TableCell sx={{ fontWeight: "bold" }}>Semester</TableCell>
                <TableCell sx={{ fontWeight: "bold" }}>CGPA</TableCell>
                <TableCell sx={{ fontWeight: "bold", textAlign: "center" }}>
                  Actions
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filteredStudents.map((student) => (
                <TableRow key={student.user_id} hover>
                  <TableCell>{student.name || "N/A"}</TableCell>
                  <TableCell>
                    <Chip
                      label={student.register_number || "N/A"}
                      variant="outlined"
                      size="small"
                    />
                  </TableCell>
                  <TableCell>{student.email || "N/A"}</TableCell>
                  <TableCell>{student.semester || "N/A"}</TableCell>
                  <TableCell>
                    {student.cgpa ? (
                      <Chip
                        label={student.cgpa.toFixed(2)}
                        color={parseFloat(student.cgpa) >= 7.0 ? "success" : "warning"}
                        size="small"
                      />
                    ) : (
                      "N/A"
                    )}
                  </TableCell>
                  <TableCell sx={{ textAlign: "center" }}>
                    <IconButton
                      size="small"
                      onClick={() => {
                        setSelectedStudent(student);
                        setDialogOpen(true);
                      }}
                      title="View Details"
                    >
                      <VisibilityIcon />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>

        {filteredStudents.length === 0 && (
          <Box sx={{ textAlign: "center", py: 4 }}>
            {students.length === 0 ? (
              <>
                <Typography color="textSecondary" sx={{ mb: 1 }}>
                  📭 No students have filled their profiles yet
                </Typography>
                <Typography variant="caption" color="textSecondary">
                  Students need to complete their Personal Details in the Student Dashboard first
                </Typography>
              </>
            ) : (
              <>
                <Typography color="textSecondary" sx={{ mb: 1 }}>
                  🔍 No students found matching your criteria
                </Typography>
                <Typography variant="caption" color="textSecondary">
                  Try different search terms or remove filters
                </Typography>
              </>
            )}
          </Box>
        )}
      </Paper>

      {/* Student Details Dialog */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <Typography variant="h6">Student Details</Typography>
          <IconButton onClick={() => setDialogOpen(false)} size="small">
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          {selectedStudent && (
            <Box sx={{ display: "flex", flexDirection: "column", gap: 2, mt: 2 }}>
              {/* Academic Info */}
              <Typography variant="subtitle1" sx={{ fontWeight: "bold", color: "primary.main" }}>
                📚 Academic Information
              </Typography>
              <Box sx={{ pl: 2 }}>
                <Typography><strong>Name:</strong> {selectedStudent.name || "N/A"}</Typography>
                <Typography><strong>USN:</strong> {selectedStudent.register_number || "N/A"}</Typography>
                <Typography><strong>Email:</strong> {selectedStudent.email || "N/A"}</Typography>
                <Typography><strong>Department:</strong> {selectedStudent.department || "N/A"}</Typography>
                <Typography><strong>Year:</strong> {selectedStudent.year || "N/A"}</Typography>
                <Typography><strong>Semester:</strong> {selectedStudent.semester || "N/A"}</Typography>
                <Typography><strong>CGPA:</strong> {selectedStudent.cgpa || "N/A"}</Typography>
              </Box>

              {/* Personal Info */}
              <Typography variant="subtitle1" sx={{ fontWeight: "bold", color: "primary.main", mt: 2 }}>
                👤 Personal Information
              </Typography>
              <Box sx={{ pl: 2 }}>
                <Typography><strong>Personal Email:</strong> {selectedStudent.personal_email || "N/A"}</Typography>
                <Typography><strong>Phone:</strong> {selectedStudent.phone || "N/A"}</Typography>
                <Typography><strong>WhatsApp:</strong> {selectedStudent.whatsapp_number || "N/A"}</Typography>
                <Typography><strong>Address:</strong> {selectedStudent.current_address || selectedStudent.address || "N/A"}</Typography>
              </Box>

              {/* Parents Info */}
              <Typography variant="subtitle1" sx={{ fontWeight: "bold", color: "primary.main", mt: 2 }}>
                👨‍👩‍👧 Parents Information
              </Typography>
              <Box sx={{ pl: 2 }}>
                <Typography><strong>Parents Name:</strong> {selectedStudent.parents_name || "N/A"}</Typography>
                <Typography><strong>Parents Phone:</strong> {selectedStudent.parents_number || "N/A"}</Typography>
              </Box>
            </Box>
          )}
        </DialogContent>
      </Dialog>
    </Box>
  );
};

export default TeacherStudentsList;
