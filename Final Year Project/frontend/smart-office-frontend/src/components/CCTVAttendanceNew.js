
import React, {
  useState,
  useRef,
  useEffect,
  useCallback,
} from "react";
import {
  Box,
  Typography,
  Button,
  Paper,
  Alert,
  Chip,
  CircularProgress,
  Stack,
} from "@mui/material";

import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import StopIcon from "@mui/icons-material/Stop";
import VideocamIcon from "@mui/icons-material/Videocam";
import VideocamOffIcon from "@mui/icons-material/VideocamOff";
import RefreshIcon from "@mui/icons-material/Refresh";

const BACKEND_URL =
  process.env.REACT_APP_BACKEND_URL || "http://localhost:5000";

const CCTVAttendanceNew = ({
  courseId,
  teacherId,
  onAttendanceMarked,
}) => {
  const videoRef = useRef(null);
  const detectionIntervalRef = useRef(null);
  const attendanceIntervalRef = useRef(null);

  const [isStreaming, setIsStreaming] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [currentPeriod, setCurrentPeriod] = useState(null);
  const [videoSrc, setVideoSrc] = useState("");
  const [markedAttendance, setMarkedAttendance] = useState([]);
  const [detections, setDetections] = useState([]);

  // Fetch current period
  useEffect(() => {
    const fetchPeriod = async () => {
      try {
        const teacherParam = teacherId
          ? `?teacher_id=${teacherId}`
          : "";

        const response = await fetch(
          `${BACKEND_URL}/current-period${teacherParam}`
        );

        if (!response.ok) {
          setCurrentPeriod(null);
          return;
        }

        const data = await response.json(); // 

        if (data.success || data.subject) {
          setCurrentPeriod(data);
        } else {
          setCurrentPeriod(null);
        }
      } catch (err) {
        console.error("Error fetching current period:", err);
        setCurrentPeriod(null);
      }
    };

    fetchPeriod(); // initial fetch
    const interval = setInterval(fetchPeriod, 5000);

    return () => clearInterval(interval);
  }, [teacherId]);

  // Fetch attendance records
  const fetchAttendanceRecords = async () => {
    try {
      const response = await fetch(
        `${BACKEND_URL}/attendance/session`
      );

      if (!response.ok) return;

      const data = await response.json(); 

      if (data.records) {
        setMarkedAttendance(data.records);
      }
    } catch (err) {
      console.error("Error fetching attendance:", err);
    }
  };

  // Fetch detections
  const fetchDetections = async () => {
    try {
      const response = await fetch(`${BACKEND_URL}/detections`);

      if (!response.ok) return;

      const data = await response.json(); 

      if (data.detections) {
        setDetections(data.detections);
      }
    } catch (err) {
      console.error("Error fetching detections:", err);
    }
  };

  // Start camera and attendance
  const startStreaming = async () => {
    try {
      setIsLoading(true);
      setError(null);

      // Determine valid values
      const finalCourseId =
        currentPeriod?.course_id || courseId || null;

      const finalTeacherId =
        currentPeriod?.teacher_id || teacherId || null;

      const finalSubject =
        currentPeriod?.subject || "Manual Attendance Session";

      const finalPeriod = currentPeriod?.period || 1;

      // course_id is mandatory
      if (!finalCourseId) {
        throw new Error(
          "No available course_id for attendance session"
        );
      }

      const payload = {
        course_id: finalCourseId,
        teacher_id: finalTeacherId,
        subject: finalSubject,
        period: finalPeriod,
      };

      console.log("Starting attendance with payload:", payload);

      const response = await fetch(
        `${BACKEND_URL}/start-attendance`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        }
      ); 

      const text = await response.text(); 

      let data = {};
      try {
        data = JSON.parse(text);
      } catch {
        data = { message: text };
      }

      if (!response.ok) {
        throw new Error(
          data.error ||
            data.message ||
            `Server returned ${response.status}`
        );
      }

      console.log("Attendance started:", data);

      // Set video source
      const streamUrl = `${BACKEND_URL}/video_feed?t=${Date.now()}`;
      setVideoSrc(streamUrl);

      // Update state
      setIsStreaming(true);
      setIsPaused(false);
      setMarkedAttendance([]);
      setDetections([]);

      // Clear old intervals
      clearInterval(detectionIntervalRef.current);
      clearInterval(attendanceIntervalRef.current);

      // Initial fetch
      await fetchDetections(); 
      await fetchAttendanceRecords(); 

      // Polling
      detectionIntervalRef.current = setInterval(
        fetchDetections,
        2000
      );

      attendanceIntervalRef.current = setInterval(
        fetchAttendanceRecords,
        3000
      );
    } catch (err) {
      console.error("Start streaming error:", err);
      setError(`Failed to start streaming: ${err.message}`);
      setIsStreaming(false);
      setVideoSrc("");
    } finally {
      setIsLoading(false);
    }
  };

  // Stop camera
  const stopStreaming = async () => {
    try {
      await fetch(`${BACKEND_URL}/stop-attendance`, {
        method: "POST",
      }); 

      clearInterval(detectionIntervalRef.current);
      clearInterval(attendanceIntervalRef.current);

      setVideoSrc("");
      setIsStreaming(false);
      setIsPaused(false);

      if (onAttendanceMarked) {
        onAttendanceMarked(markedAttendance);
      }
    } catch (err) {
      console.error("Stop streaming error:", err);
      setError(`Failed to stop streaming: ${err.message}`);
    }
  };

  // Pause / Resume display only
  const togglePause = () => {
    setIsPaused((prev) => !prev);
  };

  // Reconnect stream on error
  const reconnectStream = useCallback(() => {
    if (isStreaming && !isPaused && videoRef.current) {
      videoRef.current.src = `${BACKEND_URL}/video_feed?t=${Date.now()}`;
    }
  }, [isStreaming, isPaused]);

  const handleVideoError = useCallback(() => {
    console.error("Video stream interrupted");
    setError("Video stream interrupted. Reconnecting..."); 

    setTimeout(() => {
      reconnectStream(); 
    }, 2000);
  }, [reconnectStream]); 

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      clearInterval(detectionIntervalRef.current);
      clearInterval(attendanceIntervalRef.current);
    };
  }, []);

  return (
    <Box sx={{ p: 3, bgcolor: "#f9f9f9" }}>
      {/* Header */}
      <Typography variant="h5" fontWeight="bold" mb={2}>
        🎥 AI-Powered Face Recognition Attendance
      </Typography>

      {currentPeriod?.subject ? (
        <Alert severity="success" sx={{ mb: 2 }}>
          Active Period: {currentPeriod.subject}
          {currentPeriod.period
            ? ` (Period ${currentPeriod.period})`
            : ""}
        </Alert>
      ) : (
        <Alert severity="info" sx={{ mb: 2 }}>
          No active class period detected.
        </Alert>
      )}

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {/* Controls */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Stack
          direction={{ xs: "column", md: "row" }} 
          spacing={2}
        >
          {!isStreaming ? (
            <Button
              variant="contained"
              color="success"
              onClick={startStreaming}
              disabled={isLoading}
              startIcon={
                isLoading ? (
                  <CircularProgress size={20} color="inherit" />
                ) : (
                  <PlayArrowIcon />
                )
              }
            >
              {isLoading ? "Starting..." : "Start Camera"}
            </Button>
          ) : (
            <Button
              variant="contained"
              color="error"
              onClick={stopStreaming}
              startIcon={<StopIcon />}
            >
              Stop Camera
            </Button>
          )}

          <Button
            variant="outlined"
            onClick={togglePause}
            disabled={!isStreaming}
            startIcon={isPaused ? <PlayArrowIcon /> : <StopIcon />}
          >
            {isPaused ? "Resume" : "Pause"}
          </Button>

          <Button
            variant="outlined"
            onClick={fetchAttendanceRecords}
            startIcon={<RefreshIcon />}
          >
            Refresh Records
          </Button>

          <Chip
            icon={
              isStreaming ? (
                <VideocamIcon />
              ) : (
                <VideocamOffIcon />
              )
            }
            label={isStreaming ? "Live" : "Offline"}
            color={isStreaming ? "primary" : "default"}
          />
        </Stack>
      </Paper>

      {/* Video Feed */}
      <Paper sx={{ p: 2, bgcolor: "#000" }}>
        <Box
          sx={{
            position: "relative",
            width: "100%",
            aspectRatio: "16 / 9",
            bgcolor: "#111",
            borderRadius: 1,
            overflow: "hidden",
          }} 
        >
          {videoSrc ? (
            <img
              ref={videoRef}
              src={videoSrc}
              alt="Live Camera Feed"
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                opacity: isPaused ? 0.5 : 1,
              }} 
              onError={handleVideoError}
              onLoad={() => setError(null)} 
            />
          ) : (
            <Box
              sx={{
                width: "100%",
                height: "100%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "white",
              }} 
            >
              <Typography>Camera is not started</Typography>
            </Box>
          )}

          {isPaused && (
            <Box
              sx={{
                position: "absolute",
                top: "50%",
                left: "50%",
                transform: "translate(-50%, -50%)",
                bgcolor: "rgba(0,0,0,0.7)", 
                color: "white",
                px: 3,
                py: 2,
                borderRadius: 2,
              }} 
            >
              <Typography variant="h6">Paused</Typography>
            </Box>
          )}
        </Box>
      </Paper>

      {/* Summary */}
      <Paper sx={{ p: 2, mt: 3 }}>
        <Typography>
          Faces Detected: {detections.length}
        </Typography>
        <Typography>
          Attendance Marked: {markedAttendance.length}
        </Typography>
      </Paper>
    </Box>
  );
};

export default CCTVAttendanceNew;
