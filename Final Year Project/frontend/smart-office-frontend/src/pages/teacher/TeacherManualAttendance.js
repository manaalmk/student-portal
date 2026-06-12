import React, { useState, useEffect } from 'react';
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
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Chip,
  CircularProgress,
  Alert,
  Grid,
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import { supabase } from '../../../supabaseClient';

const TeacherManualAttendance = () => {
  const [period, setPeriod] = useState('');
  const [subject, setSubject] = useState('');
  const [unmarkedStudents, setUnmarkedStudents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Load available periods/subjects
  const [periods, setPeriods] = useState(['1', '2', '3', '4', '5']);
  const [subjects, setSubjects] = useState([]);
  const [subjectError, setSubjectError] = useState('');
  const [loadingSubjects, setLoadingSubjects] = useState(false);

  useEffect(() => {
    const initialize = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setSubjectError('Please log in to access attendance features.');
        return;
      }
      loadSubjects();
    };
    initialize();
  }, []);

  const loadSubjects = async () => {
    setLoadingSubjects(true);
    setSubjectError('');
    try {
      const { data, error } = await supabase
        .from('courses')
        .select('code, name')
        .order('name');

      if (error) {
        setSubjectError('Failed to load courses.');
        console.error('Load subjects error:', error);
        setSubjects([]);
      } else {
        setSubjects(data || []);
      }
    } catch (err) {
      setSubjectError('Failed to load courses.');
      console.error('Load subjects exception:', err);
      setSubjects([]);
    }
    setLoadingSubjects(false);
  };

  const fetchUnmarkedStudents = async () => {
    if (!period || !subject) return;
    
    setLoading(true);
    setError('');
    
    try {
      const response = await fetch(`/api/students/unmarked?period=${period}&subject=${subject}`);
      const data = await response.json();
      
      if (data.success) {
        setUnmarkedStudents(data.unmarked_students);
        setMessage(`${data.unmarked_students.length} students unmarked for ${subject} Period ${period}`);
      }
    } catch (err) {
      setError('Failed to fetch unmarked students');
    }
    setLoading(false);
  };

  const markAttendance = async (student_name, status = 'Present') => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setError('Please log in to mark attendance.');
        return;
      }
      const teacher_id = user.id; // Assume teacher auth

      const response = await fetch('/api/manual-attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          student_name,
          subject,
          period,
          status,
          teacher_id
        })
      });

      const result = await response.json();
      if (result.success) {
        // Refresh list
        fetchUnmarkedStudents();
        setMessage(`Marked ${student_name} as ${status}`);
      }
    } catch (err) {
      setError(`Failed to mark ${student_name}`);
    }
  };

  const markBulk = async (status = 'Present') => {
    const studentNames = unmarkedStudents.map(s => s.student_name);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const teacher_id = user.id;

      const response = await fetch('/api/manual-attendance/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          students: studentNames.map(name => ({ student_name: name })),
          subject,
          period,
          status,
          teacher_id
        })
      });

      const result = await response.json();
      if (result.success) {
        fetchUnmarkedStudents();
        setMessage(`Bulk marked ${result.total_marked} students as ${status}`);
      }
    } catch (err) {
      setError('Bulk mark failed');
    }
  };

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h4" gutterBottom>
        Manual Attendance Marking
      </Typography>

      <Paper sx={{ p: 3, mb: 3 }}>
        <Grid container spacing={3}>
          <Grid size={{ xs: 12, sm: 4 }}>
            <FormControl fullWidth>
              <InputLabel>Period</InputLabel>
              <Select value={period} label="Period" onChange={(e) => setPeriod(e.target.value)}>
                {periods.map(p => <MenuItem key={p} value={p}>Period {p}</MenuItem>)}
              </Select>
            </FormControl>
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <FormControl fullWidth>
              <InputLabel>Subject</InputLabel>
              <Select value={subject} label="Subject" onChange={(e) => setSubject(e.target.value)}>
                <MenuItem value="">
                  <em>Select Subject</em>
                </MenuItem>
                {subjects.map((s) => (
                  <MenuItem key={s.code} value={s.code}>
                    {s.code} — {s.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <Button 
              variant="contained" 
              fullWidth 
              onClick={fetchUnmarkedStudents}
              disabled={!period || !subject || loading}
              startIcon={<RefreshIcon />}
            >
              Load Unmarked Students
            </Button>
          </Grid>
        </Grid>
      </Paper>

      {subjectError && <Alert severity="error" sx={{ mb: 2 }}>{subjectError}</Alert>}
      {loadingSubjects && <Alert severity="info" sx={{ mb: 2 }}>Loading course list...</Alert>}
      {loading && <CircularProgress />}
      {error && <Alert severity="error">{error}</Alert>}
      {message && <Alert severity="success">{message}</Alert>}

      {unmarkedStudents.length > 0 && (
        <Paper sx={{ p: 2 }}>
          <Typography variant="h6" gutterBottom>
            Unmarked Students ({unmarkedStudents.length})
          </Typography>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Student Name</TableCell>
                  <TableCell>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {unmarkedStudents.map((student) => (
                  <TableRow key={student.student_name}>
                    <TableCell>{student.student_name}</TableCell>
                    <TableCell>
                      <Button 
                        variant="outlined" 
                        size="small"
                        onClick={() => markAttendance(student.student_name, 'Present')}
                        sx={{ mr: 1 }}
                      >
                        Present
                      </Button>
                      <Button 
                        variant="outlined" 
                        size="small" 
                        color="error"
                        onClick={() => markAttendance(student.student_name, 'Absent')}
                      >
                        Absent
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
          <Box sx={{ mt: 2 }}>
            <Button 
              variant="contained" 
              onClick={() => markBulk('Present')}
              sx={{ mr: 1 }}
            >
              Mark All Present
            </Button>
            <Button 
              variant="outlined" 
              color="error"
              onClick={() => markBulk('Absent')}
            >
              Mark All Absent
            </Button>
          </Box>
        </Paper>
      )}
    </Box>
  );
};

export default TeacherManualAttendance;

