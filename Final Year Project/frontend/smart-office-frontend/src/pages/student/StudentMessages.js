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
  CircularProgress,
  Chip,
  Alert,
  Grid,
} from "@mui/material";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../supabaseClient";
import MessageIcon from "@mui/icons-material/Message";
import PersonIcon from "@mui/icons-material/Person";

const StudentMessages = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [messages, setMessages] = useState([]);
  const [currentUserId, setCurrentUserId] = useState(null);

  useEffect(() => {
    fetchMessages();
  }, []);

  const fetchMessages = async () => {
    try {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        alert('You are currently offline. Please reconnect and try again.');
        setLoading(false);
        return;
      }

      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        console.error("No active session");
        setLoading(false);
        return;
      }

      console.log('[DEBUG] Fetching messages directly from Supabase...');

      // Get current user
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) {
        console.error("Auth error:", authError);
        setLoading(false);
        return;
      }

      // Get user record
      const { data: currentUser, error: userError } = await supabase
        .from('users')
        .select('id')
        .eq('auth_id', user.id)
        .single();

      if (userError || !currentUser) {
        console.error("User record error:", userError);
        setLoading(false);
        return;
      }

      setCurrentUserId(currentUser.id);

      // Get messages for current student
      const { data: messagesData, error } = await supabase
        .from('messages')
        .select('*')
        .eq('recipient_id', currentUser.id)
        .order('created_at', { ascending: false });

      console.log('[DEBUG] Messages query result:', { messagesData, error });

      if (error) {
        console.error("Error fetching messages:", error);
        if (error.code === 'PGRST205' || error.message?.includes('does not exist')) {
          alert(
            'Messages table not found. Run the SQL migration from create_messages_table.sql or quick_setup.sql in Supabase.'
          );
        } else {
          alert(`Error loading messages: ${error.message}`);
        }
        setMessages([]);
      } else {
        const senderIds = [
          ...new Set(
            (messagesData || [])
              .map(msg => msg.sender_id)
              .filter(Boolean)
          ),
        ];

        let senderMap = {};
        if (senderIds.length > 0) {
          const { data: senderUsers, error: senderError } = await supabase
            .from('users')
            .select('*')
            .in('id', senderIds);

          if (senderError) {
            console.error('Error loading sender names:', senderError);
          } else {
            senderMap = (senderUsers || []).reduce(
              (acc, sender) => ({
                ...acc,
                [sender.id]: sender.name || sender.full_name || sender.email || sender.auth_id,
              }),
              {}
            );
          }
        }

        const messagesWithSenders = (messagesData || []).map(msg => ({
          ...msg,
          sender: { name: senderMap[msg.sender_id] || 'Teacher' },
        }));

        setMessages(messagesWithSenders);
      }

      setLoading(false);
    } catch (error) {
      console.error("Error fetching messages:", error);
      setMessages([]);
      alert("Unable to load messages. Please check your network and Supabase configuration.");
      setLoading(false);
    }
  };

  const markAsRead = async (messageId) => {
    try {
      const { error } = await supabase
        .from("messages")
        .update({ is_read: true })
        .eq("id", messageId);

      if (error) {
        console.error("Error marking message as read:", error);
        return;
      }

      // Update local state
      setMessages(prev =>
        prev.map(msg =>
          msg.id === messageId ? { ...msg, is_read: true } : msg
        )
      );
    } catch (error) {
      console.error("Error marking message as read:", error);
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getUnreadCount = () => {
    return messages.filter(msg => !msg.is_read).length;
  };

  const getMessageStats = () => {
    const userId = currentUserId;
    if (!userId) return { received: 0, unread: 0 };

    const received = messages.filter(msg => msg.recipient_id === userId).length;
    const unread = messages.filter(msg => msg.recipient_id === userId && !msg.is_read).length;
    return { received, unread };
  };

  const stats = getMessageStats();

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="80vh">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ p: 3, bgcolor: "#f5f5f5", minHeight: "100vh" }}>
      <Button variant="outlined" onClick={() => navigate("/student/dashboard")} sx={{ mb: 2 }}>
        ← Back to Dashboard
      </Button>

      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" fontWeight="bold">
          💬 Messages from Teachers
        </Typography>
        {stats.unread > 0 && (
          <Chip
            label={`${stats.unread} Unread`}
            color="primary"
            variant="outlined"
          />
        )}
      </Box>

      <Grid container spacing={2} mb={4}>
        <Grid xs={12} sm={6}>
          <Paper sx={{ p: 2, textAlign: "center" }}>
            <Typography variant="h6" sx={{ color: "#4caf50", mb: 1 }}>
              📥 Received
            </Typography>
            <Typography variant="h4" fontWeight="bold">
              {stats.received}
            </Typography>
          </Paper>
        </Grid>
        <Grid xs={12} sm={6}>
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

      {messages.length === 0 ? (
        <Paper sx={{ p: 4, textAlign: "center" }}>
          <MessageIcon sx={{ fontSize: 60, color: "text.secondary", mb: 2 }} />
          <Typography variant="h6" color="textSecondary">
            No messages from teachers yet.
          </Typography>
          <Typography variant="body2" color="textSecondary" mt={1}>
            Your teachers will send you important updates and announcements here.
          </Typography>
        </Paper>
      ) : (
        <Paper sx={{ p: 2 }}>
          <List>
            {messages.map((message, index) => (
              <React.Fragment key={message.id}>
                <ListItem
                  sx={{
                    bgcolor: !message.is_read ? '#e3f2fd' : 'transparent',
                    borderRadius: 1,
                    mb: 1,
                    cursor: !message.is_read ? 'pointer' : 'default',
                  }}
                  onClick={() => !message.is_read && markAsRead(message.id)}
                >
                  <ListItemAvatar>
                    <Avatar sx={{ bgcolor: "#4caf50" }}>
                      <PersonIcon />
                    </Avatar>
                  </ListItemAvatar>
                  <ListItemText
                    primary={
                      <Box display="flex" justifyContent="space-between" alignItems="center">
                        <Typography variant="subtitle1" fontWeight="bold">
                          {message.subject}
                        </Typography>
                        <Box display="flex" alignItems="center" gap={1}>
                          {!message.is_read && (
                            <Chip label="New" color="primary" size="small" />
                          )}
                          <Typography variant="caption" color="textSecondary">
                            {formatDate(message.created_at)}
                          </Typography>
                        </Box>
                      </Box>
                    }
                    secondaryTypographyProps={{ component: 'div' }}
                    secondary={
                      <Box>
                        <Typography component="div" variant="body2" color="textSecondary" mb={1}>
                          From: {message.sender?.name || "Teacher"}
                        </Typography>
                        <Typography
                          component="div"
                          variant="body2"
                          sx={{
                            display: '-webkit-box',
                            WebkitLineClamp: 3,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                            lineHeight: 1.4,
                          }}
                        >
                          {message.message}
                        </Typography>
                      </Box>
                    }
                  />
                </ListItem>
                {index < messages.length - 1 && <Divider />}
              </React.Fragment>
            ))}
          </List>
        </Paper>
      )}

      {getUnreadCount() > 0 && (
        <Alert severity="info" sx={{ mt: 3 }}>
          <Typography variant="body2">
            You have {getUnreadCount()} unread message{getUnreadCount() !== 1 ? 's' : ''}.
            Click on them to mark as read.
          </Typography>
        </Alert>
      )}
    </Box>
  );
};

export default StudentMessages;