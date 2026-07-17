@echo off
echo Starting Unified Project Chimera Server...

start "Chimera Unified" cmd /k "cd backend && .venv\Scripts\python.exe -m uvicorn app.main:app --host :: --port 8000"

echo Server launched! It is now hosting both the frontend and backend on port 8000.
pause
