import supabase from "./supabaseClient.js";

/**
 * Get all notifications for a user
 */
export async function getNotifications(req, res) {
  try {
    const { user_id, limit = 50 } = req.query;

    if (!user_id) {
      return res.status(400).json({ error: "Missing user_id parameter" });
    }

    const { data, error } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", user_id)
      .order("created_at", { ascending: false })
      .limit(parseInt(limit));

    if (error) {
      console.error("Get notifications error:", error);
      return res.status(500).json({ error: error.message });
    }

    res.json({ success: true, data: data || [] });
  } catch (err) {
    console.error("Get notifications error:", err);
    res.status(500).json({ error: err.message });
  }
}

/**
 * Get unread notification count
 */
export async function getUnreadCount(req, res) {
  try {
    const { user_id } = req.query;

    if (!user_id) {
      return res.status(400).json({ error: "Missing user_id parameter" });
    }

    const { count, error } = await supabase
      .from("notifications")
      .select("*", { count: "exact", head: true })
      .eq("user_id", user_id)
      .eq("is_read", false);

    if (error) {
      console.error("Get unread count error:", error);
      return res.status(500).json({ error: error.message });
    }

    res.json({ success: true, count: count || 0 });
  } catch (err) {
    console.error("Get unread count error:", err);
    res.status(500).json({ error: err.message });
  }
}

/**
 * Mark notification as read
 */
export async function markAsRead(req, res) {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({ error: "Missing notification ID" });
    }

    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("id", id);

    if (error) {
      console.error("Mark as read error:", error);
      return res.status(500).json({ error: error.message });
    }

    res.json({ success: true, message: "Notification marked as read" });
  } catch (err) {
    console.error("Mark as read error:", err);
    res.status(500).json({ error: err.message });
  }
}

/**
 * Mark all notifications as read for a user
 */
export async function markAllAsRead(req, res) {
  try {
    const { user_id } = req.body;

    if (!user_id) {
      return res.status(400).json({ error: "Missing user_id" });
    }

    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("user_id", user_id)
      .eq("is_read", false);

    if (error) {
      console.error("Mark all as read error:", error);
      return res.status(500).json({ error: error.message });
    }

    res.json({ success: true, message: "All notifications marked as read" });
  } catch (err) {
    console.error("Mark all as read error:", err);
    res.status(500).json({ error: err.message });
  }
}

/**
 * Create a new notification
 */
export async function createNotification(req, res) {
  try {
    const { user_id, title, message, type = "info" } = req.body;

    if (!user_id || !title || !message) {
      return res.status(400).json({ 
        error: "Missing required fields: user_id, title, message" 
      });
    }

    const validTypes = ["info", "success", "warning", "error"];
    if (!validTypes.includes(type)) {
      return res.status(400).json({ 
        error: `Invalid type. Must be one of: ${validTypes.join(", ")}` 
      });
    }

    const { data, error } = await supabase
      .from("notifications")
      .insert({
        user_id,
        title,
        message,
        type,
        is_read: false
      })
      .select()
      .single();

    if (error) {
      console.error("Create notification error:", error);
      return res.status(500).json({ error: error.message });
    }

    res.json({ 
      success: true, 
      message: "Notification created",
      data 
    });
  } catch (err) {
    console.error("Create notification error:", err);
    res.status(500).json({ error: err.message });
  }
}

/**
 * Delete a notification
 */
export async function deleteNotification(req, res) {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({ error: "Missing notification ID" });
    }

    const { error } = await supabase
      .from("notifications")
      .delete()
      .eq("id", id);

    if (error) {
      console.error("Delete notification error:", error);
      return res.status(500).json({ error: error.message });
    }

    res.json({ success: true, message: "Notification deleted" });
  } catch (err) {
    console.error("Delete notification error:", err);
    res.status(500).json({ error: err.message });
  }
}
