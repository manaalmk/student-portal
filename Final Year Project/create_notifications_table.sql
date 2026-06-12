-- Create notifications table for the Smart AI Campus Partner system
-- Run this in your Supabase SQL Editor

-- Drop table if exists (optional - remove this line if you want to keep existing data)
-- DROP TABLE IF EXISTS notifications CASCADE;

-- Create notifications table
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  type VARCHAR(20) DEFAULT 'info' CHECK (type IN ('info', 'success', 'warning', 'error')),
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_is_read ON notifications(is_read);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON notifications(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON notifications(user_id, is_read) WHERE is_read = FALSE;

-- Enable Row Level Security (RLS)
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- RLS Policy: Users can view their own notifications
CREATE POLICY "Users can view their own notifications"
  ON notifications
  FOR SELECT
  USING (auth.uid() = user_id);

-- RLS Policy: Users can update their own notifications (mark as read)
CREATE POLICY "Users can update their own notifications"
  ON notifications
  FOR UPDATE
  USING (auth.uid() = user_id);

-- RLS Policy: Users can delete their own notifications
CREATE POLICY "Users can delete their own notifications"
  ON notifications
  FOR DELETE
  USING (auth.uid() = user_id);

-- RLS Policy: Allow service role to insert notifications (for backend)
-- Note: Service role bypasses RLS, but this is for explicit permission
CREATE POLICY "Allow service role to insert notifications"
  ON notifications
  FOR INSERT
  WITH CHECK (true);

-- Create function to automatically create notifications for various events
-- This is optional but useful for automated notifications

-- Sample notification data for testing
INSERT INTO notifications (user_id, title, message, type) 
VALUES 
  (auth.uid(), 'Welcome!', 'Welcome to Smart AI Campus Partner. Get started by exploring the dashboard.', 'info')
ON CONFLICT DO NOTHING;

-- Grant necessary permissions
GRANT ALL ON notifications TO authenticated;
GRANT ALL ON notifications TO service_role;

-- Comment on table
COMMENT ON TABLE notifications IS 'Stores user notifications for the Smart AI Campus Partner system';
