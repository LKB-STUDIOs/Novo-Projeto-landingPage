@echo off
cd /d "%~dp0"
if not exist .venv\Scripts\python.exe (
  py -3 -m venv .venv || goto erro
  .venv\Scripts\python -m pip install -r requirements.txt || goto erro
)
.venv\Scripts\python app.py
if errorlevel 1 goto erro
exit /b
:erro
pause
