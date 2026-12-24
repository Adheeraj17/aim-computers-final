@echo off
cd /d "%~dp0"
if exist "venv\Scripts\python.exe" (
    "venv\Scripts\python.exe" server.py
) else if exist "..\aim-computers-crud\venv\Scripts\python.exe" (
    "..\aim-computers-crud\venv\Scripts\python.exe" server.py
) else (
    python server.py
)
pause
