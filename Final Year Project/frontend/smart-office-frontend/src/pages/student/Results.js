import React, { useState, useEffect, useCallback } from "react";
import {
  Box,
  Typography,
  Paper,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Card,
  CardContent,
  CircularProgress,
  Chip,
} from "@mui/material";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../supabaseClient";

const Results = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [results, setResults] = useState([]);
  const [cgpa, setCgpa] = useState(0);

  const calculateCGPA = useCallback((resultsData) => {
    const gradePoints = {
      'S': 10, 'A+': 9, 'A': 8, 'B+': 7, 'B': 6, 'C': 5, 'P': 4, 'F': 0
    };

    let totalPoints = 0;
    let totalCredits = 0;

    resultsData.forEach(result => {
      const points = gradePoints[result.grade] || 0;
      const credits = result.courses?.credits || 3;
      totalPoints += points * credits;
      totalCredits += credits;
    });

    const calculatedCGPA = totalCredits > 0 ? (totalPoints / totalCredits).toFixed(2) : 0;
    setCgpa(calculatedCGPA);
  }, []);

  const fetchResults = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate("/");
        return;
      }

      console.log("Fetching results for auth user:", user.id);

      // Simple approach: Query results directly, let RLS policy filter
      const { data: resultsData, error: resultsError } = await supabase
        .from("results")
        .select(`
          *,
          courses (
            name,
            code,
            credits
          )
        `)
        .order("semester", { ascending: false });

      if (resultsError) {
        console.error("Error fetching results - RLS might be blocking:", resultsError);
        console.error("Error details:", resultsError.message, resultsError.code);
      } else if (resultsData) {
        console.log("Fetched results via RLS policy:", resultsData.length);
        setResults(resultsData);
        calculateCGPA(resultsData);
      } else {
        console.log("No results returned");
        setResults([]);
      }

      setLoading(false);
    } catch (error) {
      console.error("Error in fetchResults:", error);
      setLoading(false);
    }
  }, [navigate, calculateCGPA]);

  useEffect(() => {
    fetchResults();
  }, [fetchResults]);

  const getGradeColor = (grade) => {
    const colorMap = {
      'S': 'success',
      'A+': 'success',
      'A': 'primary',
      'B+': 'info',
      'B': 'info',
      'C': 'warning',
      'P': 'warning',
      'F': 'error',
    };
    return colorMap[grade] || 'default';
  };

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

      <Typography variant="h4" fontWeight="bold" mb={3}>
        My Results
      </Typography>

      {/* CGPA Card */}
      <Card sx={{ mb: 3, bgcolor: "primary.main", color: "white" }}>
        <CardContent>
          <Typography variant="h6">Cumulative Grade Point Average (CGPA)</Typography>
          <Typography variant="h2" fontWeight="bold">
            {cgpa}
          </Typography>
          <Typography variant="body2">Out of 10.0</Typography>
        </CardContent>
      </Card>

      {/* Results Table */}
      {results.length === 0 ? (
        <Paper sx={{ p: 4, textAlign: "center" }}>
          <Typography variant="h6" color="textSecondary">
            No results available yet.
          </Typography>
        </Paper>
      ) : (
        <Paper>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow sx={{ bgcolor: "#f5f5f5" }}>
                  <TableCell><strong>Semester</strong></TableCell>
                  <TableCell><strong>Course Code</strong></TableCell>
                  <TableCell><strong>Course Name</strong></TableCell>
                  <TableCell><strong>Credits</strong></TableCell>
                  <TableCell><strong>Internal</strong></TableCell>
                  <TableCell><strong>External</strong></TableCell>
                  <TableCell><strong>Total</strong></TableCell>
                  <TableCell><strong>Grade</strong></TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {results.map((result) => (
                  <TableRow key={result.id}>
                    <TableCell>{result.semester}</TableCell>
                    <TableCell>{result.courses?.code || "N/A"}</TableCell>
                    <TableCell>{result.courses?.name || "N/A"}</TableCell>
                    <TableCell>{result.courses?.credits || 3}</TableCell>
                    <TableCell>{result.internal_marks || "-"}</TableCell>
                    <TableCell>{result.external_marks || "-"}</TableCell>
                    <TableCell><strong>{result.total_marks || "-"}</strong></TableCell>
                    <TableCell>
                      <Chip
                        label={result.grade}
                        color={getGradeColor(result.grade)}
                        size="small"
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}
    </Box>
  );
};

export default Results;
