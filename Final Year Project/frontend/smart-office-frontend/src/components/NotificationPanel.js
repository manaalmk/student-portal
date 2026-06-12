import React, { useState, useEffect, useCallback } from "react";
import {
  Drawer,
  Box,
  Typography,
  List,
  ListItem,
  ListItemText,
  IconButton,
  Badge,
  Divider,
  Button,
  Alert,
  Chip,
} from "@mui/material";
import { Close, CheckCircle, Notifications } from "@mui/icons-material";
import { supabase } from "../supabaseClient";
import { brandColors } from "../theme";

const NotificationPanel = ({ open, handleClose, userId }) => {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);

  const fetchNotifications = useCallback(async () => {
    if (!userId) return;
    
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(50);

      if (error) throw error;

      if (data) {
        setNotifications(data);
        setUnreadCount(data.filter(n => !n.is_read).length);
      }
    } catch (error) {
      console.error("Error fetching notifications:", error);
    }
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    if (open && userId) {
      fetchNotifications();
    }
  }, [open, userId, fetchNotifications]);

  // Real-time subscription only while the panel is open.
  useEffect(() => {
    if (!open || !userId || (typeof navigator !== 'undefined' && !navigator.onLine)) return;

    const subscription = supabase
      .channel(`notifications-${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        () => {
          fetchNotifications();
        }
      )
      .subscribe();

    return () => {
      if (subscription) {
        subscription.unsubscribe();
        supabase.removeChannel(subscription);
      }
    };
  }, [open, userId, fetchNotifications]);

  const markAsRead = async (notificationId) => {
    try {
      const { error } = await supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("id", notificationId);

      if (error) throw error;

      // Update local state
      setNotifications(prev =>
        prev.map(n => n.id === notificationId ? { ...n, is_read: true } : n)
      );
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (error) {
      console.error("Error marking notification as read:", error);
    }
  };

  const markAllAsRead = async () => {
    try {
      const unreadIds = notifications.filter(n => !n.is_read).map(n => n.id);
      
      if (unreadIds.length === 0) return;

      const { error } = await supabase
        .from("notifications")
        .update({ is_read: true })
        .in("id", unreadIds);

      if (error) throw error;

      setNotifications(prev =>
        prev.map(n => ({ ...n, is_read: true }))
      );
      setUnreadCount(0);
    } catch (error) {
      console.error("Error marking all as read:", error);
    }
  };

  const getNotificationColor = (type) => {
    switch (type) {
      case "success":
        return "#4caf50";
      case "warning":
        return "#ff9800";
      case "error":
        return "#f44336";
      default:
        return "#2196f3";
    }
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
  };

  return (
    <Drawer 
      anchor="right" 
      open={open} 
      onClose={handleClose}
      PaperProps={{
        sx: {
          width: 380,
          background: brandColors.background,
        }
      }}
    >
      <Box sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
        {/* Header */}
        <Box 
          sx={{ 
            background: brandColors.gradient,
            color: "white",
            p: 2.5,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <Box display="flex" alignItems="center" gap={1}>
            <Notifications />
            <Typography variant="h6" fontWeight="700">
              Notifications
            </Typography>
            {unreadCount > 0 && (
              <Chip 
                label={unreadCount} 
                size="small"
                sx={{ 
                  bgcolor: "rgba(255, 255, 255, 0.25)",
                  color: "white",
                  fontWeight: 700,
                  minWidth: 28,
                  height: 24,
                }}
              />
            )}
          </Box>
          <IconButton 
            onClick={handleClose}
            sx={{ 
              color: "white",
              "&:hover": {
                background: "rgba(255, 255, 255, 0.2)",
              }
            }}
          >
            <Close />
          </IconButton>
        </Box>

        {/* Mark All as Read Button */}
        {unreadCount > 0 && (
          <Box sx={{ p: 2, pb: 0 }}>
            <Button
              size="small"
              onClick={markAllAsRead}
              fullWidth
              variant="contained"
              sx={{
                background: brandColors.gradient,
                color: "white",
                borderRadius: 2,
                textTransform: "none",
                fontWeight: 600,
                "&:hover": {
                  background: brandColors.gradientHover,
                }
              }}
            >
              Mark All as Read
            </Button>
          </Box>
        )}

        {/* Notifications List */}
        <Box sx={{ flex: 1, overflow: "auto", p: 2 }}>
          {loading ? (
            <Box sx={{ textAlign: "center", py: 4 }}>
              <Typography variant="body2" color="textSecondary">
                Loading notifications...
              </Typography>
            </Box>
          ) : notifications.length === 0 ? (
            <Box sx={{ textAlign: "center", py: 4 }}>
              <Notifications sx={{ fontSize: 64, color: brandColors.text.light, mb: 2 }} />
              <Typography variant="body1" color="textSecondary" fontWeight={600}>
                No notifications yet
              </Typography>
              <Typography variant="body2" color="textSecondary">
                You're all caught up!
              </Typography>
            </Box>
          ) : (
            <List sx={{ p: 0 }}>
              {notifications.map((notification) => (
                <ListItem
                  key={notification.id}
                  sx={{
                    bgcolor: notification.is_read ? "white" : "rgba(26, 35, 126, 0.05)",
                    borderLeft: `4px solid ${getNotificationColor(notification.type)}`,
                    mb: 1.5,
                    borderRadius: 2,
                    cursor: "pointer",
                    transition: "all 0.2s ease",
                    boxShadow: "0 2px 8px rgba(0, 0, 0, 0.06)",
                    p: 2,
                    "&:hover": { 
                      bgcolor: notification.is_read ? "#f5f5f5" : "rgba(26, 35, 126, 0.08)",
                      transform: "translateX(-4px)",
                      boxShadow: "0 4px 12px rgba(0, 0, 0, 0.1)",
                    },
                  }}
                  onClick={() => !notification.is_read && markAsRead(notification.id)}
                >
                  <ListItemText
                    primary={
                      <Typography 
                        variant="subtitle2" 
                        fontWeight={notification.is_read ? 500 : 700}
                        sx={{ 
                          color: brandColors.text.primary,
                          mb: 0.5,
                        }}
                      >
                        {notification.title}
                      </Typography>
                    }
                    secondary={
                      <Box>
                        <Typography 
                          variant="body2" 
                          color="textSecondary"
                          sx={{ mb: 0.5 }}
                        >
                          {notification.message}
                        </Typography>
                        <Typography 
                          variant="caption" 
                          sx={{ 
                            color: brandColors.text.light,
                            fontSize: "0.7rem",
                          }}
                        >
                          {formatDate(notification.created_at)}
                        </Typography>
                      </Box>
                    }
                  />
                  {!notification.is_read && (
                    <IconButton
                      size="small"
                      onClick={(e) => {
                        e.stopPropagation();
                        markAsRead(notification.id);
                      }}
                      sx={{
                        color: brandColors.primary,
                        "&:hover": {
                          background: "rgba(26, 35, 126, 0.1)",
                        }
                      }}
                    >
                      <CheckCircle fontSize="small" />
                    </IconButton>
                  )}
                </ListItem>
              ))}
            </List>
          )}
        </Box>
      </Box>
    </Drawer>
  );
};

export default NotificationPanel;
