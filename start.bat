@echo off
setlocal
cd /d "%~dp0"
title PCForge Server
if not exist .env copy .env.example .env >nul
for /f "usebackq tokens=1,* delims==" %%A in (".env") do if not defined %%A set "%%A=%%B"
if not exist ".venv\Scripts\python.exe" (
    echo Creating virtual environment...
    where py >nul 2>&1
    if errorlevel 1 (
        python -m venv .venv
    ) else (
        py -3 -m venv .venv
    )
    if errorlevel 1 goto fail
)
echo Checking dependencies...
".venv\Scripts\python.exe" -m pip install -r requirements.txt
if errorlevel 1 goto fail
".venv\Scripts\python.exe" -c "import socket; s=socket.socket(); s.bind(('127.0.0.1',8000)); s.close()"
if errorlevel 1 (
    echo Port 8000 is already in use. Close the other server and try again.
    goto fail
)
echo Starting PCForge at http://127.0.0.1:8000/
start "" /b ".venv\Scripts\python.exe" open_browser.py
".venv\Scripts\python.exe" -m uvicorn app:app --host 127.0.0.1 --port 8000
if errorlevel 1 goto fail
exit /b 0
:fail
echo Startup failed. Check the messages above and ensure Python 3 is installed.
pause
exit /b 1
