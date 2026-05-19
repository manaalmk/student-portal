@echo off
echo Checking Installation Status...
echo.

echo [Python Environment]
call venv\Scripts\activate.bat
python --version
pip --version
echo.

echo [Python Packages]
pip list | findstr "Flask opencv supabase face_recognition"
echo.

echo [Backend Dependencies]
cd "Final Year Project\backend"
if exist node_modules (
    echo Backend: Installed
) else (
    echo Backend: NOT INSTALLED
)
cd ..\..
echo.

echo [Frontend Dependencies]
cd "Final Year Project\frontend\smart-office-frontend"
if exist node_modules (
    echo Frontend: Installed
) else (
    echo Frontend: NOT INSTALLED
)
cd ..\..\..
echo.

pause
