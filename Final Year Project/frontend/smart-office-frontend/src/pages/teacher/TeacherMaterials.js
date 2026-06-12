import React, { useState, useEffect } from "react";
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
  Alert,
  IconButton,
  MenuItem,
} from "@mui/material";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../supabaseClient";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import CloudUploadIcon from "@mui/icons-material/CloudUpload";
import DownloadIcon from "@mui/icons-material/Download";

const TeacherMaterials = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [materials, setMaterials] = useState([]);
  const [courses, setCourses] = useState([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    course_id: "",
    file: null,
  });

  useEffect(() => {
    fetchMaterials();
    fetchCourses();
  }, []);

  const fetchMaterials = async () => {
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

      const { data: teacherRow } = await supabase
        .from("teachers")
        .select("id")
        .eq("user_id", userRow.id)
        .single();

      if (teacherRow) {
        const { data: materialsData } = await supabase
          .from("study_materials")
          .select(`
            *,
            courses (
              name,
              code
            )
          `)
          .eq("teacher_id", teacherRow.id)
          .order("uploaded_at", { ascending: false });

        if (materialsData) {
          setMaterials(materialsData.map(item => ({
            ...item,
            courses: Array.isArray(item.courses) ? item.courses[0] : item.courses,
          })));
        }
      }

      setLoading(false);
    } catch (error) {
      console.error("Error fetching materials:", error);
      setLoading(false);
    }
  };

  const fetchCourses = async () => {
    try {
      // Simply fetch all courses - teachers can upload materials for any course
      const { data: allCourses, error: coursesError } = await supabase
        .from("courses")
        .select("id, name, code")
        .order("name");
      
      console.log("Fetched courses:", allCourses);
      console.log("Courses error:", coursesError);
      
      if (allCourses && allCourses.length > 0) {
        setCourses(allCourses);
      } else {
        console.warn("No courses found in database");
      }
    } catch (error) {
      console.error("Error fetching courses:", error);
    }
  };

  const handleCreateMaterial = () => {
    setEditingMaterial(null);
    setFormData({
      title: "",
      description: "",
      course_id: "",
      file: null,
    });
    setDialogOpen(true);
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      // Validate file size (max 10MB)
      if (file.size > 10 * 1024 * 1024) {
        alert("File size must be less than 10MB");
        return;
      }

      // Validate file type
      const allowedTypes = [
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-powerpoint',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'image/jpeg',
        'image/png',
        'image/gif',
        'text/plain',
        'application/zip',
        'application/x-rar-compressed'
      ];

      if (!allowedTypes.includes(file.type)) {
        alert("Please select a valid file type (PDF, DOC, PPT, XLS, images, text, zip)");
        return;
      }

      setFormData({ ...formData, file });
    }
  };

  const handleSaveMaterial = async () => {
    if (!formData.title || !formData.course_id || !formData.file) {
      alert("Please fill all required fields and select a file");
      return;
    }

    try {
      setUploadProgress(10);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: userRow } = await supabase
        .from("users")
        .select("id")
        .eq("auth_id", user.id)
        .single();

      const { data: teacherRow } = await supabase
        .from("teachers")
        .select("id")
        .eq("user_id", userRow.id)
        .single();

      if (!teacherRow) return;

      setUploadProgress(30);

      // Upload file to storage
      const fileExt = formData.file.name.split('.').pop();
      const fileName = `${Date.now()}_${formData.title.replace(/[^a-zA-Z0-9]/g, '_')}.${fileExt}`;
      const filePath = `study-materials/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from("materials")
        .upload(filePath, formData.file);

      if (uploadError) {
        console.error("Upload error:", uploadError);
        alert("File upload failed: " + uploadError.message);
        return;
      }

      setUploadProgress(70);

      // Get public URL
      const { data: publicData } = supabase.storage
        .from("materials")
        .getPublicUrl(filePath);

      const fileUrl = publicData?.publicUrl;

      // Save material record
      const materialData = {
        title: formData.title,
        description: formData.description,
        course_id: formData.course_id,
        teacher_id: teacherRow.id,
        file_url: fileUrl,
        file_type: formData.file.type,
        file_size: formData.file.size,
      };

      const { data: newMaterial, error: insertError } = await supabase
        .from("study_materials")
        .insert(materialData)
        .select()
        .single();

      if (insertError) {
        console.error("Insert error:", insertError);
        alert("Failed to save material: " + insertError.message);
        return;
      }

      // Create notifications for all enrolled students
      await createMaterialNotifications(newMaterial);

      setUploadProgress(100);
      setDialogOpen(false);
      fetchMaterials();

      setTimeout(() => setUploadProgress(0), 1000);
    } catch (error) {
      console.error("Error saving material:", error);
      alert("Error saving material: " + error.message);
      setUploadProgress(0);
    }
  };

  const createMaterialNotifications = async (material) => {
    try {
      // Get all students enrolled in the course
      const { data: enrollments } = await supabase
        .from("enrollments")
        .select("student_id")
        .eq("course_id", material.course_id);

      if (enrollments && enrollments.length > 0) {
        // Get student user IDs
        const studentIds = enrollments.map(e => e.student_id);
        const { data: students } = await supabase
          .from("students")
          .select("user_id")
          .in("id", studentIds);

        if (students && students.length > 0) {
          const notifications = students.map(student => ({
            user_id: student.user_id,
            title: "New Study Material Available",
            message: `New study material "${material.title}" has been uploaded for your course.`,
            type: "material",
            is_read: false,
          }));

          const { error } = await supabase
            .from("notifications")
            .insert(notifications);

          if (error) {
            console.error("Error creating notifications:", error);
          }
        }
      }
    } catch (error) {
      console.error("Error creating material notifications:", error);
    }
  };

  const handleDeleteMaterial = (materialId) => {
    if (!window.confirm("Are you sure you want to delete this material?")) {
      return;
    }

    supabase
      .from("study_materials")
      .delete()
      .eq("id", materialId)
      .then(({ error }) => {
        if (error) throw error;
        fetchMaterials();
      })
      .catch((error) => {
        console.error("Error deleting material:", error);
        alert("Error deleting material: " + error.message);
      });
  };

  const getFileTypeIcon = (fileType) => {
    if (fileType?.includes('pdf')) return '📄';
    if (fileType?.includes('word') || fileType?.includes('document')) return '📝';
    if (fileType?.includes('powerpoint') || fileType?.includes('presentation')) return '📊';
    if (fileType?.includes('excel') || fileType?.includes('spreadsheet')) return '📈';
    if (fileType?.includes('image')) return '🖼️';
    if (fileType?.includes('zip') || fileType?.includes('rar')) return '📦';
    return '📄';
  };

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="80vh">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ p: 3, bgcolor: "#f5f5f5", minHeight: "100vh" }}>
      <Button variant="outlined" onClick={() => navigate("/teacher")} sx={{ mb: 2 }}>
        ← Back to Dashboard
      </Button>

      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" fontWeight="bold">
          📚 Study Materials
        </Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={handleCreateMaterial}
        >
          Upload Material
        </Button>
      </Box>

      {/* Stats Cards */}
      <Grid container spacing={2} mb={4}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Card>
            <CardContent sx={{ textAlign: "center" }}>
              <Typography color="textSecondary" gutterBottom>
                Total Materials
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: "bold", color: "#1976d2" }}>
                {materials.length}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Card>
            <CardContent sx={{ textAlign: "center" }}>
              <Typography color="textSecondary" gutterBottom>
                Courses Covered
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: "bold", color: "#4caf50" }}>
                {new Set(materials.map(m => m.course_id)).size}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Card>
            <CardContent sx={{ textAlign: "center" }}>
              <Typography color="textSecondary" gutterBottom>
                Total Downloads
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: "bold", color: "#ff9800" }}>
                {materials.reduce((sum, m) => sum + (m.download_count || 0), 0)}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Card>
            <CardContent sx={{ textAlign: "center" }}>
              <Typography color="textSecondary" gutterBottom>
                Storage Used
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: "bold", color: "#f44336" }}>
                {formatFileSize(materials.reduce((sum, m) => sum + (m.file_size || 0), 0))}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {materials.length === 0 ? (
        <Paper sx={{ p: 4, textAlign: "center" }}>
          <Typography variant="h6" color="textSecondary">
            No study materials uploaded yet.
          </Typography>
          <Typography variant="body2" color="textSecondary" mt={1}>
            Upload your first material to help students learn better.
          </Typography>
        </Paper>
      ) : (
        <TableContainer component={Paper}>
          <Table>
            <TableHead>
              <TableRow sx={{ bgcolor: "#f5f5f5" }}>
                <TableCell><strong>Material</strong></TableCell>
                <TableCell><strong>Course</strong></TableCell>
                <TableCell><strong>Type</strong></TableCell>
                <TableCell><strong>Size</strong></TableCell>
                <TableCell><strong>Uploaded</strong></TableCell>
                <TableCell><strong>Downloads</strong></TableCell>
                <TableCell><strong>Actions</strong></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {materials.map((material) => (
                <TableRow key={material.id}>
                  <TableCell>
                    <Box display="flex" alignItems="center">
                      <Typography variant="h6" sx={{ mr: 1 }}>
                        {getFileTypeIcon(material.file_type)}
                      </Typography>
                      <Box>
                        <Typography variant="body2" fontWeight="bold">
                          {material.title}
                        </Typography>
                        {material.description && (
                          <Typography variant="caption" color="textSecondary">
                            {material.description.length > 50
                              ? material.description.substring(0, 50) + "..."
                              : material.description}
                          </Typography>
                        )}
                      </Box>
                    </Box>
                  </TableCell>
                  <TableCell>
                    {material.courses?.name} ({material.courses?.code})
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={material.file_type?.split('/')[1]?.toUpperCase() || 'FILE'}
                      size="small"
                      variant="outlined"
                    />
                  </TableCell>
                  <TableCell>{formatFileSize(material.file_size || 0)}</TableCell>
                  <TableCell>
                    {new Date(material.uploaded_at).toLocaleDateString()}
                  </TableCell>
                  <TableCell>{material.download_count || 0}</TableCell>
                  <TableCell>
                    <IconButton
                      size="small"
                      href={material.file_url}
                      target="_blank"
                      title="Download"
                    >
                      <DownloadIcon />
                    </IconButton>
                    <IconButton
                      size="small"
                      onClick={() => handleDeleteMaterial(material.id)}
                      color="error"
                      title="Delete"
                    >
                      <DeleteIcon />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* Upload Dialog */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>
          {editingMaterial ? "Edit Material" : "Upload Study Material"}
        </DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                label="Material Title"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                required
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                label="Description (Optional)"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                multiline
                rows={3}
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField
                select
                fullWidth
                label="Course"
                value={formData.course_id}
                onChange={(e) => setFormData({ ...formData, course_id: e.target.value })}
                required
              >
                {courses.map((course) => (
                  <MenuItem key={course.id} value={course.id}>
                    {course.name} ({course.code})
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12 }}>
              <Box
                sx={{
                  border: '2px dashed #ccc',
                  borderRadius: 2,
                  p: 3,
                  textAlign: 'center',
                  bgcolor: '#fafafa'
                }}
              >
                <CloudUploadIcon sx={{ fontSize: 48, color: '#ccc', mb: 2 }} />
                <Typography variant="body1" gutterBottom>
                  {formData.file ? formData.file.name : "Click to select file"}
                </Typography>
                <Typography variant="caption" color="textSecondary">
                  Supported: PDF, DOC, PPT, XLS, images, text files, zip (max 10MB)
                </Typography>
                <input
                  type="file"
                  style={{ display: 'none' }}
                  id="file-upload"
                  onChange={handleFileChange}
                  accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.jpg,.jpeg,.png,.gif,.txt,.zip,.rar"
                />
                <label htmlFor="file-upload">
                  <Button component="span" variant="outlined" sx={{ mt: 2 }}>
                    Choose File
                  </Button>
                </label>
              </Box>
            </Grid>
            {uploadProgress > 0 && (
              <Grid size={{ xs: 12 }}>
                <Alert severity="info">
                  Upload Progress: {uploadProgress}%
                </Alert>
              </Grid>
            )}
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
          <Button
            onClick={handleSaveMaterial}
            variant="contained"
            disabled={!formData.title || !formData.course_id || !formData.file || uploadProgress > 0}
          >
            {uploadProgress > 0 ? `Uploading... ${uploadProgress}%` : "Upload Material"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default TeacherMaterials;