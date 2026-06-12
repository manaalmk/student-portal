import React, { useState, useEffect } from "react";
import {
  Box,
  Typography,
  Avatar,
  Grid,
  Card,
  CardActionArea,
  CardContent,
  BottomNavigation,
  BottomNavigationAction,
  Paper,
  Menu,
  MenuItem,
  IconButton,
  Badge,
  Chip,
} from "@mui/material";
import { 
  Home, 
  Notifications, 
  Help, 
  Person,
  School,
  Assignment,
  CalendarToday,
  CheckCircle,
  MenuBook,
  Assessment,
  LibraryBooks,
  Message,
  AccountCircle,
} from "@mui/icons-material";
import { useNavigate } from "react-router-dom";
import { supabase } from "../supabaseClient";
import HelpChat from "../pages/HelpChat";
import NotificationPanel from "../components/NotificationPanel";
import { PageContainer, GlassCard, HeaderCard, IconContainer } from "../components/StyledComponents";
import { brandColors } from "../theme";

const StudentDashboard = () => {
  const [value, setValue] = useState(0);
  const [anchorEl, setAnchorEl] = useState(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [name, setName] = useState("Student");
  const [usn, setUsn] = useState("");
  const [userId, setUserId] = useState(null);
  const [profileImage, setProfileImage] = useState("");
  const [messageStats, setMessageStats] = useState({ sent: 0, received: 0, unread: 0 });
  const navigate = useNavigate();

  // Fetch logged-in user's name from Supabase
  useEffect(() => {
    const fetchUserName = async () => {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) {
        alert("Please log in first!");
        navigate("/");
        return;
      }

      setUserId(user.id);

      // auth.user -> users row -> student profile/name + image
      const { data: userRow } = await supabase
        .from("users")
        .select("id, name")
        .eq("auth_id", user.id)
        .single();

      const messageUserId = userRow?.id || user.id;

      let studentName = null;
      let studentUsn = null;
      if (userRow?.id) {
        const { data: studentRow } = await supabase
          .from("students")
          .select("name, register_number, enrollment_number")
          .eq("user_id", userRow.id)
          .maybeSingle();
        if (studentRow?.name) studentName = studentRow.name;
        if (studentRow?.register_number) studentUsn = studentRow.register_number;
        else if (studentRow?.enrollment_number) studentUsn = studentRow.enrollment_number;
      }
      // Legacy fallback: students.id == auth user id
      if (!studentName) {
        const { data: studentRowLegacy } = await supabase
          .from("students")
          .select("name, register_number, enrollment_number")
          .eq("id", user.id)
          .maybeSingle();
        if (studentRowLegacy?.name) studentName = studentRowLegacy.name;
        if (studentRowLegacy?.register_number) studentUsn = studentRowLegacy.register_number;
        else if (studentRowLegacy?.enrollment_number) studentUsn = studentRowLegacy.enrollment_number;
      }

      const { data: profileRow } = await supabase
        .from("student_profiles")
        .select("name, image_url, register_number")
        .eq("user_id", user.id)
        .maybeSingle();

      const profileName = profileRow?.name;
      // Also check profile for USN if not found in students table
      if (!studentUsn && profileRow?.register_number) {
        studentUsn = profileRow.register_number;
      }
      
      // Prefer stored student name fields; fallback to user record/name, auth full name, then email prefix
      let displayName = studentName && !studentName.includes("@")
        ? studentName
        : profileName && !profileName.includes("@")
        ? profileName
        : userRow?.name && !userRow.name.includes("@")
        ? userRow.name
        : user.user_metadata?.full_name || user.email.split("@")[0];
      setName(displayName);
      setUsn(studentUsn || "");
      setProfileImage(profileRow?.image_url || "");

      await fetchMessageStats(messageUserId);
    };

    const fetchMessageStats = async (messageUserId) => {
      if (!messageUserId) return;

      try {
        const { data: messagesData, error } = await supabase
          .from("messages")
          .select("sender_id, recipient_id, is_read")
          .or(`sender_id.eq.${messageUserId},recipient_id.eq.${messageUserId}`);

        if (error) {
          console.error("Error fetching student message stats:", error);
          return;
        }

        if (messagesData) {
          setMessageStats({
            sent: messagesData.filter(msg => msg.sender_id === messageUserId).length,
            received: messagesData.filter(msg => msg.recipient_id === messageUserId).length,
            unread: messagesData.filter(msg => msg.recipient_id === messageUserId && !msg.is_read).length,
          });
        }
      } catch (error) {
        console.error("Error fetching student message stats:", error);
      }
    };

    fetchUserName();
  }, [navigate]);

  const handleProfileClick = (event) => setAnchorEl(event.currentTarget);
  const handleClose = () => setAnchorEl(null);
  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/");
  };

  const handleHelpOpen = () => setHelpOpen(true);
  const handleHelpClose = () => setHelpOpen(false);
  const handleNotificationOpen = () => setNotificationOpen(true);
  const handleNotificationClose = () => setNotificationOpen(false);

  const menuItems = [
    { title: "Academic", icon: <School sx={{ fontSize: 40 }} />, route: "/student/academic", color: "#1a237e" },
    { title: "Assignments", icon: <Assignment sx={{ fontSize: 40 }} />, route: "/student/assignments", color: "#0d47a1" },
    { title: "Timetable", icon: <CalendarToday sx={{ fontSize: 40 }} />, route: "/student/timetable", color: "#1565c0" },
    { title: "Attendance", icon: <CheckCircle sx={{ fontSize: 40 }} />, route: "/student/attendance", color: "#1976d2" },
    { title: "Enrollments", icon: <MenuBook sx={{ fontSize: 40 }} />, route: "/student/enrollments", color: "#1e88e5" },
    { title: "Results", icon: <Assessment sx={{ fontSize: 40 }} />, route: "/student/results", color: "#2196f3" },
    { title: "Study Materials", icon: <LibraryBooks sx={{ fontSize: 40 }} />, route: "/student/study-material", color: "#42a5f5" },
    { title: "Messages", icon: <Message sx={{ fontSize: 40 }} />, route: "/student/messages", color: "#64b5f6", badge: messageStats.unread },
    { title: "Profile", icon: <AccountCircle sx={{ fontSize: 40 }} />, route: "/student/profile", color: "#90caf9" },
  ];

  const handleMenuClick = (route) => {
    if (route) {
      navigate(route);
    }
  };

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: brandColors.background, pb: 8 }}>
      {/* Header with Gradient Background */}
      <Box
        sx={{
          background: brandColors.gradient,
          color: "white",
          p: 3,
          pb: 4,
          borderBottomLeftRadius: 32,
          borderBottomRightRadius: 32,
          position: "relative",
          boxShadow: "0 4px 20px rgba(26, 35, 126, 0.3)",
        }}
      >
        {/* Profile avatar top-right */}
        <IconButton
          onClick={handleProfileClick}
          sx={{ 
            position: "absolute", 
            top: 16, 
            right: 16,
            background: "rgba(255, 255, 255, 0.2)",
            backdropFilter: "blur(10px)",
            "&:hover": {
              background: "rgba(255, 255, 255, 0.3)",
            }
          }}
        >
          <Avatar
            src={profileImage || ""}
            sx={{ 
              bgcolor: "white", 
              color: brandColors.primary, 
              width: 48, 
              height: 48,
              border: "3px solid rgba(255, 255, 255, 0.3)",
            }}
          >
            {name.charAt(0)}
          </Avatar>
        </IconButton>

        {/* Profile Menu */}
        <Menu 
          anchorEl={anchorEl} 
          open={Boolean(anchorEl)} 
          onClose={handleClose}
          PaperProps={{
            sx: {
              borderRadius: 2,
              mt: 1,
              boxShadow: "0 4px 20px rgba(0, 0, 0, 0.15)",
            }
          }}
        >
          <MenuItem
            onClick={() => {
              handleClose();
              navigate("/student/profile");
            }}
            sx={{ 
              py: 1.5, 
              px: 3,
              "&:hover": {
                background: "rgba(26, 35, 126, 0.08)",
              }
            }}
          >
            <Person sx={{ mr: 1.5, color: brandColors.primary }} />
            Profile
          </MenuItem>
          <MenuItem 
            onClick={handleLogout}
            sx={{ 
              py: 1.5, 
              px: 3,
              color: brandColors.error,
              "&:hover": {
                background: "rgba(244, 67, 54, 0.08)",
              }
            }}
          >
            Logout
          </MenuItem>
        </Menu>

        {/* NITTE Header with Logo */}
        <Box sx={{ display: "flex", alignItems: "center", mb: 2 }}>
          <Box
            component="img"
            src="/nitte-logo.png"
            alt="NITTE Logo"
            sx={{
              width: 60,
              height: 60,
              mr: 2,
              objectFit: "contain",
              background: "white",
              borderRadius: 2,
              padding: 0.5,
              boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
            }}
          />
          <Box>
            <Typography 
              variant="h5" 
              fontWeight="700" 
              sx={{ 
                letterSpacing: "1.5px",
                color: "#ffffff",
                textShadow: "0 2px 4px rgba(0,0,0,0.2)",
                mb: 0.5,
              }}
            >
              NITTE EDUCATION TRUST
            </Typography>
            <Typography 
              variant="body2" 
              sx={{ 
                color: "#ffffff",
                opacity: 0.95,
                fontWeight: 500,
              }}
            >
              NMAM Institute of Technology
            </Typography>
          </Box>
        </Box>

        {/* Student Info */}
        <Box sx={{ mt: 3 }}>
          <Typography 
            variant="h4" 
            fontWeight="700" 
            sx={{ 
              mb: 1,
              color: "#ffffff",
              textShadow: "0 2px 4px rgba(0,0,0,0.2)",
            }}
          >
            {name}
          </Typography>
          {usn && (
            <Chip 
              label={usn} 
              size="small"
              sx={{ 
                bgcolor: "rgba(255, 255, 255, 0.25)",
                color: "white",
                fontWeight: 600,
                backdropFilter: "blur(10px)",
                border: "1px solid rgba(255, 255, 255, 0.3)",
              }}
            />
          )}
        </Box>
      </Box>

      {/* Dashboard Grid */}
      <Box sx={{ p: 3 }}>
        <Grid container spacing={2.5}>
          {menuItems.map((item, index) => (
            <Grid item xs={4} key={index}>
              <GlassCard 
                sx={{ 
                  textAlign: "center",
                  position: "relative",
                  transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
                  background: "linear-gradient(135deg, #ffffff 0%, #f8f9ff 100%)",
                  "&:hover": {
                    transform: "translateY(-12px) scale(1.02)",
                    boxShadow: "0 20px 60px rgba(26, 35, 126, 0.25)",
                  },
                  "&:active": {
                    transform: "translateY(-8px) scale(0.98)",
                  }
                }}
                onClick={() => handleMenuClick(item.route)}
              >
                <CardContent sx={{ p: 2.5, cursor: "pointer" }}>
                  {item.badge > 0 && (
                    <Badge 
                      badgeContent={item.badge} 
                      color="error"
                      sx={{
                        position: "absolute",
                        top: 12,
                        right: 12,
                        "& .MuiBadge-badge": {
                          fontSize: "0.7rem",
                          fontWeight: 700,
                          boxShadow: "0 2px 8px rgba(244, 67, 54, 0.4)",
                        }
                      }}
                    />
                  )}
                  <Box
                    sx={{
                      width: 72,
                      height: 72,
                      borderRadius: 4,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      background: `linear-gradient(135deg, ${item.color}20 0%, ${item.color}35 100%)`,
                      color: item.color,
                      margin: "0 auto",
                      mb: 1.5,
                      boxShadow: `0 4px 16px ${item.color}25`,
                      transition: "all 0.3s ease",
                      "&:hover": {
                        transform: "rotate(5deg) scale(1.1)",
                      }
                    }}
                  >
                    {item.icon}
                  </Box>
                  <Typography 
                    variant="body2" 
                    fontWeight="600"
                    sx={{ 
                      color: brandColors.text.primary,
                      fontSize: "0.85rem",
                      lineHeight: 1.4,
                    }}
                  >
                    {item.title}
                  </Typography>
                  {item.route === "/student/messages" && messageStats.received > 0 && (
                    <Box sx={{ mt: 1 }}>
                      <Typography variant="caption" color="textSecondary" display="block">
                        {messageStats.received} messages
                      </Typography>
                    </Box>
                  )}
                </CardContent>
              </GlassCard>
            </Grid>
          ))}
        </Grid>
      </Box>

      {/* Bottom Navigation */}
      <Paper 
        sx={{ 
          position: "fixed", 
          bottom: 0, 
          left: 0, 
          right: 0,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          boxShadow: "0 -4px 20px rgba(0, 0, 0, 0.1)",
        }} 
        elevation={8}
      >
        <BottomNavigation
          value={value}
          onChange={(event, newValue) => {
            setValue(newValue);
            if (newValue === 0) navigate("/student/dashboard");
            if (newValue === 1) handleNotificationOpen();
            if (newValue === 2) handleHelpOpen();
            if (newValue === 3) navigate("/student/profile");
          }}
          showLabels
          sx={{
            height: 70,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            "& .MuiBottomNavigationAction-root": {
              color: brandColors.text.secondary,
              "&.Mui-selected": {
                color: brandColors.primary,
              },
            },
          }}
        >
          <BottomNavigationAction label="Home" icon={<Home />} />
          <BottomNavigationAction 
            label="Notifications" 
            icon={
              <Badge badgeContent={messageStats.unread} color="error">
                <Notifications />
              </Badge>
            } 
          />
          <BottomNavigationAction label="Help" icon={<Help />} />
          <BottomNavigationAction label="Profile" icon={<Person />} />
        </BottomNavigation>
      </Paper>

      {/* Help Chat Modal */}
      <HelpChat open={helpOpen} handleClose={handleHelpClose} />

      {/* Notification Panel */}
      <NotificationPanel open={notificationOpen} handleClose={handleNotificationClose} userId={userId} />
    </Box>
  );
};

export default StudentDashboard;
