@echo off
title N3D Print & Design - Web Server
cd /d "%~dp0"
echo Starting N3D Print & Design server...
echo Storefront: http://127.0.0.1:8000
echo Admin Panel: http://127.0.0.1:8000/admin
start "" "http://127.0.0.1:8000"
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
pause
