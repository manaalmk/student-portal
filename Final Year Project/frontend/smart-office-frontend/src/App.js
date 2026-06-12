import React, { useState } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import theme from './theme';
import LoginPage from "./pages/LoginPage";
import SignupPage from "./pages/SignupPage";
import StudentDashboard from "./pages/StudentDashboard";
import TeacherDashboard from "./pages/TeacherDashboard";
import StudentProfile from "./pages/StudentProfile";
import TeacherProfile from "./pages/TeacherProfile";

// Student Pages
import StudentAttendance from "./pages/student/Attendance";
import Academic from "./pages/student/Academic";
import Results from "./pages/student/Results";
import StudyMaterial from "./pages/student/StudyMaterial";
import StudentTimetable from "./pages/student/Timetable";
import StudentAssignments from "./pages/student/StudentAssignments";
import StudentMessages from "./pages/student/StudentMessages";
import StudentEnrollments from "./pages/student/StudentEnrollments";

// Teacher Pages
import TimetableGenerator from "./pages/teacher/TimetableGenerator";
import TeacherAttendance from "./pages/teacher/Attendance";
import TeacherTimetable from "./pages/teacher/TeacherTimetable";
import AllTeachersTimetable from "./pages/teacher/AllTeachersTimetable";
import TeacherAssignments from "./pages/teacher/TeacherAssignments";
import TeacherStudentsList from "./pages/teacher/TeacherStudentsList";
import TeacherClasses from "./pages/teacher/TeacherClasses";
import TeacherMaterials from "./pages/teacher/TeacherMaterials";
import TeacherResults from "./pages/teacher/TeacherResults";
import TeacherMessages from "./pages/teacher/TeacherMessages";
import TeacherAIAssistant from "./pages/teacher/TeacherAIAssistant";
import TeacherReports from "./pages/teacher/TeacherReports";
import TeacherAllAttendance from "./pages/teacher/TeacherAllAttendance";
import TeacherMyAttendance from "./pages/teacher/TeacherMyAttendance";
import CourseManagement from "./pages/teacher/CourseManagement";
import CourseTeacherAssignment from "./pages/teacher/CourseTeacherAssignment";

function App() {
  const [showSignup, setShowSignup] = useState(false);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Router>
        <Routes>
          {/* Login / Signup toggle */}
          <Route
            path="/"
            element={
              showSignup ? (
                <SignupPage onSwitchToLogin={() => setShowSignup(false)} />
              ) : (
                <LoginPage onSwitchToSignup={() => setShowSignup(true)} />
              )
            }
          />

        {/* Dashboard redirect */}
        <Route path="/student" element={<Navigate to="/student/dashboard" replace />} />

        {/* Student Dashboard and profile routes */}
        <Route path="/student/dashboard" element={<StudentDashboard />} />
        <Route path="/student/profile" element={<StudentProfile />} />
        <Route path="/student/attendance" element={<StudentAttendance />} />
        <Route path="/student/academic" element={<Academic />} />
        <Route path="/student/assignments" element={<StudentAssignments />} />
        <Route path="/student/timetable" element={<StudentTimetable />} />
        <Route path="/student/results" element={<Results />} />
        <Route path="/student/study-material" element={<StudyMaterial />} />
        <Route path="/student/messages" element={<StudentMessages />} />
        <Route path="/student/enrollments" element={<StudentEnrollments />} />
        <Route path="/student/pre-exam" element={<Academic />} />
        <Route path="/student/during-exam" element={<Academic />} />
        <Route path="/student/documents" element={<StudyMaterial />} />
        <Route path="/student/uploads" element={<StudyMaterial />} />
        <Route path="/student/registration" element={<Academic />} />

        {/* Teacher Dashboard and profile routes */}
        <Route path="/teacher" element={<TeacherDashboard />} />
        <Route path="/teacher/profile" element={<TeacherProfile />} />
        <Route path="/teacher/timetable" element={<TeacherTimetable />} />
        <Route path="/teacher/all-timetable" element={<AllTeachersTimetable />} />
        <Route path="/teacher/students" element={<TeacherStudentsList />} />
        <Route path="/teacher/timetable-generator" element={<TimetableGenerator />} />
        <Route path="/teacher/attendance" element={<TeacherAttendance />} />
        <Route path="/teacher/classes" element={<TeacherClasses />} />
        <Route path="/teacher/results" element={<TeacherResults />} />
        <Route path="/teacher/assignments" element={<TeacherAssignments />} />
        <Route path="/teacher/materials" element={<TeacherMaterials />} />
        <Route path="/teacher/messages" element={<TeacherMessages />} />
        <Route path="/teacher/ai-assistant" element={<TeacherAIAssistant />} />
        <Route path="/teacher/reports" element={<TeacherReports />} />
        <Route path="/teacher/all-attendance" element={<TeacherAllAttendance />} />
        <Route path="/teacher/my-attendance" element={<TeacherMyAttendance />} />
        <Route path="/teacher/courses" element={<CourseManagement />} />
        <Route path="/teacher/course-assignments" element={<CourseTeacherAssignment />} />
      </Routes>
    </Router>
    </ThemeProvider>
  );
}

export default App;
