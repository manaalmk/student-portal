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
  Alert,
} from "@mui/material";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../supabaseClient";
import AddIcon from "@mui/icons-material/Add";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import SchoolIcon from "@mui/icons-material/School";
import EditIcon from "@mui/icons-material/Edit";
import SaveIcon from "@mui/icons-material/Save";
import CancelIcon from "@mui/icons-material/Cancel";

const StudentEnrollments = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [coursesLoading, setCoursesLoading] = useState(false);
  const [courses, setCourses] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [studentInfo, setStudentInfo] = useState(null);
  const [enrollingCourse, setEnrollingCourse] = useState(null);
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
  const [editingInfo, setEditingInfo] = useState(false);
  const [infoForm, setInfoForm] = useState({
    register_number: '',
    year: '',
    semester: '',
    department: ''
  });
  const [savingInfo, setSavingInfo] = useState(false);
  const [infoMessage, setInfoMessage] = useState('');

  const fetchStudentInfo = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate("/");
        return;
      }

      // First, get the custom users table ID that corresponds to this auth user
      const { data: userRow, error: userError } = await supabase
        .from("users")
        .select("id")
        .eq("auth_id", user.id)
        .maybeSingle();

      if (userError) {
        console.log("Error fetching user row:", userError.message);
      }

      const userId = userRow?.id; // Use custom users table ID

      let studentRow = null;
      const { data: student, error: studentError } = await supabase
        .from("students")
        .select("*")
        .eq("user_id", userId)
        .maybeSingle();

      if (!studentError) {
        studentRow = student;
      } else {
        console.log("No student record found or no access to students table:", studentError.message);
      }

      let profileRow = null;
      const { data: profile, error: profileError } = await supabase
        .from("student_profiles")
        .select("*")
        .eq("user_id", userId)
        .maybeSingle();

      if (!profileError) {
        profileRow = profile;
      } else {
        console.log("No student profile found or no access to student_profiles table:", profileError.message);
      }

      let mergedData = {
        ...studentRow,
        ...profileRow,
        // CRITICAL: Only use id from studentRow (students table id, not auth UUID)
        id: studentRow?.id,
        user_id: studentRow?.user_id || profileRow?.user_id,
        register_number: profileRow?.register_number || studentRow?.register_number || studentRow?.enrollment_number,
      };

      const info = {
        ...mergedData,
        register_number: mergedData.register_number || mergedData.enrollment_number || 'Not set',
        year: mergedData.year || 'Not set',
        semester: mergedData.semester || 'Not set',
        department: mergedData.department || 'Computer Science'
      };

      setStudentInfo(info);
      setInfoForm({
        register_number: mergedData.register_number || mergedData.enrollment_number || '',
        year: mergedData.year || '',
        semester: mergedData.semester || '',
        department: mergedData.department || 'Computer Science'
      });
    } catch (error) {
      console.error("Error fetching student info:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchEnrollments = useCallback(async () => {
    if (!studentInfo?.id) return;
    
    try {
      const { data: enrollmentsData } = await supabase
        .from("enrollments")
        .select(`
          *,
          courses (
            id,
            name,
            code,
            credits,
            department
          )
        `)
        .eq("student_id", studentInfo.id);

      if (enrollmentsData) {
        setEnrollments(enrollmentsData);
      }
    } catch (error) {
      console.error("Error fetching enrollments:", error);
    }
  }, [studentInfo]);

  const fetchAvailableCourses = useCallback(async (showLoading = false) => {
    try {
      if (showLoading) setCoursesLoading(true);
      
      // Fetch courses matching student's year, semester, and department
      let query = supabase
        .from("courses")
        .select("*")
        .order("name");

      // Only apply filters if student info is complete
      if (studentInfo?.semester && studentInfo.semester !== 'Not set') {
        query = query.eq("semester", studentInfo.semester);
      }
      if (studentInfo?.year && studentInfo.year !== 'Not set') {
        query = query.eq("year", studentInfo.year);
      }
      if (studentInfo?.department && studentInfo.department !== 'Not set') {
        query = query.eq("department", studentInfo.department);
      }

      const { data: coursesData } = await query;

      if (coursesData) {
        // Filter out already enrolled courses
        const enrolledCourseIds = enrollments.map(e => e.course_id);
        const availableCourses = coursesData.filter(course =>
          !enrolledCourseIds.includes(course.id)
        );
        setCourses(availableCourses);
      }

      if (showLoading) setCoursesLoading(false);
    } catch (error) {
      console.error("Error fetching courses:", error);
      if (showLoading) setCoursesLoading(false);
    }
  }, [enrollments, studentInfo]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    fetchStudentInfo();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (studentInfo) {
      fetchEnrollments();
    }
  }, [studentInfo, fetchEnrollments]);

  useEffect(() => {
    if (studentInfo) {
      fetchAvailableCourses(true); // Show loading on initial load
    }
  }, [studentInfo]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (studentInfo) {
      fetchAvailableCourses(false); // Update available courses when enrollments change
    }
  }, [enrollments, studentInfo]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleEnrollCourse = (course) => {
    // Don't allow enrollment while editing
    if (editingInfo) {
      setInfoMessage('Please save your student information before enrolling in courses.');
      return;
    }

    // Check if student information is complete and student record exists
    if (!studentInfo || !studentInfo.id ||
        studentInfo.register_number === 'Not set' ||
        studentInfo.year === 'Not set' ||
        studentInfo.semester === 'Not set') {
      setInfoMessage('Please complete your student information and save it before enrolling in courses.');
      return;
    }

    setEnrollingCourse(course);
    setConfirmDialogOpen(true);
  };

  const confirmEnrollment = async () => {
    if (!enrollingCourse || !studentInfo) return;

    // Ensure student has an ID (record exists in database)
    if (!studentInfo.id) {
      setInfoMessage('Please save your student information first before enrolling in courses.');
      setConfirmDialogOpen(false);
      return;
    }

    try {
      // We already require saved student info before allowing enrollment.
      // Skip the redundant student existence re-check to avoid extra Supabase requests.
      const enrollmentData = {
        student_id: studentInfo.id,
        course_id: enrollingCourse.id,
        semester: studentInfo.semester, // Use student's current semester
      };

      const { error } = await supabase
        .from("enrollments")
        .insert(enrollmentData);

      if (error) {
        // Handle duplicate enrollment error
        if (error.code === '23505' && error.message.includes('duplicate key value')) {
          alert("You are already enrolled in " + enrollingCourse.name);
          setConfirmDialogOpen(false);
          setEnrollingCourse(null);
          return;
        }
        throw error;
      }

      // Create notification for enrollment
      await createEnrollmentNotification(enrollingCourse);

      setConfirmDialogOpen(false);
      setEnrollingCourse(null);
      // Re-fetch enrollments - this will trigger fetchAvailableCourses via useEffect
      fetchEnrollments();

      alert("Successfully enrolled in " + enrollingCourse.name);
    } catch (error) {
      console.error("Error enrolling in course:", error);
      const errorMessage = error?.message || error?.error_description || 'Unknown error occurred';
      alert("Error enrolling in course: " + errorMessage);
    }
  };

  const createEnrollmentNotification = async (course) => {
    try {
      const notification = {
        user_id: studentInfo.user_id,
        title: "Course Enrollment Successful",
        message: `You have successfully enrolled in ${course.name} (${course.code}).`,
        type: "enrollment",
        is_read: false,
      };

      const { error } = await supabase
        .from("notifications")
        .insert(notification);

      if (error) {
        console.error("Error creating enrollment notification:", error);
      }
    } catch (error) {
      console.error("Error creating enrollment notification:", error);
    }
  };

  const saveStudentInfo = async () => {
    setSavingInfo(true);
    setInfoMessage('');

    try {
      // Validate required fields
      if (!infoForm.register_number || infoForm.register_number.trim() === '') {
        setInfoMessage('Please enter a valid USN (Register Number)');
        setSavingInfo(false);
        return;
      }

      if (!infoForm.year || infoForm.year === '') {
        setInfoMessage('Please select a Year');
        setSavingInfo(false);
        return;
      }

      if (!infoForm.semester || infoForm.semester === '') {
        setInfoMessage('Please select a Semester');
        setSavingInfo(false);
        return;
      }

      if (!infoForm.department || infoForm.department.trim() === '') {
        setInfoMessage('Please select a Department');
        setSavingInfo(false);
        return;
      }

      // Parse year and semester as numbers
      const yearNum = parseInt(infoForm.year);
      const semesterNum = parseInt(infoForm.semester);

      if (isNaN(yearNum) || isNaN(semesterNum)) {
        setInfoMessage('Year and Semester must be valid numbers');
        setSavingInfo(false);
        return;
      }

      // Always try to save to students table first (primary table)
      let error = null;
      let savedRecord = null;

      if (studentInfo?.id) {
        // If we have a students table record, update it
        const { error: updateError } = await supabase
          .from('students')
          .update({
            name: studentInfo.name || 'Unknown',
            register_number: infoForm.register_number.trim(),
            roll_no: infoForm.register_number.trim(),
            year: yearNum,
            semester: semesterNum,
            department: infoForm.department
          })
          .eq('id', studentInfo.id);

        error = updateError;
        savedRecord = studentInfo; // Keep existing record reference
      } else {
        // If no students record exists, create one
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
          setInfoMessage('User session not found. Please log in again.');
          setSavingInfo(false);
          return;
        }

        const { data: userRow, error: userError } = await supabase
          .from("users")
          .select("id")
          .eq("auth_id", user.id)
          .single();

        if (userError || !userRow) {
          setInfoMessage('Unable to find user record. Please try again.');
          setSavingInfo(false);
          return;
        }

        const { data: insertData, error: insertError } = await supabase
          .from('students')
          .insert({
            user_id: userRow.id, // Use custom users table id, not auth user id
            name: user.user_metadata?.full_name || user.email.split("@")[0] || 'Unknown',
            register_number: infoForm.register_number.trim(),
            roll_no: infoForm.register_number.trim(),
            year: yearNum,
            semester: semesterNum,
            department: infoForm.department
          })
          .select("*");

        // If duplicate key error, fetch existing record and update it instead
        if (insertError && insertError.code === '23505') {
          const { data: existingStudent, error: fetchError } = await supabase
            .from('students')
            .select('id')
            .eq('user_id', userRow.id)
            .maybeSingle();

          if (!fetchError && existingStudent) {
            const { data: updateData, error: updateError } = await supabase
              .from('students')
              .update({
              name: user.user_metadata?.full_name || user.email.split("@")[0] || 'Unknown',
                year: yearNum,
                semester: semesterNum,
                department: infoForm.department
              })
              .eq('id', existingStudent.id)
              .select("*");

            error = updateError;
            if (updateData && updateData.length > 0) {
              savedRecord = updateData[0];
            }
          } else {
            error = insertError; // Original insert error if fetch fails
          }
        } else {
          error = insertError;
          if (insertData && insertData.length > 0) {
            savedRecord = insertData[0];
          }
        }
      }

      if (error) {
        console.error('Save error:', error);
        throw error;
      }

      // Update local state with saved data or form data
      const updatedInfo = {
        ...studentInfo,
        register_number: infoForm.register_number.trim(),
        year: yearNum,
        semester: semesterNum,
        department: infoForm.department,
        // If we just created a record, update the id
        id: savedRecord?.id || studentInfo?.id,
        user_id: savedRecord?.user_id || studentInfo?.user_id
      };
      setStudentInfo(updatedInfo);
      setEditingInfo(false);
      setInfoMessage('Student information saved successfully!');
      // Refresh enrollments and courses after saving
      setTimeout(() => {
        fetchEnrollments();
        fetchAvailableCourses(false);
      }, 200);
    } catch (error) {
      console.error('Error in saveStudentInfo:', error);
      setInfoMessage('Error updating student information: ' + (error.message || 'Unknown error'));
    } finally {
      setSavingInfo(false);
    }
  };

  const cancelEdit = () => {
    setInfoForm({
      register_number: studentInfo.register_number === 'Not set' ? '' : studentInfo.register_number,
      year: studentInfo.year === 'Not set' ? '' : studentInfo.year,
      semester: studentInfo.semester === 'Not set' ? '' : studentInfo.semester,
      department: studentInfo.department
    });
    setEditingInfo(false);
    setInfoMessage('');
  };

  const startEditingInfo = () => {
    // Populate form with current student info when editing starts
    setInfoForm({
      register_number: studentInfo?.register_number && studentInfo.register_number !== 'Not set' ? studentInfo.register_number : '',
      year: studentInfo?.year && studentInfo.year !== 'Not set' ? String(studentInfo.year) : '',
      semester: studentInfo?.semester && studentInfo.semester !== 'Not set' ? String(studentInfo.semester) : '',
      department: studentInfo?.department || 'Computer Science'
    });
    setEditingInfo(true);
  };

  const isEnrolled = (courseId) => {
    return enrollments.some(e => e.course_id === courseId);
  };

  if (loading && !studentInfo) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="80vh">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ p: 3, bgcolor: "#f5f5f5", minHeight: "100vh" }}>
      <Button variant="outlined" onClick={() => navigate("/student")} sx={{ mb: 2 }}>
        ← Back to Dashboard
      </Button>

      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" fontWeight="bold">
          📚 Course Enrollment
        </Typography>
      </Box>

      {/* Student Info Card */}
      {studentInfo && (
        <Card sx={{ mb: 3 }}>
          <CardContent>
            <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
              <Typography variant="h6">
                Student Information
              </Typography>
              {!editingInfo ? (
                <Button
                  variant="outlined"
                  size="small"
                  startIcon={<EditIcon />}
                  onClick={startEditingInfo}
                >
                  Edit
                </Button>
              ) : (
                <Box>
                  <Button
                    variant="contained"
                    size="small"
                    startIcon={<SaveIcon />}
                    onClick={saveStudentInfo}
                    disabled={savingInfo}
                    sx={{ mr: 1 }}
                  >
                    {savingInfo ? 'Saving...' : 'Save'}
                  </Button>
                  <Button
                    variant="outlined"
                    size="small"
                    startIcon={<CancelIcon />}
                    onClick={cancelEdit}
                    disabled={savingInfo}
                  >
                    Cancel
                  </Button>
                </Box>
              )}
            </Box>

            {infoMessage && (
              <Alert severity={infoMessage.includes('Error') ? 'error' : 'success'} sx={{ mb: 2 }}>
                {infoMessage}
              </Alert>
            )}

            {!editingInfo ? (
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Typography><strong>USN:</strong> {studentInfo.register_number}</Typography>
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Typography><strong>Year:</strong> {studentInfo.year}</Typography>
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Typography><strong>Semester:</strong> {studentInfo.semester}</Typography>
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Typography><strong>Department:</strong> {studentInfo.department}</Typography>
                </Grid>
              </Grid>
            ) : (
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    fullWidth
                    label="USN"
                    value={infoForm.register_number}
                    onChange={(e) => setInfoForm({...infoForm, register_number: e.target.value})}
                    placeholder="Enter USN"
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    fullWidth
                    select
                    label="Year"
                    value={infoForm.year}
                    onChange={(e) => setInfoForm({...infoForm, year: e.target.value})}
                  >
                    <MenuItem value={1}>1st Year</MenuItem>
                    <MenuItem value={2}>2nd Year</MenuItem>
                    <MenuItem value={3}>3rd Year</MenuItem>
                    <MenuItem value={4}>4th Year</MenuItem>
                  </TextField>
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    fullWidth
                    select
                    label="Semester"
                    value={infoForm.semester}
                    onChange={(e) => setInfoForm({...infoForm, semester: e.target.value})}
                  >
                    <MenuItem value={1}>Semester 1</MenuItem>
                    <MenuItem value={2}>Semester 2</MenuItem>
                    <MenuItem value={3}>Semester 3</MenuItem>
                    <MenuItem value={4}>Semester 4</MenuItem>
                    <MenuItem value={5}>Semester 5</MenuItem>
                    <MenuItem value={6}>Semester 6</MenuItem>
                    <MenuItem value={7}>Semester 7</MenuItem>
                    <MenuItem value={8}>Semester 8</MenuItem>
                  </TextField>
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    fullWidth
                    select
                    label="Department"
                    value={infoForm.department}
                    onChange={(e) => setInfoForm({...infoForm, department: e.target.value})}
                  >
                    <MenuItem value="Computer Science">Computer Science</MenuItem>
                    <MenuItem value="Information Technology">Information Technology</MenuItem>
                    <MenuItem value="Electronics">Electronics</MenuItem>
                    <MenuItem value="Mechanical">Mechanical</MenuItem>
                    <MenuItem value="Civil">Civil</MenuItem>
                    <MenuItem value="Electrical">Electrical</MenuItem>
                    <MenuItem value="aiml">AI/ML</MenuItem>
                  </TextField>
                </Grid>
              </Grid>
            )}

            {!editingInfo && (studentInfo.register_number === 'Not set' ||
              studentInfo.year === 'Not set' ||
              studentInfo.semester === 'Not set') && (
              <Alert severity="warning" sx={{ mt: 2 }}>
                Some information is not set. Please click "Edit" above to complete your profile before enrolling in courses.
              </Alert>
            )}
          </CardContent>
        </Card>
      )}

      {/* Current Enrollments */}
      <Paper sx={{ p: 3, mb: 4 }}>
        <Typography variant="h6" gutterBottom sx={{ display: "flex", alignItems: "center" }}>
          <CheckCircleIcon sx={{ mr: 1, color: "green" }} />
          Your Current Enrollments ({enrollments.length})
        </Typography>

        {enrollments.length === 0 ? (
          <Typography color="textSecondary" sx={{ textAlign: "center", py: 4 }}>
            You haven't enrolled in any courses yet.
          </Typography>
        ) : (
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow sx={{ bgcolor: "#f5f5f5" }}>
                  <TableCell><strong>Course Code</strong></TableCell>
                  <TableCell><strong>Course Name</strong></TableCell>
                  <TableCell><strong>Credits</strong></TableCell>
                  <TableCell><strong>Department</strong></TableCell>
                  <TableCell><strong>Semester</strong></TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {enrollments.map((enrollment) => (
                  <TableRow key={enrollment.id}>
                    <TableCell>
                      <Chip
                        label={enrollment.courses?.code}
                        color="primary"
                        size="small"
                      />
                    </TableCell>
                    <TableCell>{enrollment.courses?.name}</TableCell>
                    <TableCell>{enrollment.courses?.credits}</TableCell>
                    <TableCell>{enrollment.courses?.department}</TableCell>
                    <TableCell>{enrollment.semester}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>

      {/* Available Courses */}
      <Paper sx={{ p: 3 }}>
        <Typography variant="h6" gutterBottom sx={{ display: "flex", alignItems: "center" }}>
          <SchoolIcon sx={{ mr: 1, color: "primary.main" }} />
          Available Courses for Your Semester ({courses.length})
        </Typography>

        {coursesLoading ? (
          <Box display="flex" justifyContent="center" p={4}>
            <CircularProgress />
          </Box>
        ) : courses.length === 0 ? (
          <Typography color="textSecondary" sx={{ textAlign: "center", py: 4 }}>
            No courses available for enrollment.
          </Typography>
        ) : (
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow sx={{ bgcolor: "#f5f5f5" }}>
                  <TableCell><strong>Course Code</strong></TableCell>
                  <TableCell><strong>Course Name</strong></TableCell>
                  <TableCell><strong>Credits</strong></TableCell>
                  <TableCell><strong>Department</strong></TableCell>
                  <TableCell><strong>Semester</strong></TableCell>
                  <TableCell><strong>Action</strong></TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {courses.map((course) => (
                  <TableRow key={course.id}>
                    <TableCell>
                      <Chip
                        label={course.code}
                        color="secondary"
                        size="small"
                      />
                    </TableCell>
                    <TableCell>{course.name}</TableCell>
                    <TableCell>{course.credits}</TableCell>
                    <TableCell>{course.department}</TableCell>
                    <TableCell>{course.semester}</TableCell>
                    <TableCell>
                      <Button
                        variant="contained"
                        size="small"
                        startIcon={<AddIcon />}
                        onClick={() => handleEnrollCourse(course)}
                        disabled={isEnrolled(course.id)}
                      >
                        {isEnrolled(course.id) ? "Enrolled" : "Enroll"}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>

      {/* Confirmation Dialog */}
      <Dialog open={confirmDialogOpen} onClose={() => setConfirmDialogOpen(false)}>
        <DialogTitle>Confirm Enrollment</DialogTitle>
        <DialogContent>
          {enrollingCourse && (
            <Box>
              <Typography gutterBottom>
                Are you sure you want to enroll in the following course?
              </Typography>
              <Paper sx={{ p: 2, mt: 2, bgcolor: "#f5f5f5" }}>
                <Typography variant="h6">{enrollingCourse.name}</Typography>
                <Typography><strong>Code:</strong> {enrollingCourse.code}</Typography>
                <Typography><strong>Credits:</strong> {enrollingCourse.credits}</Typography>
                <Typography><strong>Department:</strong> {enrollingCourse.department}</Typography>
                <Typography><strong>Semester:</strong> {enrollingCourse.semester}</Typography>
              </Paper>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmDialogOpen(false)}>Cancel</Button>
          <Button onClick={confirmEnrollment} variant="contained">
            Confirm Enrollment
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default StudentEnrollments;