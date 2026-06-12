import React, { useState, useRef, useEffect } from "react";
import {
  Box,
  Typography,
  Paper,
  TextField,
  Button,
  List,
  ListItem,
  Avatar,
  CircularProgress,
  Alert,
} from "@mui/material";
import { useNavigate } from "react-router-dom";
import SendIcon from "@mui/icons-material/Send";
import SmartToyIcon from "@mui/icons-material/SmartToy";
import PersonIcon from "@mui/icons-material/Person";
import RefreshIcon from "@mui/icons-material/Refresh";

const TeacherAIAssistant = () => {
  const navigate = useNavigate();
  const [messages, setMessages] = useState([
    {
      id: 1,
      text: "Hello! I'm your AI Teaching Assistant. I can help you with:\n\n• Lesson planning and curriculum design\n• Student assessment strategies\n• Classroom management tips\n• Educational technology recommendations\n• Teaching methodologies\n• Student engagement techniques\n\nHow can I assist you today?",
      sender: "ai",
      timestamp: new Date(),
    },
  ]);
  const [inputMessage, setInputMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSendMessage = async () => {
    if (!inputMessage.trim()) return;

    const userMessage = {
      id: Date.now(),
      text: inputMessage,
      sender: "user",
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInputMessage("");
    setIsLoading(true);

    try {
      // Simulate AI response (in a real implementation, this would call an AI API)
      const aiResponse = await generateAIResponse(inputMessage);

      const aiMessage = {
        id: Date.now() + 1,
        text: aiResponse,
        sender: "ai",
        timestamp: new Date(),
      };

      setMessages(prev => [...prev, aiMessage]);
    } catch (error) {
      console.error("Error getting AI response:", error);
      const errorMessage = {
        id: Date.now() + 1,
        text: "Sorry, I'm having trouble connecting right now. Please try again later.",
        sender: "ai",
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const generateAIResponse = async (userInput) => {
    // Simulate AI processing delay
    await new Promise(resolve => setTimeout(resolve, 1000 + Math.random() * 2000));

    const input = userInput.toLowerCase();

    // Teaching-related responses
    if (input.includes("lesson plan") || input.includes("curriculum")) {
      return "For effective lesson planning, consider these key elements:\n\n1. **Clear Objectives**: Define what students should learn\n2. **Engagement**: Start with a hook or real-world connection\n3. **Differentiation**: Plan for different learning styles and abilities\n4. **Assessment**: Include formative and summative checks\n5. **Materials**: Prepare all necessary resources\n6. **Timing**: Allocate appropriate time for each activity\n\nWould you like me to help you create a specific lesson plan for a subject?";
    }

    if (input.includes("assessment") || input.includes("test") || input.includes("exam")) {
      return "Here are some assessment strategies for your classroom:\n\n**Formative Assessment:**\n• Exit tickets\n• Think-pair-share\n• Polling apps\n• Observation\n\n**Summative Assessment:**\n• Traditional tests\n• Projects and portfolios\n• Presentations\n• Performance tasks\n\n**Alternative Assessment:**\n• Peer assessment\n• Self-reflection\n• Rubrics with clear criteria\n\nWhat type of assessment are you planning?";
    }

    if (input.includes("classroom management") || input.includes("discipline")) {
      return "Effective classroom management strategies:\n\n1. **Establish Clear Rules**: Be consistent and fair\n2. **Build Relationships**: Get to know your students\n3. **Positive Reinforcement**: Focus on good behavior\n4. **Engagement**: Keep lessons interesting and interactive\n5. **Proximity Control**: Use your presence strategically\n6. **Non-Verbal Cues**: Eye contact, gestures, facial expressions\n\nRemember: Prevention is better than intervention!";
    }

    if (input.includes("technology") || input.includes("digital tools")) {
      return "Recommended educational technology tools:\n\n**For Engagement:**\n• Kahoot! or Quizizz (interactive quizzes)\n• Padlet (collaborative boards)\n• Flipgrid (video discussions)\n\n**For Assessment:**\n• Google Forms (quizzes and surveys)\n• Socrative (real-time assessment)\n• Edmodo or Google Classroom (LMS)\n\n**For Collaboration:**\n• Microsoft Teams or Zoom (virtual meetings)\n• Miro or Jamboard (digital whiteboards)\n\nWhich area interests you most?";
    }

    if (input.includes("student engagement") || input.includes("motivation")) {
      return "Strategies to boost student engagement:\n\n**Active Learning:**\n• Group discussions and debates\n• Hands-on activities and experiments\n• Role-playing and simulations\n\n**Personalization:**\n• Choice in assignments\n• Real-world connections\n• Student interests integration\n\n**Technology Integration:**\n• Interactive apps and games\n• Video content and multimedia\n• Collaborative online tools\n\n**Relationship Building:**\n• Regular check-ins\n• Positive feedback\n• Student voice and choice\n\nWhat grade level are you teaching?";
    }

    if (input.includes("differentiated instruction") || input.includes("diverse learners")) {
      return "Differentiated instruction approaches:\n\n**Content:**\n• Tiered assignments\n• Flexible grouping\n• Curriculum compacting\n\n**Process:**\n• Varied activities\n• Learning centers\n• Choice boards\n\n**Product:**\n• Multiple formats (written, oral, visual)\n• Rubrics with options\n• Student choice in final products\n\n**Assessment:**\n• Pre-assessment to guide planning\n• Ongoing formative assessment\n• Flexible deadlines when appropriate\n\nWould you like specific examples for a subject area?";
    }

    // General teaching advice
    if (input.includes("teaching") || input.includes("education")) {
      return "Teaching is both an art and a science. Here are some fundamental principles:\n\n1. **Know Your Students**: Understand their backgrounds, interests, and learning styles\n2. **Set High Expectations**: Believe in your students' potential\n3. **Create a Positive Environment**: Make your classroom a safe space for learning\n4. **Be Flexible**: Adapt to what works for your students\n5. **Reflect and Improve**: Regularly assess your teaching effectiveness\n\nWhat specific aspect of teaching would you like to discuss?";
    }

    // Default response
    return "That's an interesting question! As your AI Teaching Assistant, I'm here to help with educational topics. Could you provide more details about what you're looking for? For example:\n\n• Specific teaching strategies\n• Classroom management advice\n• Assessment methods\n• Technology recommendations\n• Curriculum planning\n• Student engagement techniques\n\nHow can I assist you better?";
  };

  const handleKeyPress = (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      handleSendMessage();
    }
  };

  const clearChat = () => {
    setMessages([
      {
        id: 1,
        text: "Hello! I'm your AI Teaching Assistant. I can help you with:\n\n• Lesson planning and curriculum design\n• Student assessment strategies\n• Classroom management tips\n• Educational technology recommendations\n• Teaching methodologies\n• Student engagement techniques\n\nHow can I assist you today?",
        sender: "ai",
        timestamp: new Date(),
      },
    ]);
  };

  const formatTime = (date) => {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <Box sx={{ p: 3, bgcolor: "#f5f5f5", minHeight: "100vh" }}>
      <Button variant="outlined" onClick={() => navigate("/teacher")} sx={{ mb: 2 }}>
        ← Back to Dashboard
      </Button>

      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" fontWeight="bold">
          🤖 AI Teaching Assistant
        </Typography>
        <Button
          variant="outlined"
          startIcon={<RefreshIcon />}
          onClick={clearChat}
          size="small"
        >
          Clear Chat
        </Button>
      </Box>

      <Alert severity="info" sx={{ mb: 3 }}>
        <Typography variant="body2">
          <strong>AI Assistant Features:</strong> Get instant help with teaching strategies,
          classroom management, assessment methods, and educational technology recommendations.
        </Typography>
      </Alert>

      <Paper
        sx={{
          height: "70vh",
          display: "flex",
          flexDirection: "column",
          p: 2,
        }}
      >
        {/* Messages Area */}
        <Box
          sx={{
            flex: 1,
            overflowY: "auto",
            mb: 2,
            "&::-webkit-scrollbar": {
              width: "6px",
            },
            "&::-webkit-scrollbar-track": {
              backgroundColor: "#f1f1f1",
            },
            "&::-webkit-scrollbar-thumb": {
              backgroundColor: "#c1c1c1",
              borderRadius: "3px",
            },
          }}
        >
          <List>
            {messages.map((message) => (
              <ListItem
                key={message.id}
                sx={{
                  justifyContent: message.sender === "user" ? "flex-end" : "flex-start",
                  mb: 1,
                }}
              >
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "flex-start",
                    maxWidth: "70%",
                    flexDirection: message.sender === "user" ? "row-reverse" : "row",
                  }}
                >
                  <Avatar
                    sx={{
                      bgcolor: message.sender === "user" ? "#1976d2" : "#4caf50",
                      width: 32,
                      height: 32,
                      mr: message.sender === "user" ? 0 : 1,
                      ml: message.sender === "user" ? 1 : 0,
                    }}
                  >
                    {message.sender === "user" ? (
                      <PersonIcon sx={{ fontSize: 16 }} />
                    ) : (
                      <SmartToyIcon sx={{ fontSize: 16 }} />
                    )}
                  </Avatar>
                  <Box>
                    <Paper
                      sx={{
                        p: 2,
                        bgcolor: message.sender === "user" ? "#1976d2" : "#f5f5f5",
                        color: message.sender === "user" ? "white" : "black",
                        borderRadius: 2,
                        maxWidth: 500,
                      }}
                    >
                      <Typography
                        variant="body1"
                        sx={{
                          whiteSpace: "pre-wrap",
                          wordBreak: "break-word",
                        }}
                      >
                        {message.text}
                      </Typography>
                    </Paper>
                    <Typography
                      variant="caption"
                      color="textSecondary"
                      sx={{
                        mt: 0.5,
                        display: "block",
                        textAlign: message.sender === "user" ? "right" : "left",
                      }}
                    >
                      {formatTime(message.timestamp)}
                    </Typography>
                  </Box>
                </Box>
              </ListItem>
            ))}
            {isLoading && (
              <ListItem sx={{ justifyContent: "flex-start" }}>
                <Box sx={{ display: "flex", alignItems: "center" }}>
                  <Avatar sx={{ bgcolor: "#4caf50", width: 32, height: 32, mr: 1 }}>
                    <SmartToyIcon sx={{ fontSize: 16 }} />
                  </Avatar>
                  <Paper sx={{ p: 2, bgcolor: "#f5f5f5", borderRadius: 2 }}>
                    <CircularProgress size={20} />
                  </Paper>
                </Box>
              </ListItem>
            )}
            <div ref={messagesEndRef} />
          </List>
        </Box>

        {/* Input Area */}
        <Box sx={{ display: "flex", gap: 1 }}>
          <TextField
            fullWidth
            placeholder="Ask me anything about teaching..."
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            onKeyPress={handleKeyPress}
            disabled={isLoading}
            multiline
            maxRows={3}
            sx={{
              "& .MuiOutlinedInput-root": {
                borderRadius: 3,
              },
            }}
          />
          <Button
            variant="contained"
            onClick={handleSendMessage}
            disabled={!inputMessage.trim() || isLoading}
            sx={{
              borderRadius: 3,
              px: 3,
              minWidth: 80,
            }}
          >
            {isLoading ? <CircularProgress size={20} /> : <SendIcon />}
          </Button>
        </Box>

        <Typography variant="caption" color="textSecondary" sx={{ mt: 1, textAlign: "center" }}>
          Press Enter to send • Shift+Enter for new line
        </Typography>
      </Paper>
    </Box>
  );
};

export default TeacherAIAssistant;