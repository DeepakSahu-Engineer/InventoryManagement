@echo off
title Premium Inventory System Launcher
echo ===================================================
echo Starting Premium Inventory System (Docker Compose)...
echo ===================================================
echo.

:: Check if docker is available
where docker >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Docker is not installed or not in your PATH.
    echo Please download and install Docker Desktop: https://www.docker.com/products/docker-desktop/
    echo.
    pause
    exit /b 1
)

:: Run docker compose build and startup
docker-compose up -d --build

if %ERRORLEVEL% NEQ 0 (
    echo.
    echo [ERROR] Failed to start Docker containers.
    echo Please make sure Docker Desktop is running and try again.
    echo.
    pause
    exit /b %ERRORLEVEL%
)

echo.
echo ===================================================
echo System started successfully in background mode!
echo Opening your web browser in 5 seconds...
echo ===================================================
timeout /t 5 >nul

:: Open the application URL in default browser
start http://localhost:5000
exit
