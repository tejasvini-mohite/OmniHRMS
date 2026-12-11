@echo off
title Employee Management System - Launcher (Port 5050)
color 0b

echo ================================================================
echo    EMPLOYEE MANAGEMENT SYSTEM & DBMS WITH ADVANCED AI
echo ================================================================
echo.

rem 1. If already running on port 5050, just open the browser!
netstat -ano | findstr :5050 | findstr LISTENING >nul 2>&1
if %errorlevel% equ 0 (
    echo [*] Employee Management System is already running on http://127.0.0.1:5050!
    echo [*] Opening browser now...
    start http://127.0.0.1:5050
    timeout /t 3 >nul
    exit /b 0
)

rem 2. Check Python installation
python --version >nul 2>&1
if %errorlevel% neq 0 (
    color 0c
    echo [ERROR] Python is not installed or not added to PATH.
    echo Please install Python 3.10+ from python.org
    pause
    exit /b 1
)

echo [2/3] Starting backend server on http://127.0.0.1:5050 ...
echo.
set PORT=5050
start /B python app.py

echo [3/3] Opening web browser...
timeout /t 2 >nul
start http://127.0.0.1:5050

echo.
echo ================================================================
echo  System is running! 
echo  Access URL: http://127.0.0.1:5050
echo.
echo  Keep this window open while using the system.
echo  To close the system, close this window or run STOP_SYSTEM.bat
echo ================================================================
echo.
pause
