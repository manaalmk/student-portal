@echo off
echo ========================================
echo Smart AI Campus Partner - Full Setup
echo ========================================
echo.
echo This will install ALL dependencies for:
echo - Frontend (React)
echo - Backend (Node.js)
echo - AI Service (Python)
echo.
pause

REM ========================================
REM PYTHON DEPENDENCIES
REM ========================================
echo.
echo [1/3] Installing Python dependencies...
echo ========================================
call venv\Scripts\activate.bat

echo Installing Python packages (this may take 10-15 minutes)...
pip install --default-timeout=300 Flask==2.3.3
pip install --default-timeout=300 flask-cors==4.0.0
pip install --default-timeout=300 opencv-python==4.8.1.78
pip install --default-timeout=300 supabase==2.3.4
pip install --default-timeout=300 Pillow==10.0.1
pip install --default-timeout=300 numpy==1.24.3
pip install --default-timeout=300 python-dotenv==1.0.0
pip install --default-timeout=300 requests==2.31.0
pip install --default-timeout=300 cmake
pip install --default-timeout=300 face_recognition==1.3.0
pip install --default-timeout=300 dlib==19.24.2

echo.
echo Python dependencies installed!
echo.

REM ========================================
REM BACKEND DEPENDENCIES
REM ========================================
echo [2/3] Installing Backend (Node.js) dependencies...
echo ========================================
cd "Final Year Project\backend"
call npm install
cd ..\..

echo.
echo Backend dependencies installed!
echo.

REM ========================================
REM FRONTEND DEPENDENCIES
REM ========================================
echo [3/3] Installing Frontend (React) dependencies...
echo ========================================
cd "Final Year Project\frontend\smart-office-frontend"
call npm install
cd ..\..\..

echo.
echo Frontend dependencies installed!
echo.

REM ========================================
REM COMPLETION
REM ========================================
echo.
echo ========================================
echo Installation Complete!
echo ========================================
echo.
echo Your project is ready to run!
echo.
echo To start the project, use: start_project.bat
echo.
pause
