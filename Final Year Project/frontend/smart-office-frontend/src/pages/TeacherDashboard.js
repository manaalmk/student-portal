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
  Chip,
  Badge,
} from "@mui/material";
import { 
  Home, 
  Notifications, 
  Help, 
  Person,
  Class as ClassIcon,
  CalendarToday,
  People,
  PersonSearch,
  Settings,
  CheckCircle,
  FactCheck,
  Assessment,
  Assignment,
  LibraryBooks,
  Message,
  SmartToy,
  Description,
} from "@mui/icons-material";
import { useNavigate } from "react-router-dom";
import { supabase } from "../supabaseClient";
import HelpChat from "../pages/HelpChat";
import NotificationPanel from "../components/NotificationPanel";
import { GlassCard } from "../components/StyledComponents";
import { brandColors } from "../theme";

const TeacherDashboard = () => {
  const [value, setValue] = useState(0);
  const [anchorEl, setAnchorEl] = useState(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [name, setName] = useState("Teacher");
  const [designation, setDesignation] = useState("");
  const [userId, setUserId] = useState(null);
  const [profileImage, setProfileImage] = useState("");
  const navigate = useNavigate();

  // Fetch logged-in teacher's name
  useEffect(() => {
    const fetchTeacherName = async () => {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) {
        alert("Please log in first!");
        navigate("/");
        return;
      }

      setUserId(user.id);

      const { data: userRow } = await supabase
        .from("users")
        .select("id")
        .eq("auth_id", user.id)
        .maybeSingle();
      const legacyUserId = userRow?.id;

      let teacherName = null;
      let teacherDesignation = null;
      const { data: teacherRow } = await supabase
        .from("teachers")
        .select("name, designation")
        .eq("user_id", user.id)
        .maybeSingle();

      if (teacherRow?.name) teacherName = teacherRow.name;
      if (teacherRow?.designation) teacherDesignation = teacherRow.designation;
      
      if (!teacherName && legacyUserId) {
        const { data: teacherRowLegacy } = await supabase
          .from("teachers")
          .select("name, designation")
          .eq("user_id", legacyUserId)
          .maybeSingle();
        if (teacherRowLegacy?.name) teacherName = teacherRowLegacy.name;
        if (teacherRowLegacy?.designation) teacherDesignation = teacherRowLegacy.designation;
      }
      // Legacy fallback: teachers.id == auth user id
      if (!teacherName) {
        const { data: teacherRowLegacyId } = await supabase
          .from("teachers")
          .select("name, designation")
          .eq("id", user.id)
          .maybeSingle();
        if (teacherRowLegacyId?.name) teacherName = teacherRowLegacyId.name;
        if (teacherRowLegacyId?.designation) teacherDesignation = teacherRowLegacyId.designation;
      }

      let profileRow = null;
      const { data: profileRowAuth } = await supabase
        .from("teachers")
        .select("name, image_url, designation")
        .eq("user_id", user.id)
        .maybeSingle();
      if (profileRowAuth) profileRow = profileRowAuth;

      if (!profileRow && legacyUserId) {
        const { data: profileRowLegacy } = await supabase
          .from("teachers")
          .select("name, image_url, designation")
          .eq("user_id", legacyUserId)
          .maybeSingle();
        if (profileRowLegacy) profileRow = profileRowLegacy;
      }

      if (!profileRow) {
        const { data: profileRowLegacyId } = await supabase
          .from("teachers")
          .select("name, image_url, designation")
          .eq("id", user.id)
          .maybeSingle();
        if (profileRowLegacyId) profileRow = profileRowLegacyId;
      }

      // Also check profile for designation if not found
      if (!teacherDesignation && profileRow?.designation) {
        teacherDesignation = profileRow.designation;
      }

      // Extract just username if name is an email, otherwise use as-is
      let displayName = user.user_metadata?.full_name || teacherName || user.email.split("@")[0];
      if (displayName?.includes("@")) {
        displayName = displayName.split("@")[0];
      }
      setName(displayName);
      setDesignation(teacherDesignation || "");
      setProfileImage(profileRow?.image_url || "");
    };

    fetchTeacherName();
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

  // Dashboard menu for teachers
  const menuItems = [
    { title: "My Classes", icon: <ClassIcon sx={{ fontSize: 40 }} />, route: "/teacher/classes", color: "#1a237e" },
    { title: "Manage Courses", icon: <LibraryBooks sx={{ fontSize: 40 }} />, route: "/teacher/courses", color: "#4a148c" },
    { title: "Timetable", icon: <CalendarToday sx={{ fontSize: 40 }} />, route: "/teacher/timetable", color: "#0d47a1" },
    { title: "All Teachers' Timetable", icon: <People sx={{ fontSize: 40 }} />, route: "/teacher/all-timetable", color: "#1565c0" },
    { title: "Students Directory", icon: <PersonSearch sx={{ fontSize: 40 }} />, route: "/teacher/students", color: "#1976d2" },
    { title: "Generate Timetable", icon: <Settings sx={{ fontSize: 40 }} />, route: "/teacher/timetable-generator", color: "#1e88e5" },
    { title: "Attendance", icon: <CheckCircle sx={{ fontSize: 40 }} />, route: "/teacher/attendance", color: "#2196f3" },
    { title: "My Attendance", icon: <FactCheck sx={{ fontSize: 40 }} />, route: "/teacher/my-attendance", color: "#42a5f5" },
    { title: "All Attendance Records", icon: <Assessment sx={{ fontSize: 40 }} />, route: "/teacher/all-attendance", color: "#64b5f6" },
    { title: "Results", icon: <Assessment sx={{ fontSize: 40 }} />, route: "/teacher/results", color: "#90caf9" },
    { title: "Assignments", icon: <Assignment sx={{ fontSize: 40 }} />, route: "/teacher/assignments", color: "#1a237e" },
    { title: "Study Material", icon: <LibraryBooks sx={{ fontSize: 40 }} />, route: "/teacher/materials", color: "#0d47a1" },
    { title: "Messages / Queries", icon: <Message sx={{ fontSize: 40 }} />, route: "/teacher/messages", color: "#1565c0" },
    { title: "AI Assistant", icon: <SmartToy sx={{ fontSize: 40 }} />, route: "/teacher/ai-assistant", color: "#1976d2" },
    { title: "Reports", icon: <Description sx={{ fontSize: 40 }} />, route: "/teacher/reports", color: "#1e88e5" },
  ];

  // Add navigation logic for each card if needed
  const handleCardClick = (route) => {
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
        {/* Profile avatar */}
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
              navigate("/teacher/profile");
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

        {/* Teacher Info */}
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
          {designation && (
            <Chip 
              label={designation} 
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
            <Grid item xs={6} sm={4} md={3} key={index}>
              <GlassCard 
                sx={{ 
                  textAlign: "center",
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
                onClick={() => handleCardClick(item.route)}
              >
                <CardContent sx={{ p: 2.5, cursor: "pointer" }}>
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
            if (newValue === 0) navigate("/teacher");
            if (newValue === 1) handleNotificationOpen();
            if (newValue === 2) handleHelpOpen();
            if (newValue === 3) navigate("/teacher/profile");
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
          <BottomNavigationAction label="Notifications" icon={<Notifications />} />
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

export default TeacherDashboard;
