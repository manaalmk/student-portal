@echo off
echo ============================================
echo FIXING TIMETABLE GENERATION ISSUE
echo ============================================
echo.
echo Opening Supabase SQL Editor...
echo.
start https://supabase.com/dashboard/project/gbdklprzbgdnmripdqvq/sql/new
echo.
echo ============================================
echo INSTRUCTIONS:
echo ============================================
echo 1. The SQL Editor should open in your browser
echo 2. Copy the contents of EXECUTE_THIS_SQL.sql
echo 3. Paste it into the SQL Editor
echo 4. Click "Run" or press Ctrl+Enter
echo 5. You should see a success message
echo 6. Close this window and try generating timetable again
echo ============================================
echo.
echo Opening the SQL file for you to copy...
timeout /t 2 >nul
notepad "EXECUTE_THIS_SQL.sql"
