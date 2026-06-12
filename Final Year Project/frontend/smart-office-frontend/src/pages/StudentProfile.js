import React, { useState, useEffect } from "react";
import {
  Box,
  Typography,
  TextField,
  Button,
  Paper,
  Avatar,
  Grid,
  IconButton,
  Alert,
  CircularProgress,
  Chip,
} from "@mui/material";
import EditIcon from "@mui/icons-material/Edit";
import CameraAltIcon from "@mui/icons-material/CameraAlt";
import FaceIcon from "@mui/icons-material/Face";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import { supabase } from "../supabaseClient";
import { useNavigate } from "react-router-dom";

const BACKEND_URL = "http://localhost:5000";

const StudentProfile = () => {
  const navigate = useNavigate();

  const [profile, setProfile] = useState({
    name: "",
    email: "",
    department: "",
    phone: "",
    address: "",
    year: "",
    semester: "",
    image_url: "",
    cgpa: "",
    register_number: "",
    personal_email: "",
    parents_number: "",
    whatsapp_number: "",
    current_address: "",
    parents_name: "",
    age: "",
    personal_address: "",
  });

  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const [preview, setPreview] = useState(null);
  const [studentId, setStudentId] = useState(null);
  const [faceRegistered, setFaceRegistered] = useState(false);
  const [faceRegStatus, setFaceRegStatus] = useState(null); // 'loading', 'success', 'error'
  const [faceRegMessage, setFaceRegMessage] = useState("");

  // 🔹 FETCH PROFILE
  useEffect(() => {
    const fetchProfile = async () => {
      const { data } = await supabase.auth.getUser();
      const user = data?.user;

      if (!user) {
        navigate("/");
        return;
      }

      // Get user record to find student_id
      const { data: userRow } = await supabase
        .from("users")
        .select("id")
        .eq("auth_id", user.id)
        .maybeSingle();

      if (userRow) {
        // Get student record
        const { data: studentData } = await supabase
          .from("students")
          .select("id")
          .eq("user_id", userRow.id)
          .maybeSingle();

        if (studentData) {
          setStudentId(studentData.id);

          // Check if face is already registered
          const { data: faceData } = await supabase
            .from("face_embeddings")
            .select("id")
            .eq("student_id", studentData.id)
            .maybeSingle();

          setFaceRegistered(!!faceData);
        }
      }

      const { data: profileData, error: profileError } = await supabase
        .from("student_profiles")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();

      if (profileError && profileError.code !== "PGRST116") {
        console.warn("Student profile fetch warning:", profileError);
      }

      if (profileData) {
        setProfile({
          name: profileData.name || "",
          email: profileData.email || user.email,
          department: profileData.department || "",
          phone: profileData.phone || "",
          address: profileData.address || "",
          year: profileData.year || "",
          semester: profileData.semester || "",
          image_url: profileData.image_url || "",
          cgpa: profileData.cgpa || "",
          register_number: profileData.register_number || "",
          personal_email: profileData.personal_email || "",
          parents_number: profileData.parents_number || "",
          whatsapp_number: profileData.whatsapp_number || "",
          current_address: profileData.current_address || "",
          parents_name: profileData.parents_name || "",
          age: profileData.age || "",
          personal_address: profileData.personal_address || "",
        });
        setPreview(profileData.image_url || null);
      } else {
        setProfile({
          name: "",
          email: user.email,
          department: "",
          phone: "",
          address: "",
          year: "",
          semester: "",
          image_url: "",
          cgpa: "",
          register_number: "",
          personal_email: "",
          parents_number: "",
          whatsapp_number: "",
          current_address: "",
          parents_name: "",
          age: "",
          personal_address: "",
        });
        setPreview(null);
      }

      setLoading(false);
    };

    fetchProfile();
  }, [navigate]);

  // 🔹 REGISTER FACE WITH AI SERVICE
  const registerFace = async (imageFile) => {
    if (!studentId) {
      console.error("No student ID found for face registration");
      return false;
    }

    setFaceRegStatus("loading");
    setFaceRegMessage("Analyzing face for AI attendance...");

    try {
      // Convert file to base64
      const base64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(imageFile);
      });

      // Send to backend for face registration
      const response = await fetch(`${BACKEND_URL}/api/register-face`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          student_id: studentId,
          image: base64
        })
      });

      const result = await response.json();

      if (result.success) {
        setFaceRegStatus("success");
        setFaceRegMessage("Face registered for AI attendance! ✅");
        setFaceRegistered(true);
        return true;
      } else {
        setFaceRegStatus("error");
        setFaceRegMessage(result.error || "Failed to register face");
        return false;
      }
    } catch (error) {
      console.error("Face registration error:", error);
      setFaceRegStatus("error");
      setFaceRegMessage("Could not connect to AI service. Face registration skipped.");
      return false;
    }
  };

  // 🔹 SAVE PROFILE
  const handleSave = async () => {
    const { data } = await supabase.auth.getUser();
    const user = data?.user;

    if (!user) {
      alert("Please log in first");
      return;
    }

    setLoading(true);

    try {
      let imageUrl = profile.image_url;

      if (selectedImage) {
        // Validate file size (max 5MB)
        if (selectedImage.size > 5 * 1024 * 1024) {
          alert("Image size must be less than 5MB");
          setLoading(false);
          return;
        }

        // Validate file type
        if (!selectedImage.type.startsWith("image/")) {
          alert("Please select a valid image file");
          setLoading(false);
          return;
        }

        const ext = selectedImage.name.split(".").pop();
        const filePath = `students/${user.id}.${ext}`;

        console.log("[Student Profile] Uploading image:", { fileName: selectedImage.name, size: selectedImage.size, type: selectedImage.type, filePath });

        // Upload to storage
        const { error: uploadError, data: uploadData } = await supabase.storage
          .from("faces")
          .upload(filePath, selectedImage, { upsert: true });

        if (uploadError) {
          console.error("[Student Profile] Storage upload error:", uploadError);
          alert(`Image upload failed: ${uploadError.message || uploadError.statusCode || "Check if 'faces' bucket exists and has proper RLS policies. Run setup_storage_faces_bucket.sql in Supabase."}`);
          setLoading(false);
          return;
        }
        console.log("[Student Profile] Image uploaded successfully:", uploadData);

        // Get public URL
        const { data: publicData } = supabase.storage
          .from("faces")
          .getPublicUrl(filePath);

        if (publicData?.publicUrl) {
          imageUrl = publicData.publicUrl;
        } else {
          // Fallback: construct URL manually if getPublicUrl fails
          const supabaseUrl = "https://gbdklprzbgdnmripdqvq.supabase.co";
          imageUrl = `${supabaseUrl}/storage/v1/object/public/faces/${filePath}`;
        }
      }

      // Save profile data - convert empty strings to null for numeric fields
      const cleanedProfile = {
        user_id: user.id,
        ...profile,
        image_url: imageUrl,
        // Convert empty strings to null for numeric fields
        year: profile.year ? parseInt(profile.year) : null,
        semester: profile.semester ? parseInt(profile.semester) : null,
        age: profile.age ? parseInt(profile.age) : null,
        cgpa: profile.cgpa ? parseFloat(profile.cgpa) : null,
      };

      const { error } = await supabase
        .from("student_profiles")
        .upsert(cleanedProfile, { onConflict: "user_id" })
        .select();

      setLoading(false);

      if (error) {
        console.error("Profile save error:", error);
        alert(`Error saving profile: ${error.message || error.details || "Unknown error. Check if student_profiles table exists."}`);
      } else {
        // If image was uploaded, register face for AI attendance
        if (selectedImage && studentId) {
          await registerFace(selectedImage);
        }

        alert("Profile updated successfully ✅");
        setIsEditing(false);
        setSelectedImage(null);
        setPreview(imageUrl || null);
        // Refresh profile data
        const { data: { user: refreshUser } } = await supabase.auth.getUser();
        if (refreshUser) {
          const { data: profileData } = await supabase
            .from("student_profiles")
            .select("*")
            .eq("user_id", refreshUser.id)
            .single();
          if (profileData) {
            setProfile({
              ...profile,
              image_url: profileData.image_url || imageUrl,
            });
            setPreview(profileData.image_url || imageUrl || null);
          }
        }
      }
    } catch (err) {
      setLoading(false);
      console.error("Unexpected error:", err);
      alert(`Error: ${err.message || "Failed to save profile"}`);
    }
  };

  const handleImageSelect = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setSelectedImage(file);
    setPreview(URL.createObjectURL(file));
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
        <Box display="flex" justifyContent="space-between" alignItems="center">
          <Button 
            variant="outlined" 
            onClick={() => navigate("/student")}
            sx={{
              color: "white",
              borderColor: "rgba(255, 255, 255, 0.5)",
              "&:hover": {
                borderColor: "white",
                bgcolor: "rgba(255, 255, 255, 0.1)",
              }
            }}
          >
            ← Back
          </Button>

          {!isEditing && (
            <IconButton 
              onClick={() => setIsEditing(true)}
              sx={{
                bgcolor: "rgba(255, 255, 255, 0.2)",
                color: "white",
                "&:hover": {
                  bgcolor: "rgba(255, 255, 255, 0.3)",
                }
              }}
            >
              <EditIcon />
            </IconButton>
          )}
        </Box>

        <Typography 
          variant="h4" 
          fontWeight="700" 
          align="center"
          sx={{ 
            mt: 2,
            color: "#ffffff",
            textShadow: "0 2px 4px rgba(0,0,0,0.2)",
          }}
        >
          Student Profile
        </Typography>
      </Box>

      {/* Profile Content */}
      <Box sx={{ p: 3, display: "flex", justifyContent: "center", mt: -4 }}>
        <Paper 
          sx={{ 
            p: 4, 
            maxWidth: 700, 
            width: "100%",
            borderRadius: 4,
            boxShadow: "0 8px 32px rgba(26, 35, 126, 0.12)",
            background: "rgba(255, 255, 255, 0.98)",
          }}
        >

          {/* Avatar */}
          <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", mb: 4 }}>
            <Box position="relative">
              <Avatar
                src={preview || ""}
                sx={{ 
                  width: 140, 
                  height: 140, 
                  bgcolor: "#1a237e",
                  border: faceRegistered ? "5px solid #4caf50" : "5px solid white",
                  boxShadow: "0 8px 24px rgba(26, 35, 126, 0.2)",
                }}
              >
                {!preview && (profile.name ? profile.name[0] : "S")}
              </Avatar>

              {isEditing && (
                <IconButton
                  component="label"
                  sx={{
                    position: "absolute",
                    bottom: 5,
                    right: 5,
                    bgcolor: "#1a237e",
                    color: "white",
                    boxShadow: "0 4px 12px rgba(26, 35, 126, 0.3)",
                    "&:hover": {
                      bgcolor: "#0d47a1",
                    }
                  }}
                >
                  <CameraAltIcon />
                  <input
                    hidden
                    type="file"
                    accept="image/*"
                    onChange={handleImageSelect}
                  />
                </IconButton>
              )}
            </Box>

            {/* Face Registration Status */}
            <Box sx={{ mt: 3, display: "flex", flexDirection: "column", alignItems: "center", gap: 1.5 }}>
              {faceRegistered ? (
                <>
                  <Chip
                    icon={<CheckCircleIcon />}
                    label="Face Registered for AI Attendance"
                    color="success"
                    size="medium"
                    sx={{
                      fontWeight: 600,
                      px: 1,
                      boxShadow: "0 2px 8px rgba(76, 175, 80, 0.3)",
                    }}
                  />
                  {isEditing && preview && (
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<FaceIcon />}
                      onClick={async () => {
                        // Re-register with current preview image
                        if (selectedImage) {
                          await registerFace(selectedImage);
                        } else if (profile.image_url) {
                          // Fetch existing image and re-register
                          setFaceRegStatus("loading");
                          setFaceRegMessage("Re-analyzing face...");
                          try {
                            const response = await fetch(profile.image_url);
                            const blob = await response.blob();
                            const file = new File([blob], "profile.jpg", { type: blob.type });
                            await registerFace(file);
                          } catch (err) {
                            setFaceRegStatus("error");
                            setFaceRegMessage("Could not re-register face");
                          }
                        }
                      }}
                      disabled={faceRegStatus === "loading"}
                      sx={{
                        borderRadius: 2,
                        fontWeight: 600,
                      }}
                    >
                      Re-register Face
                    </Button>
                  )}
                </>
              ) : (
                <Chip
                  icon={<FaceIcon />}
                  label="Upload photo to enable AI Attendance"
                  color="default"
                  size="medium"
                  sx={{
                    fontWeight: 600,
                    px: 1,
                  }}
                />
              )}
            </Box>
          </Box>

          {/* Face Registration Status Message */}
          {faceRegStatus && (
            <Alert
              severity={faceRegStatus === "success" ? "success" : faceRegStatus === "error" ? "warning" : "info"}
              sx={{ 
                mb: 3,
                borderRadius: 2,
                boxShadow: "0 2px 8px rgba(0, 0, 0, 0.08)",
              }}
              icon={faceRegStatus === "loading" ? <CircularProgress size={20} /> : undefined}
              onClose={() => setFaceRegStatus(null)}
            >
              {faceRegMessage}
            </Alert>
          )}

          {/* Academic Information Section */}
          <Box 
            sx={{ 
              mb: 3,
              p: 3,
              borderRadius: 3,
              background: "linear-gradient(135deg, rgba(26, 35, 126, 0.05) 0%, rgba(13, 71, 161, 0.05) 100%)",
              border: "1px solid rgba(26, 35, 126, 0.1)",
            }}
          >
            <Box sx={{ display: "flex", alignItems: "center", mb: 2 }}>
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
                📚
              </Box>
              <Typography variant="h6" fontWeight="700" sx={{ color: "#1a237e" }}>
                Academic Information
              </Typography>
            </Box>
            <Grid container spacing={2}>
              {[
                { label: "Name", key: "name" },
                { label: "USN", key: "register_number" },
                { label: "Email", key: "email" },
                { label: "Department", key: "department" },
                { label: "Year", key: "year" },
                { label: "Semester", key: "semester" },
                { label: "CGPA", key: "cgpa", type: "number", inputProps: { step: "0.01", min: "0", max: "10" } },
              ].map((field) => (
                <Grid key={field.key} size={{ xs: 12, sm: 6 }}>
                  <TextField
                    label={field.label}
                    fullWidth
                    type={field.type || "text"}
                    value={profile[field.key]}
                    disabled={!isEditing}
                    onChange={(e) =>
                      setProfile({ ...profile, [field.key]: e.target.value })
                    }
                    inputProps={field.inputProps || {}}
                    sx={{
                      "& .MuiOutlinedInput-root": {
                        borderRadius: 2,
                        bgcolor: "white",
                      }
                    }}
                  />
                </Grid>
              ))}
            </Grid>
          </Box>

          {/* Personal Information Section */}
          <Box 
            sx={{ 
              mb: 3,
              p: 3,
              borderRadius: 3,
              background: "linear-gradient(135deg, rgba(13, 71, 161, 0.05) 0%, rgba(21, 101, 192, 0.05) 100%)",
              border: "1px solid rgba(13, 71, 161, 0.1)",
            }}
          >
            <Box sx={{ display: "flex", alignItems: "center", mb: 2 }}>
              <Box
                sx={{
                  width: 40,
                  height: 40,
                  borderRadius: 2,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  background: "linear-gradient(135deg, #0d47a1 0%, #1565c0 100%)",
                  color: "white",
                  mr: 1.5,
                }}
              >
                👤
              </Box>
              <Typography variant="h6" fontWeight="700" sx={{ color: "#0d47a1" }}>
                Personal Information
              </Typography>
            </Box>
            <Grid container spacing={2}>
              {[
                { label: "Age", key: "age", type: "number", inputProps: { min: "0", max: "100" } },
                { label: "Personal Email", key: "personal_email", type: "email" },
                { label: "Phone", key: "phone", type: "tel" },
                { label: "WhatsApp Number", key: "whatsapp_number", type: "tel" },
                { label: "Current Address", key: "current_address", multiline: true, rows: 2 },
                { label: "Personal Address", key: "personal_address", multiline: true, rows: 2 },
              ].map((field) => (
                <Grid key={field.key} size={{ xs: 12, sm: field.multiline ? 12 : 6 }}>
                  <TextField
                    label={field.label}
                    fullWidth
                    type={field.type || "text"}
                    value={profile[field.key]}
                    disabled={!isEditing}
                    onChange={(e) =>
                      setProfile({ ...profile, [field.key]: e.target.value })
                    }
                    inputProps={field.inputProps || {}}
                    multiline={field.multiline}
                    rows={field.rows}
                    sx={{
                      "& .MuiOutlinedInput-root": {
                        borderRadius: 2,
                        bgcolor: "white",
                      }
                    }}
                  />
                </Grid>
              ))}
            </Grid>
          </Box>

          {/* Parents Information Section */}
          <Box 
            sx={{ 
              mb: 3,
              p: 3,
              borderRadius: 3,
              background: "linear-gradient(135deg, rgba(21, 101, 192, 0.05) 0%, rgba(25, 118, 210, 0.05) 100%)",
              border: "1px solid rgba(21, 101, 192, 0.1)",
            }}
          >
            <Box sx={{ display: "flex", alignItems: "center", mb: 2 }}>
              <Box
                sx={{
                  width: 40,
                  height: 40,
                  borderRadius: 2,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  background: "linear-gradient(135deg, #1565c0 0%, #1976d2 100%)",
                  color: "white",
                  mr: 1.5,
                }}
              >
                👨‍👩‍👧
              </Box>
              <Typography variant="h6" fontWeight="700" sx={{ color: "#1565c0" }}>
                Parents Information
              </Typography>
            </Box>
            <Grid container spacing={2}>
              {[
                { label: "Parents Name", key: "parents_name" },
                { label: "Parents Phone Number", key: "parents_number", type: "tel" },
                { label: "Current Address (Same as Personal)", key: "address", multiline: true, rows: 2 },
              ].map((field) => (
                <Grid key={field.key} size={{ xs: 12, sm: field.multiline ? 12 : 6 }}>
                  <TextField
                    label={field.label}
                    fullWidth
                    type={field.type || "text"}
                    value={profile[field.key]}
                    disabled={!isEditing}
                    onChange={(e) =>
                      setProfile({ ...profile, [field.key]: e.target.value })
                    }
                    multiline={field.multiline}
                    rows={field.rows}
                    sx={{
                      "& .MuiOutlinedInput-root": {
                        borderRadius: 2,
                        bgcolor: "white",
                      }
                    }}
                  />
                </Grid>
              ))}
            </Grid>
          </Box>

          {isEditing && (
            <Box sx={{ display: "flex", justifyContent: "center", gap: 2, mt: 4 }}>
              <Button 
                variant="outlined" 
                onClick={() => {
                  setIsEditing(false);
                  setSelectedImage(null);
                  // Reset preview to original image
                  setPreview(profile.image_url || null);
                }}
                sx={{
                  borderRadius: 2,
                  px: 4,
                  py: 1.5,
                  fontWeight: 600,
                }}
              >
                Cancel
              </Button>
              <Button
                variant="contained"
                onClick={handleSave}
                sx={{
                  background: "linear-gradient(135deg, #4caf50 0%, #45a049 100%)",
                  borderRadius: 2,
                  px: 4,
                  py: 1.5,
                  fontWeight: 600,
                  boxShadow: "0 4px 12px rgba(76, 175, 80, 0.3)",
                  "&:hover": {
                    background: "linear-gradient(135deg, #45a049 0%, #3d8b40 100%)",
                  }
                }}
              >
                Save Changes
              </Button>
            </Box>
          )}
        </Paper>
      </Box>
    </Box>
  );
};

export default StudentProfile;
