import React, { useState } from "react";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  TextField,
  Button,
  List,
  ListItem,
  ListItemText,
  Box,
  CircularProgress,
  Chip,
  Stack,
  IconButton,
  Typography,
} from "@mui/material";
import CloseIcon from '@mui/icons-material/Close';
import ClearIcon from '@mui/icons-material/Clear';
import SendIcon from '@mui/icons-material/Send';
import { supabase } from "../supabaseClient";
import { brandColors } from "../theme";

const HelpChat = ({ open, handleClose }) => {
  // 🔹 STATE: messages
  const [messages, setMessages] = useState([
    { sender: "ai", text: "Hi! I'm your AI campus assistant — ask me about timetables, attendance, exams, or campus services." },
  ]);

  // 🔹 STATE: input
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const examplePrompts = [
    "What is my timetable for tomorrow?",
    "How many attendance days do I have this month?",
    "When is the next assignment for Database Systems?",
  ];

  // 🔹 SEND MESSAGE
  const handleSend = async (overrideMessage) => {
    const toSend = (overrideMessage ?? input).trim();
    if (!toSend) return;

    // show user message immediately
    setMessages((prev) => [
      ...prev,
      { sender: "user", text: toSend },
    ]);
    setInput("");
    setLoading(true);

    // get logged-in user
    const { data } = await supabase.auth.getUser();
    const user = data?.user;

    if (!user) {
      setMessages((prev) => [
        ...prev,
        { sender: "ai", text: "Please login first to use the assistant." },
      ]);
      setLoading(false);
      return;
    }

    try {
      const res = await fetch(`${process.env.REACT_APP_API_URL}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: toSend,
          user_id: user.id,
        }),
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || 'Chat API error');
      }

      const result = await res.json();

      setMessages((prev) => [
        ...prev,
        { sender: "ai", text: result.reply },
      ]);
    } catch (err) {
      console.error("HelpChat error:", err);
      setMessages((prev) => [
        ...prev,
        { sender: "ai", text: "Error talking to AI server. Check network or backend logs." },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    setMessages([{ sender: "ai", text: "Hi! I'm your AI campus assistant — ask me about timetables, attendance, exams, or campus services." }]);
  };

  return (
    <Dialog 
      open={open} 
      onClose={handleClose} 
      fullWidth 
      maxWidth="sm"
      PaperProps={{
        sx: {
          borderRadius: 4,
          boxShadow: "0 8px 32px rgba(26, 35, 126, 0.2)",
        }
      }}
    >
      <DialogTitle 
        sx={{ 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'space-between',
          background: brandColors.gradient,
          color: "white",
          py: 2,
          px: 3,
        }}
      >
        <Typography variant="h6" fontWeight="700" sx={{ color: "#ffffff" }}>
          AI Help Assistant
        </Typography>
        <IconButton 
          size="small" 
          onClick={handleClose} 
          title="Close"
          sx={{ 
            color: "white",
            "&:hover": {
              background: "rgba(255, 255, 255, 0.2)",
            }
          }}
        >
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent sx={{ pt: 3 }}>
        <Stack direction="row" spacing={1} sx={{ mb: 2, flexWrap: "wrap", gap: 1 }}>
          {examplePrompts.map((p) => (
            <Chip 
              key={p} 
              label={p} 
              onClick={() => handleSend(p)} 
              clickable
              sx={{
                bgcolor: "rgba(26, 35, 126, 0.08)",
                "&:hover": {
                  bgcolor: "rgba(26, 35, 126, 0.15)",
                }
              }}
            />
          ))}
        </Stack>

        <List sx={{ maxHeight: 400, overflowY: "auto", mb: 2 }}>
          {messages.map((msg, index) => (
            <ListItem 
              key={index} 
              sx={{ 
                justifyContent: msg.sender === 'ai' ? 'flex-start' : 'flex-end',
                px: 0,
              }}
            >
              <Box
                sx={{
                  maxWidth: '85%',
                  bgcolor: msg.sender === "ai" ? "#f5f7fa" : brandColors.primary,
                  color: msg.sender === "ai" ? brandColors.text.primary : "#ffffff",
                  borderRadius: 3,
                  p: 2,
                  boxShadow: msg.sender === "ai" 
                    ? "0 2px 8px rgba(0, 0, 0, 0.08)" 
                    : "0 4px 12px rgba(26, 35, 126, 0.3)",
                }}
              >
                <Typography 
                  variant="body2" 
                  sx={{ 
                    mb: 0.5,
                    color: msg.sender === "ai" ? brandColors.text.primary : "#ffffff",
                    fontWeight: msg.sender === "user" ? 600 : 400,
                  }}
                >
                  {msg.text}
                </Typography>
                <Typography 
                  variant="caption" 
                  sx={{ 
                    opacity: 0.8,
                    fontSize: "0.7rem",
                    color: msg.sender === "ai" ? brandColors.text.secondary : "#ffffff",
                  }}
                >
                  {msg.sender === "ai" ? "Assistant" : "You"}
                </Typography>
              </Box>
            </ListItem>
          ))}
        </List>

        <Box display="flex" gap={1}>
          <TextField
            fullWidth
            size="small"
            placeholder="Type your message..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSend()}
            disabled={loading}
            sx={{
              "& .MuiOutlinedInput-root": {
                borderRadius: 3,
              }
            }}
          />
          <Button 
            variant="contained" 
            onClick={() => handleSend()} 
            disabled={loading}
            sx={{
              background: brandColors.gradient,
              minWidth: 100,
              borderRadius: 3,
              "&:hover": {
                background: brandColors.gradientHover,
              }
            }}
            endIcon={loading ? null : <SendIcon />}
          >
            {loading ? <CircularProgress color="inherit" size={20} /> : 'Send'}
          </Button>
        </Box>
      </DialogContent>
    </Dialog>
  );
};

export default HelpChat;
