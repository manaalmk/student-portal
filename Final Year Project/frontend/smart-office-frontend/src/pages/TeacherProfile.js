import React, { useState, useEffect, useCallback } from "react";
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

const TeacherProfile = () => {
  const navigate = useNavigate();

  const [profile, setProfile] = useState({
    name: "",
    email: "",
    department: "",
    phone: "",
    qualification: "",
    experience: "",
    image_url: "",
    personal_email: "",
    whatsapp_number: "",
    designation: "",
    employee_code: "",
    date_of_joining: "",
    age: "",
    personal_address: "",
  });

  const [selectedImage, setSelectedImage] = useState(null);
  const [preview, setPreview] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(true);

  // Face registration state
  const [faceRegistered, setFaceRegistered] = useState(false);
  const [faceRegStatus, setFaceRegStatus] = useState(null); // 'loading', 'success', 'error'
  const [faceRegMessage, setFaceRegMessage] = useState("");
  const [teacherId, setTeacherId] = useState(null);
  const [customUserId, setCustomUserId] = useState(null);

  const fetchProfile = useCallback(async () => {
    setLoading(true);

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      navigate("/");
      return;
    }

    const authUserId = user.id;

    // Resolve legacy custom users.id if needed
    const { data: userRow } = await supabase
      .from("users")
      .select("id")
      .eq("auth_id", authUserId)
      .maybeSingle();

    const legacyUserId = userRow?.id;
    let resolvedUserId = authUserId;

    // Get teacher ID from teachers table using auth user id or legacy custom user id
    let teacherData = null;
    const { data: teacherDataAuth } = await supabase
      .from("teachers")
      .select("id, user_id")
      .eq("user_id", authUserId)
      .maybeSingle();
    if (teacherDataAuth) {
      teacherData = teacherDataAuth;
      resolvedUserId = authUserId;
    }

    if (!teacherData && legacyUserId) {
      const { data: teacherDataLegacy } = await supabase
        .from("teachers")
        .select("id, user_id")
        .eq("user_id", legacyUserId)
        .maybeSingle();
      if (teacherDataLegacy) {
        teacherData = teacherDataLegacy;
        resolvedUserId = legacyUserId;
      }
    }

    setCustomUserId(resolvedUserId);

    if (teacherData) {
      setTeacherId(teacherData.id);

      // Check if face is already registered
      const { data: faceData } = await supabase
        .from("face_encodings")
        .select("id")
        .eq("person_id", teacherData.id)
        .eq("person_type", "teacher")
        .maybeSingle();

      setFaceRegistered(!!faceData);
    }

    let profileData = null;
    const { data: profileAuth } = await supabase
      .from("teachers")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();
    if (profileAuth) profileData = profileAuth;

    if (!profileData && legacyUserId) {
      const { data: profileLegacy } = await supabase
        .from("teachers")
        .select("*")
        .eq("user_id", legacyUserId)
        .maybeSingle();
      if (profileLegacy) profileData = profileLegacy;
    }

    if (!profileData) {
      const { data: profileLegacyId } = await supabase
        .from("teachers")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();
      if (profileLegacyId) profileData = profileLegacyId;
    }

    if (profileData) {
      setProfile({
        name: profileData.name || "",
        email: profileData.email || user.email,
        department: profileData.department || "",
        phone: profileData.phone || "",
        qualification: profileData.qualification || "",
        experience: profileData.experience || "",
        image_url: profileData.image_url || "",
        personal_email: profileData.personal_email || "",
        whatsapp_number: profileData.whatsapp_number || "",
        designation: profileData.designation || "",
        employee_code: profileData.employee_code || "",
        date_of_joining: profileData.date_of_joining || "",
        age: profileData.age || "",
        personal_address: profileData.personal_address || "",
      });

      setPreview(profileData.image_url || null);
    }

    setLoading(false);
  }, [navigate]);

  /* ================= FETCH PROFILE ================= */
  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  /* ================= IMAGE SELECT ================= */
  const handleImageSelect = (e) => {
    const file = e.target.files[0];
    if (!file) {
      console.log("[Image Select] No file selected");
      return;
    }

    console.log("[Image Select] File selected:", {
      name: file.name,
      size: file.size,
      type: file.type,
      lastModified: file.lastModified,
      lastModifiedDate: file.lastModifiedDate
    });

    // Validate file
    if (file.size === 0) {
      console.error("[Image Select] File is empty (size 0)");
      alert("Selected file is empty. Please choose a valid image file.");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      console.error("[Image Select] File too large:", file.size);
      alert("File is too large. Please choose an image under 10MB.");
      return;
    }

    if (!file.type.startsWith("image/")) {
      console.error("[Image Select] Invalid file type:", file.type);
      alert("Please select a valid image file.");
      return;
    }

    setSelectedImage(file);
    setPreview(URL.createObjectURL(file));
    console.log("[Image Select] File set successfully, preview created");
  };

  /* ================= SAVE PROFILE ================= */
  const handleSave = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      alert("Please log in first");
      return;
    }

    setLoading(true);

    try {
      let imageUrl = profile.image_url;

      // Upload new image ONLY if selected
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
        const filePath = `teachers/${user.id}.${ext}`;

        console.log("[Teacher Profile] Uploading image:", { fileName: selectedImage.name, size: selectedImage.size, type: selectedImage.type, filePath });

        // Upload to storage
        const { error: uploadError, data: uploadData } = await supabase.storage
          .from("faces")
          .upload(filePath, selectedImage, { upsert: true });

        if (uploadError) {
          console.error("[Teacher Profile] Storage upload error:", uploadError);
          alert(`Image upload failed: ${uploadError.message || uploadError.statusCode || "Check if 'faces' bucket exists and has proper RLS policies. Run setup_storage_faces_bucket.sql in Supabase."}`);
          setLoading(false);
          return;
        }
        console.log("[Teacher Profile] Image uploaded successfully:", uploadData);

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
      const userIdToWrite = customUserId || user.id;
      const cleanedProfile = {
        user_id: userIdToWrite,
        ...profile,
        experience: profile.experience ? parseInt(profile.experience) : null,
        age: profile.age ? parseInt(profile.age) : null,
        date_of_joining: profile.date_of_joining || null,
        image_url: imageUrl,
      };

      const { error, data: profileData } = await supabase
        .from("teachers")
        .upsert(cleanedProfile, { onConflict: "user_id" })
        .select();

      setLoading(false);

      if (error) {
        console.error("Profile save error:", error);
        alert(`Error saving profile: ${error.message || error.details || "Unknown error. Check if teachers table exists."}`);
      } else {
        // Update teacherId from the saved profile data
        if (profileData && profileData.length > 0) {
          setTeacherId(profileData[0].id);
        }

        // If image was uploaded, register face for AI attendance
        if (selectedImage && (teacherId || (profileData && profileData.length > 0))) {
          const currentTeacherId = teacherId || profileData[0].id;
          const faceRegSuccess = await registerFace(selectedImage, currentTeacherId);
          if (faceRegSuccess) {
            setFaceRegistered(true);
          }
        }

        alert("Profile updated successfully ✅");
        setIsEditing(false);
        setSelectedImage(null);
        fetchProfile();
      }
    } catch (err) {
      setLoading(false);
      console.error("Unexpected error:", err);
      alert(`Error: ${err.message || "Failed to save profile"}`);
    }
  };

  // 🔹 REGISTER FACE WITH AI SERVICE
  const registerFace = async (imageFile, currentTeacherId) => {
    const teacherIdToUse = currentTeacherId || teacherId;
    if (!teacherIdToUse) {
      console.error("No teacher ID found for face registration");
      return false;
    }

    setFaceRegStatus("loading");
    setFaceRegMessage("Analyzing face for AI attendance...");

    try {
      if (!imageFile && profile.image_url) {
        try {
          const response = await fetch(profile.image_url);
          const blob = await response.blob();
          imageFile = new File([blob], "profile.jpg", { type: blob.type || "image/jpeg" });
        } catch (downloadError) {
          console.error("Failed to download profile image for face registration:", downloadError);
          setFaceRegStatus("error");
          setFaceRegMessage("Could not load profile image for face registration");
          return false;
        }
      }

      if (!imageFile || !(imageFile instanceof Blob)) {
        console.error("Invalid image file provided for face registration:", imageFile);
        setFaceRegStatus("error");
        setFaceRegMessage("No valid image selected for face registration");
        return false;
      }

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
          teacher_id: teacherIdToUse,
          person_type: "teacher",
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
      setFaceRegMessage(`Could not register face: ${error.message}`);
      return false;
    }
  };

  if (loading) return (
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

  /* ================= UI ================= */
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
            onClick={() => navigate("/teacher")}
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
          Teacher Profile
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

          {/* PROFILE IMAGE */}
          <Box sx={{ display: "flex", justifyContent: "center", mb: 3 }}>
            <Box position="relative">
              <Avatar
                src={preview || ""}
                sx={{ 
                  width: 140, 
                  height: 140,
                  border: "5px solid white",
                  boxShadow: "0 8px 24px rgba(26, 35, 126, 0.2)",
                }}
              >
                {!preview && profile.name?.[0]}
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
          </Box>

          {/* FACE REGISTRATION STATUS */}
          <Box sx={{ display: "flex", justifyContent: "center", mb: 3, gap: 1, flexWrap: "wrap" }}>
            {faceRegistered ? (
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
            ) : preview ? (
              <>
                <Chip
                  icon={<FaceIcon />}
                  label="Face Not Registered"
                  color="warning"
                  size="medium"
                  sx={{
                    fontWeight: 600,
                    px: 1,
                  }}
                />
                <Button
                  size="medium"
                  variant="contained"
                  sx={{
                    background: "linear-gradient(135deg, #1a237e 0%, #0d47a1 100%)",
                    color: "white",
                    fontWeight: 600,
                    boxShadow: "0 4px 12px rgba(26, 35, 126, 0.3)",
                    "&:hover": {
                      background: "linear-gradient(135deg, #0d47a1 0%, #1565c0 100%)",
                    }
                  }}
                  onClick={() => {
                    if (!selectedImage && !profile.image_url) {
                      alert("Please select an image first by clicking 'Choose Image'");
                      return;
                    }
                    registerFace(selectedImage, teacherId || profile?.id);
                  }}
                  disabled={faceRegStatus === "loading" || faceRegistered}
                  startIcon={faceRegStatus === "loading" ? <CircularProgress size={16} /> : <FaceIcon />}
                >
                  {faceRegistered ? "Face Registered" : faceRegStatus === "loading" ? "Registering..." : "Register Face"}
                </Button>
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

          {/* Professional Information Section */}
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
                👨‍🏫
              </Box>
              <Typography variant="h6" fontWeight="700" sx={{ color: "#1a237e" }}>
                Professional Information
              </Typography>
            </Box>
            <Grid container spacing={2}>
              {[
                { label: "Name", key: "name" },
                { label: "Employee Code", key: "employee_code" },
                { label: "Email", key: "email", disabled: true },
                { label: "Department", key: "department" },
                { label: "Designation", key: "designation" },
                { label: "Qualification", key: "qualification" },
                { label: "Experience (Years)", key: "experience", type: "number" },
                { label: "Date of Joining", key: "date_of_joining", type: "date" },
              ].map((field) => (
                <Grid size={{ xs: 12, sm: 6 }} key={field.key}>
                  <TextField
                    label={field.label}
                    fullWidth
                    type={field.type || "text"}
                    value={profile[field.key]}
                    disabled={!isEditing || field.disabled}
                    onChange={(e) =>
                      setProfile({ ...profile, [field.key]: e.target.value })
                    }
                    InputLabelProps={field.type === "date" ? { shrink: true } : undefined}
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
                { label: "Age", key: "age", type: "number" },
                { label: "Personal Email", key: "personal_email", type: "email" },
                { label: "Personal Phone", key: "phone", type: "tel" },
                { label: "WhatsApp Number", key: "whatsapp_number", type: "tel" },
                { label: "Personal Address", key: "personal_address", multiline: true, rows: 2 },
              ].map((field) => (
                <Grid size={{ xs: 12, sm: field.multiline ? 12 : 6 }} key={field.key}>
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
                  fetchProfile();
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

export default TeacherProfile;