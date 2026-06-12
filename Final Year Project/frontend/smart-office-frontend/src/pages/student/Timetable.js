import React, { useEffect, useMemo, useState } from "react";
import {
  Box,
  Typography,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Button,
  CircularProgress,
  Alert,
  Chip,
} from "@mui/material";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../supabaseClient";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const TIME_SLOTS = [
  { start: "09:00", end: "09:55", label: "Period 1" },
  { start: "09:55", end: "10:50", label: "Period 2" },
  { start: "10:50", end: "11:10", label: "Break", isBreak: true },
  { start: "11:10", end: "12:05", label: "Period 3" },
  { start: "12:05", end: "13:00", label: "Lunch", isBreak: true },
  { start: "13:00", end: "13:55", label: "Period 4" },
  { start: "13:55", end: "14:50", label: "Period 5" },
  { start: "14:50", end: "15:40", label: "Period 6" },
  { start: "15:40", end: "16:30", label: "Period 7" },
];

// Teaching slots only (excluding breaks and lunch)
const TEACHING_SLOTS = TIME_SLOTS.filter(slot => !slot.isBreak);

export default function StudentTimetable() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [studentMeta, setStudentMeta] = useState(null); // {year, semester, section}
  const [timetable, setTimetable] = useState([]);
  const [debugInfo, setDebugInfo] = useState(null); // Store debug information

  const grid = useMemo(() => {
    const g = {};
    DAYS.forEach((d) => {
      g[d] = {};
      TIME_SLOTS.forEach((s) => (g[d][s.start] = null));
    });
    
    const normalizeTime = (t) => {
      if (!t) return null;
      if (typeof t === 'string') {
        // Handle both "09:00" and "09:00:00" formats
        const match = t.match(/^(\d{2}):(\d{2})/);
        return match ? `${match[1]}:${match[2]}` : null;
      }
      return null;
    };
    
    console.log("=== Building Grid from Timetable ===");
    console.log("Timetable entries count:", timetable.length);
    console.log("Available DAYS:", DAYS);
    console.log("Available TIME_SLOTS:", TIME_SLOTS.map(s => s.start));
    
    let processedCount = 0;
    let skippedCount = 0;
    const skippedEntries = [];
    
    timetable.forEach((entry, idx) => {
      const start = normalizeTime(entry.start_time);
      const day = entry.day;
      
      console.log(`Entry ${idx}:`, {
        day,
        rawTime: entry.start_time,
        normalizedTime: start,
        valid: (day && g[day] && start && start in g[day])
      });
      
      // Validate entry has required fields
      if (!day || !start) {
        console.warn(`Entry ${idx} has missing day or time:`, entry);
        skippedEntries.push({
          entry,
          reason: `missing day (${day}) or time (${start})`
        });
        skippedCount++;
        return;
      }
      
      // Validate day exists
      if (!g[day]) {
        console.warn(`Entry ${idx} has invalid day "${day}" (not in DAYS)`, entry);
        skippedEntries.push({
          entry,
          reason: `invalid day "${day}", expected one of: ${DAYS.join(', ')}`
        });
        skippedCount++;
        return;
      }
      
      // Validate time slot exists
      if (!(start in g[day])) {
        console.warn(`Entry ${idx} has invalid time slot "${start}" for day "${day}"`, entry);
        skippedEntries.push({
          entry,
          reason: `invalid time slot "${start}", expected one of: ${TIME_SLOTS.map(s => s.start).join(', ')}`
        });
        skippedCount++;
        return;
      }
      
      g[day][start] = entry;
      processedCount++;
    });
    
    console.log(`Grid built: ${processedCount} entries processed, ${skippedCount} skipped`);
    console.log("Final grid:", g);
    
    // Store debug info
    setDebugInfo({
      processedCount,
      skippedCount,
      totalEntries: timetable.length,
      skippedEntries
    });
    
    return g;
  }, [timetable]);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setErrorMsg("");

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
      if (userError || !user) {
        navigate("/");
        return;
      }

      // Find users row
      let userRow = null;
      let studentRow = null;
      try {
        const { data: uRow, error: uErr } = await supabase
          .from("users")
          .select("id")
          .eq("auth_id", user.id)
          .single();
        if (!uErr && uRow) userRow = uRow;

        if (userRow) {
          const { data: sRow, error: sErr } = await supabase
            .from("students")
            .select("year, semester, section")
            .eq("user_id", userRow.id)
            .single();
          if (!sErr && sRow) studentRow = sRow;
        }

        if (!studentRow) {
          const { data: sRowLegacy } = await supabase
            .from("students")
            .select("year, semester, section")
            .eq("id", user.id)
            .single();
          if (sRowLegacy) studentRow = sRowLegacy;
        }
      } catch (e) {
        console.error("Student lookup error:", e);
      }

      // Determine meta (use student profile if present, else latest generated or defaults)
      let meta = {
        year: studentRow?.year,
        semester: studentRow?.semester,
        section: studentRow?.section || "A",
      };

      if (!meta.year || !meta.semester) {
        console.warn("Student profile incomplete: attempting to use latest generated timetable class");
        try {
          const { data: latest, error: latestErr } = await supabase
            .from("timetable")
            .select("year, semester, section")
            .order("created_at", { ascending: false })
            .limit(1)
            .single();
          if (!latestErr && latest) {
            meta = {
              year: latest.year,
              semester: latest.semester,
              section: latest.section || "A",
            };
            console.log("Using latest generated class for student timetable:", meta);
          } else {
            meta.year = meta.year || 4;
            meta.semester = meta.semester || 8;
            meta.section = meta.section || "A";
            console.warn("No latest generated class found; using defaults", meta, latestErr);
          }
        } catch (e) {
          meta.year = meta.year || 4;
          meta.semester = meta.semester || 8;
          meta.section = meta.section || "A";
          console.warn("Error fetching latest generated class, using defaults", e.message);
        }
      }

      setStudentMeta(meta);

      // Normalize and validate query values
      const qYear = Number(meta.year);
      const qSemester = Number(meta.semester);
      const qSection = (meta.section || "A").toString();
      if (Number.isNaN(qYear) || Number.isNaN(qSemester)) {
        setErrorMsg("Invalid student year/semester data. Please update your profile.");
        setLoading(false);
        return;
      }

      // Fetch exact timetable rows from server endpoint (service role)
      try {
        const resp = await fetch(`/api/timetable?year=${qYear}&semester=${qSemester}&section=${encodeURIComponent(qSection)}`);
        const json = await resp.json();
        if (!resp.ok) {
          console.error("Server timetable fetch error:", json);
          setErrorMsg(`Failed to load timetable: ${json.error || 'server error'}`);
        } else {
          const ttData = json.data || [];
          console.log("=== Raw Timetable Data from Server ===");
          console.log("Total entries received:", ttData.length);
          ttData.slice(0, 5).forEach((entry, idx) => {
            console.log(`Sample entry ${idx}:`, entry);
          });
          
          const normalizeTime = (t) => {
            if (!t) return null;
            if (typeof t === 'string') {
              const match = t.match(/^(\d{2}):(\d{2})/);
              return match ? `${match[1]}:${match[2]}` : null;
            }
            return null;
          };
          
          const normalized = (ttData || []).map((r) => {
            const out = { ...r };
            out.start_time = normalizeTime(r.start_time);
            out.end_time = normalizeTime(r.end_time);
            if (Array.isArray(r.courses)) out.courses = r.courses[0] || null;
            if (Array.isArray(r.teachers)) out.teachers = r.teachers[0] || null;
            return out;
          });
          
          console.log("=== Normalized Timetable Data ===");
          console.log("Total normalized entries:", normalized.length);
          normalized.slice(0, 5).forEach((entry, idx) => {
            console.log(`Sample normalized entry ${idx}:`, {
              day: entry.day,
              start_time: entry.start_time,
              course: entry.courses?.name,
              teacher: entry.teachers?.name,
              room: entry.room
            });
          });
          
          // Group by day to verify all days have data
          const byDay = {};
          normalized.forEach(entry => {
            if (!byDay[entry.day]) byDay[entry.day] = [];
            byDay[entry.day].push(entry);
          });
          console.log("Entries by day:");
          Object.keys(byDay).forEach(day => {
            console.log(`  ${day}: ${byDay[day].length} entries`);
          });
          
          setTimetable(normalized);
        }
      } catch (e) {
        console.error("Fetch /api/timetable failed:", e);
        setErrorMsg(`Failed to load timetable: ${e.message}`);
      }

      setLoading(false);
    };

    load();

    // Subscribe to realtime changes on timetable so students see updates immediately
    const channel = supabase
      .channel("public:timetable")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "timetable" },
        (payload) => {
          console.log("Realtime timetable change:", payload);
          load();
        }
      )
      .subscribe();

    return () => {
      if (channel) supabase.removeChannel(channel);
    };
  }, [navigate]);

  return (
    <Box sx={{ p: 3 }}>
      <Button onClick={() => navigate("/student/dashboard")} sx={{ mb: 2 }}>
        ← Back
      </Button>

      <Typography variant="h4" mb={1}>
        My Timetable
      </Typography>

      {studentMeta && (
        <Typography variant="body2" color="text.secondary" mb={2}>
          Year {studentMeta.year}, Semester {studentMeta.semester}, Section {studentMeta.section}
        </Typography>
      )}

      {loading ? (
        <Box display="flex" justifyContent="center" p={4}>
          <CircularProgress />
        </Box>
      ) : errorMsg ? (
        <Alert severity="warning">{errorMsg}</Alert>
      ) : (
        <>
          <Paper sx={{ mt: 2 }}>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Time</TableCell>
                  {DAYS.map((d) => (
                    <TableCell key={d}>{d}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {TIME_SLOTS.map((slot) => (
                  <TableRow 
                    key={slot.start}
                    sx={{
                      bgcolor: slot.isBreak ? '#fff3e0' : 'inherit',
                    }}
                  >
                    <TableCell sx={{ fontWeight: slot.isBreak ? 700 : 400 }}>
                      {slot.start} - {slot.end}
                      {slot.isBreak && (
                        <Typography variant="caption" display="block" color="warning.main">
                          {slot.label}
                        </Typography>
                      )}
                    </TableCell>
                    {DAYS.map((day) => {
                      if (slot.isBreak) {
                        return (
                          <TableCell 
                            key={day} 
                            align="center"
                            sx={{ 
                              bgcolor: '#fff3e0',
                              fontStyle: 'italic',
                              color: 'text.secondary',
                            }}
                          >
                            {slot.label}
                          </TableCell>
                        );
                      }
                      
                      const entry = grid[day][slot.start];
                      return (
                        <TableCell key={day}>
                          {entry && (
                            <Box sx={{ p: 1, bgcolor: '#f9fbe7', borderRadius: 1 }}>
                              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <Box>
                                  <b>{entry.courses?.name || 'Course'}{' '}{entry.courses?.code ? `(${entry.courses.code})` : ''}</b>
                                  <br />
                                  <small>{entry.teachers?.name || 'Teacher'}</small>
                                </Box>
                                <Chip label={`P${TEACHING_SLOTS.findIndex(s => s.start === slot.start) + 1}`} size="small" />
                              </Box>
                              <br />
                              <small>{entry.room || 'Room'}</small>
                            </Box>
                          )}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))}
                
                {/* Saturday Row */}
                <TableRow sx={{ bgcolor: '#e3f2fd' }}>
                  <TableCell sx={{ fontWeight: 700 }}>
                    Saturday
                    <Typography variant="caption" display="block" color="info.main">
                      Holiday
                    </Typography>
                  </TableCell>
                  {DAYS.map((day) => (
                    <TableCell 
                      key={day} 
                      align="center"
                      sx={{ 
                        bgcolor: '#e3f2fd',
                        fontStyle: 'italic',
                        color: 'text.secondary',
                      }}
                    >
                      No Classes
                    </TableCell>
                  ))}
                </TableRow>
              </TableBody>
            </Table>
          </Paper>
          
          {/* Debug Info */}
          {debugInfo && (
            <Paper sx={{ mt: 3, p: 2, bgcolor: '#f5f5f5' }}>
              <Typography variant="h6" mb={1}>
                📊 Timetable Data Summary
              </Typography>
              <Typography variant="body2" mb={1}>
                ✓ Processed: <b>{debugInfo.processedCount}</b> entries | ⚠️ Skipped: <b>{debugInfo.skippedCount}</b> entries | 📦 Total: <b>{debugInfo.totalEntries}</b> entries
              </Typography>
              
              {debugInfo.skippedCount > 0 && (
                <>
                  <Alert severity="info" sx={{ mt: 2 }}>
                    <Typography variant="body2" mb={1}>
                      <b>Skipped Entries Details:</b>
                    </Typography>
                    {debugInfo.skippedEntries.map((item, idx) => (
                      <Box key={idx} sx={{ ml: 2, mb: 1, p: 1, bgcolor: '#fff', borderRadius: 1 }}>
                        <Typography variant="caption" display="block">
                          <b>Entry {idx}:</b> {item.reason}
                        </Typography>
                        <Typography variant="caption" display="block" sx={{ color: '#666' }}>
                          Day: {item.entry.day || 'null'} | Time: {item.entry.start_time || 'null'} | Course: {item.entry.courses?.name || 'none'}
                        </Typography>
                      </Box>
                    ))}
                  </Alert>
                </>
              )}
            </Paper>
          )}
        </>
      )}
    </Box>
  );
}

