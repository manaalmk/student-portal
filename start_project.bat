@echo off
echo ========================================
echo Starting Smart AI Campus Partner
echo ========================================
echo.
echo This will start all 3 services:
echo 1. Frontend (React) - Port 3000
echo 2. Backend (Node.js) - Port 5000
echo 3. AI Service (Python) - Port 8000
echo.
echo Press Ctrl+C in each window to stop
echo.
pause

REM Start Frontend
start "Frontend - Port 3000" cmd /k "cd /d "%~dp0Final Year Project\frontend\smart-office-frontend" && npm start"

REM Wait 2 seconds
timeout /t 2 /nobreak >nul

REM Start Backend
start "Backend - Port 5000" cmd /k "cd /d "%~dp0Final Year Project\backend" && node server.js"

REM Wait 2 seconds
timeout /t 2 /nobreak >nul

REM Start AI Service
start "AI Service - Port 8000" cmd /k "cd /d "%~dp0" && call venv\Scripts\activate.bat && cd "Final Year Project\ai-face-service" && python app.py"

echo.
echo ========================================
echo All services started!
echo ========================================
echo.
echo Frontend: http://localhost:3000
echo Backend: http://localhost:5000
echo AI Service: http://localhost:8000
echo.
echo Check the opened windows for each service
echo.
pause
