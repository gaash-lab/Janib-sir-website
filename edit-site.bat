@echo off
rem Windows: double-click to open the website editor. Close this window to stop it.
rem Edits are saved straight into the data\ folder (with backups in admin\backups\).

cd /d "%~dp0"

set PY=
python --version >nul 2>&1 && set PY=python
if not defined PY py -3 --version >nul 2>&1 && set PY=py -3
if not defined PY (
  echo Python 3 is needed for the website editor.
  echo Install it from https://www.python.org/downloads/ and run this file again.
  pause
  exit /b 1
)

%PY% admin\server.py
pause
