import React, { useState, useRef, useCallback, useEffect } from "react";
import {
  Box,
  Typography,
  Button,
  Paper,
  Alert,
  CircularProgress,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  Chip,
  IconButton,
  Slider,
  FormControlLabel,
  Switch,
} from "@mui/material";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import PersonIcon from "@mui/icons-material/Person";
import VideocamIcon from "@mui/icons-material/Videocam";
import VideocamOffIcon from "@mui/icons-material/VideocamOff";
import RefreshIcon from "@mui/icons-material/Refresh";

const BACKEND_URL = "http://localhost:5000";

const CCTVAttendance = ({ courseId, teacherId, onAttendanceMarked }) => {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const intervalRef = useRef(null);

  const [isStreaming, setIsStreaming] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSessionActive, setIsSessionActive] = useState(false);
  const [error, setError] = useState(null);
  const [markedStudents, setMarkedStudents] = useState([]);
  const [facesDetected, setFacesDetected] = useState(0);
  const [autoCapture, setAutoCapture] = useState(true);
  const [captureInterval, setCaptureInterval] = useState(2); // seconds
  const [lastProcessTime, setLastProcessTime] = useState(null);

  // Start webcam stream
  const startCamera = async () => {
    try {
      setError(null);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: "user"
        }
      });
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        streamRef.current = stream;
        setIsStreaming(true);
      }
    } catch (err) {
      console.error("Camera error:", err);
      setError("Could not access camera. Please ensure camera permissions are granted.");
    }
  };

  // Stop webcam stream
  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsStreaming(false);
    stopAutoCapture();
  };

  // Start attendance session
  const startSession = async () => {
    try {
      setError(null);
      const response = await fetch(`${BACKEND_URL}/api/cctv-attendance/start-session`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ course_id: courseId, teacher_id: teacherId })
      });
      
      const data = await response.json();
      if (data.success) {
        setIsSessionActive(true);
        setMarkedStudents([]);
        if (autoCapture) {
          startAutoCapture();
        }
      } else {
        setError(data.error || "Failed to start session");
      }
    } catch (err) {
      setError("Failed to connect to server");
    }
  };

  // End attendance session
  const endSession = async () => {
    try {
      stopAutoCapture();
      const response = await fetch(`${BACKEND_URL}/api/cctv-attendance/end-session`, {
        method: "POST",
        headers: { "Content-Type": "application/json" }
      });
      
      const data = await response.json();
      setIsSessionActive(false);
      
      if (onAttendanceMarked) {
        onAttendanceMarked(markedStudents);
      }
    } catch (err) {
      console.error("End session error:", err);
    }
  };

  // Capture frame from video
  const captureFrame = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) return null;
    
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0);
    
    return canvas.toDataURL("image/jpeg", 0.8);
  }, []);

  // Process frame for face recognition
  const processFrame = useCallback(async () => {
    if (!isStreaming || !isSessionActive || isProcessing) return;
    
    const frameData = captureFrame();
    if (!frameData) return;
    
    setIsProcessing(true);
    
    try {
      const response = await fetch(`${BACKEND_URL}/api/cctv-attendance/process-frame`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          frame: frameData,
          course_id: courseId
        })
      });
      
      const data = await response.json();
      
      if (data.success) {
        setFacesDetected(data.faces_detected || 0);
        setLastProcessTime(new Date());
        
        // Update marked students list
        if (data.matches && data.matches.length > 0) {
          const newMarked = data.matches.filter(m => m.status === "marked");
          if (newMarked.length > 0) {
            setMarkedStudents(prev => {
              const existing = new Set(prev.map(s => s.student_id));
              const toAdd = newMarked.filter(s => !existing.has(s.student_id));
              return [...prev, ...toAdd];
            });
          }
        }
      }
    } catch (err) {
      console.error("Process frame error:", err);
    } finally {
      setIsProcessing(false);
    }
  }, [isStreaming, isSessionActive, isProcessing, captureFrame, courseId]);

  // Start auto capture
  const startAutoCapture = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }
    intervalRef.current = setInterval(processFrame, captureInterval * 1000);
  }, [processFrame, captureInterval]);

  // Stop auto capture
  const stopAutoCapture = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

  // Effect to handle auto capture toggle
  useEffect(() => {
    if (isSessionActive && autoCapture && isStreaming) {
      startAutoCapture();
    } else {
      stopAutoCapture();
    }
    
    return () => stopAutoCapture();
  }, [autoCapture, isSessionActive, isStreaming, startAutoCapture]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopCamera();
      stopAutoCapture();
    };
  }, []);

  return (
    <Box>
      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {/* Camera Controls */}
      <Paper sx={{ p: 2, mb: 2 }}>
        <Box display="flex" alignItems="center" gap={2} flexWrap="wrap">
          <Button
            variant={isStreaming ? "outlined" : "contained"}
            color={isStreaming ? "error" : "primary"}
            startIcon={isStreaming ? <VideocamOffIcon /> : <VideocamIcon />}
            onClick={isStreaming ? stopCamera : startCamera}
          >
            {isStreaming ? "Stop Camera" : "Start Camera"}
          </Button>

          {isStreaming && (
            <>
              <Button
                variant={isSessionActive ? "outlined" : "contained"}
                color={isSessionActive ? "warning" : "success"}
                onClick={isSessionActive ? endSession : startSession}
                disabled={!courseId}
              >
                {isSessionActive ? "End Session" : "Start AI Attendance"}
              </Button>

              <FormControlLabel
                control={
                  <Switch
                    checked={autoCapture}
                    onChange={(e) => setAutoCapture(e.target.checked)}
                  />
                }
                label="Auto Capture"
              />

              {!autoCapture && isSessionActive && (
                <Button
                  variant="outlined"
                  onClick={processFrame}
                  disabled={isProcessing}
                  startIcon={isProcessing ? <CircularProgress size={16} /> : <RefreshIcon />}
                >
                  Capture Now
                </Button>
              )}
            </>
          )}
        </Box>

        {autoCapture && isSessionActive && (
          <Box sx={{ mt: 2, maxWidth: 300 }}>
            <Typography variant="body2" gutterBottom>
              Capture Interval: {captureInterval}s
            </Typography>
            <Slider
              value={captureInterval}
              onChange={(_, value) => setCaptureInterval(value)}
              min={1}
              max={10}
              step={1}
              marks
              disabled={!isSessionActive}
            />
          </Box>
        )}
      </Paper>

      {/* Video Feed and Results */}
      <Box display="flex" gap={2} flexWrap="wrap">
        {/* Video Feed */}
        <Paper sx={{ p: 2, flex: "1 1 400px" }}>
          <Typography variant="h6" gutterBottom>
            📹 Camera Feed
          </Typography>
          
          <Box
            sx={{
              position: "relative",
              width: "100%",
              paddingTop: "56.25%", // 16:9 aspect ratio
              bgcolor: "#000",
              borderRadius: 1,
              overflow: "hidden"
            }}
          >
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                width: "100%",
                height: "100%",
                objectFit: "cover"
              }}
            />
            
            {/* Processing Indicator */}
            {isProcessing && (
              <Box
                sx={{
                  position: "absolute",
                  top: 8,
                  right: 8,
                  bgcolor: "rgba(0,0,0,0.6)",
                  borderRadius: 1,
                  px: 1,
                  py: 0.5,
                  display: "flex",
                  alignItems: "center",
                  gap: 1
                }}
              >
                <CircularProgress size={16} sx={{ color: "#fff" }} />
                <Typography variant="caption" color="#fff">
                  Processing...
                </Typography>
              </Box>
            )}

            {/* Session Active Indicator */}
            {isSessionActive && (
              <Box
                sx={{
                  position: "absolute",
                  top: 8,
                  left: 8,
                  bgcolor: "rgba(46, 125, 50, 0.8)",
                  borderRadius: 1,
                  px: 1,
                  py: 0.5
                }}
              >
                <Typography variant="caption" color="#fff">
                  🔴 RECORDING
                </Typography>
              </Box>
            )}

            {/* Faces Detected */}
            {isSessionActive && (
              <Box
                sx={{
                  position: "absolute",
                  bottom: 8,
                  left: 8,
                  bgcolor: "rgba(0,0,0,0.6)",
                  borderRadius: 1,
                  px: 1,
                  py: 0.5
                }}
              >
                <Typography variant="caption" color="#fff">
                  Faces: {facesDetected}
                </Typography>
              </Box>
            )}
          </Box>

          {/* Hidden canvas for frame capture */}
          <canvas ref={canvasRef} style={{ display: "none" }} />

          {!isStreaming && (
            <Typography
              variant="body2"
              color="textSecondary"
              align="center"
              sx={{ mt: 2 }}
            >
              Click "Start Camera" to begin
            </Typography>
          )}
        </Paper>

        {/* Marked Students */}
        <Paper sx={{ p: 2, flex: "1 1 300px", maxHeight: 500, overflow: "auto" }}>
          <Typography variant="h6" gutterBottom>
            ✅ Attendance Marked ({markedStudents.length})
          </Typography>

          {markedStudents.length === 0 ? (
            <Typography variant="body2" color="textSecondary">
              {isSessionActive
                ? "Waiting for students to appear in camera..."
                : "Start a session to begin marking attendance"}
            </Typography>
          ) : (
            <List dense>
              {markedStudents.map((student, index) => (
                <ListItem key={student.student_id || index}>
                  <ListItemIcon>
                    <CheckCircleIcon color="success" />
                  </ListItemIcon>
                  <ListItemText
                    primary={student.student_name || "Unknown"}
                    secondary={
                      <>
                        {student.roll_no && `Roll: ${student.roll_no}`}
                        {student.confidence && (
                          <Chip
                            size="small"
                            label={`${(student.confidence * 100).toFixed(1)}%`}
                            color={student.confidence > 0.7 ? "success" : "warning"}
                            sx={{ ml: 1 }}
                          />
                        )}
                      </>
                    }
                  />
                </ListItem>
              ))}
            </List>
          )}

          {lastProcessTime && (
            <Typography variant="caption" color="textSecondary" sx={{ mt: 2, display: "block" }}>
              Last scan: {lastProcessTime.toLocaleTimeString()}
            </Typography>
          )}
        </Paper>
      </Box>

      {/* Instructions */}
      {!isSessionActive && (
        <Alert severity="info" sx={{ mt: 2 }}>
          <Typography variant="body2">
            <strong>How to use:</strong>
            <ol style={{ margin: "8px 0", paddingLeft: 20 }}>
              <li>Click "Start Camera" to enable webcam</li>
              <li>Click "Start AI Attendance" to begin the session</li>
              <li>Students should face the camera clearly</li>
              <li>Attendance will be marked automatically when faces are recognized</li>
              <li>Click "End Session" when finished</li>
            </ol>
          </Typography>
        </Alert>
      )}
    </Box>
  );
};

export default CCTVAttendance;
