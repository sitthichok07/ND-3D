@echo off
title N3D Print & Design - Public Launcher
cd /d "%~dp0"

echo [1/2] Starting N3D Web Server on http://127.0.0.1:8000 ...
start "N3D Web Server" /D "%~dp0" cmd /k "python -m uvicorn app.main:app --host 127.0.0.1 --port 8000"
timeout /t 3 /nobreak >nul

echo [2/2] Starting Cloudflare Tunnel (copy the https://....trycloudflare.com link below):
echo       (Keep BOTH windows open while the shop is online)
echo.
where cloudflared >nul 2>nul
if %errorlevel%==0 (
  cloudflared tunnel --url http://127.0.0.1:8000
) else (
  "C:\Program Files (x86)\cloudflared\cloudflared.exe" tunnel --url http://127.0.0.1:8000
)
pause
