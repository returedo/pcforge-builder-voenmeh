@echo off
setlocal
cd /d "%~dp0"
title PCForge - Docker Compose
where docker >nul 2>nul || goto missing
docker info >nul 2>nul || goto missing
if not exist .env copy .env.example .env
if not defined PORT for /f "tokens=2 delims=:" %%P in ('docker compose port pcforge 8000 2^>nul') do set "PORT=%%P"
if not defined PORT for /f "tokens=2 delims==" %%P in ('findstr /b "PORT=" .env') do set "PORT=%%P"
if not defined PORT set "PORT=8000"
docker compose ps -q pcforge 2>nul | findstr . >nul
if errorlevel 1 if "%PORT%"=="8000" (
  powershell.exe -NoProfile -Command "if (Get-NetTCPConnection -State Listen -LocalPort 8000 -ErrorAction SilentlyContinue) {exit 1} else {exit 0}"
  if errorlevel 1 set "PORT=18080"
)
echo [1/3] Building and starting PCForge
docker compose up --build --wait --wait-timeout 180
if errorlevel 1 goto failed
echo [2/3] Container status
docker compose ps
echo [3/3] Checking API, authentication and saved builds
docker compose exec -T pcforge python check.py
if errorlevel 1 goto failed
for /f "tokens=2 delims=:" %%P in ('docker compose port pcforge 8000') do set "PORT=%%P"
echo PCForge: http://127.0.0.1:%PORT%/
if /i "%~1"=="--test" exit /b 0
start "" "http://127.0.0.1:%PORT%/"
pause
exit /b 0
:missing
echo Start Docker Desktop and wait for the engine to start.
goto stop
:failed
docker compose logs --tail 40 pcforge
:stop
if /i not "%~1"=="--test" pause
exit /b 1
