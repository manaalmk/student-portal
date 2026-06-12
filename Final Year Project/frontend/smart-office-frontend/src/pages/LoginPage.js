import React, { useState } from "react";
import {
  TextField,
  Button,
  Typography,
  Box,
  Link,
  Paper,
  InputAdornment,
  IconButton,
  CircularProgress,
} from "@mui/material";
import EmailIcon from "@mui/icons-material/Email";
import LockIcon from "@mui/icons-material/Lock";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import { supabase } from "../supabaseClient";
import { useNavigate } from "react-router-dom";

const Login = ({ onSwitchToSignup }) => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async () => {
  if (!email || !password) {
    alert("Please fill all fields!");
    return;
  }

  setLoading(true);
  try {
    console.log("Attempting login with:", { email, password });

    // Step 1: Supabase Auth login
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (authError) {
      console.log("Supabase Auth Error:", authError);
      alert("Invalid credentials (Supabase Auth)");
      return;
    }

    console.log("Supabase Auth Data:", authData);

    const authId = authData?.user?.id;
    const authEmail = authData?.user?.email ?? "";
    if (!authId) {
      console.error("Supabase login returned no user ID", authData);
      alert("Authentication failed: unable to retrieve user session.");
      return;
    }
    console.log("Supabase User ID (authId):", authId);

    // Step 2: Users table lookup
    const { data: userRow, error: userError } = await supabase
      .from("users")
      .select("*")
      .eq("email", email)
      .single();

    if (userError) {
      console.log("User table lookup error:", userError);
      alert("No matching user profile found.");
      return;
    }

    if (!userRow) {
      console.log("No user row found for authId:", authId);
      alert("No matching user profile found.");
      return;
    }

    // Update last active when the user logs in successfully
    const { error: updateError } = await supabase
      .from("users")
      .update({ last_active: new Date().toISOString() })
      .eq("id", userRow.id);

    if (updateError) {
      console.warn("Unable to update last_active for user:", updateError);
    }

    console.log("User row:", userRow);
    const authFullName = authData.user.user_metadata?.full_name;

    // Step 3: Profile lookup based on role
    if (userRow.role === "student") {
      const { data: studentProfile, error: studentError } = await supabase
        .from("students")
        .select("*")
        .eq("user_id", userRow.id)
        .single();

      const { data: profileRow } = await supabase
        .from("student_profiles")
        .select("name")
        .eq("user_id", authId)
        .maybeSingle();

      if (studentError || !studentProfile) {
        console.log("Student profile error:", studentError);
        alert("Student profile not found.");
        return;
      }

      console.log("Student profile:", studentProfile, "Student profile row:", profileRow);
      const authFullName = authData.user.user_metadata?.full_name;
      const authEmail = authData.user.email;

      let displayName = profileRow?.name && !profileRow.name.includes("@")
        ? profileRow.name
        : studentProfile.name && !studentProfile.name.includes("@")
          ? studentProfile.name
          : userRow?.name && !userRow.name.includes("@")
            ? userRow.name
            : authFullName || authEmail?.split("@")[0] || "Student";

      // If stored student name is just the email, update it with auth full name if available
      if (studentProfile.name?.includes("@") && authFullName) {
        await supabase
          .from("students")
          .update({ name: authFullName })
          .eq("id", studentProfile.id);
      }
      if (profileRow?.name?.includes("@") && authFullName) {
        await supabase
          .from("student_profiles")
          .update({ name: authFullName })
          .eq("user_id", authId);
      }

      alert(`Welcome ${displayName} (Student)`);
      navigate("/student");

    } else if (userRow.role === "teacher") {
      let profileRow = null;
      let profileError = null;

      const { data: profileRowAuth, error: profileErrorAuth } = await supabase
        .from("teachers")
        .select("*")
        .eq("user_id", authId)
        .maybeSingle();

      if (profileRowAuth) {
        profileRow = profileRowAuth;
      } else {
        profileError = profileErrorAuth;
      }

      if (!profileRow && userRow?.id) {
        const { data: profileRowLegacy, error: profileErrorLegacy } = await supabase
          .from("teachers")
          .select("*")
          .eq("user_id", userRow.id)
          .maybeSingle();

        if (profileRowLegacy) {
          profileRow = profileRowLegacy;
        } else if (!profileError) {
          profileError = profileErrorLegacy;
        }
      }

      if (!profileRow) {
        const { data: profileRowLegacyId, error: profileErrorLegacyId } = await supabase
          .from("teachers")
          .select("*")
          .eq("id", authId)
          .maybeSingle();

        if (profileRowLegacyId) {
          profileRow = profileRowLegacyId;
        } else if (!profileError) {
          profileError = profileErrorLegacyId;
        }
      }

      if (profileError || !profileRow) {
        console.log("Teacher profile not found:", profileError);
        alert("Teacher profile not found.");
        return;
      }

      console.log("Teacher profile:", profileRow);
      const displayName = profileRow.name?.includes("@")
        ? profileRow.name.split("@")[0]
        : profileRow.name || authFullName || userRow?.name || authEmail?.split("@")[0] || "Teacher";
      alert(`Welcome ${displayName} (Teacher)`);
      navigate("/teacher");

    } else {
      console.log("Unknown role:", userRow.role);
      alert("Role not recognized.");
    }

  } catch (err) {
    console.log("Unexpected Login Error:", err);
    alert("Login Error: " + err.message);
  } finally {
    setLoading(false);
  }
};



  return (
    <Box
      sx={{
        minHeight: "100vh",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* Background Image */}
      <Box
        sx={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundImage: "url('/campus-bg.jpg')",
          backgroundSize: "cover",
          backgroundPosition: "center",
          backgroundRepeat: "no-repeat",
          filter: "brightness(0.7)",
          zIndex: 0,
        }}
      />

      {/* Gradient Overlay */}
      <Box
        sx={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: "linear-gradient(135deg, rgba(0,0,0,0.4) 0%, rgba(0,50,100,0.5) 100%)",
          zIndex: 1,
        }}
      />

      {/* Login Card */}
      <Paper
        elevation={24}
        sx={{
          p: 5,
          borderRadius: 4,
          width: { xs: "90%", sm: 420 },
          textAlign: "center",
          backgroundColor: "rgba(255, 255, 255, 0.95)",
          backdropFilter: "blur(10px)",
          zIndex: 2,
          position: "relative",
        }}
      >
        {/* NITTE Logo */}
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            mb: 3,
          }}
        >
          <Box
            component="img"
            src="/nitte-logo.png"
            alt="NITTE Logo"
            sx={{
              width: 90,
              height: "auto",
              mb: 2,
            }}
          />
          <Typography
            variant="h5"
            sx={{ 
              fontWeight: "700", 
              color: "#1a237e",
              letterSpacing: "2px",
            }}
          >
            NITTE
          </Typography>
          <Typography
            variant="caption"
            sx={{ 
              color: "#1a237e",
              fontWeight: "500",
              letterSpacing: "1px",
              fontSize: "0.7rem",
            }}
          >
            EDUCATION TRUST
          </Typography>
        </Box>

        <Typography
          variant="h6"
          sx={{ 
            mb: 0.5, 
            fontWeight: "600", 
            color: "#333",
            fontSize: { xs: "1rem", sm: "1.1rem" }
          }}
        >
          AIML Department
        </Typography>

        <Typography
          variant="body2"
          sx={{ mb: 3, color: "#666", fontSize: "0.85rem" }}
        >
          Smart Office Management System
        </Typography>

        <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
          <TextField
            label="Email Address"
            variant="outlined"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            fullWidth
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <EmailIcon sx={{ color: "#1a237e" }} />
                </InputAdornment>
              ),
            }}
            sx={{
              "& .MuiOutlinedInput-root": {
                borderRadius: 2,
                "&:hover fieldset": {
                  borderColor: "#1a237e",
                },
                "&.Mui-focused fieldset": {
                  borderColor: "#1a237e",
                },
              },
              "& .MuiInputLabel-root.Mui-focused": {
                color: "#1a237e",
              },
            }}
          />
          
          <TextField
            label="Password"
            type={showPassword ? "text" : "password"}
            variant="outlined"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            fullWidth
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <LockIcon sx={{ color: "#1a237e" }} />
                </InputAdornment>
              ),
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton
                    onClick={() => setShowPassword(!showPassword)}
                    edge="end"
                    size="small"
                  >
                    {showPassword ? <VisibilityOffIcon /> : <VisibilityIcon />}
                  </IconButton>
                </InputAdornment>
              ),
            }}
            sx={{
              "& .MuiOutlinedInput-root": {
                borderRadius: 2,
                "&:hover fieldset": {
                  borderColor: "#1a237e",
                },
                "&.Mui-focused fieldset": {
                  borderColor: "#1a237e",
                },
              },
              "& .MuiInputLabel-root.Mui-focused": {
                color: "#1a237e",
              },
            }}
          />

          <Button
            variant="contained"
            size="large"
            disabled={loading}
            sx={{
              background: "linear-gradient(135deg, #1a237e 0%, #0d47a1 100%)",
              color: "#fff",
              fontWeight: "bold",
              py: 1.5,
              mt: 1,
              borderRadius: 2,
              textTransform: "none",
              fontSize: "1.1rem",
              boxShadow: "0 4px 15px rgba(26, 35, 126, 0.3)",
              "&:hover": {
                background: "linear-gradient(135deg, #0d47a1 0%, #1565c0 100%)",
                boxShadow: "0 6px 20px rgba(26, 35, 126, 0.4)",
              },
            }}
            onClick={handleLogin}
          >
            {loading ? (
              <CircularProgress size={24} sx={{ color: "#fff" }} />
            ) : (
              "Sign In"
            )}
          </Button>

          <Box sx={{ mt: 2 }}>
            <Typography variant="body2" sx={{ color: "#666" }}>
              Don't have an account?{" "}
              <Link
                component="button"
                variant="body2"
                onClick={onSwitchToSignup}
                sx={{ 
                  color: "#1a237e", 
                  fontWeight: "600",
                  textDecoration: "none",
                  "&:hover": {
                    textDecoration: "underline",
                  }
                }}
              >
                Create Account
              </Link>
            </Typography>
          </Box>
        </Box>
      </Paper>

      {/* Footer */}
      <Typography
        variant="caption"
        sx={{
          position: "absolute",
          bottom: 20,
          color: "rgba(255,255,255,0.9)",
          zIndex: 2,
          textShadow: "0 1px 3px rgba(0,0,0,0.5)",
          textAlign: "center",
        }}
      >
        © 2026 NITTE Education Trust | AIML Department
      </Typography>
    </Box>
  );
};

export default Login;
