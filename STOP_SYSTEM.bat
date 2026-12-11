@echo off
title Stop Employee Management System
color 0e
echo Stopping any running Employee Management System instance on port 5050...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :5050') do (
    taskkill /F /PID %%a >nul 2>&1
)
echo.
echo Employee Management System stopped successfully.
echo You can close this window.
timeout /t 3
