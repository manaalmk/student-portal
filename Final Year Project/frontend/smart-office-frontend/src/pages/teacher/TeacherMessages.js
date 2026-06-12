import React, { useState, useEffect } from "react";
import {
  Box,
  Typography,
  Paper,
  Button,
  List,
  ListItem,
  ListItemText,
  ListItemAvatar,
  Avatar,
  Divider,
  TextField,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Grid,
  CircularProgress,
  Chip,
  IconButton,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
  Alert,
} from "@mui/material";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../supabaseClient";
import SendIcon from "@mui/icons-material/Send";
import MessageIcon from "@mui/icons-material/Message";
import ReplyIcon from "@mui/icons-material/Reply";
import PersonIcon from "@mui/icons-material/Person";

const TeacherMessages = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [messages, setMessages] = useState([]);
  const [messagesTableMissing, setMessagesTableMissing] = useState(false);
  const [students, setStudents] = useState([]);
  const [filteredStudents, setFilteredStudents] = useState([]);
  const [courses, setCourses] = useState([]);
  const [selectedStudent, setSelectedStudent] = useState("");
  const [currentUserId, setCurrentUserId] = useState(null);
  const [selectedCourse, setSelectedCourse] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [replyDialogOpen, setReplyDialogOpen] = useState(false);
  const [selectedMessage, setSelectedMessage] = useState(null);
  const [formData, setFormData] = useState({
    recipient_id: "",
    subject: "",
    message: "",
  });
  const [replyData, setReplyData] = useState({
    subject: "",
    message: "",
  });

  useEffect(() => {
    fetchStudents();
    fetchCourses();
    fetchMessages();
  }, []);

  useEffect(() => {
    const updateFilteredStudents = async () => {
      const filtered = await getFilteredStudents();
      setFilteredStudents(filtered);
    };
    updateFilteredStudents();
  }, [selectedCourse, students]);

  const fetchStudents = async () => {
    try {
      const { data: studentsData, error } = await supabase
        .from("students")
        .select("id, user_id, name, register_number")
        .order("name");

      if (error) {
        console.error("Error fetching students:", error);
        return;
      }

      console.log("Fetched students:", studentsData);
      if (studentsData) {
        setStudents(studentsData);
        console.log("Students set to state:", studentsData.length, "students");
      } else {
        console.log("No students returned");
      }
    } catch (fetchError) {
      console.error("Error fetching students:", fetchError);
    }
  };

  const fetchCourses = async () => {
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

      let teacherRow = null;
      const { data: teacherByAuthId } = await supabase
        .from("teachers")
        .select("id")
        .eq("user_id", user.id)
        .single();

      teacherRow = teacherByAuthId;

      if (!teacherRow && userRow?.id) {
        const { data: teacherByUserId } = await supabase
          .from("teachers")
          .select("id")
          .eq("user_id", userRow.id)
          .single();
        teacherRow = teacherByUserId;
      }

      if (teacherRow) {
        const { data: timetableData } = await supabase
          .from("timetable")
          .select(`
            courses (
              id,
              name,
              code
            )
          `)
          .eq("teacher_id", teacherRow.id);

        if (timetableData) {
          const uniqueCourses = Array.from(
            new Map(
              timetableData
                .map(t => Array.isArray(t.courses) ? t.courses[0] : t.courses)
                .filter(course => course)
                .map(course => [course.id, course])
            ).values()
          );
          setCourses(uniqueCourses);
        }
      }
    } catch (error) {
      console.error("Error fetching courses:", error);
    }
  };

  const fetchMessages = async () => {
    try {
      setLoading(true);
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

      setCurrentUserId(userRow?.id || null);

      let teacherRow = null;
      const { data: teacherByAuthId } = await supabase
        .from("teachers")
        .select("id")
        .eq("user_id", user.id)
        .single();

      teacherRow = teacherByAuthId;

      if (!teacherRow && userRow?.id) {
        const { data: teacherByUserId } = await supabase
          .from("teachers")
          .select("id")
          .eq("user_id", userRow.id)
          .single();
        teacherRow = teacherByUserId;
      }

      if (teacherRow) {
        const { data: messagesData, error: messagesError } = await supabase
          .from("messages")
          .select(`
            *,
            sender:users!messages_sender_id_fkey (
              email,
              role
            ),
            recipient:users!messages_recipient_id_fkey (
              email,
              role
            )
          `)
          .or(`sender_id.eq.${userRow.id},recipient_id.eq.${userRow.id}`)
          .order("created_at", { ascending: false });

        if (messagesError) {
          console.error("Error fetching messages:", messagesError);
          if (messagesError.code === 'PGRST205') {
            setMessagesTableMissing(true);
          }
          setMessages([]);
        } else if (messagesData) {
          setMessages(messagesData);
        }
      }

      setLoading(false);
    } catch (error) {
      console.error("Error fetching messages:", error);
      setLoading(false);
    }
  };

  const handleSendMessage = () => {
    setFormData({
      recipient_id: "",
      subject: "",
      message: "",
    });
    setDialogOpen(true);
  };

  const createMessageNotification = async (message) => {
    try {
      const notification = {
        user_id: message.recipient_id,
        title: "New Message from Teacher",
        message: `You have received a new message: "${message.subject}"`,
        type: "message",
        is_read: false,
      };

      const { error } = await supabase
        .from("notifications")
        .insert(notification);

      if (error) {
        console.error("Error creating notification:", error);
      }
    } catch (error) {
      console.error("Error creating message notification:", error);
    }
  };

  const handleReplyMessage = (message) => {
    setSelectedMessage(message);
    setReplyData({
      subject: `Re: ${message.subject}`,
      message: "",
    });
    setReplyDialogOpen(true);
  };

  const handleSaveMessage = async () => {
    if (!formData.recipient_id || !formData.subject || !formData.message) {
      alert("Please fill all required fields");
      return;
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: userRow } = await supabase
        .from("users")
        .select("id")
        .eq("auth_id", user.id)
        .single();

      const messageData = {
        sender_id: userRow.id,
        recipient_id: formData.recipient_id,
        subject: formData.subject,
        message: formData.message,
        message_type: "teacher_to_student",
      };

      const { data: newMessage, error } = await supabase
        .from("messages")
        .insert(messageData)
        .select()
        .single();

      if (error) {
        if (error.code === 'PGRST205') {
          alert('Messages table is missing in the database. Please run the create_messages_table.sql migration.');
        }
        throw error;
      }

      // Create notification for the recipient
      await createMessageNotification(newMessage);

      setDialogOpen(false);
      fetchMessages();
    } catch (error) {
      console.error("Error sending message:", error);
      alert("Error sending message: " + error.message);
    }
  };

  const handleSaveReply = async () => {
    if (!replyData.subject || !replyData.message) {
      alert("Please fill all required fields");
      return;
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: userRow } = await supabase
        .from("users")
        .select("id")
        .eq("auth_id", user.id)
        .single();

      const replyMessageData = {
        sender_id: userRow.id,
        recipient_id: selectedMessage.sender_id === userRow.id
          ? selectedMessage.recipient_id
          : selectedMessage.sender_id,
        subject: replyData.subject,
        message: replyData.message,
        message_type: "teacher_to_student",
      };

      const { error } = await supabase
        .from("messages")
        .insert(replyMessageData);

      if (error) throw error;

      setReplyDialogOpen(false);
      fetchMessages();
    } catch (error) {
      console.error("Error sending reply:", error);
      alert("Error sending reply: " + error.message);
    }
  };

  const getFilteredStudents = async () => {
    console.log("getFilteredStudents called with selectedCourse:", selectedCourse);
    if (!selectedCourse) {
      console.log("No course selected, returning all students:", students.length);
      return students;
    }

    try {
      // Get students enrolled in the selected course
      const { data: enrollmentsData, error: enrollmentsError } = await supabase
        .from("enrollments")
        .select("student_id")
        .eq("course_id", selectedCourse);

      if (enrollmentsError) {
        console.error("Error fetching enrollments:", enrollmentsError);
        return students;
      }

      console.log("Enrollments data:", enrollmentsData);
      if (enrollmentsData && enrollmentsData.length > 0) {
        const enrolledStudentIds = enrollmentsData.map(enrollment => enrollment.student_id).filter(Boolean);

        const enrolledStudents = students.filter(student =>
          enrolledStudentIds.includes(student.id)
        );

        console.log("Filtered enrolled students:", enrolledStudents);
        return enrolledStudents;
      }
    } catch (error) {
      console.error("Error fetching enrolled students:", error);
    }

    console.log("Returning all students as fallback");
    return students; // Fallback to all students
  };

  const getMessageStats = () => {
    const userId = currentUserId;
    if (!userId) return { sent: 0, received: 0, unread: 0 };

    const sent = messages.filter(msg => msg.sender_id === userId).length;
    const received = messages.filter(msg => msg.recipient_id === userId).length;
    const unread = messages.filter(msg => msg.recipient_id === userId && !msg.is_read).length;

    return { sent, received, unread };
  };

  const stats = getMessageStats();

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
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
          💬 Messages & Communication
        </Typography>
        <Button
          variant="contained"
          startIcon={<SendIcon />}
          onClick={handleSendMessage}
          size="large"
          sx={{
            fontSize: '1.1rem',
            px: 4,
            py: 1.5,
            minWidth: '180px',
            fontWeight: 'bold'
          }}
        >
          Send New Message
        </Button>
      </Box>

      {/* Stats Cards */}
      <Grid container spacing={2} mb={4}>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Paper sx={{ p: 2, textAlign: "center" }}>
            <Typography variant="h6" sx={{ color: "#1976d2", mb: 1 }}>
              📤 Sent
            </Typography>
            <Typography variant="h4" fontWeight="bold">
              {stats.sent}
            </Typography>
          </Paper>
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Paper sx={{ p: 2, textAlign: "center" }}>
            <Typography variant="h6" sx={{ color: "#4caf50", mb: 1 }}>
              📥 Received
            </Typography>
            <Typography variant="h4" fontWeight="bold">
              {stats.received}
            </Typography>
          </Paper>
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Paper sx={{ p: 2, textAlign: "center" }}>
            <Typography variant="h6" sx={{ color: "#ff9800", mb: 1 }}>
              📧 Unread
            </Typography>
            <Typography variant="h4" fontWeight="bold">
              {stats.unread}
            </Typography>
          </Paper>
        </Grid>
      </Grid>

      {/* Messages List */}
      <Paper sx={{ p: 2 }}>
        <Typography variant="h6" mb={2}>
          Message History
        </Typography>

        {messagesTableMissing && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            The messages table does not exist in your Supabase database. Run
            <strong> create_messages_table.sql</strong> to enable messaging.
          </Alert>
        )}

        {messages.length === 0 ? (
          <Box textAlign="center" py={4}>
            <MessageIcon sx={{ fontSize: 60, color: "text.secondary", mb: 2 }} />
            <Typography variant="h6" color="textSecondary">
              No messages yet
            </Typography>
            <Typography variant="body2" color="textSecondary">
              Start a conversation by sending a message to a student.
            </Typography>
          </Box>
        ) : (
          <List>
            {messages.map((message, index) => (
              <React.Fragment key={message.id}>
                <ListItem
                  sx={{
                    bgcolor: !message.is_read && message.recipient?.role === 'teacher'
                      ? '#e3f2fd'
                      : 'transparent',
                    borderRadius: 1,
                    mb: 1
                  }}
                >
                  <ListItemAvatar>
                    <Avatar>
                      <PersonIcon />
                    </Avatar>
                  </ListItemAvatar>
                  <ListItemText
                    primary={
                      <Box display="flex" justifyContent="space-between" alignItems="center">
                        <Typography variant="subtitle1" fontWeight="bold">
                          {message.subject}
                        </Typography>
                        <Typography variant="caption" color="textSecondary">
                          {formatDate(message.created_at)}
                        </Typography>
                      </Box>
                    }
                    secondaryTypographyProps={{ component: 'div' }}
                    secondary={
                      <Box>
                        <Typography variant="body2" color="textSecondary" mb={1}>
                          {message.sender?.role === 'teacher' ? 'To: ' : 'From: '}
                          {message.sender?.role === 'teacher'
                            ? message.recipient?.name || message.recipient?.email || 'Unknown student'
                            : message.sender?.name || message.sender?.email || 'Unknown sender'
                          }
                        </Typography>
                        <Typography variant="body2" sx={{
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden'
                        }}>
                          {message.message}
                        </Typography>
                      </Box>
                    }
                  />
                  <Box>
                    {!message.is_read && message.recipient?.role === 'teacher' && (
                      <Chip label="New" color="primary" size="small" sx={{ mr: 1 }} />
                    )}
                    <IconButton
                      size="small"
                      onClick={() => handleReplyMessage(message)}
                      title="Reply"
                    >
                      <ReplyIcon />
                    </IconButton>
                  </Box>
                </ListItem>
                {index < messages.length - 1 && <Divider />}
              </React.Fragment>
            ))}
          </List>
        )}
      </Paper>

      {/* Send Message Dialog */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ fontSize: '1.5rem', fontWeight: 'bold', pb: 1 }}>Send New Message</DialogTitle>
        <DialogContent>
          <Grid container spacing={3} sx={{ mt: 1 }}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <FormControl fullWidth size="medium">
                <InputLabel sx={{ fontSize: '1.1rem' }}>Select Course (Optional)</InputLabel>
                <Select
                  value={selectedCourse}
                  onChange={(e) => setSelectedCourse(e.target.value)}
                  label="Select Course (Optional)"
                  sx={{
                    fontSize: '1.1rem',
                    minHeight: '56px',
                    '& .MuiSelect-select': {
                      paddingTop: '16px',
                      paddingBottom: '16px'
                    }
                  }}
                >
                  <MenuItem value="">
                    <em>All Students</em>
                  </MenuItem>
                  {courses.map((course) => (
                    <MenuItem key={course.id} value={course.id}>
                      {course.name} ({course.code})
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <FormControl fullWidth size="medium">
                <InputLabel sx={{ fontSize: '1.1rem' }}>Select Student</InputLabel>
                <Select
                  value={formData.recipient_id}
                  onChange={(e) => setFormData({ ...formData, recipient_id: e.target.value })}
                  label="Select Student"
                  required
                  sx={{
                    fontSize: '1.1rem',
                    minHeight: '56px',
                    '& .MuiSelect-select': {
                      paddingTop: '16px',
                      paddingBottom: '16px'
                    }
                  }}
                >
                  {filteredStudents.length === 0 ? (
                    <MenuItem disabled>
                      <em>{selectedCourse ? 'No students enrolled in this course' : 'No students available'}</em>
                    </MenuItem>
                  ) : (
                    filteredStudents.map((student) => (
                      <MenuItem key={student.id} value={student.user_id} sx={{ fontSize: '1rem' }}>
                        {student.name} {student.register_number ? `(${student.register_number})` : ''}
                      </MenuItem>
                    ))
                  )}
                </Select>
              </FormControl>
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                label="Subject"
                value={formData.subject}
                onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                required
                size="medium"
                InputProps={{
                  style: { fontSize: '1.1rem' }
                }}
                InputLabelProps={{
                  style: { fontSize: '1.1rem' }
                }}
                sx={{
                  '& .MuiInputBase-root': {
                    minHeight: '56px'
                  }
                }}
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                label="Message"
                multiline
                rows={6}
                value={formData.message}
                onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                required
                size="medium"
                InputProps={{
                  style: { fontSize: '1.1rem' }
                }}
                InputLabelProps={{
                  style: { fontSize: '1.1rem' }
                }}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button
            onClick={() => setDialogOpen(false)}
            size="large"
            sx={{ fontSize: '1.1rem', px: 3, py: 1.5 }}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSaveMessage}
            variant="contained"
            disabled={!formData.recipient_id || !formData.subject || !formData.message}
            size="large"
            sx={{
              fontSize: '1.1rem',
              px: 4,
              py: 1.5,
              minWidth: '120px'
            }}
          >
            Send Message
          </Button>
        </DialogActions>
      </Dialog>

      {/* Reply Dialog */}
      <Dialog open={replyDialogOpen} onClose={() => setReplyDialogOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ fontSize: '1.5rem', fontWeight: 'bold', pb: 1 }}>Reply to Message</DialogTitle>
        <DialogContent>
          <Grid container spacing={3} sx={{ mt: 1 }}>
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                label="Subject"
                value={replyData.subject}
                onChange={(e) => setReplyData({ ...replyData, subject: e.target.value })}
                required
                size="medium"
                InputProps={{
                  style: { fontSize: '1.1rem' }
                }}
                InputLabelProps={{
                  style: { fontSize: '1.1rem' }
                }}
                sx={{
                  '& .MuiInputBase-root': {
                    minHeight: '56px'
                  }
                }}
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                label="Reply Message"
                multiline
                rows={6}
                value={replyData.message}
                onChange={(e) => setReplyData({ ...replyData, message: e.target.value })}
                required
                placeholder="Type your reply here..."
                size="medium"
                InputProps={{
                  style: { fontSize: '1.1rem' }
                }}
                InputLabelProps={{
                  style: { fontSize: '1.1rem' }
                }}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button
            onClick={() => setReplyDialogOpen(false)}
            size="large"
            sx={{ fontSize: '1.1rem', px: 3, py: 1.5 }}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSaveReply}
            variant="contained"
            disabled={!replyData.subject || !replyData.message}
            size="large"
            sx={{
              fontSize: '1.1rem',
              px: 4,
              py: 1.5,
              minWidth: '120px'
            }}
          >
            Send Reply
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default TeacherMessages;