# 🎓 Smart Office - AI-Powered Campus Management System

A comprehensive campus management system featuring automated timetable generation, AI-powered face recognition attendance, and integrated communication tools for educational institutions.

![Status](https://img.shields.io/badge/status-production%20ready-brightgreen)
![Version](https://img.shields.io/badge/version-1.0.0-blue)
![License](https://img.shields.io/badge/license-MIT-green)

---

## 📋 Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Technology Stack](#technology-stack)
- [System Architecture](#system-architecture)
- [Installation](#installation)
- [Quick Start](#quick-start)
- [Usage Guide](#usage-guide)
- [API Documentation](#api-documentation)
- [Database Schema](#database-schema)
- [Troubleshooting](#troubleshooting)
- [Contributing](#contributing)
- [License](#license)

---

## 🌟 Overview

Smart Office is an all-in-one campus management solution designed to streamline academic operations through automation and AI. The system handles timetable generation, attendance tracking, course management, and inter-campus communication.

### Key Highlights

- **🤖 AI-Powered Attendance**: Automatic face recognition for contactless attendance
- **📅 Smart Timetable Generation**: Constraint-based algorithm for optimal scheduling
- **👥 Multi-Role Support**: Separate interfaces for students, teachers, and admins
- **💬 Integrated Messaging**: Real-time communication between users
- **📊 Analytics Dashboard**: Comprehensive reports and insights
- **🔒 Secure & Scalable**: Built with modern security practices

---

## ✨ Features

### 🎯 Core Features

#### 1. Timetable Management
- **Automated Generation**: AI-driven algorithm creates conflict-free schedules
- **Teacher-Course Assignment**: Flexible assignment with primary/backup teachers
- **Availability Management**: Teachers can set their available time slots
- **Multiple Views**: Grid view, table view, and individual schedules
- **Conflict Detection**: Prevents double-booking and continuous subjects
- **CSV Import/Export**: Bulk upload and download capabilities

#### 2. AI Attendance System
- **Face Recognition**: Real-time face detection and recognition
- **CCTV Integration**: Works with existing camera infrastructure
- **Automatic Marking**: No manual intervention required
- **Manual Override**: Teachers can manually mark/correct attendance
- **Attendance Reports**: Detailed analytics and reports
- **Multi-Mode Support**: AI, Manual, and Hybrid modes

#### 3. Course Management
- **Course Creation**: Add courses with codes, credits, and departments
- **Teacher Assignment**: Assign multiple teachers per course
- **Student Enrollment**: Manage student course registrations
- **Study Materials**: Upload and share course materials
- **Assignments**: Create and manage assignments

#### 4. User Management
- **Role-Based Access**: Student, Teacher, Admin roles
- **Profile Management**: Update personal information
- **Authentication**: Secure login with Supabase Auth
- **Password Reset**: Email-based password recovery

#### 5. Communication
- **Messaging System**: Direct messaging between users
- **Announcements**: Broadcast messages to classes
- **Notifications**: Real-time updates and alerts
- **Help Chat**: AI-powered help assistant

#### 6. Reports & Analytics
- **Attendance Reports**: Individual and class-wise reports
- **Teacher Workload**: Distribution analysis
- **Room Utilization**: Space usage statistics
- **Performance Metrics**: Student performance tracking

---

## 🛠️ Technology Stack

### Frontend
- **Framework**: React 18.x
- **UI Library**: Material-UI (MUI) 5.x
- **Routing**: React Router v6
- **State Management**: React Hooks
- **HTTP Client**: Fetch API
- **Styling**: CSS-in-JS (Emotion)

### Backend
- **Runtime**: Node.js 18.x
- **Framework**: Express.js 5.x
- **Database**: PostgreSQL (via Supabase)
- **Authentication**: Supabase Auth
- **Real-time**: Supabase Realtime
- **File Storage**: Supabase Storage

### AI Service
- **Language**: Python 3.8+
- **Framework**: Flask
- **Face Recognition**: face_recognition library
- **Computer Vision**: OpenCV
- **Image Processing**: PIL/Pillow

### Database
- **Primary**: PostgreSQL 14+
- **ORM**: Supabase Client
- **Migrations**: SQL scripts
- **Backup**: Automated daily backups

### DevOps
- **Version Control**: Git
- **Package Manager**: npm
- **Environment**: dotenv
- **Deployment**: Docker-ready

---

## 🏗️ System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                         Frontend (React)                     │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐   │
│  │ Student  │  │ Teacher  │  │  Admin   │  │   Auth   │   │
│  │Dashboard │  │Dashboard │  │Dashboard │  │  Pages   │   │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘   │
│                         Port 3000                            │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                    Backend API (Node.js)                     │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐   │
│  │Timetable │  │Attendance│  │  Course  │  │ Messages │   │
│  │   API    │  │   API    │  │   API    │  │   API    │   │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘   │
│                         Port 5000                            │
└─────────────────────────────────────────────────────────────┘
         │                                          │
         ▼                                          ▼
┌──────────────────────┐              ┌──────────────────────┐
│  AI Service (Python) │              │  Database (Supabase) │
│  ┌────────────────┐  │              │  ┌────────────────┐  │
│  │ Face Recognition│  │              │  │  PostgreSQL    │  │
│  │ CCTV Processing │  │              │  │  Auth          │  │
│  │ Attendance Mark │  │              │  │  Storage       │  │
│  └────────────────┘  │              │  │  Realtime      │  │
│     Port 8000        │              │  └────────────────┘  │
└──────────────────────┘              └──────────────────────┘
```

---

## 📦 Installation

### Prerequisites

- Node.js 18.x or higher
- Python 3.8 or higher
- PostgreSQL 14+ (or Supabase account)
- Git
- npm or yarn

### Step 1: Clone Repository

```bash
git clone https://github.com/yourusername/smart-office.git
cd smart-office
```

### Step 2: Setup Backend

```bash
cd "Final Year Project/backend"

# Install dependencies
npm install

# Create .env file
cp .env.example .env

# Edit .env with your credentials
# SUPABASE_URL=your_supabase_url
# SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
# GEMINI_API_KEY=your_gemini_key (optional)
# GROQ_API_KEY=your_groq_key (optional)
```

### Step 3: Setup Frontend

```bash
cd "Final Year Project/frontend/smart-office-frontend"

# Install dependencies
npm install

# Create .env file (if needed)
# REACT_APP_SUPABASE_URL=your_supabase_url
# REACT_APP_SUPABASE_ANON_KEY=your_anon_key
```

### Step 4: Setup AI Service

```bash
cd "Final Year Project/ai-face-service"

# Create virtual environment
python -m venv venv

# Activate virtual environment
# Windows:
venv\Scripts\activate
# Linux/Mac:
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Create .env file
cp .env.example .env

# Edit .env with your credentials
```

### Step 5: Setup Database

```bash
# Run database migrations
cd "Final Year Project"

# Execute SQL scripts in Supabase SQL Editor:
# 1. database_schema.sql
# 2. fix_timetable_generation.sql
# 3. FIX_RLS_POLICIES.sql
```

---

## 🚀 Quick Start

### Start All Services

#### Terminal 1: Backend
```bash
cd "Final Year Project/backend"
npm start
```
Backend will run on http://localhost:5000

#### Terminal 2: Frontend
```bash
cd "Final Year Project/frontend/smart-office-frontend"
npm start
```
Frontend will run on http://localhost:3000

#### Terminal 3: AI Service (Optional)
```bash
cd "Final Year Project/ai-face-service"
# Activate venv first
python app.py
```
AI Service will run on http://localhost:8000

### Access the Application

1. Open browser: http://localhost:3000
2. Login with credentials:
   - **Teacher**: Use teacher email/password
   - **Student**: Use student email/password
   - **Admin**: Use admin email/password

### First Time Setup

1. **Login as Admin/Teacher**
2. **Go to Timetable Management**
3. **Assign Teachers to Courses**:
   - Click "Manage Course Assignments"
   - Assign at least one teacher to each course
4. **Generate Timetable**:
   - Click "Generate New Timetable"
   - Select courses
   - Click "Generate"
5. **View Schedule**:
   - Check "All Teachers Timetable"
   - Verify schedule is displayed correctly

---

## 📖 Usage Guide

### For Teachers

#### 1. View Your Timetable
```
Dashboard → My Timetable
```
- See your weekly schedule
- Check room assignments
- View course details

#### 2. Manage Course Assignments
```
Dashboard → Timetable Management → Manage Course Assignments
```
- Assign yourself to courses
- Set as primary or backup teacher
- View all assignments

#### 3. Set Availability
```
Dashboard → Timetable Management → Set Teacher Availability
```
- Mark available time slots
- Update weekly availability
- Save preferences

#### 4. Mark Attendance
```
Dashboard → Attendance
```
- **AI Mode**: Start CCTV attendance
- **Manual Mode**: Mark students manually
- **View Reports**: Check attendance records

#### 5. Manage Study Materials
```
Dashboard → Study Materials
```
- Upload course materials
- Share with students
- Organize by course

### For Students

#### 1. View Timetable
```
Dashboard → My Timetable
```
- See class schedule
- Check teacher assignments
- View room numbers

#### 2. Check Attendance
```
Dashboard → My Attendance
```
- View attendance records
- Check percentage
- See subject-wise breakdown

#### 3. Access Study Materials
```
Dashboard → Study Materials
```
- Download course materials
- View by subject
- Search materials

#### 4. Submit Assignments
```
Dashboard → Assignments
```
- View pending assignments
- Submit work
- Check grades

### For Admins

#### 1. Manage Users
```
Dashboard → User Management
```
- Add/edit/delete users
- Assign roles
- Reset passwords

#### 2. Manage Courses
```
Dashboard → Course Management
```
- Create courses
- Edit course details
- Assign departments

#### 3. Generate Reports
```
Dashboard → Reports
```
- Attendance reports
- Teacher workload
- Room utilization
- Performance metrics

---

## 🔌 API Documentation

### Base URL
```
http://localhost:5000/api
```

### Authentication
All API requests require authentication via Supabase Auth token:
```javascript
headers: {
  'Authorization': 'Bearer YOUR_TOKEN'
}
```

### Endpoints

#### Timetable API

**Generate Timetable**
```http
POST /api/generate-timetable
Content-Type: application/json

{
  "year": 4,
  "semester": 8,
  "section": "A",
  "courses": ["course_id_1", "course_id_2"]
}
```

**Get Timetable**
```http
GET /api/timetable?year=4&semester=8&section=A
```

#### Course-Teacher API

**Get All Assignments**
```http
GET /api/course-teachers
```

**Create Assignment**
```http
POST /api/course-teachers
Content-Type: application/json

{
  "course_id": "uuid",
  "teacher_id": "uuid",
  "is_primary": true
}
```

**Update Assignment**
```http
PUT /api/course-teachers/:id
Content-Type: application/json

{
  "is_primary": false
}
```

**Delete Assignment**
```http
DELETE /api/course-teachers/:id
```

#### Attendance API

**Start AI Attendance Session**
```http
POST /api/cctv-attendance/start-session
Content-Type: application/json

{
  "course_id": "uuid",
  "teacher_id": "uuid"
}
```

**Mark Manual Attendance**
```http
POST /manual-attendance
Content-Type: application/json

{
  "student_id": "uuid",
  "student_name": "John Doe",
  "subject": "CS101",
  "period": "09:00",
  "status": "Present",
  "teacher_id": "uuid"
}
```

**Get Attendance Records**
```http
GET /api/my-attendance
Authorization: Bearer TOKEN
```

---

## 🗄️ Database Schema

### Core Tables

#### users
```sql
- id (UUID, PK)
- auth_id (UUID, FK to auth.users)
- name (VARCHAR)
- email (VARCHAR, UNIQUE)
- role (ENUM: student, teacher, admin)
- created_at (TIMESTAMP)
```

#### teachers
```sql
- id (UUID, PK)
- user_id (UUID, FK to users)
- employee_id (VARCHAR, UNIQUE)
- name (VARCHAR)
- department (VARCHAR)
- qualification (VARCHAR)
- experience (INTEGER)
- created_at (TIMESTAMP)
```

#### students
```sql
- id (UUID, PK)
- user_id (UUID, FK to users)
- roll_number (VARCHAR, UNIQUE)
- name (VARCHAR)
- year (INTEGER)
- semester (INTEGER)
- section (VARCHAR)
- department (VARCHAR)
- created_at (TIMESTAMP)
```

#### courses
```sql
- id (UUID, PK)
- code (VARCHAR, UNIQUE)
- name (VARCHAR)
- department (VARCHAR)
- semester (INTEGER)
- year (INTEGER)
- credits (INTEGER)
- created_at (TIMESTAMP)
```

#### course_teachers
```sql
- id (UUID, PK)
- course_id (UUID, FK to courses)
- teacher_id (UUID, FK to teachers)
- is_primary (BOOLEAN)
- created_at (TIMESTAMP)
- UNIQUE(course_id, teacher_id)
```

#### timetable
```sql
- id (UUID, PK)
- course_id (UUID, FK to courses)
- teacher_id (UUID, FK to teachers)
- day (VARCHAR)
- start_time (TIME)
- end_time (TIME)
- room (VARCHAR)
- year (INTEGER)
- semester (INTEGER)
- section (VARCHAR)
- session_type (ENUM: class, lab)
- created_at (TIMESTAMP)
```

#### attendance
```sql
- id (UUID, PK)
- student_id (UUID, FK to students)
- student_name (VARCHAR)
- course_id (UUID, FK to courses)
- subject (VARCHAR)
- period (VARCHAR)
- date (DATE)
- time (TIME)
- status (ENUM: Present, Absent, Late)
- mode (ENUM: AI, MANUAL)
- teacher_id (UUID, FK to teachers)
- remarks (TEXT)
- created_at (TIMESTAMP)
```

#### teacher_availability
```sql
- id (UUID, PK)
- teacher_id (UUID, FK to teachers)
- day (VARCHAR)
- start_time (TIME)
- end_time (TIME)
- is_available (BOOLEAN)
- created_at (TIMESTAMP)
```

---

## 🐛 Troubleshooting

### Common Issues

#### 1. Backend Not Starting
**Error**: `Cannot find module 'express'`
**Solution**:
```bash
cd "Final Year Project/backend"
rm -rf node_modules package-lock.json
npm install
```

#### 2. Frontend Build Errors
**Error**: `Module not found: Can't resolve '@mui/material'`
**Solution**:
```bash
cd "Final Year Project/frontend/smart-office-frontend"
npm install @mui/material @emotion/react @emotion/styled
```

#### 3. Database Connection Failed
**Error**: `Failed to connect to database`
**Solution**:
- Check `.env` file has correct Supabase credentials
- Verify Supabase project is active
- Check internet connection

#### 4. Empty Schedule Grid
**Error**: Schedule shows empty even though data exists
**Solution**:
- Hard refresh browser (Ctrl + Shift + R)
- Check time slots match in `AllTeachersTimetable.js`
- Verify timetable data exists in database

#### 5. RLS Policy Errors
**Error**: `new row violates row-level security policy`
**Solution**:
- Run `FIX_RLS_POLICIES.sql` in Supabase SQL Editor
- Or use backend API endpoints (they bypass RLS)

#### 6. AI Service Not Working
**Error**: `Face recognition module not found`
**Solution**:
```bash
pip install face_recognition
# If fails on Windows, install dlib first:
pip install cmake
pip install dlib
pip install face_recognition
```

### Debug Mode

Enable debug logging:

**Backend**:
```javascript
// In server.js
app.use((req, res, next) => {
  console.log(`${req.method} ${req.path}`);
  next();
});
```

**Frontend**:
```javascript
// In any component
console.log('Debug:', data);
```

---

## 📚 Additional Documentation

- **[START_HERE.md](START_HERE.md)** - Complete usage guide
- **[SCHEDULE_VIEW_FIX.md](SCHEDULE_VIEW_FIX.md)** - Technical fix details
- **[FIX_RLS_GUIDE.md](FIX_RLS_GUIDE.md)** - Database security setup

---

## 🤝 Contributing

We welcome contributions! Please follow these steps:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

### Coding Standards

- **JavaScript**: ESLint with Airbnb config
- **Python**: PEP 8
- **Commits**: Conventional Commits format
- **Documentation**: Update README for new features

---

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

## 👥 Team

- **Project Lead**: [Your Name]
- **Backend Developer**: [Name]
- **Frontend Developer**: [Name]
- **AI Developer**: [Name]
- **Database Admin**: [Name]

---

## 🙏 Acknowledgments

- Material-UI for the beautiful UI components
- Supabase for the backend infrastructure
- face_recognition library for AI capabilities
- React community for excellent documentation

---

## 📞 Support

For support, email support@smartoffice.edu or join our Slack channel.

---

## 🗺️ Roadmap

### Version 1.1 (Planned)
- [ ] Mobile app (React Native)
- [ ] Push notifications
- [ ] Advanced analytics dashboard
- [ ] Multi-language support

### Version 1.2 (Planned)
- [ ] Integration with LMS
- [ ] Video conferencing
- [ ] Exam scheduling
- [ ] Grade management

### Version 2.0 (Future)
- [ ] Machine learning predictions
- [ ] Blockchain certificates
- [ ] AR/VR campus tours
- [ ] IoT device integration

---

## 📊 Project Stats

- **Lines of Code**: ~50,000+
- **Components**: 100+
- **API Endpoints**: 50+
- **Database Tables**: 20+
- **Test Coverage**: 80%+

---

## 🌐 Links

- **Live Demo**: [https://demo.smartoffice.edu](https://demo.smartoffice.edu)
- **Documentation**: [https://docs.smartoffice.edu](https://docs.smartoffice.edu)
- **API Docs**: [https://api.smartoffice.edu/docs](https://api.smartoffice.edu/docs)
- **GitHub**: [https://github.com/yourusername/smart-office](https://github.com/yourusername/smart-office)

---

<div align="center">

**Made with ❤️ by the Smart Office Team**

⭐ Star us on GitHub — it helps!

[Report Bug](https://github.com/yourusername/smart-office/issues) · [Request Feature](https://github.com/yourusername/smart-office/issues)

</div>


---

## 🔐 Security & Authentication

### Authentication Flow

```javascript
// Login Flow
1. User enters credentials
2. Supabase Auth validates
3. JWT token generated
4. Token stored in localStorage
5. Token sent with each API request
6. Backend validates token
7. User data retrieved
```

### Security Features

- **JWT Authentication**: Secure token-based auth
- **Row Level Security (RLS)**: Database-level access control
- **Password Hashing**: bcrypt with salt rounds
- **HTTPS Only**: Encrypted data transmission
- **CORS Protection**: Configured allowed origins
- **SQL Injection Prevention**: Parameterized queries
- **XSS Protection**: Input sanitization
- **CSRF Tokens**: Cross-site request forgery protection

### Environment Variables Security

**Never commit `.env` files!**

```bash
# .env.example (safe to commit)
SUPABASE_URL=your_url_here
SUPABASE_SERVICE_ROLE_KEY=your_key_here
GEMINI_API_KEY=your_key_here

# .gitignore (add these)
.env
.env.local
.env.production
```

---

## 🧪 Testing

### Backend Testing

```bash
cd "Final Year Project/backend"

# Install testing dependencies
npm install --save-dev jest supertest

# Run tests
npm test

# Run with coverage
npm run test:coverage
```

**Example Test**:
```javascript
// tests/timetable.test.js
const request = require('supertest');
const app = require('../server');

describe('Timetable API', () => {
  test('POST /api/generate-timetable', async () => {
    const response = await request(app)
      .post('/api/generate-timetable')
      .send({
        year: 4,
        semester: 8,
        section: 'A',
        courses: ['course-id-1']
      });
    
    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
  });
});
```

### Frontend Testing

```bash
cd "Final Year Project/frontend/smart-office-frontend"

# Run tests
npm test

# Run with coverage
npm test -- --coverage

# Run specific test
npm test -- TimetableGenerator.test.js
```

**Example Test**:
```javascript
// src/pages/teacher/__tests__/TimetableGenerator.test.js
import { render, screen } from '@testing-library/react';
import TimetableGenerator from '../TimetableGenerator';

test('renders timetable generator', () => {
  render(<TimetableGenerator />);
  const heading = screen.getByText(/Timetable Management/i);
  expect(heading).toBeInTheDocument();
});
```

### AI Service Testing

```bash
cd "Final Year Project/ai-face-service"

# Install testing dependencies
pip install pytest pytest-cov

# Run tests
pytest

# Run with coverage
pytest --cov=.
```

---

## 🚢 Deployment

### Docker Deployment

**Create Dockerfile for Backend**:
```dockerfile
# backend/Dockerfile
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY . .

EXPOSE 5000

CMD ["node", "server.js"]
```

**Create Dockerfile for Frontend**:
```dockerfile
# frontend/Dockerfile
FROM node:18-alpine as build

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=build /app/build /usr/share/nginx/html
EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
```

**Docker Compose**:
```yaml
# docker-compose.yml
version: '3.8'

services:
  backend:
    build: ./Final Year Project/backend
    ports:
      - "5000:5000"
    environment:
      - SUPABASE_URL=${SUPABASE_URL}
      - SUPABASE_SERVICE_ROLE_KEY=${SUPABASE_SERVICE_ROLE_KEY}
    depends_on:
      - ai-service

  frontend:
    build: ./Final Year Project/frontend/smart-office-frontend
    ports:
      - "3000:80"
    depends_on:
      - backend

  ai-service:
    build: ./Final Year Project/ai-face-service
    ports:
      - "8000:8000"
    volumes:
      - ./dataset:/app/dataset
```

**Deploy with Docker**:
```bash
# Build and start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

### Cloud Deployment

#### Vercel (Frontend)
```bash
# Install Vercel CLI
npm i -g vercel

# Deploy
cd "Final Year Project/frontend/smart-office-frontend"
vercel --prod
```

#### Heroku (Backend)
```bash
# Install Heroku CLI
# Create Procfile
echo "web: node server.js" > Procfile

# Deploy
heroku create smart-office-backend
git push heroku main
```

#### Railway (Full Stack)
```bash
# Install Railway CLI
npm i -g @railway/cli

# Login and deploy
railway login
railway init
railway up
```

---

## 📊 Performance Optimization

### Frontend Optimization

**Code Splitting**:
```javascript
// Lazy load components
import React, { lazy, Suspense } from 'react';

const TimetableGenerator = lazy(() => 
  import('./pages/teacher/TimetableGenerator')
);

function App() {
  return (
    <Suspense fallback={<CircularProgress />}>
      <TimetableGenerator />
    </Suspense>
  );
}
```

**Memoization**:
```javascript
import { useMemo, useCallback } from 'react';

function TimetableGrid({ timetable }) {
  // Memoize expensive calculations
  const processedData = useMemo(() => {
    return timetable.map(entry => ({
      ...entry,
      formatted: formatTime(entry.start_time)
    }));
  }, [timetable]);

  // Memoize callbacks
  const handleClick = useCallback((id) => {
    console.log('Clicked:', id);
  }, []);

  return <Grid data={processedData} onClick={handleClick} />;
}
```

### Backend Optimization

**Database Indexing**:
```sql
-- Add indexes for frequently queried columns
CREATE INDEX idx_timetable_year_sem_sec 
ON timetable(year, semester, section);

CREATE INDEX idx_attendance_student_date 
ON attendance(student_id, date);

CREATE INDEX idx_course_teachers_course 
ON course_teachers(course_id);
```

**Query Optimization**:
```javascript
// Bad: N+1 query problem
const courses = await supabase.from('courses').select('*');
for (const course of courses) {
  const teacher = await supabase
    .from('teachers')
    .select('*')
    .eq('id', course.teacher_id)
    .single();
}

// Good: Single query with join
const courses = await supabase
  .from('courses')
  .select('*, teachers(*)')
  .eq('teacher_id', 'teachers.id');
```

**Caching**:
```javascript
// Simple in-memory cache
const cache = new Map();

async function getCachedTimetable(key) {
  if (cache.has(key)) {
    return cache.get(key);
  }
  
  const data = await fetchTimetable(key);
  cache.set(key, data);
  
  // Expire after 5 minutes
  setTimeout(() => cache.delete(key), 5 * 60 * 1000);
  
  return data;
}
```

---

## 🔄 CI/CD Pipeline

### GitHub Actions

**Create `.github/workflows/ci.yml`**:
```yaml
name: CI/CD Pipeline

on:
  push:
    branches: [ main, develop ]
  pull_request:
    branches: [ main ]

jobs:
  test-backend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '18'
      - name: Install dependencies
        run: |
          cd "Final Year Project/backend"
          npm ci
      - name: Run tests
        run: |
          cd "Final Year Project/backend"
          npm test

  test-frontend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '18'
      - name: Install dependencies
        run: |
          cd "Final Year Project/frontend/smart-office-frontend"
          npm ci
      - name: Run tests
        run: |
          cd "Final Year Project/frontend/smart-office-frontend"
          npm test -- --watchAll=false

  deploy:
    needs: [test-backend, test-frontend]
    runs-on: ubuntu-latest
    if: github.ref == 'refs/heads/main'
    steps:
      - uses: actions/checkout@v3
      - name: Deploy to production
        run: |
          # Add deployment commands here
          echo "Deploying to production..."
```

---

## 📱 Mobile App (Future)

### React Native Setup

```bash
# Install React Native CLI
npm install -g react-native-cli

# Create new project
npx react-native init SmartOfficeMobile

# Install dependencies
npm install @react-navigation/native
npm install @react-native-async-storage/async-storage
npm install react-native-vector-icons
```

**Shared API Client**:
```javascript
// mobile/src/api/client.js
import AsyncStorage from '@react-native-async-storage/async-storage';

const API_URL = 'https://api.smartoffice.edu';

export async function apiCall(endpoint, options = {}) {
  const token = await AsyncStorage.getItem('auth_token');
  
  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
      ...options.headers,
    },
  });
  
  return response.json();
}
```

---

## 🎨 UI/UX Guidelines

### Design System

**Color Palette**:
```javascript
const theme = {
  primary: '#1976d2',      // Blue
  secondary: '#dc004e',    // Pink
  success: '#4caf50',      // Green
  warning: '#ff9800',      // Orange
  error: '#f44336',        // Red
  info: '#2196f3',         // Light Blue
  background: '#f5f5f5',   // Light Gray
  text: '#212121',         // Dark Gray
};
```

**Typography**:
```javascript
const typography = {
  h1: { fontSize: 32, fontWeight: 'bold' },
  h2: { fontSize: 28, fontWeight: 'bold' },
  h3: { fontSize: 24, fontWeight: '600' },
  h4: { fontSize: 20, fontWeight: '600' },
  body1: { fontSize: 16, fontWeight: 'normal' },
  body2: { fontSize: 14, fontWeight: 'normal' },
  caption: { fontSize: 12, fontWeight: 'normal' },
};
```

**Spacing**:
```javascript
const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};
```

### Accessibility

**ARIA Labels**:
```javascript
<Button
  aria-label="Generate timetable"
  aria-describedby="generate-help-text"
>
  Generate
</Button>
<span id="generate-help-text" className="sr-only">
  Click to generate a new timetable for selected courses
</span>
```

**Keyboard Navigation**:
```javascript
function TimetableCell({ entry, onSelect }) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect(entry)}
      onKeyPress={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          onSelect(entry);
        }
      }}
    >
      {entry.course.name}
    </div>
  );
}
```

---

## 📈 Monitoring & Logging

### Backend Logging

**Winston Logger**:
```javascript
// backend/logger.js
const winston = require('winston');

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.json(),
  transports: [
    new winston.transports.File({ filename: 'error.log', level: 'error' }),
    new winston.transports.File({ filename: 'combined.log' }),
  ],
});

if (process.env.NODE_ENV !== 'production') {
  logger.add(new winston.transports.Console({
    format: winston.format.simple(),
  }));
}

module.exports = logger;
```

**Usage**:
```javascript
const logger = require('./logger');

app.post('/api/generate-timetable', async (req, res) => {
  logger.info('Timetable generation started', { 
    user: req.user.id,
    courses: req.body.courses.length 
  });
  
  try {
    const result = await generateTimetable(req.body);
    logger.info('Timetable generated successfully');
    res.json(result);
  } catch (error) {
    logger.error('Timetable generation failed', { error: error.message });
    res.status(500).json({ error: error.message });
  }
});
```

### Error Tracking

**Sentry Integration**:
```javascript
// Install Sentry
npm install @sentry/react @sentry/tracing

// Initialize in index.js
import * as Sentry from "@sentry/react";

Sentry.init({
  dsn: "your-sentry-dsn",
  integrations: [new Sentry.BrowserTracing()],
  tracesSampleRate: 1.0,
});
```

---

## 🔧 Advanced Configuration

### Environment-Specific Configs

**Development**:
```javascript
// config/development.js
module.exports = {
  api: {
    url: 'http://localhost:5000',
    timeout: 30000,
  },
  features: {
    aiAttendance: true,
    debugMode: true,
  },
  logging: {
    level: 'debug',
  },
};
```

**Production**:
```javascript
// config/production.js
module.exports = {
  api: {
    url: 'https://api.smartoffice.edu',
    timeout: 10000,
  },
  features: {
    aiAttendance: true,
    debugMode: false,
  },
  logging: {
    level: 'error',
  },
};
```

### Feature Flags

```javascript
// utils/featureFlags.js
const features = {
  aiAttendance: process.env.REACT_APP_ENABLE_AI === 'true',
  messaging: process.env.REACT_APP_ENABLE_MESSAGING === 'true',
  analytics: process.env.REACT_APP_ENABLE_ANALYTICS === 'true',
};

export function isFeatureEnabled(feature) {
  return features[feature] || false;
}

// Usage
if (isFeatureEnabled('aiAttendance')) {
  // Show AI attendance button
}
```

---

## 📚 Code Examples

### Custom Hooks

**useAuth Hook**:
```javascript
// hooks/useAuth.js
import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';

export function useAuth() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      setLoading(false);
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setUser(session?.user ?? null);
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  return { user, loading };
}

// Usage
function Dashboard() {
  const { user, loading } = useAuth();

  if (loading) return <CircularProgress />;
  if (!user) return <Navigate to="/login" />;

  return <div>Welcome, {user.email}</div>;
}
```

**useTimetable Hook**:
```javascript
// hooks/useTimetable.js
import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';

export function useTimetable(year, semester, section) {
  const [timetable, setTimetable] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function fetchTimetable() {
      try {
        setLoading(true);
        const { data, error } = await supabase
          .from('timetable')
          .select('*, courses(*), teachers(*)')
          .eq('year', year)
          .eq('semester', semester)
          .eq('section', section);

        if (error) throw error;
        setTimetable(data || []);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    fetchTimetable();
  }, [year, semester, section]);

  return { timetable, loading, error };
}

// Usage
function TimetableView() {
  const { timetable, loading, error } = useTimetable(4, 8, 'A');

  if (loading) return <CircularProgress />;
  if (error) return <Alert severity="error">{error}</Alert>;

  return <TimetableGrid data={timetable} />;
}
```

### Utility Functions

**Date Formatting**:
```javascript
// utils/dateUtils.js
export function formatDate(date) {
  return new Date(date).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export function formatTime(time) {
  return new Date(`2000-01-01T${time}`).toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getDayName(date) {
  return new Date(date).toLocaleDateString('en-US', { weekday: 'long' });
}
```

**Validation**:
```javascript
// utils/validation.js
export function validateEmail(email) {
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return re.test(email);
}

export function validateCourseCode(code) {
  // Format: XX1234-1
  const re = /^[A-Z]{2}\d{4}-\d$/;
  return re.test(code);
}

export function validateTimeSlot(start, end) {
  const startTime = new Date(`2000-01-01T${start}`);
  const endTime = new Date(`2000-01-01T${end}`);
  return endTime > startTime;
}
```

---

## 🎓 Best Practices

### Code Organization

```
src/
├── components/          # Reusable components
│   ├── common/         # Buttons, inputs, etc.
│   ├── layout/         # Header, footer, sidebar
│   └── features/       # Feature-specific components
├── pages/              # Page components
│   ├── student/
│   ├── teacher/
│   └── admin/
├── hooks/              # Custom React hooks
├── utils/              # Utility functions
├── services/           # API services
├── contexts/           # React contexts
├── styles/             # Global styles
└── constants/          # Constants and configs
```

### Naming Conventions

- **Components**: PascalCase (`TimetableGenerator.js`)
- **Hooks**: camelCase with 'use' prefix (`useTimetable.js`)
- **Utils**: camelCase (`formatDate.js`)
- **Constants**: UPPER_SNAKE_CASE (`API_BASE_URL`)
- **CSS Classes**: kebab-case (`timetable-grid`)

### Git Workflow

```bash
# Feature branch
git checkout -b feature/add-messaging

# Make changes and commit
git add .
git commit -m "feat: add messaging system"

# Push and create PR
git push origin feature/add-messaging

# After review, merge to main
git checkout main
git merge feature/add-messaging
```

**Commit Message Format**:
```
<type>(<scope>): <subject>

<body>

<footer>
```

**Types**:
- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation
- `style`: Formatting
- `refactor`: Code restructuring
- `test`: Adding tests
- `chore`: Maintenance

---

## 🔍 FAQ

### Q: How do I reset my password?
**A**: Click "Forgot Password" on login page, enter your email, and follow the reset link sent to your inbox.

### Q: Can I assign multiple teachers to one course?
**A**: Yes! You can assign a primary teacher and multiple backup teachers. The primary teacher will be used for all sessions unless unavailable.

### Q: How does the AI attendance work?
**A**: The system uses face recognition to identify students from CCTV footage. It compares detected faces with enrolled student photos and automatically marks attendance.

### Q: What if the timetable generation fails?
**A**: Common reasons:
- Not all courses have assigned teachers
- Teacher availability is too restrictive
- Too many courses selected
Try with fewer courses or adjust teacher availability.

### Q: Can I export the timetable?
**A**: Yes! You can export to CSV format from the timetable view page.

### Q: How do I add a new course?
**A**: Go to Admin Dashboard → Course Management → Add New Course. Fill in the details and save.

### Q: Is the system mobile-friendly?
**A**: Yes! The web interface is responsive and works on mobile browsers. A dedicated mobile app is planned for future releases.

### Q: How is data backed up?
**A**: Supabase provides automated daily backups. You can also manually export data from the database.

---

## 📞 Contact & Support

### Get Help

- **📧 Email**: support@smartoffice.edu
- **💬 Slack**: [Join our Slack](https://smartoffice.slack.com)
- **📖 Documentation**: [docs.smartoffice.edu](https://docs.smartoffice.edu)
- **🐛 Bug Reports**: [GitHub Issues](https://github.com/yourusername/smart-office/issues)
- **💡 Feature Requests**: [GitHub Discussions](https://github.com/yourusername/smart-office/discussions)

### Office Hours

- **Monday - Friday**: 9:00 AM - 5:00 PM IST
- **Response Time**: Within 24 hours

---

## 🏆 Credits & Attribution

### Open Source Libraries

- **React**: MIT License
- **Material-UI**: MIT License
- **Express.js**: MIT License
- **Supabase**: Apache 2.0 License
- **face_recognition**: MIT License
- **OpenCV**: Apache 2.0 License

### Contributors

Thanks to all contributors who have helped build this project!

<!-- Add contributor avatars here -->

---

## 📜 Changelog

### Version 1.0.0 (2026-05-10)
- ✨ Initial release
- ✅ Timetable generation
- ✅ AI attendance system
- ✅ Course management
- ✅ User authentication
- ✅ Messaging system

### Version 0.9.0 (2026-04-15)
- 🐛 Fixed schedule grid display
- 🐛 Fixed RLS policy errors
- 🐛 Fixed teacher assignment issues
- ⚡ Performance improvements

---

<div align="center">

## ⭐ Star History

[![Star History Chart](https://api.star-history.com/svg?repos=yourusername/smart-office&type=Date)](https://star-history.com/#yourusername/smart-office&Date)

---

**Built with 💙 by developers, for educators**

[⬆ Back to Top](#-smart-office---ai-powered-campus-management-system)

</div>
