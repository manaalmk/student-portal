import React, { useState, useEffect } from 'react';
import { Box, Typography, Paper, Button, Avatar, TextField, Card, CardContent, Alert, Grid, MenuItem } from '@mui/material';
import { supabase } from '../../supabaseClient';
import { useNavigate } from 'react-router-dom';
import PhotoCameraIcon from '@mui/icons-material/PhotoCamera';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import SaveIcon from '@mui/icons-material/Save';

const StudentProfile = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [faceRegistered, setFaceRegistered] = useState(false);
  const [registeringFace, setRegisteringFace] = useState(false);
  const [imageFile, setImageFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [message, setMessage] = useState('');
  const [editingInfo, setEditingInfo] = useState(false);
  const [infoForm, setInfoForm] = useState({
    register_number: '',
    year: '',
    semester: '',
    department: ''
  });

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate('/login');
        return;
      }
      
      setUser(user);

      const { data: student, error: studentError } = await supabase
        .from('students')
        .select('*')
        .eq('user_id', user.id)
        .single();

      if (studentError) {
        console.error('Error fetching student:', studentError);
        setMessage('Student profile not found. Please contact administrator.');
        setLoading(false);
        return;
      }

      setProfile(student);
      setInfoForm({
        register_number: student?.register_number || student?.enrollment_number || '',
        year: student?.year || '',
        semester: student?.semester || '',
        department: student?.department || 'Computer Science'
      });
      setLoading(false);

      // Check if face encoding exists
      const { data: encoding } = await supabase
        .from('student_face_encodings')
        .select('id')
        .eq('student_id', student.id)
        .single();
      setFaceRegistered(!!encoding);
    } catch (error) {
      console.error('Error in fetchProfile:', error);
      setMessage('Error loading profile: ' + error.message);
      setLoading(false);
    }
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const registerFace = async () => {
    if (!imageFile) {
      setMessage('Please select a photo first');
      return;
    }

    setRegisteringFace(true);
    setMessage('');

    try {
      console.log('[Student Profile] Registering face with base64 image...');
      
      // Send the preview (base64 image data) directly to backend for face registration
      // This avoids URL download issues and is more reliable
      const response = await fetch('http://localhost:5000/api/register-face', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          student_id: profile.id,
          image: preview  // Send base64 image directly
        }),
      });

      const result = await response.json();
      console.log('[Student Profile] Face registration response:', result);
      
      if (result.success) {
        setFaceRegistered(true);
        setMessage('Face registered successfully! Encoding stored.');
        setImageFile(null);
        setPreview(null);
        
        // Also upload to storage for backup
        try {
          const fileName = `${profile.register_number || profile.enrollment_number}.${fileExt}`;
          await supabase.storage
            .from('faces')
            .upload(`profiles/${fileName}`, imageFile, { upsert: true });
        } catch (storageError) {
          console.warn('[Student Profile] Storage upload error (non-critical):', storageError);
        }
      } else {
        throw new Error(result.error || 'Registration failed');
      }
    } catch (err) {
      setMessage(`Error: ${err.message}`);
    }
    setRegisteringFace(false);
  };

  const saveStudentInfo = async () => {
    try {
      // Validate required fields
      if (!infoForm.register_number || infoForm.register_number.trim() === '') {
        setMessage('Please enter a valid USN (Register Number)');
        return;
      }

      if (!infoForm.year || infoForm.year === '') {
        setMessage('Please select a Year');
        return;
      }

      if (!infoForm.semester || infoForm.semester === '') {
        setMessage('Please select a Semester');
        return;
      }

      const yearNum = parseInt(infoForm.year);
      const semesterNum = parseInt(infoForm.semester);

      if (isNaN(yearNum) || isNaN(semesterNum)) {
        setMessage('Year and Semester must be valid numbers');
        return;
      }

      const updateResponse = await supabase
        .from('students')
        .update({
          register_number: infoForm.register_number.trim(),
          year: yearNum,
          semester: semesterNum,
          department: infoForm.department
        })
        .eq('id', profile.id);

      if (updateResponse.error) throw updateResponse.error;

      setProfile({
        ...profile,
        register_number: infoForm.register_number,
        year: yearNum,
        semester: semesterNum,
        department: infoForm.department
      });
      setEditingInfo(false);
      setMessage('Student information updated successfully!');
    } catch (error) {
      console.error('Error saving student info:', error);
      setMessage('Error updating student information: ' + (error.message || 'Unknown error'));
    }
  };

  if (loading) {
    return (
      <Box 
        sx={{ 
          display: "flex", 
          justifyContent: "center", 
          alignItems: "center", 
          minHeight: "100vh",
          bgcolor: "#f5f7fa",
        }}
      >
        <Box sx={{ textAlign: "center" }}>
          <CircularProgress size={60} sx={{ color: "#1a237e", mb: 2 }} />
          <Typography variant="h6" sx={{ color: "#1a237e" }}>
            Loading Profile...
          </Typography>
        </Box>
      </Box>
    );
  }

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "#f5f7fa", pb: 4 }}>
      {/* Header with Gradient Background */}
      <Box
        sx={{
          background: "linear-gradient(135deg, #1a237e 0%, #0d47a1 100%)",
          color: "white",
          p: 3,
          pb: 6,
          borderBottomLeftRadius: 32,
          borderBottomRightRadius: 32,
          boxShadow: "0 4px 20px rgba(26, 35, 126, 0.3)",
          position: "relative",
        }}
      >
        <Button 
          variant="outlined" 
          onClick={() => navigate('/student/dashboard')}
          sx={{
            color: "white",
            borderColor: "rgba(255, 255, 255, 0.5)",
            mb: 2,
            "&:hover": {
              borderColor: "white",
              bgcolor: "rgba(255, 255, 255, 0.1)",
            }
          }}
        >
          ← Back to Dashboard
        </Button>

        <Typography 
          variant="h4" 
          fontWeight="700" 
          align="center"
          sx={{ 
            color: "#ffffff",
            textShadow: "0 2px 4px rgba(0,0,0,0.2)",
          }}
        >
          Profile & Face Registration
        </Typography>
      </Box>

      {/* Profile Content */}
      <Box sx={{ p: 3, maxWidth: 700, mx: 'auto', mt: -4 }}>
        <Paper 
          sx={{ 
            p: 4,
            borderRadius: 4,
            boxShadow: "0 8px 32px rgba(26, 35, 126, 0.12)",
            background: "rgba(255, 255, 255, 0.98)",
            mb: 3,
          }}
        >
          {/* Student Information Card */}
          <Box 
            sx={{ 
              mb: 4,
              p: 3,
              borderRadius: 3,
              background: "linear-gradient(135deg, rgba(26, 35, 126, 0.05) 0%, rgba(13, 71, 161, 0.05) 100%)",
              border: "1px solid rgba(26, 35, 126, 0.1)",
            }}
          >
            <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
              <Box sx={{ display: "flex", alignItems: "center" }}>
                <Box
                  sx={{
                    width: 40,
                    height: 40,
                    borderRadius: 2,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    background: "linear-gradient(135deg, #1a237e 0%, #0d47a1 100%)",
                    color: "white",
                    mr: 1.5,
                  }}
                >
                  🎓
                </Box>
                <Typography variant="h6" fontWeight="700" sx={{ color: "#1a237e" }}>
                  Student Information
                </Typography>
              </Box>
              <Button
                variant="outlined"
                size="small"
                onClick={() => setEditingInfo(!editingInfo)}
                sx={{
                  borderRadius: 2,
                  fontWeight: 600,
                }}
              >
                {editingInfo ? 'Cancel' : 'Edit'}
              </Button>
            </Box>

            {editingInfo ? (
              <Grid container spacing={2}>
                <Grid xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="USN"
                    value={infoForm.register_number}
                    onChange={(e) => setInfoForm({...infoForm, register_number: e.target.value})}
                    sx={{
                      "& .MuiOutlinedInput-root": {
                        borderRadius: 2,
                        bgcolor: "white",
                      }
                    }}
                  />
                </Grid>
                <Grid xs={12} sm={6}>
                  <TextField
                    fullWidth
                    select
                    label="Year"
                    value={infoForm.year}
                    onChange={(e) => setInfoForm({...infoForm, year: e.target.value})}
                    sx={{
                      "& .MuiOutlinedInput-root": {
                        borderRadius: 2,
                        bgcolor: "white",
                      }
                    }}
                  >
                    <MenuItem value={1}>1st Year</MenuItem>
                    <MenuItem value={2}>2nd Year</MenuItem>
                    <MenuItem value={3}>3rd Year</MenuItem>
                    <MenuItem value={4}>4th Year</MenuItem>
                  </TextField>
                </Grid>
                <Grid xs={12} sm={6}>
                  <TextField
                    fullWidth
                    select
                    label="Semester"
                    value={infoForm.semester}
                    onChange={(e) => setInfoForm({...infoForm, semester: e.target.value})}
                    sx={{
                      "& .MuiOutlinedInput-root": {
                        borderRadius: 2,
                        bgcolor: "white",
                      }
                    }}
                  >
                    <MenuItem value={1}>1st Semester</MenuItem>
                    <MenuItem value={2}>2nd Semester</MenuItem>
                    <MenuItem value={3}>3rd Semester</MenuItem>
                    <MenuItem value={4}>4th Semester</MenuItem>
                    <MenuItem value={5}>5th Semester</MenuItem>
                    <MenuItem value={6}>6th Semester</MenuItem>
                    <MenuItem value={7}>7th Semester</MenuItem>
                    <MenuItem value={8}>8th Semester</MenuItem>
                  </TextField>
                </Grid>
                <Grid xs={12} sm={6}>
                  <TextField
                    fullWidth
                    select
                    label="Department"
                    value={infoForm.department}
                    onChange={(e) => setInfoForm({...infoForm, department: e.target.value})}
                    sx={{
                      "& .MuiOutlinedInput-root": {
                        borderRadius: 2,
                        bgcolor: "white",
                      }
                    }}
                  >
                    <MenuItem value="Computer Science">Computer Science</MenuItem>
                    <MenuItem value="Information Science">Information Science</MenuItem>
                    <MenuItem value="Electronics">Electronics</MenuItem>
                    <MenuItem value="Mechanical">Mechanical</MenuItem>
                    <MenuItem value="Civil">Civil</MenuItem>
                    <MenuItem value="Electrical">Electrical</MenuItem>
                    <MenuItem value="aiml">AI/ML</MenuItem>
                  </TextField>
                </Grid>
                <Grid size={{ xs: 12 }}>
                  <Button
                    variant="contained"
                    startIcon={<SaveIcon />}
                    onClick={saveStudentInfo}
                    fullWidth
                    sx={{
                      background: "linear-gradient(135deg, #1a237e 0%, #0d47a1 100%)",
                      borderRadius: 2,
                      py: 1.5,
                      fontWeight: 600,
                      boxShadow: "0 4px 12px rgba(26, 35, 126, 0.3)",
                      "&:hover": {
                        background: "linear-gradient(135deg, #0d47a1 0%, #1565c0 100%)",
                      }
                    }}
                  >
                    Save Information
                  </Button>
                </Grid>
              </Grid>
            ) : (
              <Box sx={{ pl: 1 }}>
                <Typography sx={{ mb: 1, color: "#555" }}>
                  <strong>USN:</strong> {profile.register_number || profile.enrollment_number || 'Not set'}
                </Typography>
                <Typography sx={{ mb: 1, color: "#555" }}>
                  <strong>Year:</strong> {profile.year || 'Not set'} | <strong>Semester:</strong> {profile.semester || 'Not set'}
                </Typography>
                <Typography sx={{ mb: 1, color: "#555" }}>
                  <strong>Department:</strong> {profile.department || 'Not set'}
                </Typography>
                <Typography sx={{ color: "#555" }}>
                  <strong>Section:</strong> {profile.section || 'Not set'}
                </Typography>
              </Box>
            )}
          </Box>

          {/* Profile Image and Face Registration */}
          <Box sx={{ textAlign: 'center', mb: 4 }}>
            <Avatar 
              sx={{ 
                width: 140, 
                height: 140, 
                mx: 'auto', 
                mb: 3,
                border: "5px solid white",
                boxShadow: "0 8px 24px rgba(26, 35, 126, 0.2)",
              }} 
              src={profile.image_url}
            >
              {(profile.register_number || profile.enrollment_number || 'S')[0]}
            </Avatar>
            
            <Typography variant="h6" gutterBottom fontWeight="700" sx={{ color: "#1a237e", mb: 2 }}>
              Face Registration Status
            </Typography>
            
            {faceRegistered ? (
              <Alert 
                icon={<CheckCircleIcon />} 
                severity="success"
                sx={{
                  borderRadius: 2,
                  boxShadow: "0 2px 8px rgba(76, 175, 80, 0.2)",
                  fontWeight: 600,
                }}
              >
                Face registered and ready for attendance!
              </Alert>
            ) : (
              <Alert 
                severity="info"
                sx={{
                  borderRadius: 2,
                  boxShadow: "0 2px 8px rgba(33, 150, 243, 0.2)",
                }}
              >
                Register your face for automatic attendance detection.
              </Alert>
            )}
          </Box>

          {!faceRegistered && (
            <Box component="form" sx={{ mt: 2 }}>
              <Typography variant="body1" gutterBottom fontWeight="600" sx={{ color: "#555", mb: 2 }}>
                Upload a clear front-facing photo (good lighting, no glasses/hat)
              </Typography>
              <Box 
                sx={{ 
                  border: '2px dashed rgba(26, 35, 126, 0.3)', 
                  borderRadius: 3, 
                  p: 4, 
                  textAlign: 'center',
                  background: "linear-gradient(135deg, rgba(26, 35, 126, 0.02) 0%, rgba(13, 71, 161, 0.02) 100%)",
                  position: "relative",
                  transition: "all 0.3s ease",
                  "&:hover": {
                    borderColor: "rgba(26, 35, 126, 0.5)",
                    background: "linear-gradient(135deg, rgba(26, 35, 126, 0.05) 0%, rgba(13, 71, 161, 0.05) 100%)",
                  }
                }}
              >
                {preview ? (
                  <Box>
                    <img 
                      src={preview} 
                      alt="Preview" 
                      style={{ 
                        maxWidth: '250px', 
                        borderRadius: 16,
                        boxShadow: "0 4px 16px rgba(0, 0, 0, 0.15)",
                      }} 
                    />
                    <Button 
                      variant="outlined" 
                      onClick={() => {setImageFile(null); setPreview(null);}} 
                      sx={{ 
                        mt: 2,
                        borderRadius: 2,
                        fontWeight: 600,
                      }}
                    >
                      Change Photo
                    </Button>
                  </Box>
                ) : (
                  <>
                    <PhotoCameraIcon sx={{ fontSize: 64, color: 'rgba(26, 35, 126, 0.3)', mb: 2 }} />
                    <Typography color="textSecondary" sx={{ mb: 2 }}>
                      Click to select photo
                    </Typography>
                    <input
                      accept="image/*"
                      style={{ opacity: 0, position: 'absolute', width: '100%', height: '100%', cursor: 'pointer', top: 0, left: 0 }}
                      id="photo-upload"
                      type="file"
                      onChange={handleImageChange}
                    />
                    <label htmlFor="photo-upload">
                      <Button 
                        component="span" 
                        variant="contained" 
                        startIcon={<CloudUploadIcon />}
                        sx={{
                          background: "linear-gradient(135deg, #1a237e 0%, #0d47a1 100%)",
                          borderRadius: 2,
                          px: 4,
                          py: 1.5,
                          fontWeight: 600,
                          boxShadow: "0 4px 12px rgba(26, 35, 126, 0.3)",
                          "&:hover": {
                            background: "linear-gradient(135deg, #0d47a1 0%, #1565c0 100%)",
                          }
                        }}
                      >
                        Choose Photo
                      </Button>
                    </label>
                  </>
                )}
              </Box>
              <Box sx={{ mt: 3, textAlign: 'center' }}>
                <Button 
                  variant="contained" 
                  size="large"
                  startIcon={<PhotoCameraIcon />}
                  onClick={registerFace}
                  disabled={!imageFile || registeringFace}
                  sx={{
                    background: "linear-gradient(135deg, #4caf50 0%, #45a049 100%)",
                    borderRadius: 2,
                    px: 5,
                    py: 1.5,
                    fontWeight: 600,
                    fontSize: "1rem",
                    boxShadow: "0 4px 12px rgba(76, 175, 80, 0.3)",
                    "&:hover": {
                      background: "linear-gradient(135deg, #45a049 0%, #3d8b40 100%)",
                    },
                    "&:disabled": {
                      background: "rgba(0, 0, 0, 0.12)",
                    }
                  }}
                >
                  {registeringFace ? 'Registering...' : 'Register Face'}
                </Button>
              </Box>
            </Box>
          )}
        </Paper>

        {message && (
          <Alert 
            severity={message.includes('success') ? 'success' : 'error'} 
            sx={{ 
              mb: 2,
              borderRadius: 2,
              boxShadow: "0 2px 8px rgba(0, 0, 0, 0.08)",
            }}
          >
            {message}
          </Alert>
        )}
      </Box>
    </Box>
  );
};

export default StudentProfile;

