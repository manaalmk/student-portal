import React, { useState, useEffect, useCallback } from "react";
import {
  Box,
  Typography,
  Button,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  CircularProgress,
  Chip,
  IconButton,
  Card,
  CardContent,
  Grid,
  Divider,
} from "@mui/material";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../supabaseClient";
import { 
  InsertDriveFile,
  Download,
  ArrowBack,
  PictureAsPdf,
  Description,
  Image as ImageIcon,
  VideoLibrary,
  Folder,
} from "@mui/icons-material";
import { PageContainer, GlassCard, HeaderCard, GradientButton } from "../../components/StyledComponents";
import { brandColors } from "../../theme";

const StudyMaterial = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [materials, setMaterials] = useState([]);

  const fetchMaterials = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate("/");
        return;
      }

      const { data: userRow } = await supabase
        .from("users")
        .select("id")
        .eq("auth_id", user.id)
        .single();

      const { data: studentProfile } = await supabase
        .from("students")
        .select("id, semester, year")
        .eq("user_id", userRow.id)
        .single();

      if (studentProfile) {
        const { data: enrollments } = await supabase
          .from("enrollments")
          .select("course_id")
          .eq("student_id", studentProfile.id);

        const courseIds = enrollments?.map((enrollment) => enrollment.course_id) || [];

        // Fetch study materials for enrolled courses
        const query = supabase
          .from("study_materials")
          .select(`
            *,
            courses (
              name,
              code
            ),
            teachers (
              name
            )
          `)
          .order("uploaded_at", { ascending: false });

        if (courseIds.length > 0) {
          query.in("course_id", courseIds);
        }

        const { data: materialsData } = await query;

        if (materialsData) {
          setMaterials(materialsData);
        }
      }

      setLoading(false);
    } catch (error) {
      console.error("Error fetching materials:", error);
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    fetchMaterials();
  }, [fetchMaterials]);

  const getFileIcon = (fileType) => {
    const type = fileType?.toLowerCase() || "";
    if (type.includes("pdf")) return <PictureAsPdf sx={{ fontSize: 40, color: "#f44336" }} />;
    if (type.includes("doc")) return <Description sx={{ fontSize: 40, color: "#2196f3" }} />;
    if (type.includes("image") || type.includes("jpg") || type.includes("png")) 
      return <ImageIcon sx={{ fontSize: 40, color: "#4caf50" }} />;
    if (type.includes("video") || type.includes("mp4")) 
      return <VideoLibrary sx={{ fontSize: 40, color: "#9c27b0" }} />;
    return <InsertDriveFile sx={{ fontSize: 40, color: brandColors.primary }} />;
  };

  const getFileColor = (fileType) => {
    const type = fileType?.toLowerCase() || "";
    if (type.includes("pdf")) return "#f44336";
    if (type.includes("doc")) return "#2196f3";
    if (type.includes("image") || type.includes("jpg") || type.includes("png")) return "#4caf50";
    if (type.includes("video") || type.includes("mp4")) return "#9c27b0";
    return brandColors.primary;
  };

  if (loading) {
    return (
      <PageContainer>
        <Box display="flex" justifyContent="center" alignItems="center" minHeight="80vh">
          <CircularProgress size={60} sx={{ color: brandColors.primary }} />
        </Box>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <Box sx={{ mb: 3 }}>
        <Button 
          variant="outlined" 
          onClick={() => navigate("/student/dashboard")}
          startIcon={<ArrowBack />}
          sx={{
            borderColor: brandColors.primary,
            color: brandColors.primary,
            borderRadius: 2,
            textTransform: "none",
            fontWeight: 600,
            "&:hover": {
              borderColor: brandColors.primaryLight,
              background: "rgba(26, 35, 126, 0.04)",
            }
          }}
        >
          Back to Dashboard
        </Button>
      </Box>

      <HeaderCard sx={{ mb: 3 }}>
        <Box display="flex" alignItems="center" gap={2}>
          <Folder sx={{ fontSize: 40 }} />
          <Box>
            <Typography variant="h4" fontWeight="700">
              Study Materials
            </Typography>
            <Typography variant="body2" sx={{ opacity: 0.9, mt: 0.5 }}>
              Access course materials and resources
            </Typography>
          </Box>
        </Box>
      </HeaderCard>

      {materials.length === 0 ? (
        <GlassCard sx={{ textAlign: "center", py: 8 }}>
          <Folder sx={{ fontSize: 80, color: brandColors.text.light, mb: 2 }} />
          <Typography variant="h6" fontWeight="600" color="textSecondary" mb={1}>
            No study materials available yet
          </Typography>
          <Typography variant="body2" color="textSecondary">
            Materials will appear here once your teachers upload them
          </Typography>
        </GlassCard>
      ) : (
        <Grid container spacing={3}>
          {materials.map((material) => (
            <Grid item xs={12} sm={6} md={4} key={material.id}>
              <GlassCard
                sx={{
                  height: "100%",
                  display: "flex",
                  flexDirection: "column",
                  transition: "all 0.3s ease",
                  "&:hover": {
                    transform: "translateY(-8px)",
                    boxShadow: "0 12px 40px rgba(26, 35, 126, 0.15)",
                  }
                }}
              >
                <CardContent sx={{ flex: 1, display: "flex", flexDirection: "column" }}>
                  {/* File Icon */}
                  <Box
                    sx={{
                      width: 80,
                      height: 80,
                      borderRadius: 3,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      background: `linear-gradient(135deg, ${getFileColor(material.file_type)}15 0%, ${getFileColor(material.file_type)}25 100%)`,
                      mb: 2,
                      mx: "auto",
                    }}
                  >
                    {getFileIcon(material.file_type)}
                  </Box>

                  {/* Title */}
                  <Typography 
                    variant="h6" 
                    fontWeight="600" 
                    sx={{ 
                      mb: 1,
                      color: brandColors.text.primary,
                      textAlign: "center",
                      minHeight: 56,
                      display: "-webkit-box",
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: "vertical",
                      overflow: "hidden",
                    }}
                  >
                    {material.title}
                  </Typography>

                  {/* Course Info */}
                  <Box sx={{ mb: 2, textAlign: "center" }}>
                    <Chip 
                      label={material.courses?.code || "Course"} 
                      size="small"
                      sx={{
                        bgcolor: "rgba(26, 35, 126, 0.1)",
                        color: brandColors.primary,
                        fontWeight: 600,
                        mb: 1,
                      }}
                    />
                    <Typography variant="body2" color="textSecondary" sx={{ mb: 0.5 }}>
                      {material.courses?.name}
                    </Typography>
                  </Box>

                  <Divider sx={{ my: 2 }} />

                  {/* Description */}
                  {material.description && (
                    <Typography 
                      variant="body2" 
                      color="textSecondary" 
                      sx={{ 
                        mb: 2,
                        flex: 1,
                        display: "-webkit-box",
                        WebkitLineClamp: 3,
                        WebkitBoxOrient: "vertical",
                        overflow: "hidden",
                      }}
                    >
                      {material.description}
                    </Typography>
                  )}

                  {/* Meta Info */}
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="caption" color="textSecondary" display="block">
                      Uploaded by: {material.teachers?.name || "Unknown"}
                    </Typography>
                    <Typography variant="caption" color="textSecondary" display="block">
                      Date: {new Date(material.uploaded_at).toLocaleDateString()}
                    </Typography>
                  </Box>

                  {/* Download Button */}
                  <GradientButton
                    fullWidth
                    startIcon={<Download />}
                    href={material.file_url}
                    target="_blank"
                    component="a"
                    sx={{ mt: "auto" }}
                  >
                    Download
                  </GradientButton>
                </CardContent>
              </GlassCard>
            </Grid>
          ))}
        </Grid>
      )}
    </PageContainer>
  );
};

export default StudyMaterial;
