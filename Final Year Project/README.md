# Smart AI Campus Partner

A comprehensive college management system with AI-powered features for students and teachers.

## 🎯 Features

### Student Features
- ✅ **Authentication**: Secure login/signup with role-based access
- ✅ **Dashboard**: Clean and intuitive student dashboard
- ✅ **Academic**: View enrolled courses and syllabus
- ✅ **Attendance**: Track attendance with statistics and shortage alerts
- ✅ **Results**: View semester results and CGPA calculation
- ✅ **Study Materials**: Access course materials uploaded by teachers
- ✅ **Profile**: Edit personal information and academic details
- ✅ **Notifications**: Real-time notification system with unread badges
- ✅ **AI Help Chatbot**: Get instant help with academic queries

### Teacher Features
- ✅ **Authentication**: Secure login with teacher role
- ✅ **Dashboard**: Teacher-specific dashboard
- ✅ **Smart Timetable Generator**: AI-powered timetable generation with conflict resolution
- ✅ **Timetable Upload**: Import existing timetables via CSV
- ✅ **Timetable Filtering**: Filter by Year, Semester, and Section
- ✅ **Timetable Export**: Export timetables to CSV format
- ✅ **Attendance Management**: Mark student attendance (manual + future AI face recognition)
- ✅ **Profile**: Manage professional and personal information
- ✅ **Notifications**: Real-time notification system
- ✅ **AI Help Assistant**: Context-aware AI assistant for teachers

### AI Features
- ✅ **Help Chatbot**: OpenAI-powered assistant for both students and teachers
- ✅ **Context-Aware**: Chatbot knows user role, attendance, courses, and profile
- 🚀 **Face Recognition** (Coming Soon): Automated attendance using CCTV

### New Features (Latest Update)
- ✅ **Notification System**: Real-time notifications with Supabase Realtime
  - Unread badge counter
  - Mark as read functionality
  - Color-coded by type (info, success, warning, error)
  - "Mark All as Read" option
- ✅ **Enhanced Timetable Management**:
  - Upload timetables from CSV files
  - Filter timetables by Year, Semester, Section
  - Export timetables to CSV
  - Visual grid display with teacher and course info
- ✅ **Working Help Chat**: AI assistant now fully functional for all users

## 🛠️ Tech Stack

### Frontend
- React 19
- Material-UI (MUI)
- React Router v7
- Supabase Client

### Backend
- Node.js with Express
- OpenAI API (GPT-3.5-turbo)
- Supabase (PostgreSQL)

### Database
- Supabase (PostgreSQL with Row Level Security)

## 📦 Installation

### Prerequisites
- Node.js (v16 or higher)
- npm or yarn
- Supabase account

### Step 1: Set Up Supabase Database

1. Go to your Supabase project
2. Open SQL Editor and run the `database_schema.sql` file to create all tables
3. Verify all tables are created successfully

### Step 2: Install Backend Dependencies
```bash
cd backend
npm install
```

### Step 3: Start the Backend Server
```bash
node server.js
```
The backend will run on `http://localhost:5000`

### Step 4: Install Frontend Dependencies
```bash
cd frontend/smart-office-frontend
npm install
```

### Step 5: Start the Frontend
```bash
npm start
```
The frontend will run on `http://localhost:3000`

## 📚 Documentation

- **[QUICKSTART.md](QUICKSTART.md)** - Get started in 5 minutes
- **[SETUP_INSTRUCTIONS.md](SETUP_INSTRUCTIONS.md)** - Detailed setup and testing guide
- **[sample_timetable.csv](sample_timetable.csv)** - Sample CSV file for timetable upload

## 🚀 Quick Start

### Creating Test Accounts

**Student Account:**
1. Click "Create Account"
2. Select "Student" role
3. Fill in details (Name, Email, Roll No, Year, Semester, Section)
4. Sign up and confirm email

**Teacher Account:**
1. Click "Create Account"
2. Select "Teacher" role
3. Fill in details (Name, Email, Specialization)
4. Sign up and confirm email

### Using Key Features

**Smart Timetable Generator:**
1. Login as teacher
2. Navigate to "Timetable" → "Generate New Timetable"
3. Select year, semester, section, and courses
4. Click "Generate" - system automatically creates conflict-free schedule

**Mark Attendance:**
1. Login as teacher
2. Navigate to "Attendance"
3. Select course and date
4. Mark students as Present/Absent/Late
5. Save attendance

**View Attendance (Student):**
1. Login as student
2. Click "Attendance" from dashboard
3. View statistics and detailed records

## 🐛 Troubleshooting

- **Backend errors**: Check `.env` file in backend folder
- **Database errors**: Run `database_schema.sql` in Supabase
- **OpenAI errors**: Verify API key in `backend/.env`
- **Login issues**: Check Supabase authentication settings

## 📝 Notes

- Run SQL schema before first use (including notifications table)
- Help Chatbot requires valid OpenAI API key
- Face recognition is planned for future release
- Keep API keys secure
- For notifications, run the SQL setup in QUICKSTART.md

## ✅ Latest Updates (January 2026)

### Completed Features:
1. **Notifications System**
   - Full notification panel with real-time updates
   - Badge showing unread count
   - Mark as read and mark all as read
   - Color-coded notifications

2. **Enhanced Timetable Generator**
   - CSV upload functionality
   - Year/Semester/Section filters
   - CSV export feature
   - Improved UI with better controls

3. **Help Chat Fixes**
   - Verified backend connectivity
   - Improved error handling
   - Better user experience

### How to Use New Features:

**Notifications:**
1. Click bell icon (🔔) in bottom navigation
2. View all notifications in sliding panel
3. Click notification to mark as read
4. Use "Mark All as Read" for bulk action

**Timetable Upload:**
1. Login as teacher
2. Go to Timetable Management
3. Click "Upload Timetable" button
4. Select CSV file (see sample_timetable.csv for format)
5. Click "Upload" in dialog

**Timetable Filters:**
1. Use dropdowns above timetable grid
2. Select Year (1-4), Semester (1-8), Section (A-D)
3. Grid updates automatically

**Export Timetable:**
1. View any timetable
2. Click "Export to CSV" button
3. File downloads automatically

## 🎯 Project Status

**Status**: ✅ COMPLETED

All requested features have been implemented:
- ✅ Timetable upload functionality
- ✅ Timetable saved and filterable
- ✅ Help chat working
- ✅ Notifications icon functional
- ✅ At least one notification system working (all features working!)

---

**Made with ❤️ for NMAM Institute of Technology**
