import React, { useState } from "react";
import {
  TextField,
  Button,
  Typography,
  Box,
  Paper,
  FormControl,
  FormLabel,
  RadioGroup,
  FormControlLabel,
  Radio,
  InputAdornment,
  IconButton,
  CircularProgress,
  Collapse,
} from "@mui/material";
import PersonIcon from "@mui/icons-material/Person";
import EmailIcon from "@mui/icons-material/Email";
import LockIcon from "@mui/icons-material/Lock";
import BadgeIcon from "@mui/icons-material/Badge";
import SchoolIcon from "@mui/icons-material/School";
import ClassIcon from "@mui/icons-material/Class";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import { supabase } from "../supabaseClient";

const Signup = ({ onSwitchToLogin }) => {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [rollOrSpec, setRollOrSpec] = useState(""); // roll_no or specialization
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("student");
  const [year, setYear] = useState("");
  const [semester, setSemester] = useState("");
  const [section, setSection] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSignup = async () => {
    if (!name || !email || !password) {
      alert("Please fill all required fields!");
      return;
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      alert("❌ Invalid email format!\n\nPlease use a valid email like:\n• student@university.edu\n• yourname@example.com");
      return;
    }

    setLoading(true);
    try {
      // Sign up in Supabase Auth (it will handle duplicate email check)
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email,
        password,
      });

      if (authError) {
        // Handle specific auth errors
        if (authError.message.includes("already registered")) {
          alert("Email already exists. Please login.");
          setLoading(false);
          return;
        }
        throw authError;
      }
      if (!authData.user || !authData.user.id)
        throw new Error("Auth user not created yet");

      const authId = authData.user.id;
      console.log("Auth user created:", authId);

      // Check if email already exists in users table (orphaned record)
      const { data: existingUserRecord } = await supabase
        .from("users")
        .select("*")
        .eq("email", email)
        .maybeSingle();

      let userRow;

      if (existingUserRecord) {
        // Update existing record with new auth_id
        console.log("Updating existing user record with new auth_id");
        const { data: updatedUser, error: updateError } = await supabase
          .from("users")
          .update({ auth_id: authId, role, name })
          .eq("email", email)
          .select()
          .single();

        if (updateError) throw updateError;
        userRow = updatedUser;
      } else {
        // Insert new user record
        const { data: newUser, error: userInsertError } = await supabase
          .from("users")
          .insert([{ auth_id: authId, email, role, name }])
          .select()
          .single();

        if (userInsertError) throw userInsertError;
        userRow = newUser;
      }

      console.log("User row created/updated:", userRow);

      // Insert into students or teachers table
      if (role === "student") {
        const { error: studentError } = await supabase.from("students").insert([
          {
            user_id: userRow.id,
            name,
            roll_no: rollOrSpec || null,
            year: year ? parseInt(year) : null,
            semester: semester ? parseInt(semester) : null,
            section: section || null,
          },
        ]);

        if (studentError) throw studentError;
      } else {
        const { error: teacherError } = await supabase.from("teachers").insert([
          {
            user_id: userRow.id,
            name,
            designation: rollOrSpec || null,
          },
        ]);

        if (teacherError) throw teacherError;
      }

      alert("✅ Account created! Please check your email to confirm.");
      onSwitchToLogin();
    } catch (err) {
      console.error("Signup error:", err);
      alert("Sign Up Error: " + err.message);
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
        py: 4,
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

      {/* Signup Card */}
      <Paper
        elevation={24}
        sx={{
          p: 4,
          borderRadius: 4,
          width: { xs: "90%", sm: 480 },
          maxHeight: "90vh",
          overflowY: "auto",
          backgroundColor: "rgba(255, 255, 255, 0.95)",
          backdropFilter: "blur(10px)",
          zIndex: 2,
          position: "relative",
          "&::-webkit-scrollbar": {
            width: "8px",
          },
          "&::-webkit-scrollbar-track": {
            background: "rgba(0,0,0,0.05)",
            borderRadius: "4px",
          },
          "&::-webkit-scrollbar-thumb": {
            background: "#1a237e",
            borderRadius: "4px",
            "&:hover": {
              background: "#0d47a1",
            },
          },
        }}
      >
        {/* NITTE Logo */}
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            mb: 2,
          }}
        >
          <Box
            component="img"
            src="/nitte-logo.png"
            alt="NITTE Logo"
            sx={{
              width: 70,
              height: "auto",
              mb: 1.5,
            }}
          />
          <Typography
            variant="h6"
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
              fontSize: "0.65rem",
            }}
          >
            EDUCATION TRUST
          </Typography>
        </Box>

        <Typography
          variant="h5"
          sx={{ 
            mb: 0.5, 
            fontWeight: "700", 
            color: "#1a237e",
            textAlign: "center",
            fontSize: { xs: "1.3rem", sm: "1.5rem" }
          }}
        >
          Create Account
        </Typography>

        <Typography
          variant="body2"
          sx={{ mb: 3, color: "#666", textAlign: "center", fontSize: "0.85rem" }}
        >
          Join the Smart Office Management System
        </Typography>

        <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
          {/* Role Selection */}
          <FormControl component="fieldset">
            <FormLabel 
              component="legend"
              sx={{
                color: "#1a237e",
                fontWeight: "600",
                fontSize: "0.9rem",
                mb: 1,
                "&.Mui-focused": {
                  color: "#1a237e",
                },
              }}
            >
              Select Role
            </FormLabel>
            <RadioGroup
              row
              value={role}
              onChange={(e) => setRole(e.target.value)}
              sx={{ 
                justifyContent: "center",
                gap: 2,
              }}
            >
              <FormControlLabel 
                value="student" 
                control={
                  <Radio 
                    sx={{
                      color: "#1a237e",
                      "&.Mui-checked": {
                        color: "#1a237e",
                      },
                    }}
                  />
                } 
                label={
                  <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                    <SchoolIcon sx={{ fontSize: "1.2rem", color: "#1a237e" }} />
                    <Typography sx={{ fontWeight: role === "student" ? "600" : "400" }}>
                      Student
                    </Typography>
                  </Box>
                }
              />
              <FormControlLabel 
                value="teacher" 
                control={
                  <Radio 
                    sx={{
                      color: "#1a237e",
                      "&.Mui-checked": {
                        color: "#1a237e",
                      },
                    }}
                  />
                } 
                label={
                  <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                    <PersonIcon sx={{ fontSize: "1.2rem", color: "#1a237e" }} />
                    <Typography sx={{ fontWeight: role === "teacher" ? "600" : "400" }}>
                      Teacher
                    </Typography>
                  </Box>
                }
              />
            </RadioGroup>
          </FormControl>

          {/* Name Field */}
          <TextField
            label="Full Name"
            variant="outlined"
            value={name}
            onChange={(e) => setName(e.target.value)}
            fullWidth
            required
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <PersonIcon sx={{ color: "#1a237e" }} />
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

          {/* Email Field */}
          <TextField
            label="Email Address"
            type="email"
            placeholder="example@university.edu"
            variant="outlined"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            fullWidth
            required
            helperText="Use a valid institutional email"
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
              "& .MuiFormHelperText-root": {
                fontSize: "0.75rem",
              },
            }}
          />

          {/* Password Field */}
          <TextField
            label="Password"
            type={showPassword ? "text" : "password"}
            variant="outlined"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            fullWidth
            required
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

          {/* Role-specific Fields */}
          <Collapse in={role === "student"} timeout="auto">
            <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
              <TextField
                label="USN / Roll Number"
                variant="outlined"
                value={rollOrSpec}
                onChange={(e) => setRollOrSpec(e.target.value)}
                fullWidth
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <BadgeIcon sx={{ color: "#1a237e" }} />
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

              <Box sx={{ display: "flex", gap: 2 }}>
                <TextField
                  label="Year"
                  type="number"
                  variant="outlined"
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  fullWidth
                  inputProps={{ min: 1, max: 4 }}
                  placeholder="1-4"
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
                  label="Semester"
                  type="number"
                  variant="outlined"
                  value={semester}
                  onChange={(e) => setSemester(e.target.value)}
                  fullWidth
                  inputProps={{ min: 1, max: 8 }}
                  placeholder="1-8"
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
              </Box>

              <TextField
                label="Section (Optional)"
                variant="outlined"
                value={section}
                onChange={(e) => setSection(e.target.value)}
                fullWidth
                placeholder="e.g., A, B, C"
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <ClassIcon sx={{ color: "#1a237e" }} />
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
            </Box>
          </Collapse>

          <Collapse in={role === "teacher"} timeout="auto">
            <TextField
              label="Designation"
              variant="outlined"
              value={rollOrSpec}
              onChange={(e) => setRollOrSpec(e.target.value)}
              fullWidth
              placeholder="e.g., Assistant Professor, Associate Professor"
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SchoolIcon sx={{ color: "#1a237e" }} />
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
          </Collapse>

          {/* Sign Up Button */}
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
              "&:disabled": {
                background: "rgba(26, 35, 126, 0.5)",
              },
            }}
            onClick={handleSignup}
          >
            {loading ? (
              <CircularProgress size={24} sx={{ color: "#fff" }} />
            ) : (
              "Create Account"
            )}
          </Button>

          {/* Login Link */}
          <Box sx={{ mt: 1, textAlign: "center" }}>
            <Typography variant="body2" sx={{ color: "#666" }}>
              Already have an account?{" "}
              <Button
                variant="text"
                onClick={onSwitchToLogin}
                sx={{ 
                  color: "#1a237e", 
                  fontWeight: "600",
                  textTransform: "none",
                  p: 0,
                  minWidth: "auto",
                  "&:hover": {
                    background: "transparent",
                    textDecoration: "underline",
                  }
                }}
              >
                Sign In
              </Button>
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

export default Signup;
