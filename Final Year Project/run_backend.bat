@echo off
REM Simple batch file to run backend from a different location
cd /d "C:\temp\backend_copy"
if not exist "C:\temp\backend_copy" (
    echo Creating temp directory...
    mkdir "C:\temp\backend_copy" 2>nul
    xcopy "C:\Users\LENOVO\OneDrive\Documents\Final Year Project11\Final Year Project\backend\*" "C:\temp\backend_copy\" /E /I /H /Y
)
cd /d "C:\temp\backend_copy"
echo Starting backend server...
node server.js