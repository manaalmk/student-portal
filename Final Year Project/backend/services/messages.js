import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";
dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

// Send a message from teacher to student
const sendMessage = async (req, res) => {
  try {
    const { recipient_id, subject, message } = req.body;

    if (!recipient_id || !subject || !message) {
      return res.status(400).json({ error: 'Missing required fields: recipient_id, subject, message' });
    }

    // Get JWT from Authorization header
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Unauthorized - No token provided' });
    }

    const token = authHeader.substring(7); // Remove 'Bearer '

    // Create Supabase client with user's token
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      global: {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    });

    // Get current user
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    // Get user record
    const { data: sender, error: senderError } = await supabase
      .from('users')
      .select('id, role')
      .eq('auth_id', user.id)
      .single();

    if (senderError || !sender) {
      return res.status(403).json({ error: 'User record not found' });
    }

    if (sender.role !== 'teacher') {
      return res.status(403).json({ error: 'Only teachers can send messages' });
    }

    // Insert message
    const { data, error } = await supabase
      .from('messages')
      .insert({
        sender_id: sender.id,
        recipient_id,
        subject,
        message
      })
      .select()
      .single();

    if (error) {
      console.error('Error sending message:', error);
      // Check if it's a table not found error
      if (error.code === 'PGRST205' || error.message.includes('relation "public.messages" does not exist')) {
        return res.status(500).json({ error: 'Messages table does not exist. Please run the create_messages_table.sql migration in Supabase.' });
      }
      return res.status(500).json({ error: 'Failed to send message' });
    }

    res.json({ success: true, message: 'Message sent successfully', data });
  } catch (error) {
    console.error('Send message error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Get messages for current user (student)
const getMessages = async (req, res) => {
  try {
    console.log('[DEBUG] getMessages called');

    // Get JWT from Authorization header
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      console.log('[DEBUG] No authorization header');
      return res.status(401).json({ error: 'Unauthorized - No token provided' });
    }

    const token = authHeader.substring(7); // Remove 'Bearer '

    // Create Supabase client with user's token
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      global: {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    });

    console.log('[DEBUG] Created Supabase client');

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      console.log('[DEBUG] Auth error:', authError);
      return res.status(401).json({ error: 'Unauthorized' });
    }

    console.log('[DEBUG] Got user:', user.id);

    // Get user record
    const { data: currentUser, error: userError } = await supabase
      .from('users')
      .select('id')
      .eq('auth_id', user.id)
      .single();

    if (userError || !currentUser) {
      console.log('[DEBUG] User record error:', userError);
      return res.status(403).json({ error: 'User record not found' });
    }

    console.log('[DEBUG] Got current user:', currentUser.id);

    // Get messages with sender information
    console.log('[DEBUG] Attempting to query messages table...');
    const { data: messages, error } = await supabase
      .from('messages')
      .select('*')
      .eq('recipient_id', currentUser.id)
      .order('created_at', { ascending: false });

    console.log('[DEBUG] Query completed, error status:', !!error);

    if (error) {
      console.error('[DEBUG] Error fetching messages:', error);
      console.error('[DEBUG] Error code:', error.code);
      console.error('[DEBUG] Error message:', error.message);
      console.error('[DEBUG] Error details:', error.details);

      // Check if it's a table not found error
      if (error.code === 'PGRST205' ||
          error.message?.includes('relation "public.messages" does not exist') ||
          error.message?.includes('does not exist')) {
        return res.status(500).json({ error: 'Messages table does not exist. Please run the create_messages_table.sql migration in Supabase.' });
      }
      return res.status(500).json({ error: `Failed to fetch messages: ${error.message}` });
    }

    console.log('[DEBUG] Successfully fetched messages:', messages?.length || 0);
    res.json({ messages: messages || [] });
  } catch (error) {
    console.error('[DEBUG] Exception in getMessages:', error);
    res.status(500).json({ error: error.message });
  }
};

// Mark message as read
const markAsRead = async (req, res) => {
  try {
    const { messageId } = req.params;

    // Get JWT from Authorization header
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Unauthorized - No token provided' });
    }

    const token = authHeader.substring(7); // Remove 'Bearer '

    // Create Supabase client with user's token
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      global: {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    });

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    // Get user record
    const { data: currentUser, error: userError } = await supabase
      .from('users')
      .select('id')
      .eq('auth_id', user.id)
      .single();

    if (userError || !currentUser) {
      return res.status(403).json({ error: 'User record not found' });
    }

    // Update message
    const { error } = await supabase
      .from('messages')
      .update({ is_read: true })
      .eq('id', messageId)
      .eq('recipient_id', currentUser.id);

    if (error) {
      console.error('Error marking message as read:', error);
      return res.status(500).json({ error: 'Failed to mark message as read' });
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Mark as read error:', error);
    res.status(500).json({ error: error.message });
  }
};

export { sendMessage, getMessages, markAsRead };